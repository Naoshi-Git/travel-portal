/* ==========================================================================
   Travel Portal Core — 地図タブの画面と操作
   描画は map-google.js（主）と map-leaflet.js（予備）に任せる
   ========================================================================== */

import { prefersReducedMotion } from './utils.js';
import { distanceM } from './geo.js';
import { buildTour, legKey } from './itinerary.js';
import { canUseGoogleMaps, onGoogleFailure } from './google-maps.js';
import { createGoogleEngine } from './map-google.js';
import { createLeafletEngine } from './map-leaflet.js';

export const haversineKm = (lat1, lon1, lat2, lon2) => distanceM([lon1, lat1], [lon2, lat2]) / 1000;

const PIN_CLASS = { stay: 'is-stay', food: 'is-food', work: 'is-work', transit: 'is-transit' };

function tripCenter(trip) {
  if (trip?.map?.center) return trip.map.center;
  const spots = (trip?.spots || []).filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng));
  if (!spots.length) return [35.68, 139.77];
  return ['lat', 'lng'].map((k) => spots.reduce((sum, s) => sum + s[k], 0) / spots.length);
}

function tilePreset(trip) {
  const explicit = trip?.map?.tilePreset;
  if (explicit === 'gsi' || explicit === 'international') return explicit;
  const [lat, lng] = tripCenter(trip);
  return lat >= 24 && lat <= 46 && lng >= 122 && lng <= 146 ? 'gsi' : 'international';
}

