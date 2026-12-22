/* ==========================================================================
   Travel Portal Core — Interactive Leaflet Map Controller
   Supports GSI Japan tiles & international OSM/Esri presets with zero flicker
   ========================================================================== */

const TILE_PRESETS = {
  gsi: {
    base: {
      url: 'https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png',
      attribution: '国土地理院',
      maxZoom: 18
    },
    photo: {
      url: 'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg',
      attribution: '国土地理院',
      maxZoom: 18
    }
  },
  international: {
    base: {
      url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19
    },
    photo: {
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      attribution: 'Tiles © Esri',
      maxZoom: 18
    }
  }
};

export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function createMapController({ esc, icons, showToast, openSpotSheet }) {
  let leafletMap = null;
  let baseTileLayer = null;
  let markerLayer = null;
  let routeLayer = null;
  let userMarker = null;
  let currentTrip = null;
  let currentState = null;

  function getFilteredSpots() {
    const spots = currentTrip?.spots || [];
    const f = currentState?.mapFilter || 'all';
    if (f === 'all') return spots;
    if (f === 'must') return spots.filter((s) => s.must);
    return spots.filter((s) => s.category === f);
  }

  function buildCarouselHtml(spots) {
    return spots
      .map((s) => {
        const dist = currentState.userLoc
          ? `現在地から ${haversineKm(currentState.userLoc.lat, currentState.userLoc.lng, s.lat, s.lng).toFixed(1)} km`
          : s.mapSubline || (s.schedule?.[0] ? `${s.schedule[0].label} ${s.schedule[0].text}` : s.tagline);
        return `
          <div class="map-spot-chip ${s.id === currentState.selectedSpotId ? 'is-selected' : ''}" data-focus-spot="${esc(s.id)}" role="button" tabindex="0">
            <img src="${esc(s.photo)}" alt="${esc(s.shortName)}">
            <div class="map-spot-chip-body">
              <div class="map-spot-chip-name">${esc(s.shortName)}</div>
              <div class="map-spot-chip-meta">${esc(s.tagline)}</div>
              <div class="map-spot-chip-row">
                <span class="map-spot-chip-dist">${esc(dist)}</span>
              </div>
            </div>
            <span class="map-spot-chip-chevron" aria-hidden="true">${icons.chevronRight}</span>
          </div>
        `;
      })
      .join('');
  }

  function renderShell(trip, state) {
    currentTrip = trip;
    currentState = state;
    const filters = trip.map?.filters || [{ id: 'all', label: 'すべて' }, { id: 'must', label: 'MUST' }];
    const spots = getFilteredSpots();
    const has3d = Array.isArray(trip.terrain3d?.scenes) && trip.terrain3d.scenes.length > 0;

    return `
      <div class="map-view-wrap">
        <div class="map-filter-bar">
          ${filters
            .map(
              (f) => `<button class="chip-btn ${state.mapFilter === f.id ? 'is-active' : ''}" data-map-filter="${esc(f.id)}">${esc(f.label)}</button>`
            )
            .join('')}
        </div>
        <div class="map-canvas-wrap">
          <div id="trip-map"></div>
          <div class="map-controls-float">
            <button class="map-float-btn ${state.userLoc ? 'is-active' : ''}" id="btn-locate-me">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></svg>
              <span id="locate-label">${state.userLoc ? '現在地ON' : '現在地'}</span>
            </button>
            <button class="map-float-btn ${state.mapLayer === 'photo' ? 'is-active' : ''}" id="btn-toggle-layer">
              ${icons.layers}
              <span id="layer-label">${state.mapLayer === 'photo' ? '航空写真' : '地図切替'}</span>
            </button>
            <button class="map-float-btn" id="btn-fit-all">
              ${icons.maximize}全体表示
            </button>
            ${
              has3d
                ? `<a class="map-float-btn is-3d" href="./3d.html?trip=${encodeURIComponent(trip.id)}">${icons.cube}3D地形</a>`
                : ''
            }
          </div>
          <div class="map-carousel-overlay" id="map-carousel">${buildCarouselHtml(spots)}</div>
        </div>
      </div>
    `;
  }

  function renderRouteLine() {
    if (!leafletMap || !routeLayer) return;
    routeLayer.clearLayers();
    const raw = currentTrip?.map?.routeCoords;
    if (!Array.isArray(raw) || raw.length === 0) return;

    const segments = Array.isArray(raw[0]?.[0]) ? raw : [raw];
    const color =
      currentState.mapLayer === 'photo'
        ? '#38bdf8'
        : getComputedStyle(document.documentElement).getPropertyValue('--tp-pin-default').trim() || '#0b3c5d';

    segments.forEach((seg) => {
      if (seg.length < 2) return;
      window.L.polyline(seg, {
        color,
        weight: 3,
        opacity: 0.82,
        dashArray: '6 6'
      }).addTo(routeLayer);
    });
  }

  function applyTileLayer() {
    if (!leafletMap || typeof window.L === 'undefined') return;
    if (baseTileLayer) leafletMap.removeLayer(baseTileLayer);
    const presetKey = currentTrip?.map?.tilePreset || 'gsi';
    const preset = TILE_PRESETS[presetKey] || TILE_PRESETS.gsi;
    const cfg = currentState.mapLayer === 'photo' ? preset.photo : preset.base;
    baseTileLayer = window.L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom
    }).addTo(leafletMap);
    renderRouteLine();
  }

  function centerSpot(spot, { sheetOpen = false, animate = true } = {}) {
    if (!leafletMap || !spot) return;
    const mapEl = document.getElementById('trip-map');
    if (!mapEl) return;
    const mapRect = mapEl.getBoundingClientRect();
    if (!mapRect.height) return;

    const targetZoom = Math.max(leafletMap.getZoom(), currentTrip?.map?.focusZoom || 13);
    const pt = leafletMap.project([spot.lat, spot.lng], targetZoom);
    const mapCenterViewportY = mapRect.top + mapRect.height / 2;
    const visTop = mapRect.top;
    let visBottom = mapRect.bottom;

    if (sheetOpen) {
      const panel = document.querySelector('#sheet-backdrop .sheet-panel');
      const panelH = panel && panel.offsetHeight > 0 ? panel.offsetHeight : Math.round(window.innerHeight * 0.58);
      visBottom = Math.min(mapRect.bottom, window.innerHeight - panelH);
    } else {
      const carousel = document.getElementById('map-carousel');
      if (carousel) {
        const cRect = carousel.getBoundingClientRect();
        if (cRect.height > 0 && cRect.top < mapRect.bottom) {
          visBottom = Math.min(mapRect.bottom, cRect.top);
        }
      }
    }

    const visCenterViewportY = visBottom > visTop + 28 ? (visTop + visBottom) / 2 : visTop + 44;
    const offsetY = Math.round(mapCenterViewportY - visCenterViewportY);
    const shifted = leafletMap.unproject([pt.x, pt.y + offsetY], targetZoom);

    if (animate) leafletMap.flyTo(shifted, targetZoom, { duration: 0.45 });
    else leafletMap.setView(shifted, targetZoom, { animate: false });
  }

  function renderUserMarker() {
    if (!leafletMap || !currentState?.userLoc) return;
    if (userMarker) leafletMap.removeLayer(userMarker);
    userMarker = window.L.circleMarker([currentState.userLoc.lat, currentState.userLoc.lng], {
      radius: 8,
      fillColor: '#2563eb',
      color: '#ffffff',
      weight: 3,
      fillOpacity: 1
    }).addTo(leafletMap);
  }

  function focusSpot(spotId, { openDetail = false } = {}) {
    currentState.selectedSpotId = spotId;
    const spot = currentTrip?.spots?.find((s) => s.id === spotId);
    if (spot && leafletMap && !openDetail) {
      centerSpot(spot, { sheetOpen: false, animate: true });
    }
    document.querySelectorAll('.map-spot-chip').forEach((card) => {
      const active = card.dataset.focusSpot === spotId;
      card.classList.toggle('is-selected', active);
      if (active) card.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    });
    if (openDetail) openSpotSheet(spotId, { fromMap: true });
  }

  function bindCarouselEvents() {
    document.querySelectorAll('#map-carousel [data-focus-spot]').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.dataset.focusSpot;
        focusSpot(id, { openDetail: currentState.selectedSpotId === id });
      });
    });
  }

  function updateInPlace({ animate = true } = {}) {
    if (!leafletMap || !markerLayer) return;
    markerLayer.clearLayers();

    const spots = getFilteredSpots();
    const bounds = [];

    spots.forEach((s, idx) => {
      const cls = s.must
        ? 'is-must'
        : s.category === 'stay'
          ? 'is-stay'
          : s.category === 'food'
            ? 'is-food'
            : s.category === 'work'
              ? 'is-work'
              : '';
      const icon = window.L.divIcon({
        className: '',
        html: `<div class="tp-pin ${cls}">${idx + 1}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });
      const m = window.L.marker([s.lat, s.lng], { icon }).addTo(markerLayer);
      m.on('click', () => focusSpot(s.id, { openDetail: true }));
      bounds.push([s.lat, s.lng]);
    });

    const center = currentTrip?.map?.center || [34.3, 131.2];
    const maxFitKm = currentTrip?.map?.maxFitUserKm ?? 120;
    if (currentState.userLoc) {
      renderUserMarker();
      if (haversineKm(currentState.userLoc.lat, currentState.userLoc.lng, center[0], center[1]) <= maxFitKm) {
        bounds.push([currentState.userLoc.lat, currentState.userLoc.lng]);
      }
    }

    const carousel = document.getElementById('map-carousel');
    if (carousel) {
      carousel.innerHTML = buildCarouselHtml(spots);
      bindCarouselEvents();
      carousel.scrollTo({ left: 0, behavior: 'smooth' });
    }

    const sel = currentState.selectedSpotId ? spots.find((s) => s.id === currentState.selectedSpotId) : null;
    if (sel) {
      centerSpot(sel, { sheetOpen: false, animate });
      setTimeout(() => {
        document.querySelector(`.map-spot-chip[data-focus-spot="${CSS.escape(sel.id)}"]`)
          ?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }, 100);
    } else if (bounds.length > 1) {
      const opts = { paddingTopLeft: [36, 48], paddingBottomRight: [36, 124], duration: 0.6 };
      if (animate && typeof leafletMap.flyToBounds === 'function') leafletMap.flyToBounds(bounds, opts);
      else leafletMap.fitBounds(bounds, opts);
    } else if (bounds.length === 1) {
      if (animate) leafletMap.flyTo(bounds[0], currentTrip?.map?.focusZoom || 13, { duration: 0.55 });
      else leafletMap.setView(bounds[0], currentTrip?.map?.focusZoom || 13);
    }
  }

  function requestLocation() {
    if (!navigator.geolocation) {
      showToast('この端末では位置情報が使えません');
      return;
    }
    showToast('現在地を取得中…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        currentState.userLoc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const center = currentTrip?.map?.center || [34.3, 131.2];
        const maxFitKm = currentTrip?.map?.maxFitUserKm ?? 120;
        const far = haversineKm(currentState.userLoc.lat, currentState.userLoc.lng, center[0], center[1]) > maxFitKm;
        showToast(far ? '現在地を取得（全体表示は旅先優先）' : '現在地をマップに反映しました');
        document.getElementById('btn-locate-me')?.classList.add('is-active');
        const lbl = document.getElementById('locate-label');
        if (lbl) lbl.textContent = '現在地ON';
        renderUserMarker();
        updateInPlace({ animate: false });
        leafletMap?.flyTo([currentState.userLoc.lat, currentState.userLoc.lng], 11, { duration: 0.7 });
      },
      () => showToast('位置情報の許可を確認してください'),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  function bindEvents() {
    document.querySelectorAll('[data-map-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentState.mapFilter = btn.dataset.mapFilter;
        currentState.selectedSpotId = null;
        document.querySelectorAll('[data-map-filter]').forEach((b) => {
          b.classList.toggle('is-active', b.dataset.mapFilter === currentState.mapFilter);
        });
        updateInPlace({ animate: true });
      });
    });

    bindCarouselEvents();

    document.getElementById('btn-locate-me')?.addEventListener('click', requestLocation);
    document.getElementById('btn-toggle-layer')?.addEventListener('click', () => {
      currentState.mapLayer = currentState.mapLayer === 'pale' ? 'photo' : 'pale';
      document.getElementById('btn-toggle-layer')?.classList.toggle('is-active', currentState.mapLayer === 'photo');
      const lbl = document.getElementById('layer-label');
      if (lbl) lbl.textContent = currentState.mapLayer === 'photo' ? '航空写真' : '地図切替';
      applyTileLayer();
    });
    document.getElementById('btn-fit-all')?.addEventListener('click', () => {
      currentState.selectedSpotId = null;
      updateInPlace({ animate: true });
    });
  }

  function destroy() {
    if (leafletMap) {
      leafletMap.remove();
      leafletMap = null;
    }
    baseTileLayer = null;
    markerLayer = null;
    routeLayer = null;
    userMarker = null;
  }

  function init(trip, state) {
    currentTrip = trip;
    currentState = state;
    const mapEl = document.getElementById('trip-map');
    if (!mapEl || typeof window.L === 'undefined') return;
    destroy();

    const center = trip.map?.center || [34.3, 131.2];
    const zoom = trip.map?.zoom || 9;
    leafletMap = window.L.map(mapEl, { zoomControl: true }).setView(center, zoom);
    routeLayer = window.L.layerGroup().addTo(leafletMap);
    markerLayer = window.L.layerGroup().addTo(leafletMap);
    applyTileLayer();
    updateInPlace({ animate: false });
    setTimeout(() => leafletMap?.invalidateSize(), 120);
  }

  return { renderShell, bindEvents, init, destroy, centerSpot };
}
