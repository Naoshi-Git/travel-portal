/* ==========================================================================
   Travel Portal Core — Guide Tab (Viewer, Matrix, Discoveries, Filterable Tips)
   ========================================================================== */

import { esc, safeHref } from './utils.js';

function renderTipsItems(tips, filterId) {
  const filtered = !filterId || filterId === 'all'
    ? tips
    : tips.filter((t) => t.category === filterId || t.area === filterId);

  if (!filtered.length) {
    return `<div class="tip-card"><p class="tip-card-body">該当するメモはありません。</p></div>`;
  }

  return filtered
    .map(
      (t) => `
        <article class="tip-card">
          <div class="tip-card-head">
            <h4 class="tip-card-title">${esc(t.title)}</h4>
            ${t.tag ? `<span class="tip-tag">${esc(t.tag)}</span>` : ''}
          </div>
          <p class="tip-card-body">${esc(t.body)}</p>
          ${
            Array.isArray(t.links) && t.links.length
              ? `<div class="tip-links">${t.links
                  .map((lnk) => `<a class="tip-link-chip" href="${esc(safeHref(lnk.url))}" target="_blank" rel="noopener noreferrer">${esc(lnk.label)} ↗</a>`)
                  .join('')}</div>`
              : ''
          }
        </article>
      `
    )
    .join('');
}