export function createMapController({ esc, icons, showToast, openSpotSheet }) {
  let engine = null;
  let trip = null;
  let state = null;
  let route = null;
  let resizeObserver = null;
  let session = 0;
  let carouselAbort = null;
  let scrollRaf = 0;
  let scrollSettleTimer = 0;
  let scrollLockUntil = 0;
  let suppressChipClickUntil = 0;
  let isPointerDragging = false;
  let userScrolled = false;
  let wheelAccum = 0;
  let wheelStepUntil = 0;

  const mapEl = () => document.getElementById('trip-map');
  const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark';
  const canAnimate = (animate) => animate && !prefersReducedMotion();

  function filteredSpots() {
    const spots = trip?.spots || [];
    const f = state?.mapFilter || 'all';
    if (f === 'all') return spots;
    if (f === 'must') return spots.filter((s) => s.must);
    const def = (trip?.map?.filters || []).find((x) => x.id === f);
    if (def?.type === 'area') {
      const areas = new Set(def.areas || [def.area || def.id]);
      return spots.filter((s) => areas.has(s.area));
    }
    return spots.filter((s) => s.category === f);
  }

  function carouselHtml(spots) {
    return spots
      .map((s, i) => {
        const sub = state.userLoc
          ? `現在地から ${haversineKm(state.userLoc.lat, state.userLoc.lng, s.lat, s.lng).toFixed(1)} km`
          : s.mapSubline || (s.schedule?.[0] ? `${s.schedule[0].label} ${s.schedule[0].text}` : '');
        const selected = s.id === state.selectedSpotId;
        const numCls = s.must ? 'is-must' : PIN_CLASS[s.category] || '';
        return `
          <div class="map-spot-chip ${selected ? 'is-selected' : ''}" data-focus-spot="${esc(s.id)}" role="button" tabindex="0"${selected ? ' aria-current="true"' : ''} aria-label="${esc(s.shortName)} — ${esc(s.tagline)}">
            <div class="map-spot-thumb-wrap">
              <img src="${esc(s.photo)}" alt="" loading="lazy" decoding="async" draggable="false">
              <span class="map-spot-num ${numCls}" aria-hidden="true">${i + 1}</span>
            </div>
            <div class="map-spot-chip-body">
              <div class="map-spot-chip-name">${esc(s.shortName)}</div>
              <div class="map-spot-chip-meta">${esc(s.tagline)}</div>
              ${sub ? `<div class="map-spot-chip-dist">${esc(sub)}</div>` : ''}
            </div>
          </div>`;
      })
      .join('');
  }

  function renderShell(nextTrip, nextState) {
    trip = nextTrip;
    state = nextState;
    const filters = trip.map?.filters || [{ id: 'all', label: 'すべて' }, { id: 'must', label: 'MUST' }];
    const photo = state.mapLayer === 'photo';
    return `
      <div class="map-view-wrap">
        <div class="map-filter-bar" role="tablist" aria-label="マップフィルタ">
          ${filters
            .map((f) => `<button class="chip-btn ${state.mapFilter === f.id ? 'is-active' : ''}" role="tab" aria-selected="${state.mapFilter === f.id}" data-map-filter="${esc(f.id)}">${esc(f.label)}</button>`)
            .join('')}
        </div>
        <div class="map-canvas-wrap">
          <div id="trip-map"></div>
          <div class="map-controls-float">
            ${trip.terrain3d ? `<a class="map-float-btn is-3d" data-fly href="./3d.html?trip=${encodeURIComponent(trip.id)}" aria-label="旅程を3Dで飛ぶ" title="旅程を3Dで飛ぶ">3D</a>` : ''}
            <button class="map-float-btn ${photo ? 'is-active' : ''}" id="btn-toggle-layer" aria-pressed="${photo}" aria-label="航空写真" title="航空写真">${icons.layers}</button>
            <button class="map-float-btn" id="btn-fit-all" aria-label="全体を表示" title="全体を表示">${icons.maximize}</button>
            <button class="map-float-btn ${state.userLoc ? 'is-active' : ''}" id="btn-locate-me" aria-pressed="${Boolean(state.userLoc)}" aria-label="現在地" title="現在地">${icons.locate}</button>
          </div>
          <div class="map-carousel-overlay" id="map-carousel">${carouselHtml(filteredSpots())}</div>
          <div class="map-route-credit" id="map-route-credit" hidden></div>
        </div>
      </div>`;
  }

  /* ---- 描画 ---- */
  function routeSegments() {
    const tour = buildTour(trip, state.dayCourseMap);
    const segs = [];
    for (let i = 1; i < tour.length; i++) {
      const leg = route?.legs?.[legKey(tour[i - 1].spot.id, tour[i].spot.id)];
      if (leg) segs.push({ road: leg.road, points: leg.path.map(([lng, lat]) => [lat, lng]) });
    }
    if (segs.length) return segs;
    const raw = trip?.map?.routeCoords;
    if (!raw?.length) return [];
    return (Array.isArray(raw[0]?.[0]) ? raw : [raw]).map((points) => ({ road: false, points }));
  }

  function drawRoute() {
    if (!engine) return;
    const css = getComputedStyle(document.documentElement);
    const photo = state.mapLayer === 'photo';
    const segments = routeSegments();
    engine.setRoute(segments, {
      color: photo ? '#7dd3fc' : css.getPropertyValue(isDark() ? '--tp-primary' : '--tp-pin-default').trim() || '#0b3c5d',
      casing: photo || isDark() ? 'rgba(7, 24, 42, 0.75)' : '#ffffff'
    });
    const credit = document.getElementById('map-route-credit');
    if (credit) {
      credit.hidden = !(route?.attribution && segments.some((s) => s.road));
      credit.textContent = route ? `経路 ${route.attribution}` : '';
    }
  }

  function drawPins() {
    engine.setPins(
      filteredSpots().map((s, i) => {
        const node = document.createElement('button');
        node.type = 'button';
        node.className = `tp-pin ${s.must ? 'is-must' : PIN_CLASS[s.category] || ''}`;
        node.textContent = String(i + 1);
        node.setAttribute('aria-label', s.shortName);
        node.title = s.shortName;
        node.addEventListener('click', () => focusSpot(s.id, { openDetail: true }));
        return { id: s.id, lat: s.lat, lng: s.lng, node, z: s.must ? 3 : 2 };
      })
    );
    engine.setSelectedPin?.(state.selectedSpotId);
  }

  /** カードやシートに隠れていない範囲の下端（地図要素の上端からの px） */
  function visibleBottom(sheetOpen) {
    const map = mapEl().getBoundingClientRect();
    const cover = sheetOpen ? document.querySelector('#sheet-backdrop .sheet-panel') : document.getElementById('map-carousel');
    const h = cover?.offsetHeight || 0;
    const top = sheetOpen ? window.innerHeight - h : cover?.getBoundingClientRect().top ?? map.bottom;
    return h ? Math.min(map.height, top - map.top) : map.height;
  }

  function centerSpot(spot, { sheetOpen = false, animate = true } = {}) {
    const el = mapEl();
    if (!engine || !spot || !el?.clientHeight) return;
    const y = Math.max(44, visibleBottom(sheetOpen) / 2);
    engine.focus(spot, trip?.map?.focusZoom || 13, Math.round(el.clientHeight / 2 - y), canAnimate(animate));
  }

  function syncSelectionVisuals(spotId) {
    document.querySelectorAll('.map-spot-chip').forEach((c) => {
      const active = spotId !== null && c.dataset.focusSpot === spotId;
      c.classList.toggle('is-selected', active);
      if (active) c.setAttribute('aria-current', 'true');
      else c.removeAttribute('aria-current');
    });
    engine?.setSelectedPin?.(spotId);
  }

  function nearestChip(carousel) {
    const chips = carousel.querySelectorAll('.map-spot-chip');
    if (!chips.length) return null;
    const mid = carousel.scrollLeft + carousel.clientWidth / 2;
    let best = null;
    let bestDist = Infinity;
    chips.forEach((chip) => {
      const dist = Math.abs(chip.offsetLeft + chip.offsetWidth / 2 - mid);
      if (dist < bestDist) {
        bestDist = dist;
        best = chip;
      }
    });
    return best;
  }

  function scrollToChip(id, { animate = true } = {}) {
    const carousel = document.getElementById('map-carousel');
    const card = carousel?.querySelector(`.map-spot-chip[data-focus-spot="${CSS.escape(id)}"]`);
    if (!carousel || !card) return;
    const useAnim = canAnimate(animate);
    const left = Math.max(0, card.offsetLeft - (carousel.clientWidth - card.offsetWidth) / 2);
    userScrolled = false;
    scrollLockUntil = performance.now() + (useAnim ? Math.min(1200, 450 + Math.abs(left - carousel.scrollLeft) * 0.2) : 180);
    carousel.scrollTo({ left, behavior: useAnim ? 'smooth' : 'auto' });
  }

  function commitSnappedSpot() {
    if (!userScrolled) return;
    const carousel = document.getElementById('map-carousel');
    if (!carousel) return;
    const chip = nearestChip(carousel);
    const spotId = chip?.dataset.focusSpot;
    if (!spotId || spotId === state.selectedSpotId) return;
    state.selectedSpotId = spotId;
    syncSelectionVisuals(spotId);
    const spot = trip?.spots?.find((s) => s.id === spotId);
    if (spot) centerSpot(spot, { animate: true });
  }

  function focusSpot(spotId, { openDetail = false } = {}) {
    state.selectedSpotId = spotId;
    syncSelectionVisuals(spotId);
    scrollToChip(spotId);
    if (openDetail) openSpotSheet(spotId, { fromMap: true });
    else centerSpot(trip?.spots?.find((s) => s.id === spotId));
  }

  function nearTrip() {
    if (!state.userLoc) return false;
    const [lat, lng] = tripCenter(trip);
    return haversineKm(state.userLoc.lat, state.userLoc.lng, lat, lng) <= (trip?.map?.maxFitUserKm ?? 120);
  }

  function updateInPlace({ animate = true } = {}) {
    const spots = filteredSpots();
    const carousel = document.getElementById('map-carousel');
    const selected = spots.find((s) => s.id === state.selectedSpotId);
    cancelAnimationFrame(scrollRaf);
    scrollRaf = 0;
    clearTimeout(scrollSettleTimer);
    userScrolled = false;
    scrollLockUntil = performance.now() + 250;
    if (carousel) {
      carousel.innerHTML = carouselHtml(spots);
      bindCarouselEvents();
      if (selected) {
        if (carousel.clientWidth) scrollToChip(selected.id, { animate: false });
        else requestAnimationFrame(() => scrollToChip(selected.id, { animate: false }));
      } else {
        carousel.scrollTo({ left: 0, behavior: 'auto' });
      }
    }
    if (!engine) return;
    drawPins();
    engine.setUser(state.userLoc);
    if (selected) { centerSpot(selected, { animate }); return; }
    if (spots.length === 1) { centerSpot(spots[0], { animate }); return; }
    const points = spots.map((s) => [s.lat, s.lng]);
    if (nearTrip()) points.push([state.userLoc.lat, state.userLoc.lng]);
    const pad = { top: 34, left: 34, right: 62, bottom: mapEl().clientHeight - visibleBottom(false) + 26 };
    engine.fit(points, pad, canAnimate(animate));
  }

  function requestLocation() {
    if (!navigator.geolocation) { showToast('この端末では位置情報が使えません'); return; }
    showToast('現在地を取得中…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (state.tab !== 'map') return;
        state.userLoc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        showToast(nearTrip() ? '現在地を表示しました' : '現在地を取得（全体表示は旅先優先）');
        const btn = document.getElementById('btn-locate-me');
        btn?.classList.add('is-active');
        btn?.setAttribute('aria-pressed', 'true');
        updateInPlace({ animate: false });
        engine?.focus(state.userLoc, 11, 0, canAnimate(true));
      },
      () => showToast('位置情報の許可を確認してください'),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  function bindCarouselEvents() {
    document.querySelectorAll('#map-carousel [data-focus-spot]').forEach((card) => {
      const activate = () => focusSpot(card.dataset.focusSpot, { openDetail: state.selectedSpotId === card.dataset.focusSpot });
      card.addEventListener('click', () => {
        if (performance.now() < suppressChipClickUntil) return;
        activate();
      });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); }
      });
    });
  }

  function bindCarouselTrack() {
    carouselAbort?.abort();
    const carousel = document.getElementById('map-carousel');
    if (!carousel) return;
    carouselAbort = new AbortController();
    const sig = { signal: carouselAbort.signal };

    carousel.addEventListener('touchstart', () => {
      userScrolled = true;
      scrollLockUntil = 0;
    }, { ...sig, passive: true });

    carousel.addEventListener('scroll', () => {
      if (!userScrolled || performance.now() < scrollLockUntil) return;
      if (!scrollRaf) {
        scrollRaf = requestAnimationFrame(() => {
          scrollRaf = 0;
          if (!userScrolled || performance.now() < scrollLockUntil) return;
          const chip = nearestChip(carousel);
          if (chip?.dataset.focusSpot) syncSelectionVisuals(chip.dataset.focusSpot);
        });
      }
      if (!isPointerDragging) {
        clearTimeout(scrollSettleTimer);
        scrollSettleTimer = setTimeout(commitSnappedSpot, 140);
      }
    }, { ...sig, passive: true });

    carousel.addEventListener('scrollend', () => {
      if (isPointerDragging || !userScrolled || performance.now() < scrollLockUntil) return;
      clearTimeout(scrollSettleTimer);
      commitSnappedSpot();
    }, { ...sig, passive: true });

    let mouseDown = false;
    let pointerId = null;
    let startX = 0;
    let startLeft = 0;

    carousel.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      userScrolled = true;
      scrollLockUntil = 0;
      mouseDown = true;
      isPointerDragging = false;
      pointerId = e.pointerId;
      startX = e.clientX;
      startLeft = carousel.scrollLeft;
      clearTimeout(scrollSettleTimer);
    }, sig);

    carousel.addEventListener('pointermove', (e) => {
      if (!mouseDown || e.pointerId !== pointerId) return;
      const dx = e.clientX - startX;
      if (!isPointerDragging && Math.abs(dx) > 6) {
        isPointerDragging = true;
        carousel.classList.add('is-dragging');
        try { carousel.setPointerCapture(e.pointerId); } catch {}
      }
      if (isPointerDragging) {
        scrollLockUntil = performance.now() + 120;
        carousel.scrollLeft = startLeft - dx;
      }
    }, sig);

    const endMouseDrag = (e) => {
      if (!mouseDown || (e.pointerId !== undefined && e.pointerId !== pointerId)) return;
      const wasDragging = isPointerDragging;
      const capturedId = pointerId;
      mouseDown = false;
      isPointerDragging = false;
      pointerId = null;
      carousel.classList.remove('is-dragging');
      if (wasDragging && capturedId !== null) {
        try {
          if (carousel.hasPointerCapture?.(capturedId)) carousel.releasePointerCapture(capturedId);
        } catch {}
        suppressChipClickUntil = performance.now() + 250;
        const chip = nearestChip(carousel);
        const spotId = chip?.dataset.focusSpot;
        if (spotId) {
          state.selectedSpotId = spotId;
          syncSelectionVisuals(spotId);
          scrollToChip(spotId, { animate: true });
          const spot = trip?.spots?.find((s) => s.id === spotId);
          if (spot) centerSpot(spot, { animate: true });
        }
      }
    };
    carousel.addEventListener('pointerup', endMouseDrag, sig);
    carousel.addEventListener('pointercancel', endMouseDrag, sig);
    carousel.addEventListener('lostpointercapture', endMouseDrag, sig);

    carousel.addEventListener('wheel', (e) => {
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? carousel.clientWidth : 1;
      const dx = e.deltaX * unit;
      const dy = e.deltaY * unit;
      if (Math.abs(dy) > Math.abs(dx) && dy !== 0) {
        e.preventDefault();
        const chips = [...carousel.querySelectorAll('.map-spot-chip')];
        if (!chips.length) return;
        const now = performance.now();
        if (now < wheelStepUntil) return;
        if (wheelAccum !== 0 && Math.sign(dy) !== Math.sign(wheelAccum)) wheelAccum = 0;
        wheelAccum += dy;
        if (Math.abs(wheelAccum) < 40) return;
        const dir = wheelAccum > 0 ? 1 : -1;
        wheelAccum = 0;
        wheelStepUntil = now + 220;
        const curChip = state.selectedSpotId
          ? chips.find((c) => c.dataset.focusSpot === state.selectedSpotId) || nearestChip(carousel)
          : nearestChip(carousel);
        const curIdx = Math.max(0, chips.indexOf(curChip));
        const nextIdx = Math.max(0, Math.min(chips.length - 1, curIdx + dir));
        const target = chips[nextIdx];
        if (target && target.dataset.focusSpot !== state.selectedSpotId) {
          focusSpot(target.dataset.focusSpot, { openDetail: false });
        }
      } else if (dx !== 0) {
        userScrolled = true;
        scrollLockUntil = 0;
      }
    }, { ...sig, passive: false });

    carousel.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const chips = [...carousel.querySelectorAll('.map-spot-chip')];
      if (!chips.length) return;
      e.preventDefault();
      const curEl = document.activeElement?.closest?.('.map-spot-chip') || nearestChip(carousel);
      const curIdx = Math.max(0, chips.indexOf(curEl));
      const nextIdx = Math.max(0, Math.min(chips.length - 1, curIdx + (e.key === 'ArrowRight' ? 1 : -1)));
      const nextChip = chips[nextIdx];
      if (!nextChip) return;
      focusSpot(nextChip.dataset.focusSpot, { openDetail: false });
      nextChip.focus({ preventScroll: true });
    }, sig);
  }

  function bindEvents() {
    const filters = document.querySelectorAll('[data-map-filter]');
    filters.forEach((btn) => btn.addEventListener('click', () => {
      state.mapFilter = btn.dataset.mapFilter;
      state.selectedSpotId = null;
      filters.forEach((b) => {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-selected', String(b === btn));
      });
      updateInPlace();
    }));
    document.getElementById('btn-locate-me')?.addEventListener('click', requestLocation);
    document.getElementById('btn-toggle-layer')?.addEventListener('click', (e) => {
      const photo = state.mapLayer !== 'photo';
      state.mapLayer = photo ? 'photo' : 'pale';
      e.currentTarget.classList.toggle('is-active', photo);
      e.currentTarget.setAttribute('aria-pressed', String(photo));
      engine?.setPhoto(photo);
      drawRoute();
    });
    document.getElementById('btn-fit-all')?.addEventListener('click', () => {
      state.selectedSpotId = null;
      updateInPlace();
    });
  }

  /* ---- 生成と破棄 ---- */
  function destroy() {
    session++;
    carouselAbort?.abort();
    carouselAbort = null;
    cancelAnimationFrame(scrollRaf);
    scrollRaf = 0;
    clearTimeout(scrollSettleTimer);
    scrollSettleTimer = 0;
    scrollLockUntil = 0;
    suppressChipClickUntil = 0;
    isPointerDragging = false;
    userScrolled = false;
    wheelAccum = 0;
    wheelStepUntil = 0;
    resizeObserver?.disconnect();
    resizeObserver = null;
    engine?.destroy();
    engine = null;
  }

  async function startEngine({ forceFallback = false } = {}) {
    engine?.destroy();
    engine = null;
    const mine = ++session;
    const el = mapEl();
    if (!el) return;
    const opts = { center: tripCenter(trip), zoom: trip.map?.zoom || 9, dark: isDark(), preset: tilePreset(trip) };
    let next = null;
    if (!forceFallback && canUseGoogleMaps()) {
      next = await createGoogleEngine(el, { ...opts, isCurrent: () => mine === session }).catch(() => null);
      if (mine !== session) return;
      if (next && !canUseGoogleMaps()) { next.destroy(); next = null; }
    }
    if (!next) {
      try {
        next = await createLeafletEngine(el, opts);
        if (mine !== session) { next.destroy(); return; }
      } catch {
        if (mine !== session) return;
        el.innerHTML = '<div class="map-offline-fallback">地図を読み込めませんでした。通信状況を確認して、もう一度開いてください。</div>';
        return;
      }
    }
    engine = next;
    el.dataset.engine = engine.name;
    engine.setPhoto(state.mapLayer === 'photo');
    drawRoute();
    updateInPlace({ animate: false });
  }

  onGoogleFailure(() => {
    if (engine?.name === 'google') startEngine({ forceFallback: true });
  });

  async function loadRoute(tripId) {
    if (route?.tripId === tripId) return;
    route = null;
    try {
      const res = await fetch(`./trips/${encodeURIComponent(tripId)}/route.json`);
      if (!res.ok) return;
      const data = await res.json();
      if (trip.id !== tripId) return;
      route = { ...data, tripId };
      drawRoute();
    } catch {}
  }

  function init(nextTrip, nextState) {
    destroy();
    trip = nextTrip;
    state = nextState;
    const el = mapEl();
    if (!el) return;
    bindCarouselTrack();
    bindCarouselEvents();
    startEngine();
    loadRoute(trip.id);
    resizeObserver = new ResizeObserver(() => engine?.resize());
    resizeObserver.observe(el);
  }

  function refreshTheme() {
    if (state?.tab !== 'map') return;
    if (engine?.name === 'leaflet') drawRoute();
    else startEngine(); // 読み込み中なら、新しい配色でやり直す
  }

  return { renderShell, bindEvents, init, destroy, centerSpot, refreshTheme };
}