export function renderGuideView(trip, state, { renderFooterCredits }) {
  const guide = trip.guide || {};
  const sections = [];

  if (guide.viewer && Array.isArray(guide.viewer.chapters) && guide.viewer.chapters.length > 0) {
    const v = guide.viewer;
    const ch = v.chapters.find((c) => c.id === state.guideChapterId) || v.chapters[0];
    sections.push(`
      <section class="section">
        <div class="section-head">
          <h3 class="section-title">${esc(v.title)}</h3>
          ${v.folderUrl ? `<a class="section-link" href="${esc(safeHref(v.folderUrl))}" target="_blank" rel="noopener noreferrer">${esc(v.folderLabel || 'フォルダ ↗')}</a>` : ''}
        </div>
        <div class="guide-grid" role="tablist" aria-label="${esc(v.title)}">
          ${v.chapters
            .map(
              (c) => `
                <button class="guide-grid-btn ${c.id === ch.id ? 'is-active' : ''}" role="tab" aria-selected="${c.id === ch.id ? 'true' : 'false'}" data-guide-ch="${esc(c.id)}">
                  <span class="guide-grid-label">${esc(c.label)}</span>
                  <span class="guide-grid-page">${esc(c.page)}</span>
                </button>
              `
            )
            .join('')}
        </div>
        <div class="guide-viewer-card">
          <div class="guide-viewer-head">
            <div class="guide-viewer-title" id="guide-viewer-title">${esc(ch.label)}（${esc(ch.page)}）</div>
            <div class="guide-head-tools">
              <button class="guide-zoom-btn" id="guide-zoom-out" aria-label="縮小">−</button>
              <button class="guide-zoom-btn" id="guide-zoom-reset" aria-label="倍率リセット">100%</button>
              <button class="guide-zoom-btn" id="guide-zoom-in" aria-label="拡大">＋</button>
              <a class="guide-open-link" id="guide-viewer-open" href="${esc(safeHref(ch.viewUrl))}" target="_blank" rel="noopener noreferrer">別タブ ↗</a>
            </div>
          </div>
          <div id="guide-preview-wrap" class="guide-preview-wrap" title="ピンチ・ダブルタップで拡大">
            <img id="guide-preview-img" class="guide-preview-img" src="${esc(ch.thumbUrl)}" alt="${esc(v.title)} ${esc(ch.label)}" draggable="false">
          </div>
        </div>
        ${
          v.fullPdfUrl
            ? `
              <a class="guide-drive-bar" href="${esc(safeHref(v.fullPdfUrl))}" target="_blank" rel="noopener noreferrer">
                <div>
                  <div>${esc(v.fullPdfLabel || '全ページPDF（別タブで開く）')}</div>
                  ${v.fullPdfSub ? `<div class="guide-drive-sub">${esc(v.fullPdfSub)}</div>` : ''}
                </div>
                <span class="status-badge status-guide">PDF ↗</span>
              </a>
            `
            : ''
        }
      </section>
    `);
  }

  if (guide.matrix && Array.isArray(guide.matrix.rows) && guide.matrix.rows.length > 0) {
    const m = guide.matrix;
    const cols = m.columns || ['スポット', '状況'];
    sections.push(`
      <section class="section">
        <div class="section-head">
          <h3 class="section-title">${esc(m.title)}</h3>
          ${m.hint ? `<span class="section-count">${esc(m.hint)}</span>` : ''}
        </div>
        <div class="table-scroll-wrap">
          <table>
            <thead>
              <tr>${cols.map((col) => `<th>${esc(col)}</th>`).join('')}</tr>
            </thead>
            <tbody>
              ${m.rows
                .map((r) => {
                  const clickable = Boolean(r.spotId);
                  const cells = r.cells || [];
                  return `
                    <tr class="${clickable ? 'matrix-row-clickable' : ''}" ${clickable ? `data-spot-id="${esc(r.spotId)}" tabindex="0" role="button"` : ''}>
                      <td style="font-weight:700;">${esc(r.name)}${clickable ? ' <span class="matrix-chevron" aria-hidden="true">›</span>' : ''}</td>
                      ${cells
                        .map((c) => `<td><span class="status-badge status-${esc(c.status || 'guide')}">${esc(c.text)}</span></td>`)
                        .join('')}
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </section>
    `);
  }

  if (Array.isArray(guide.discoveries) && guide.discoveries.length > 0) {
    const rowsHtml = [];
    for (let i = 0; i < guide.discoveries.length; i += 2) {
      const pair = guide.discoveries.slice(i, i + 2);
      const rowIdx = i / 2;
      const openCard = pair.find((c) => c.id === state.openDiscoveryId) || null;
      rowsHtml.push(`
        <div class="discovery-row-group" data-disc-row="${rowIdx}">
          <div class="discovery-pair">
            ${pair
              .map(
                (d) => `
                  <button class="disc-card ${state.openDiscoveryId === d.id ? 'is-active' : ''}" data-disc-id="${esc(d.id)}" data-row-idx="${rowIdx}" aria-expanded="${state.openDiscoveryId === d.id ? 'true' : 'false'}">
                    <div class="disc-media">
                      <img src="${esc(d.photo)}" alt="${esc(d.label)}" loading="lazy" decoding="async">
                      <div class="disc-media-scrim">
                        <div class="disc-stat">${esc(d.stat)}</div>
                        <div class="disc-label">${esc(d.label)}</div>
                      </div>
                    </div>
                  </button>
                `
              )
              .join('')}
          </div>
          <div class="disc-drawer ${openCard ? 'is-open' : ''}" data-drawer-row="${rowIdx}">
            <div class="disc-drawer-inner" data-drawer-inner="${rowIdx}">
              ${openCard ? buildDiscoveryDrawer(openCard) : ''}
            </div>
          </div>
        </div>
      `);
    }
    sections.push(`
      <section class="section">
        <div class="section-head">
          <h3 class="section-title">${esc(guide.discoveriesTitle || '数字で知る旅先')}</h3>
          <span class="section-count">TAP TO OPEN</span>
        </div>
        <div class="discovery-rows">${rowsHtml.join('')}</div>
      </section>
    `);
  }

  if (Array.isArray(guide.tips) && guide.tips.length > 0) {
    const filters = Array.isArray(guide.tipFilters) && guide.tipFilters.length ? guide.tipFilters : null;
    const activeFilter = filters ? (state.tipFilter || filters[0].id) : 'all';
    sections.push(`
      <section class="section">
        <div class="section-head">
          <h3 class="section-title">${esc(guide.tipsTitle || '現地メモ・注意点')}</h3>
        </div>
        ${
          filters
            ? `<div class="tip-filters" role="tablist" aria-label="実用メモフィルタ">${filters
                .map((f) => `<button class="chip-btn ${activeFilter === f.id ? 'is-active' : ''}" role="tab" aria-selected="${activeFilter === f.id ? 'true' : 'false'}" data-tip-filter="${esc(f.id)}">${esc(f.label)}</button>`)
                .join('')}</div>`
            : ''
        }
        <div class="tips-list" id="tips-list-container">
          ${renderTipsItems(guide.tips, activeFilter)}
        </div>
      </section>
    `);
  }

  return `${sections.join('')}${renderFooterCredits()}`;
}

function buildDiscoveryDrawer(card) {
  if (!card) return '';
  return `
    <div class="disc-drawer-box">
      <div class="disc-drawer-title">${esc(card.stat)} — ${esc(card.label)}</div>
      <p class="disc-drawer-text">${esc(card.detail)}</p>
      ${
        card.spotId
          ? `<button class="disc-drawer-link" data-spot-id="${esc(card.spotId)}">スポット詳細・地図を見る →</button>`
          : ''
      }
    </div>
  `;
}

export function bindGuideEvents(trip, state, { openSpotSheet }) {
  const viewer = trip.guide?.viewer;
  const discoveries = trip.guide?.discoveries || [];
  const tips = trip.guide?.tips || [];

  const applyZoom = (scale, x = state.guideZoom.x, y = state.guideZoom.y, { panning = false } = {}) => {
    const wrap = document.getElementById('guide-preview-wrap');
    const img = document.getElementById('guide-preview-img');
    const resetBtn = document.getElementById('guide-zoom-reset');
    if (!wrap || !img) return;
    const s = Math.max(1, Math.min(3.2, Number(scale.toFixed(2))));
    let nx = x, ny = y;
    if (s <= 1.01) { nx = 0; ny = 0; }
    else {
      const maxX = (wrap.clientWidth * (s - 1)) / 2;
      const maxY = (wrap.clientHeight * (s - 1)) / 2;
      nx = Math.max(-maxX, Math.min(maxX, nx));
      ny = Math.max(-maxY, Math.min(maxY, ny));
    }
    state.guideZoom = { scale: s, x: nx, y: ny };
    wrap.classList.toggle('is-zoomed', s > 1.01);
    img.classList.toggle('is-panning', panning);
    img.style.transform = `translate3d(${nx}px, ${ny}px, 0) scale(${s})`;
    if (resetBtn) resetBtn.textContent = `${Math.round(s * 100)}%`;
  };

  if (viewer?.chapters?.length) {
    document.querySelectorAll('[data-guide-ch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ch = viewer.chapters.find((c) => c.id === btn.dataset.guideCh) || viewer.chapters[0];
        state.guideChapterId = ch.id;
        document.querySelectorAll('[data-guide-ch]').forEach((b) => {
          const active = b.dataset.guideCh === ch.id;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        const title = document.getElementById('guide-viewer-title');
        const link = document.getElementById('guide-viewer-open');
        const img = document.getElementById('guide-preview-img');
        if (title) title.textContent = `${ch.label}（${ch.page}）`;
        if (link) link.href = safeHref(ch.viewUrl);
        applyZoom(1, 0, 0);
        if (img) {
          img.style.opacity = '0.35';
          img.onload = () => { img.style.opacity = '1'; };
          img.src = ch.thumbUrl;
          img.alt = `${viewer.title} ${ch.label}`;
        }
      });
    });

    const wrap = document.getElementById('guide-preview-wrap');
    if (wrap) {
      state.guideZoom = { scale: 1, x: 0, y: 0 };
      document.getElementById('guide-zoom-in')?.addEventListener('click', () => applyZoom(state.guideZoom.scale + 0.55));
      document.getElementById('guide-zoom-out')?.addEventListener('click', () => applyZoom(state.guideZoom.scale - 0.55));
      document.getElementById('guide-zoom-reset')?.addEventListener('click', () => applyZoom(1, 0, 0));

      let lastTap = 0, mode = null, startX = 0, startY = 0, baseX = 0, baseY = 0, startDist = 0, baseScale = 1;
      const getDist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

      wrap.addEventListener('touchstart', (e) => {
        if (e.touches.length === 2) {
          mode = 'pinch';
          startDist = getDist(e.touches);
          baseScale = state.guideZoom.scale;
        } else if (e.touches.length === 1) {
          const now = Date.now();
          if (now - lastTap < 280) {
            applyZoom(state.guideZoom.scale > 1.15 ? 1 : 2.15, 0, 0);
            lastTap = 0;
            mode = null;
            return;
          }
          lastTap = now;
          if (state.guideZoom.scale > 1.01) {
            mode = 'pan';
            startX = e.touches[0].clientX;
            startY = e.touches[0].clientY;
            baseX = state.guideZoom.x;
            baseY = state.guideZoom.y;
          }
        }
      }, { passive: true });

      wrap.addEventListener('touchmove', (e) => {
        if (mode === 'pinch' && e.touches.length === 2 && startDist > 0) {
          e.preventDefault();
          applyZoom(baseScale * (getDist(e.touches) / startDist), state.guideZoom.x, state.guideZoom.y, { panning: true });
        } else if (mode === 'pan' && e.touches.length === 1 && state.guideZoom.scale > 1.01) {
          e.preventDefault();
          applyZoom(state.guideZoom.scale, baseX + (e.touches[0].clientX - startX), baseY + (e.touches[0].clientY - startY), { panning: true });
        }
      }, { passive: false });

      wrap.addEventListener('touchend', () => {
        mode = null;
        applyZoom(state.guideZoom.scale, state.guideZoom.x, state.guideZoom.y, { panning: false });
      }, { passive: true });

      wrap.addEventListener('dblclick', () => applyZoom(state.guideZoom.scale > 1.15 ? 1 : 2.15, 0, 0));
    }
  }

  document.querySelectorAll('[data-disc-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cardId = btn.dataset.discId;
      const rowIdx = Number(btn.dataset.rowIdx);
      const nextId = state.openDiscoveryId === cardId ? null : cardId;
      state.openDiscoveryId = nextId;
      document.querySelectorAll('.disc-card').forEach((b) => {
        const active = b.dataset.discId === nextId;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-expanded', active ? 'true' : 'false');
      });
      document.querySelectorAll('.disc-drawer').forEach((drawer) => {
        const inner = drawer.querySelector('.disc-drawer-inner');
        if (nextId && Number(drawer.dataset.drawerRow) === rowIdx) {
          const card = discoveries.find((c) => c.id === nextId);
          if (inner) {
            inner.innerHTML = buildDiscoveryDrawer(card);
            inner.querySelectorAll('[data-spot-id]').forEach((el) => {
              el.addEventListener('click', () => openSpotSheet(el.dataset.spotId));
            });
          }
          requestAnimationFrame(() => drawer.classList.add('is-open'));
        } else {
          drawer.classList.remove('is-open');
        }
      });
    });
  });

  document.querySelectorAll('[data-tip-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tipFilter = btn.dataset.tipFilter;
      document.querySelectorAll('[data-tip-filter]').forEach((b) => {
        const active = b.dataset.tipFilter === state.tipFilter;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      const container = document.getElementById('tips-list-container');
      if (container) container.innerHTML = renderTipsItems(tips, state.tipFilter);
    });
  });
}
