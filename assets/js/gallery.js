/**
 * Picto — Gallery Filtering, Card Rendering, Multi-Collection Picker Modal,
 * Lightbox Controller & Home Exhibition / Multi-Collection Overview.
 */

import {
  MAX_COLLECTIONS,
  MAX_COLLECTION_ITEMS,
  MAX_TITLE_LENGTH,
  createCollection,
  fetchCatalogData,
  getActiveCollection,
  getCollectionsContainingArtwork,
  getCollectionsState,
  getTotalSavedReferencesCount,
  isArtworkInCollection,
  setActiveCollection,
  showToast,
  toggleArtworkInCollection,
} from './storage.js';

/**
 * Pure multi-criteria filter using logical AND across all active filters.
 * @param {Array<Record<string, any>>} artworks
 * @param {{ genre?: string, artist?: string, technique?: string, query?: string }} filters
 * @returns {Array<Record<string, any>>}
 */
export function filterArtworks(artworks, filters = {}) {
  const genre = (filters.genre || '').trim();
  const artist = (filters.artist || '').trim();
  const technique = (filters.technique || '').trim();
  const query = (filters.query || '').trim().toLowerCase();

  return artworks.filter((artwork) => {
    const matchesGenre = !genre || artwork.genre === genre;
    const matchesArtist = !artist || artwork.artist === artist;
    const matchesTechnique = !technique || artwork.technique === technique;

    let matchesQuery = true;
    if (query) {
      const searchable = [
        artwork.title,
        artwork.artist,
        artwork.provider || '',
        artwork.genre,
        artwork.technique,
        artwork.description || '',
        String(artwork.year || ''),
      ]
        .join(' ')
        .toLowerCase();
      matchesQuery = searchable.includes(query);
    }

    return matchesGenre && matchesArtist && matchesTechnique && matchesQuery;
  });
}

/**
 * Extract sorted unique string values for a given field from the catalog.
 * @param {Array<Record<string, any>>} artworks
 * @param {string} key
 * @returns {string[]}
 */
export function getUniqueFieldValues(artworks, key) {
  return [...new Set(artworks.map((item) => item[key]).filter(Boolean))].sort((a, b) =>
    String(a).localeCompare(String(b)),
  );
}

/**
 * Build a mathematically centered inline SVG icon element (no font baseline offset, XSS-safe).
 * @param {'close' | 'prev' | 'next'} kind
 * @param {number} [size=18]
 * @returns {SVGElement | HTMLElement}
 */
function createSvgIcon(kind, size = 18) {
  const ns = 'http://www.w3.org/2000/svg';
  const makeEl = (tag) =>
    typeof document.createElementNS === 'function'
      ? document.createElementNS(ns, tag)
      : document.createElement(tag);

  const svg = makeEl('svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const path = makeEl('path');
  if (kind === 'close') {
    path.setAttribute('d', 'M6 6L18 18M18 6L6 18');
  } else if (kind === 'prev') {
    path.setAttribute('d', 'M15 6L9 12L15 18');
  } else {
    path.setAttribute('d', 'M9 6L15 12L9 18');
  }

  svg.appendChild(path);
  return svg;
}

/**
 * Build the museum-grade fullscreen lightbox DOM once using strict DOM APIs & textContent.
 */
function ensureLightboxDom() {
  let overlay = document.getElementById('picto-lightbox');
  if (overlay) {
    return overlay;
  }

  overlay = document.createElement('div');
  overlay.id = 'picto-lightbox';
  overlay.className = 'picto-lb-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'picto-lb-title');

  // Top chrome bar
  const topbar = document.createElement('div');
  topbar.className = 'picto-lb-topbar';

  const topMeta = document.createElement('div');
  topMeta.className = 'picto-lb-topbar-meta';

  const idChip = document.createElement('span');
  idChip.id = 'picto-lb-id';
  idChip.className = 'picto-lb-id-chip';

  const counter = document.createElement('span');
  counter.id = 'picto-lb-counter';

  topMeta.append(idChip, counter);

  const topActions = document.createElement('div');
  topActions.className = 'picto-lb-topbar-actions';

  const kbdHint = document.createElement('span');
  kbdHint.className = 'picto-lb-kbd-hint';
  kbdHint.textContent = '← / → navigate · Esc close';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.dataset.lbClose = 'true';
  closeBtn.className = 'picto-lb-close';
  closeBtn.setAttribute('aria-label', 'Close fullscreen artwork view');
  closeBtn.appendChild(createSvgIcon('close', 18));

  topActions.append(kbdHint, closeBtn);
  topbar.append(topMeta, topActions);

  // Main body: Image Stage + Exhibition Placard
  const body = document.createElement('div');
  body.className = 'picto-lb-body';

  const stage = document.createElement('div');
  stage.className = 'picto-lb-stage';
  stage.dataset.lbStage = 'true';

  const prevStageBtn = document.createElement('button');
  prevStageBtn.type = 'button';
  prevStageBtn.dataset.lbPrev = 'true';
  prevStageBtn.className = 'picto-lb-nav picto-lb-nav-prev';
  prevStageBtn.setAttribute('aria-label', 'Previous artwork');
  prevStageBtn.appendChild(createSvgIcon('prev', 20));

  const img = document.createElement('img');
  img.id = 'picto-lb-image';
  img.className = 'picto-lb-image';
  img.alt = '';
  img.decoding = 'async';

  const nextStageBtn = document.createElement('button');
  nextStageBtn.type = 'button';
  nextStageBtn.dataset.lbNext = 'true';
  nextStageBtn.className = 'picto-lb-nav picto-lb-nav-next';
  nextStageBtn.setAttribute('aria-label', 'Next artwork');
  nextStageBtn.appendChild(createSvgIcon('next', 20));

  stage.append(prevStageBtn, img, nextStageBtn);

  // Exhibition Placard Sidebar
  const placard = document.createElement('aside');
  placard.className = 'picto-lb-placard';
  placard.setAttribute('aria-label', 'Artwork details');

  const tagsRow = document.createElement('div');
  tagsRow.className = 'picto-lb-tags';

  const genreBadge = document.createElement('span');
  genreBadge.id = 'picto-lb-genre';
  genreBadge.className = 'picto-lb-tag-genre';

  const styleBadge = document.createElement('span');
  styleBadge.id = 'picto-lb-style';
  styleBadge.className = 'picto-lb-tag-style';

  tagsRow.append(genreBadge, styleBadge);

  const title = document.createElement('h2');
  title.id = 'picto-lb-title';
  title.className = 'picto-lb-title';

  const desc = document.createElement('p');
  desc.id = 'picto-lb-desc';
  desc.className = 'picto-lb-desc';

  const specs = document.createElement('dl');
  specs.className = 'picto-lb-specs';

  const makeSpecRow = (labelText, valueId) => {
    const row = document.createElement('div');
    row.className = 'picto-lb-spec-row';
    row.dataset.specRow = valueId;

    const dt = document.createElement('dt');
    dt.className = 'picto-lb-spec-label';
    dt.textContent = labelText;

    const dd = document.createElement('dd');
    dd.id = valueId;
    dd.className = 'picto-lb-spec-value';

    row.append(dt, dd);
    return row;
  };

  specs.append(
    makeSpecRow('AI Model', 'picto-lb-model'),
    makeSpecRow('Provider', 'picto-lb-provider'),
    makeSpecRow('Year', 'picto-lb-year'),
    makeSpecRow('Resolution', 'picto-lb-resolution'),
  );

  // Save & Multi-Collection controls inside fullscreen
  const actions = document.createElement('div');
  actions.className = 'picto-lb-actions';

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.id = 'picto-lb-save';
  saveBtn.className = 'picto-lb-btn-primary';

  const listsBtn = document.createElement('button');
  listsBtn.type = 'button';
  listsBtn.id = 'picto-lb-lists';
  listsBtn.className = 'picto-lb-btn-secondary';

  actions.append(saveBtn, listsBtn);

  // Bottom Prev/Next step bar inside placard
  const footerNav = document.createElement('div');
  footerNav.className = 'picto-lb-footer-nav';

  const prevFooterBtn = document.createElement('button');
  prevFooterBtn.type = 'button';
  prevFooterBtn.dataset.lbPrev = 'true';
  prevFooterBtn.className = 'picto-lb-step-btn';
  prevFooterBtn.textContent = '← Previous';

  const nextFooterBtn = document.createElement('button');
  nextFooterBtn.type = 'button';
  nextFooterBtn.dataset.lbNext = 'true';
  nextFooterBtn.className = 'picto-lb-step-btn';
  nextFooterBtn.textContent = 'Next →';

  footerNav.append(prevFooterBtn, nextFooterBtn);

  placard.append(tagsRow, title, desc, specs, actions, footerNav);
  body.append(stage, placard);
  overlay.append(topbar, body);
  document.body.appendChild(overlay);

  return overlay;
}

/**
 * Purpose-built museum-grade fullscreen artwork lightbox controller.
 * Displays the clicked artwork immediately on first click with readable structured metadata,
 * live collection controls, keyboard navigation, and touch swipe support.
 */
export class ArtworkLightboxController {
  /**
   * @param {SaveToCollectionsModal | null} [saveModal=null]
   */
  constructor(saveModal = null) {
    this.artworks = [];
    this.currentIndex = 0;
    this.isOpen = false;
    this.lastTrigger = null;
    this.saveModal = saveModal;
    this.touchStartX = null;
    this.boundKeyHandler = (event) => this.handleKeydown(event);
    this.boundCollectionSync = () => {
      if (this.isOpen) {
        this.syncCollectionControls();
      }
    };
  }

  /**
   * Bind the list of currently rendered artworks to the lightbox.
   * @param {Array<Record<string, any>>} artworks
   */
  setArtworks(artworks) {
    this.artworks = Array.isArray(artworks) ? artworks : [];
    if (this.isOpen) {
      if (this.artworks.length === 0) {
        this.close();
      } else {
        this.currentIndex = Math.min(this.currentIndex, this.artworks.length - 1);
        const overlay = document.getElementById('picto-lightbox');
        if (overlay) {
          this.renderSlide(overlay, this.currentIndex);
        }
      }
    }
  }

  /**
   * Open the fullscreen artwork viewer immediately at the specified index.
   * @param {number} index
   * @param {HTMLElement | null} [triggerEl]
   */
  openAt(index, triggerEl = null) {
    if (index < 0 || index >= this.artworks.length) {
      return;
    }

    this.currentIndex = index;
    this.lastTrigger = triggerEl;
    const overlay = ensureLightboxDom();

    if (!overlay.dataset.bound) {
      overlay.dataset.bound = 'true';

      overlay.querySelector('[data-lb-close]')?.addEventListener('click', () => {
        this.close();
      });

      overlay.querySelector('[data-lb-stage]')?.addEventListener('click', (event) => {
        if (event.target === event.currentTarget) {
          this.close();
        }
      });

      overlay.querySelectorAll('[data-lb-prev]').forEach((btn) => {
        btn.addEventListener('click', () => this.step(-1));
      });

      overlay.querySelectorAll('[data-lb-next]').forEach((btn) => {
        btn.addEventListener('click', () => this.step(1));
      });

      overlay.querySelector('#picto-lb-save')?.addEventListener('click', () => {
        const art = this.artworks[this.currentIndex];
        if (!art) return;
        const target = getActiveCollection();
        const result = toggleArtworkInCollection(art.id, target.id);
        if (result.status === 'added' && result.collection) {
          showToast(`Added "${art.title}" to "${result.collection.title}".`, 'success');
        } else if (result.status === 'removed' && result.collection) {
          showToast(`Removed "${art.title}" from "${result.collection.title}".`, 'info');
        } else if (result.status === 'limit' && result.collection) {
          showToast(
            `"${result.collection.title}" reached the ${MAX_COLLECTION_ITEMS}-artwork limit.`,
            'error',
          );
        }
      });

      overlay.querySelector('#picto-lb-lists')?.addEventListener('click', (event) => {
        const art = this.artworks[this.currentIndex];
        if (!art) return;
        if (!this.saveModal) {
          this.saveModal = new SaveToCollectionsModal();
        }
        this.saveModal.open(art, /** @type {HTMLElement | null} */ (event.currentTarget));
      });

      // Touch swipe navigation on image stage
      const stageEl = overlay.querySelector('[data-lb-stage]');
      stageEl?.addEventListener(
        'touchstart',
        (event) => {
          const touch = /** @type {TouchEvent} */ (event).changedTouches?.[0];
          this.touchStartX = touch ? touch.clientX : null;
        },
        { passive: true },
      );
      stageEl?.addEventListener(
        'touchend',
        (event) => {
          if (this.touchStartX === null) return;
          const touch = /** @type {TouchEvent} */ (event).changedTouches?.[0];
          if (touch) {
            const deltaX = touch.clientX - this.touchStartX;
            if (Math.abs(deltaX) > 48) {
              this.step(deltaX < 0 ? 1 : -1);
            }
          }
          this.touchStartX = null;
        },
        { passive: true },
      );
    }

    this.renderSlide(overlay, index);
    this.isOpen = true;
    overlay.classList.add('is-open');
    document.body.style.overflow = 'hidden';

    document.addEventListener('keydown', this.boundKeyHandler);
    window.addEventListener('picto:collections-changed', this.boundCollectionSync);
    /** @type {HTMLElement | null} */ (overlay.querySelector('[data-lb-close]'))?.focus();
  }

  renderSlide(overlay, index) {
    const art = this.artworks[index];
    if (!art) {
      return;
    }

    const img = /** @type {HTMLImageElement | null} */ (overlay.querySelector('#picto-lb-image'));
    const idChip = overlay.querySelector('#picto-lb-id');
    const counter = overlay.querySelector('#picto-lb-counter');
    const genreBadge = overlay.querySelector('#picto-lb-genre');
    const styleBadge = overlay.querySelector('#picto-lb-style');
    const title = overlay.querySelector('#picto-lb-title');
    const desc = overlay.querySelector('#picto-lb-desc');
    const modelEl = overlay.querySelector('#picto-lb-model');
    const providerEl = overlay.querySelector('#picto-lb-provider');
    const providerRow = overlay.querySelector('[data-spec-row="picto-lb-provider"]');
    const yearEl = overlay.querySelector('#picto-lb-year');
    const resolutionEl = overlay.querySelector('#picto-lb-resolution');

    if (img) {
      img.src = art.image;
      img.alt = `${art.title} generated by ${art.artist} — ${art.technique}, ${art.genre}`;
      if (art.width) img.width = Number(art.width);
      if (art.height) img.height = Number(art.height);
    }

    if (idChip) {
      idChip.textContent = art.id;
    }
    if (counter) {
      counter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(
        this.artworks.length,
      ).padStart(2, '0')}`;
    }
    if (genreBadge) {
      genreBadge.textContent = art.genre;
    }
    if (styleBadge) {
      styleBadge.textContent = art.technique;
    }
    if (title) {
      title.textContent = art.title;
    }
    if (desc) {
      desc.textContent = art.description || '';
    }
    if (modelEl) {
      modelEl.textContent = art.artist;
    }
    if (providerEl && providerRow) {
      if (art.provider) {
        providerEl.textContent = art.provider;
        providerRow.classList.remove('hidden');
      } else {
        providerRow.classList.add('hidden');
      }
    }
    if (yearEl) {
      yearEl.textContent = art.year ? String(art.year) : '2026';
    }
    if (resolutionEl) {
      resolutionEl.textContent =
        art.width && art.height ? `${art.width} × ${art.height} px` : '3:2 WebP';
    }

    const canNavigate = this.artworks.length > 1;
    overlay.querySelectorAll('[data-lb-prev], [data-lb-next]').forEach((btn) => {
      /** @type {HTMLButtonElement} */ (btn).disabled = !canNavigate;
    });

    this.syncCollectionControls();
    this.preloadAdjacent(index);
  }

  syncCollectionControls() {
    const overlay = document.getElementById('picto-lightbox');
    const art = this.artworks[this.currentIndex];
    if (!overlay || !art) {
      return;
    }

    const saveBtn = /** @type {HTMLButtonElement | null} */ (
      overlay.querySelector('#picto-lb-save')
    );
    const listsBtn = /** @type {HTMLButtonElement | null} */ (
      overlay.querySelector('#picto-lb-lists')
    );

    const activeCol = getActiveCollection();
    const inActive = isArtworkInCollection(art.id, activeCol.id);
    const totalLists = getCollectionsContainingArtwork(art.id).length;

    if (saveBtn) {
      saveBtn.classList.toggle('is-saved', inActive);
      saveBtn.setAttribute('aria-pressed', String(inActive));
      saveBtn.textContent = inActive
        ? `✓ In "${activeCol.title}"`
        : `+ Save to "${activeCol.title}"`;
    }

    if (listsBtn) {
      listsBtn.textContent =
        totalLists === 0
          ? 'Lists ▾'
          : totalLists === 1
            ? '1 list ▾'
            : `${totalLists} lists ▾`;
      listsBtn.setAttribute(
        'aria-label',
        `Assign ${art.title} to collections (currently in ${totalLists})`,
      );
    }
  }

  preloadAdjacent(index) {
    if (this.artworks.length <= 1 || typeof Image === 'undefined') {
      return;
    }
    const prevArt = this.artworks[(index - 1 + this.artworks.length) % this.artworks.length];
    const nextArt = this.artworks[(index + 1) % this.artworks.length];
    if (prevArt?.image) {
      const prePrev = new Image();
      prePrev.src = prevArt.image;
    }
    if (nextArt?.image) {
      const preNext = new Image();
      preNext.src = nextArt.image;
    }
  }

  step(delta) {
    if (this.artworks.length <= 1) {
      return;
    }
    const overlay = document.getElementById('picto-lightbox');
    if (!overlay) {
      return;
    }
    this.currentIndex = (this.currentIndex + delta + this.artworks.length) % this.artworks.length;
    this.renderSlide(overlay, this.currentIndex);
  }

  close() {
    const overlay = document.getElementById('picto-lightbox');
    if (!overlay) {
      return;
    }
    this.isOpen = false;
    overlay.classList.remove('is-open');
    document.body.style.overflow = '';
    document.removeEventListener('keydown', this.boundKeyHandler);
    window.removeEventListener('picto:collections-changed', this.boundCollectionSync);
    if (this.lastTrigger && this.lastTrigger.isConnected) {
      this.lastTrigger.focus();
    }
  }

  handleKeydown(event) {
    // If SaveToCollectionsModal is open on top of the lightbox, let it handle Escape first
    const saveModalEl = document.getElementById('picto-save-modal');
    if (saveModalEl && !saveModalEl.classList.contains('hidden')) {
      return;
    }

    if (event.key === 'Escape') {
      this.close();
    } else if (event.key === 'ArrowLeft') {
      this.step(-1);
    } else if (event.key === 'ArrowRight') {
      this.step(1);
    }
  }
}

/**
 * Shared accessible "Save to Collections" checklist modal.
 * Allows toggling an artwork across any number of collections or creating a new collection on the spot.
 */
export class SaveToCollectionsModal {
  constructor() {
    this.currentArtwork = null;
    this.lastTrigger = null;
    this.modal = null;
    this.boundKeydown = (event) => {
      if (event.key === 'Escape') {
        this.close();
      }
    };
  }

  ensureDom() {
    let existing = document.getElementById('picto-save-modal');
    if (existing) {
      this.modal = existing;
      return existing;
    }

    const backdrop = document.createElement('div');
    backdrop.id = 'picto-save-modal';
    backdrop.className =
      'picto-modal-backdrop fixed inset-0 z-[60] hidden items-center justify-center p-4';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'picto-save-modal-title');

    const panel = document.createElement('div');
    panel.className =
      'w-full max-w-md overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl dark:border-stone-800 dark:bg-stone-900';

    // Header
    const header = document.createElement('div');
    header.className =
      'flex items-start justify-between gap-3 border-b border-stone-200 p-5 dark:border-stone-800';

    const artSummary = document.createElement('div');
    artSummary.className = 'flex items-center gap-3 min-w-0';

    const thumb = document.createElement('img');
    thumb.id = 'picto-save-modal-thumb';
    thumb.width = 72;
    thumb.height = 48;
    thumb.alt = '';
    thumb.className =
      'h-12 w-[4.5rem] shrink-0 rounded-lg border border-stone-200 object-cover dark:border-stone-700';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'min-w-0';

    const eyebrow = document.createElement('p');
    eyebrow.className =
      'font-mono-meta text-[10px] uppercase tracking-widest text-accent-600 dark:text-accent-400';
    eyebrow.textContent = 'Assign to Collections';

    const title = document.createElement('h3');
    title.id = 'picto-save-modal-title';
    title.className = 'font-display truncate text-lg font-medium text-stone-900 dark:text-stone-50';

    const sub = document.createElement('p');
    sub.id = 'picto-save-modal-meta';
    sub.className = 'truncate text-xs text-stone-500 dark:text-stone-400';

    titleWrap.append(eyebrow, title, sub);
    artSummary.append(thumb, titleWrap);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.dataset.saveModalClose = 'true';
    closeBtn.className =
      'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-stone-500 transition hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100';
    closeBtn.setAttribute('aria-label', 'Close collections dialog');
    closeBtn.appendChild(createSvgIcon('close', 16));

    header.append(artSummary, closeBtn);

    // Checklist body
    const body = document.createElement('div');
    body.className = 'max-h-72 overflow-y-auto p-5';

    const list = document.createElement('div');
    list.id = 'picto-save-modal-list';
    list.className = 'space-y-2';
    body.appendChild(list);

    // Inline create form
    const footer = document.createElement('div');
    footer.className =
      'border-t border-stone-200 bg-[#F7F5F0]/70 p-5 dark:border-stone-800 dark:bg-stone-950/60';

    const form = document.createElement('form');
    form.id = 'picto-save-modal-create-form';
    form.noValidate = true;

    const formLabel = document.createElement('label');
    formLabel.htmlFor = 'picto-save-modal-new-input';
    formLabel.className =
      'block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400';
    formLabel.textContent = 'Create a new collection & add';

    const inputRow = document.createElement('div');
    inputRow.className = 'mt-2 flex gap-2';

    const input = document.createElement('input');
    input.id = 'picto-save-modal-new-input';
    input.type = 'text';
    input.maxLength = MAX_TITLE_LENGTH;
    input.placeholder = 'Collection name…';
    input.autocomplete = 'off';
    input.className =
      'flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 transition focus:border-accent-500 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:placeholder:text-stone-500';

    const createBtn = document.createElement('button');
    createBtn.type = 'submit';
    createBtn.className =
      'shrink-0 rounded-xl bg-accent-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-accent-700 dark:bg-accent-500 dark:hover:bg-accent-400';
    createBtn.textContent = '+ Create';

    inputRow.append(input, createBtn);

    const errText = document.createElement('p');
    errText.id = 'picto-save-modal-error';
    errText.setAttribute('role', 'alert');
    errText.className = 'mt-1.5 hidden text-xs font-medium text-red-600 dark:text-red-400';

    form.append(formLabel, inputRow, errText);

    const bottomRow = document.createElement('div');
    bottomRow.className = 'mt-4 flex items-center justify-between gap-2';

    const manageLink = document.createElement('a');
    manageLink.href = 'collections.html';
    manageLink.className =
      'text-xs font-semibold text-accent-600 transition hover:text-accent-700 dark:text-accent-400 dark:hover:text-accent-300';
    manageLink.textContent = 'Open Collections Studio →';

    const doneBtn = document.createElement('button');
    doneBtn.type = 'button';
    doneBtn.dataset.saveModalDone = 'true';
    doneBtn.className =
      'rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-700 dark:bg-stone-100 dark:text-stone-950 dark:hover:bg-stone-300';
    doneBtn.textContent = 'Done';

    bottomRow.append(manageLink, doneBtn);
    footer.append(form, bottomRow);

    panel.append(header, body, footer);
    backdrop.appendChild(panel);
    document.body.appendChild(backdrop);

    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) {
        this.close();
      }
    });
    closeBtn.addEventListener('click', () => this.close());
    doneBtn.addEventListener('click', () => this.close());

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!this.currentArtwork) {
        return;
      }
      const res = createCollection(input.value, [this.currentArtwork.id]);
      if (res.status === 'empty_title') {
        errText.textContent = 'Please enter a name for the new collection.';
        errText.classList.remove('hidden');
        input.focus();
        return;
      }
      if (res.status === 'duplicate') {
        errText.textContent = 'A collection with that name already exists.';
        errText.classList.remove('hidden');
        input.focus();
        return;
      }
      if (res.status === 'limit') {
        errText.textContent = `Maximum of ${MAX_COLLECTIONS} collections reached.`;
        errText.classList.remove('hidden');
        return;
      }
      if (res.status === 'created' && res.collection) {
        input.value = '';
        errText.textContent = '';
        errText.classList.add('hidden');
        showToast(
          `Created "${res.collection.title}" and added "${this.currentArtwork.title}".`,
          'success',
        );
        this.renderChecklist();
      } else {
        errText.textContent = 'Unable to save new collection to browser storage.';
        errText.classList.remove('hidden');
      }
    });

    input.addEventListener('input', () => {
      errText.textContent = '';
      errText.classList.add('hidden');
    });

    this.modal = backdrop;
    return backdrop;
  }

  open(artwork, triggerEl = null) {
    this.currentArtwork = artwork;
    this.lastTrigger = triggerEl;
    const modal = this.ensureDom();

    const thumb = /** @type {HTMLImageElement | null} */ (
      modal.querySelector('#picto-save-modal-thumb')
    );
    const title = modal.querySelector('#picto-save-modal-title');
    const meta = modal.querySelector('#picto-save-modal-meta');
    const errText = modal.querySelector('#picto-save-modal-error');
    const newInput = /** @type {HTMLInputElement | null} */ (
      modal.querySelector('#picto-save-modal-new-input')
    );

    if (thumb) {
      thumb.src = artwork.image;
      thumb.alt = artwork.title;
    }
    if (title) {
      title.textContent = artwork.title;
    }
    if (meta) {
      meta.textContent = `Model: ${artwork.artist} · ${artwork.technique}`;
    }
    if (errText) {
      errText.textContent = '';
      errText.classList.add('hidden');
    }
    if (newInput) {
      newInput.value = '';
    }

    this.renderChecklist();
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', this.boundKeydown);

    /** @type {HTMLElement | null} */ (modal.querySelector('[data-save-modal-close]'))?.focus();
  }

  renderChecklist() {
    if (!this.modal || !this.currentArtwork) {
      return;
    }
    const list = this.modal.querySelector('#picto-save-modal-list');
    if (!list) {
      return;
    }
    const state = getCollectionsState();
    const artwork = this.currentArtwork;
    list.replaceChildren();

    state.collections.forEach((col) => {
      const checked = col.items.includes(artwork.id);
      const isFull = !checked && col.items.length >= MAX_COLLECTION_ITEMS;
      const isActive = col.id === state.activeCollectionId;

      const label = document.createElement('label');
      label.className = checked
        ? 'flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-sage-600/35 bg-sage-50/70 px-3.5 py-2.5 transition dark:border-sage-500/40 dark:bg-sage-950/40'
        : 'flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 transition hover:border-stone-300 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-stone-700';

      const left = document.createElement('div');
      left.className = 'flex items-center gap-3 min-w-0';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = checked;
      checkbox.disabled = isFull;
      checkbox.className =
        'h-4 w-4 rounded border-stone-300 accent-[#2E665A] dark:border-stone-600';
      checkbox.setAttribute(
        'aria-label',
        `${checked ? 'Remove from' : 'Add to'} ${col.title}`,
      );

      checkbox.addEventListener('change', () => {
        const result = toggleArtworkInCollection(artwork.id, col.id);
        if (result.status === 'added') {
          showToast(`Added "${artwork.title}" to "${col.title}".`, 'success');
        } else if (result.status === 'removed') {
          showToast(`Removed "${artwork.title}" from "${col.title}".`, 'info');
        } else if (result.status === 'limit') {
          checkbox.checked = false;
          showToast(
            `"${col.title}" reached the ${MAX_COLLECTION_ITEMS}-artwork limit.`,
            'error',
          );
        } else {
          checkbox.checked = checked;
          showToast('Unable to update collection in browser storage.', 'error');
        }
        this.renderChecklist();
      });

      const nameWrap = document.createElement('div');
      nameWrap.className = 'flex items-center gap-2 min-w-0';

      const nameText = document.createElement('span');
      nameText.className = 'truncate text-sm font-medium text-stone-900 dark:text-stone-100';
      nameText.textContent = col.title;
      nameWrap.appendChild(nameText);

      if (isActive) {
        const activeTag = document.createElement('span');
        activeTag.className =
          'shrink-0 rounded-full bg-accent-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent-700 dark:bg-accent-950/60 dark:text-accent-300';
        activeTag.textContent = 'Active';
        nameWrap.appendChild(activeTag);
      }

      left.append(checkbox, nameWrap);

      const countSpan = document.createElement('span');
      countSpan.className = isFull
        ? 'font-mono-meta shrink-0 text-xs font-medium text-red-600 dark:text-red-400'
        : 'font-mono-meta shrink-0 text-xs text-stone-500 dark:text-stone-400';
      countSpan.textContent = `${col.items.length} / ${MAX_COLLECTION_ITEMS}`;

      label.append(left, countSpan);
      list.appendChild(label);
    });
  }

  close() {
    if (!this.modal) {
      return;
    }
    this.modal.classList.add('hidden');
    this.modal.classList.remove('flex');
    const lightboxOpen = document.getElementById('picto-lightbox')?.classList.contains('is-open');
    if (!lightboxOpen) {
      document.body.style.overflow = '';
    }
    document.removeEventListener('keydown', this.boundKeydown);
    this.currentArtwork = null;
    if (this.lastTrigger && this.lastTrigger.isConnected) {
      this.lastTrigger.focus();
    }
  }
}

/**
 * Helper to create a clean error panel with a Retry button using textContent exclusively.
 * @param {string} message
 * @param {() => void} onRetry
 * @returns {HTMLElement}
 */
export function buildErrorBanner(message, onRetry) {
  const wrapper = document.createElement('div');
  wrapper.className =
    'col-span-full rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm dark:border-red-900/50 dark:bg-stone-900';
  wrapper.setAttribute('role', 'alert');

  const heading = document.createElement('h3');
  heading.className = 'font-display text-xl font-medium text-stone-900 dark:text-stone-100';
  heading.textContent = 'Unable to load artworks';

  const body = document.createElement('p');
  body.className = 'mx-auto mt-2 max-w-md text-sm text-stone-600 dark:text-stone-400';
  body.textContent = message;

  const retryBtn = document.createElement('button');
  retryBtn.type = 'button';
  retryBtn.className =
    'mt-5 inline-flex items-center justify-center rounded-xl bg-accent-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-700 dark:bg-accent-500 dark:hover:bg-accent-400';
  retryBtn.textContent = 'Retry Loading';
  retryBtn.addEventListener('click', onRetry);

  wrapper.append(heading, body, retryBtn);
  return wrapper;
}

/**
 * Style the quick-save toggle button for the currently active collection.
 * @param {HTMLButtonElement} button
 * @param {boolean} savedInActive
 * @param {string} artworkTitle
 * @param {string} activeCollectionTitle
 */
function styleQuickSaveButton(button, savedInActive, artworkTitle, activeCollectionTitle) {
  button.setAttribute('aria-pressed', String(savedInActive));
  button.setAttribute(
    'aria-label',
    savedInActive
      ? `Remove ${artworkTitle} from ${activeCollectionTitle}`
      : `Add ${artworkTitle} to ${activeCollectionTitle}`,
  );
  button.setAttribute(
    'title',
    savedInActive
      ? `Remove from "${activeCollectionTitle}"`
      : `Save to "${activeCollectionTitle}"`,
  );

  if (savedInActive) {
    button.className =
      'inline-flex items-center justify-center gap-1 rounded-xl border border-sage-600/35 bg-sage-50 px-3 py-2 text-xs font-semibold text-sage-700 transition hover:bg-sage-100 dark:border-sage-500/40 dark:bg-sage-950/60 dark:text-sage-300 dark:hover:bg-sage-900/60';
    button.textContent = '✓ Saved';
  } else {
    button.className =
      'inline-flex items-center justify-center gap-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800 transition hover:border-accent-500 hover:text-accent-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100 dark:hover:border-accent-400 dark:hover:text-accent-300';
    button.textContent = '+ Save';
  }
}

/**
 * Style the multi-collection picker button on an artwork card showing how many collections include it.
 * @param {HTMLButtonElement} button
 * @param {number} membershipCount
 * @param {string} artworkTitle
 */
function styleListsPickerButton(button, membershipCount, artworkTitle) {
  button.setAttribute(
    'aria-label',
    `Choose collections for ${artworkTitle} (currently in ${membershipCount})`,
  );

  if (membershipCount > 0) {
    button.className =
      'inline-flex items-center justify-center gap-1 rounded-xl border border-accent-500/35 bg-accent-50 px-2.5 py-2 text-xs font-semibold text-accent-700 transition hover:bg-accent-100 dark:border-accent-400/35 dark:bg-accent-950/50 dark:text-accent-300 dark:hover:bg-accent-900/50';
    button.textContent = membershipCount === 1 ? '1 list ▾' : `${membershipCount} lists ▾`;
  } else {
    button.className =
      'inline-flex items-center justify-center gap-1 rounded-xl border border-stone-200 bg-[#F7F5F0] px-2.5 py-2 text-xs font-medium text-stone-600 transition hover:border-stone-400 hover:text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-400 dark:hover:border-stone-500 dark:hover:text-stone-200';
    button.textContent = 'Lists ▾';
  }
}

/**
 * Build an accessible artwork card element strictly with DOM APIs and textContent.
 * @param {Record<string, any>} artwork
 * @param {number} index
 * @param {ArtworkLightboxController} lightbox
 * @param {SaveToCollectionsModal} saveModal
 * @returns {HTMLElement}
 */
function buildArtworkCard(artwork, index, lightbox, saveModal) {
  const article = document.createElement('article');
  article.className =
    'artwork-card group flex flex-col overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-sm transition hover:border-stone-300 hover:shadow-md dark:border-stone-800 dark:bg-stone-900 dark:hover:border-stone-700';
  article.dataset.artworkId = artwork.id;

  // Image trigger button for enlarged view
  const mediaButton = document.createElement('button');
  mediaButton.type = 'button';
  mediaButton.className =
    'relative block aspect-[3/2] w-full overflow-hidden bg-stone-200 text-left dark:bg-stone-800';
  mediaButton.setAttribute(
    'aria-label',
    `Enlarge AI artwork: ${artwork.title} generated by ${artwork.artist}`,
  );
  mediaButton.addEventListener('click', () => {
    lightbox.openAt(index, mediaButton);
  });

  const img = document.createElement('img');
  img.src = artwork.image;
  img.alt = `${artwork.title} generated by ${artwork.artist} — ${artwork.technique}, ${artwork.genre}`;
  img.width = Number(artwork.width) || 1200;
  img.height = Number(artwork.height) || 800;
  img.loading = index < 3 ? 'eager' : 'lazy';
  img.decoding = 'async';
  img.className = 'artwork-card-image h-full w-full object-cover';

  const zoomHint = document.createElement('span');
  zoomHint.className =
    'pointer-events-none absolute bottom-3 right-3 rounded-full bg-stone-950/75 px-3 py-1 text-xs font-medium text-white opacity-0 backdrop-blur-sm transition group-hover:opacity-100 group-focus-within:opacity-100';
  zoomHint.textContent = 'View Fullscreen';

  const idBadge = document.createElement('span');
  idBadge.className =
    'font-mono-meta pointer-events-none absolute left-3 top-3 rounded-full bg-stone-950/70 px-2.5 py-0.5 text-[11px] uppercase tracking-wider text-stone-100 backdrop-blur-sm';
  idBadge.textContent = artwork.id;

  mediaButton.append(img, idBadge, zoomHint);

  // Card content
  const content = document.createElement('div');
  content.className = 'flex flex-1 flex-col p-5';

  const tagsRow = document.createElement('div');
  tagsRow.className = 'flex flex-wrap items-center gap-1.5 text-[11px] font-medium';

  const genreTag = document.createElement('span');
  genreTag.className =
    'rounded-full bg-accent-50 px-2.5 py-0.5 text-accent-700 dark:bg-accent-950/60 dark:text-accent-300';
  genreTag.textContent = artwork.genre;

  const techTag = document.createElement('span');
  techTag.className =
    'rounded-full bg-stone-100 px-2.5 py-0.5 text-stone-700 dark:bg-stone-800 dark:text-stone-300';
  techTag.textContent = artwork.technique;

  tagsRow.append(genreTag, techTag);

  const titleEl = document.createElement('h3');
  titleEl.className =
    'font-display mt-3 text-xl font-medium leading-snug text-stone-900 dark:text-stone-50';
  titleEl.textContent = artwork.title;

  const artistRow = document.createElement('p');
  artistRow.className = 'mt-1 text-sm font-medium text-stone-600 dark:text-stone-400';
  artistRow.textContent = artwork.year
    ? `Model: ${artwork.artist} · ${artwork.year}`
    : `Model: ${artwork.artist}`;

  const descEl = document.createElement('p');
  descEl.className =
    'mt-2.5 flex-1 text-sm leading-relaxed text-stone-600 dark:text-stone-400';
  descEl.textContent = artwork.description || '';

  const actionsRow = document.createElement('div');
  actionsRow.className =
    'mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-4 dark:border-stone-800';

  const viewBtn = document.createElement('button');
  viewBtn.type = 'button';
  viewBtn.className =
    'inline-flex items-center gap-1 text-xs font-semibold text-stone-700 transition hover:text-accent-600 dark:text-stone-300 dark:hover:text-accent-400';
  viewBtn.textContent = 'Enlarge ↗';
  viewBtn.addEventListener('click', () => {
    lightbox.openAt(index, viewBtn);
  });

  const collectionBtns = document.createElement('div');
  collectionBtns.className = 'flex items-center gap-1.5';

  const activeCol = getActiveCollection();
  const membershipCount = getCollectionsContainingArtwork(artwork.id).length;

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.dataset.collectionToggleId = artwork.id;
  styleQuickSaveButton(
    saveBtn,
    isArtworkInCollection(artwork.id, activeCol.id),
    artwork.title,
    activeCol.title,
  );

  saveBtn.addEventListener('click', () => {
    const target = getActiveCollection();
    const result = toggleArtworkInCollection(artwork.id, target.id);
    if (result.status === 'added' && result.collection) {
      showToast(`Added "${artwork.title}" to "${result.collection.title}".`, 'success');
    } else if (result.status === 'removed' && result.collection) {
      showToast(`Removed "${artwork.title}" from "${result.collection.title}".`, 'info');
    } else if (result.status === 'limit' && result.collection) {
      showToast(
        `"${result.collection.title}" reached the ${MAX_COLLECTION_ITEMS}-artwork limit. Switch collections or create a new one.`,
        'error',
      );
    } else {
      showToast('Could not update your collection in browser storage.', 'error');
    }
  });

  const listsBtn = document.createElement('button');
  listsBtn.type = 'button';
  listsBtn.dataset.collectionPickerId = artwork.id;
  styleListsPickerButton(listsBtn, membershipCount, artwork.title);
  listsBtn.addEventListener('click', () => {
    saveModal.open(artwork, listsBtn);
  });

  collectionBtns.append(saveBtn, listsBtn);
  actionsRow.append(viewBtn, collectionBtns);
  content.append(tagsRow, titleEl, artistRow, descEl, actionsRow);
  article.append(mediaButton, content);

  return article;
}

/**
 * Populate a <select> dropdown with an "All ..." default option plus sorted unique values.
 * @param {HTMLSelectElement | null} select
 * @param {string[]} values
 * @param {string} defaultLabel
 * @param {string} initialValue
 */
function populateSelect(select, values, defaultLabel, initialValue = '') {
  if (!select) {
    return;
  }
  select.replaceChildren();

  const defaultOpt = document.createElement('option');
  defaultOpt.value = '';
  defaultOpt.textContent = defaultLabel;
  select.appendChild(defaultOpt);

  values.forEach((value) => {
    const opt = document.createElement('option');
    opt.value = value;
    opt.textContent = value;
    select.appendChild(opt);
  });

  if (initialValue && values.includes(initialValue)) {
    select.value = initialValue;
  } else {
    select.value = '';
  }
}

/**
 * Initialize the interactive gallery page (gallery.html).
 */
async function initGalleryPage() {
  const grid = document.getElementById('gallery-grid');
  if (!grid) {
    return;
  }

  const genreSelect = /** @type {HTMLSelectElement | null} */ (document.getElementById('filter-genre'));
  const artistSelect = /** @type {HTMLSelectElement | null} */ (document.getElementById('filter-artist'));
  const techniqueSelect = /** @type {HTMLSelectElement | null} */ (
    document.getElementById('filter-technique')
  );
  const searchInput = /** @type {HTMLInputElement | null} */ (document.getElementById('filter-search'));
  const resetBtn = document.getElementById('filter-reset');
  const resultsSummary = document.getElementById('gallery-results-count');
  const activeFiltersContainer = document.getElementById('active-filter-chips');

  const targetCollectionSelect = /** @type {HTMLSelectElement | null} */ (
    document.getElementById('gallery-active-collection')
  );
  const newColToggleBtn = document.getElementById('gallery-new-collection-toggle');
  const newColForm = /** @type {HTMLFormElement | null} */ (
    document.getElementById('gallery-new-collection-form')
  );
  const newColInput = /** @type {HTMLInputElement | null} */ (
    document.getElementById('gallery-new-collection-input')
  );
  const newColCancel = document.getElementById('gallery-new-collection-cancel');
  const newColError = document.getElementById('gallery-new-collection-error');

  const saveModal = new SaveToCollectionsModal();
  const lightbox = new ArtworkLightboxController(saveModal);
  let allArtworks = [];

  const syncTargetCollectionSelect = () => {
    if (!targetCollectionSelect) {
      return;
    }
    const state = getCollectionsState();
    targetCollectionSelect.replaceChildren();
    state.collections.forEach((col) => {
      const opt = document.createElement('option');
      opt.value = col.id;
      opt.textContent = `${col.title} (${col.items.length}/${MAX_COLLECTION_ITEMS})`;
      targetCollectionSelect.appendChild(opt);
    });
    targetCollectionSelect.value = state.activeCollectionId;
  };

  const syncCardCollectionButtons = () => {
    const activeCol = getActiveCollection();
    const activeSet = new Set(activeCol.items);

    grid.querySelectorAll('[data-collection-toggle-id]').forEach((btn) => {
      const button = /** @type {HTMLButtonElement} */ (btn);
      const id = button.dataset.collectionToggleId || '';
      const art = allArtworks.find((item) => item.id === id);
      if (art) {
        styleQuickSaveButton(button, activeSet.has(id), art.title, activeCol.title);
      }
    });

    grid.querySelectorAll('[data-collection-picker-id]').forEach((btn) => {
      const button = /** @type {HTMLButtonElement} */ (btn);
      const id = button.dataset.collectionPickerId || '';
      const art = allArtworks.find((item) => item.id === id);
      if (art) {
        const count = getCollectionsContainingArtwork(id).length;
        styleListsPickerButton(button, count, art.title);
      }
    });
  };

  const setNewColFormOpen = (open) => {
    if (!newColForm || !newColToggleBtn) {
      return;
    }
    newColForm.classList.toggle('hidden', !open);
    newColToggleBtn.setAttribute('aria-expanded', String(open));
    if (newColError) {
      newColError.textContent = '';
      newColError.classList.add('hidden');
    }
    if (open && newColInput) {
      newColInput.value = '';
      newColInput.focus();
    }
  };

  targetCollectionSelect?.addEventListener('change', () => {
    const res = setActiveCollection(targetCollectionSelect.value);
    if (res.saved && res.activeCollection) {
      showToast(`Quick-save target switched to "${res.activeCollection.title}".`, 'info', 2400);
    }
  });

  newColToggleBtn?.addEventListener('click', () => {
    const isOpen = newColToggleBtn.getAttribute('aria-expanded') === 'true';
    setNewColFormOpen(!isOpen);
  });

  newColCancel?.addEventListener('click', () => {
    setNewColFormOpen(false);
    newColToggleBtn?.focus();
  });

  newColInput?.addEventListener('input', () => {
    if (newColError) {
      newColError.textContent = '';
      newColError.classList.add('hidden');
    }
  });

  newColForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!newColInput) {
      return;
    }
    const res = createCollection(newColInput.value);
    if (res.status === 'empty_title') {
      if (newColError) {
        newColError.textContent = 'Please enter a collection name.';
        newColError.classList.remove('hidden');
      }
      newColInput.focus();
      return;
    }
    if (res.status === 'duplicate') {
      if (newColError) {
        newColError.textContent = 'A collection with that name already exists.';
        newColError.classList.remove('hidden');
      }
      newColInput.focus();
      return;
    }
    if (res.status === 'limit') {
      if (newColError) {
        newColError.textContent = `Maximum of ${MAX_COLLECTIONS} collections reached.`;
        newColError.classList.remove('hidden');
      }
      return;
    }
    if (res.status === 'created' && res.collection) {
      setNewColFormOpen(false);
      showToast(
        `Created "${res.collection.title}" — now active for quick-saving.`,
        'success',
      );
    }
  });

  const getCurrentFilters = () => ({
    genre: genreSelect?.value || '',
    artist: artistSelect?.value || '',
    technique: techniqueSelect?.value || '',
    query: searchInput?.value || '',
  });

  const syncUrlParams = (filters) => {
    try {
      const url = new URL(window.location.href);
      ['genre', 'artist', 'technique', 'q'].forEach((key) => url.searchParams.delete(key));
      if (filters.genre) url.searchParams.set('genre', filters.genre);
      if (filters.artist) url.searchParams.set('artist', filters.artist);
      if (filters.technique) url.searchParams.set('technique', filters.technique);
      if (filters.query.trim()) url.searchParams.set('q', filters.query.trim());
      window.history.replaceState({}, '', url);
    } catch {
      // Ignore URL history update errors on restricted protocols
    }
  };

  const resetAllFilters = () => {
    if (genreSelect) genreSelect.value = '';
    if (artistSelect) artistSelect.value = '';
    if (techniqueSelect) techniqueSelect.value = '';
    if (searchInput) searchInput.value = '';
    renderFilteredGallery();
  };

  const renderActiveChips = (filters) => {
    if (!activeFiltersContainer) {
      return;
    }
    activeFiltersContainer.replaceChildren();

    const entries = [
      { label: 'Genre', value: filters.genre, clear: () => genreSelect && (genreSelect.value = '') },
      { label: 'AI Model', value: filters.artist, clear: () => artistSelect && (artistSelect.value = '') },
      {
        label: 'Style',
        value: filters.technique,
        clear: () => techniqueSelect && (techniqueSelect.value = ''),
      },
      {
        label: 'Search',
        value: filters.query.trim(),
        clear: () => searchInput && (searchInput.value = ''),
      },
    ].filter((entry) => entry.value);

    activeFiltersContainer.classList.toggle('hidden', entries.length === 0);
    activeFiltersContainer.classList.toggle('flex', entries.length > 0);

    entries.forEach((entry) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className =
        'inline-flex items-center gap-1.5 rounded-full border border-accent-500/30 bg-accent-50 px-3 py-1 text-xs font-medium text-accent-700 transition hover:bg-accent-100 dark:border-accent-400/30 dark:bg-accent-950/50 dark:text-accent-300';
      chip.textContent = `${entry.label}: ${entry.value} ×`;
      chip.setAttribute('aria-label', `Remove ${entry.label} filter: ${entry.value}`);
      chip.addEventListener('click', () => {
        entry.clear();
        renderFilteredGallery();
      });
      activeFiltersContainer.appendChild(chip);
    });
  };

  const renderFilteredGallery = () => {
    const filters = getCurrentFilters();
    syncUrlParams(filters);
    renderActiveChips(filters);

    const filtered = filterArtworks(allArtworks, filters);
    lightbox.setArtworks(filtered);

    if (resultsSummary) {
      const noun = filtered.length === 1 ? 'artwork' : 'artworks';
      resultsSummary.textContent = `Showing ${filtered.length} of ${allArtworks.length} ${noun}`;
    }

    const hasActiveFilter = Boolean(
      filters.genre || filters.artist || filters.technique || filters.query.trim(),
    );
    if (resetBtn) {
      resetBtn.classList.toggle('opacity-50', !hasActiveFilter);
    }

    grid.replaceChildren();

    if (filtered.length === 0) {
      const emptyBox = document.createElement('div');
      emptyBox.className =
        'col-span-full rounded-2xl border border-dashed border-stone-300 bg-white/70 px-6 py-14 text-center dark:border-stone-700 dark:bg-stone-900/60';

      const emptyTitle = document.createElement('h3');
      emptyTitle.className = 'font-display text-2xl font-medium text-stone-900 dark:text-stone-100';
      emptyTitle.textContent = 'No matching artworks found';

      const emptyText = document.createElement('p');
      emptyText.className = 'mx-auto mt-2 max-w-md text-sm text-stone-600 dark:text-stone-400';
      emptyText.textContent =
        'Try broadening your genre, AI model, or visual style combination to explore more AI art inspiration in Picto.';

      const emptyResetBtn = document.createElement('button');
      emptyResetBtn.type = 'button';
      emptyResetBtn.className =
        'mt-6 inline-flex items-center justify-center rounded-xl bg-accent-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-700 dark:bg-accent-500 dark:hover:bg-accent-400';
      emptyResetBtn.textContent = 'Reset Filters';
      emptyResetBtn.addEventListener('click', resetAllFilters);

      emptyBox.append(emptyTitle, emptyText, emptyResetBtn);
      grid.appendChild(emptyBox);
      return;
    }

    const fragment = document.createDocumentFragment();
    filtered.forEach((artwork, index) => {
      fragment.appendChild(buildArtworkCard(artwork, index, lightbox, saveModal));
    });
    grid.appendChild(fragment);
  };

  const loadCatalog = async () => {
    grid.replaceChildren();
    if (resultsSummary) {
      resultsSummary.textContent = 'Loading exhibition catalog…';
    }

    for (let i = 0; i < 6; i += 1) {
      const skel = document.createElement('div');
      skel.className =
        'h-80 animate-pulse rounded-2xl border border-stone-200 bg-stone-200/60 dark:border-stone-800 dark:bg-stone-800/60';
      skel.setAttribute('aria-hidden', 'true');
      grid.appendChild(skel);
    }

    try {
      const { artworks } = await fetchCatalogData();
      allArtworks = artworks;

      const params = new URLSearchParams(window.location.search);
      const requestedCollectionId = params.get('collection');
      if (requestedCollectionId) {
        setActiveCollection(requestedCollectionId);
        try {
          const cleanUrl = new URL(window.location.href);
          cleanUrl.searchParams.delete('collection');
          window.history.replaceState({}, '', cleanUrl);
        } catch {
          // Ignore URL history update errors on restricted protocols
        }
      }

      syncTargetCollectionSelect();

      populateSelect(
        genreSelect,
        getUniqueFieldValues(allArtworks, 'genre'),
        'All Genres',
        params.get('genre') || '',
      );
      populateSelect(
        artistSelect,
        getUniqueFieldValues(allArtworks, 'artist'),
        'All AI Models',
        params.get('artist') || '',
      );
      populateSelect(
        techniqueSelect,
        getUniqueFieldValues(allArtworks, 'technique'),
        'All Styles',
        params.get('technique') || '',
      );
      if (searchInput && params.get('q')) {
        searchInput.value = params.get('q') || '';
      }

      renderFilteredGallery();
    } catch (error) {
      grid.replaceChildren(
        buildErrorBanner(
          error instanceof Error ? error.message : 'Unexpected error loading gallery data.',
          loadCatalog,
        ),
      );
      if (resultsSummary) {
        resultsSummary.textContent = 'Catalog unavailable';
      }
    }
  };

  genreSelect?.addEventListener('change', renderFilteredGallery);
  artistSelect?.addEventListener('change', renderFilteredGallery);
  techniqueSelect?.addEventListener('change', renderFilteredGallery);
  searchInput?.addEventListener('input', renderFilteredGallery);
  resetBtn?.addEventListener('click', resetAllFilters);

  window.addEventListener('picto:collections-changed', () => {
    syncTargetCollectionSelect();
    syncCardCollectionButtons();
  });

  syncTargetCollectionSelect();
  await loadCatalog();
}

/**
 * Build a compact 1-to-3 thumbnail preview mosaic for a collection card.
 * @param {Array<Record<string, any>>} artworks
 * @param {string} collectionTitle
 * @returns {HTMLElement}
 */
export function buildCollectionCoverMosaic(artworks, collectionTitle) {
  const wrap = document.createElement('div');
  wrap.className =
    'aspect-[3/2] w-full overflow-hidden bg-stone-100 dark:bg-stone-800/80';

  if (artworks.length === 0) {
    wrap.className += ' flex flex-col items-center justify-center gap-1 p-4 text-center';
    const icon = document.createElement('span');
    icon.className = 'font-mono-meta text-lg text-stone-400 dark:text-stone-500';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = '□';

    const label = document.createElement('span');
    label.className = 'text-xs text-stone-500 dark:text-stone-400';
    label.textContent = 'Empty board';

    wrap.append(icon, label);
    return wrap;
  }

  if (artworks.length === 1) {
    const img = document.createElement('img');
    img.src = artworks[0].image;
    img.alt = `${collectionTitle} cover featuring ${artworks[0].title}`;
    img.width = 1200;
    img.height = 800;
    img.loading = 'lazy';
    img.className = 'h-full w-full object-cover transition duration-500 group-hover:scale-105';
    wrap.appendChild(img);
    return wrap;
  }

  if (artworks.length === 2) {
    const grid = document.createElement('div');
    grid.className = 'grid h-full w-full grid-cols-2 gap-0.5 bg-white dark:bg-stone-900';
    artworks.slice(0, 2).forEach((art) => {
      const img = document.createElement('img');
      img.src = art.image;
      img.alt = `${art.title} in ${collectionTitle}`;
      img.width = 600;
      img.height = 800;
      img.loading = 'lazy';
      img.className = 'h-full w-full object-cover';
      grid.appendChild(img);
    });
    wrap.appendChild(grid);
    return wrap;
  }

  // 3+ artworks: 1 large left + 2 stacked right mosaic
  const grid = document.createElement('div');
  grid.className = 'grid h-full w-full grid-cols-3 grid-rows-2 gap-0.5 bg-white dark:bg-stone-900';

  const first = document.createElement('img');
  first.src = artworks[0].image;
  first.alt = `${artworks[0].title} in ${collectionTitle}`;
  first.width = 800;
  first.height = 800;
  first.loading = 'lazy';
  first.className = 'col-span-2 row-span-2 h-full w-full object-cover';

  const second = document.createElement('img');
  second.src = artworks[1].image;
  second.alt = `${artworks[1].title} in ${collectionTitle}`;
  second.width = 400;
  second.height = 400;
  second.loading = 'lazy';
  second.className = 'h-full w-full object-cover';

  const third = document.createElement('img');
  third.src = artworks[2].image;
  third.alt = `${artworks[2].title} in ${collectionTitle}`;
  third.width = 400;
  third.height = 400;
  third.loading = 'lazy';
  third.className = 'h-full w-full object-cover';

  grid.append(first, second, third);
  wrap.appendChild(grid);
  return wrap;
}

/**
 * Initialize the Home page (index.html) exhibition slider, category previews & multi-collection showcase.
 */
async function initHomePage() {
  const sliderWrapper = document.getElementById('featured-slider-wrapper');
  const categoryGrid = document.getElementById('category-preview-grid');
  const modelPills = document.getElementById('model-quick-links');
  const techniquePills = document.getElementById('technique-quick-links');
  const collectionPreview = document.getElementById('home-collection-preview');

  if (!sliderWrapper && !categoryGrid && !collectionPreview) {
    return;
  }

  let catalogArtworks = [];

  const renderHomeCollectionPreview = () => {
    if (!collectionPreview) {
      return;
    }
    const state = getCollectionsState();
    const totalSaved = getTotalSavedReferencesCount(state);
    const artworkMap = new Map(catalogArtworks.map((item) => [item.id, item]));

    collectionPreview.replaceChildren();

    const header = document.createElement('div');
    header.className = 'flex flex-wrap items-end justify-between gap-4';

    const titleGroup = document.createElement('div');
    const eyebrow = document.createElement('p');
    eyebrow.className =
      'font-mono-meta text-xs uppercase tracking-widest text-accent-600 dark:text-accent-400';
    eyebrow.textContent = 'Browser-Saved AI Moodboards';

    const heading = document.createElement('h2');
    heading.className = 'font-display mt-1 text-3xl font-medium text-stone-900 dark:text-stone-50';
    heading.textContent =
      state.collections.length > 1 ? 'Your Inspiration Collections' : state.collections[0].title;

    const subtitle = document.createElement('p');
    subtitle.className = 'mt-1.5 text-sm text-stone-600 dark:text-stone-400';
    if (totalSaved > 0) {
      subtitle.textContent = `${state.collections.length} ${
        state.collections.length === 1 ? 'collection' : 'collections'
      } · ${totalSaved} saved AI art ${
        totalSaved === 1 ? 'reference' : 'references'
      } stored locally in your browser.`;
    } else {
      subtitle.textContent =
        'Create multiple named moodboards with different images directly in your browser — no sign-up required.';
    }

    titleGroup.append(eyebrow, heading, subtitle);

    const ctaGroup = document.createElement('div');
    ctaGroup.className = 'flex flex-wrap items-center gap-2.5';

    const openLink = document.createElement('a');
    openLink.href = 'collections.html';
    openLink.className =
      'inline-flex items-center gap-2 rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-600 dark:bg-stone-100 dark:text-stone-950 dark:hover:bg-accent-400 dark:hover:text-stone-950';
    openLink.textContent =
      totalSaved > 0 || state.collections.length > 1
        ? 'Manage Collections →'
        : 'Create & Curate →';

    ctaGroup.appendChild(openLink);
    header.append(titleGroup, ctaGroup);
    collectionPreview.appendChild(header);

    if (totalSaved > 0 || state.collections.length > 1) {
      const boardsGrid = document.createElement('div');
      boardsGrid.className = 'mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3';

      state.collections.slice(0, 6).forEach((col) => {
        const colArtworks = col.items.map((id) => artworkMap.get(id)).filter(Boolean);
        const isActive = col.id === state.activeCollectionId;

        const card = document.createElement('a');
        card.href = `collections.html?collection=${encodeURIComponent(col.id)}`;
        card.className =
          'group flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-[#F7F5F0]/60 transition hover:-translate-y-0.5 hover:border-accent-400 hover:shadow-sm dark:border-stone-800 dark:bg-stone-950/60 dark:hover:border-accent-500';

        const mosaic = buildCollectionCoverMosaic(colArtworks, col.title);

        const meta = document.createElement('div');
        meta.className = 'flex items-center justify-between gap-2 p-4';

        const left = document.createElement('div');
        left.className = 'min-w-0';

        const name = document.createElement('h3');
        name.className = 'font-display truncate text-lg font-medium text-stone-900 dark:text-stone-100';
        name.textContent = col.title;

        const count = document.createElement('p');
        count.className = 'text-xs text-stone-500 dark:text-stone-400';
        count.textContent = `${colArtworks.length} ${
          colArtworks.length === 1 ? 'artwork' : 'artworks'
        }`;

        left.append(name, count);
        meta.appendChild(left);

        if (isActive) {
          const pill = document.createElement('span');
          pill.className =
            'shrink-0 rounded-full bg-sage-50 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sage-700 dark:bg-sage-950/60 dark:text-sage-300';
          pill.textContent = 'Active';
          meta.appendChild(pill);
        }

        card.append(mosaic, meta);
        boardsGrid.appendChild(card);
      });

      collectionPreview.appendChild(boardsGrid);
    }
  };

  const loadHomeCatalog = async () => {
    try {
      const { artworks } = await fetchCatalogData();
      catalogArtworks = artworks;

      const statArtworks = document.getElementById('stat-artworks-count');
      const statArtists = document.getElementById('stat-artists-count');
      const statTechniques = document.getElementById('stat-techniques-count');
      if (statArtworks) statArtworks.textContent = String(artworks.length);
      if (statArtists) {
        statArtists.textContent = String(getUniqueFieldValues(artworks, 'artist').length);
      }
      if (statTechniques) {
        statTechniques.textContent = String(getUniqueFieldValues(artworks, 'technique').length);
      }

      // Render Featured Exhibition Slider
      if (sliderWrapper) {
        sliderWrapper.replaceChildren();
        const featured = artworks.filter((item) => item.featured);
        const slidesData = featured.length >= 3 ? featured : artworks.slice(0, 5);

        slidesData.forEach((art, idx) => {
          const slide = document.createElement('div');
          slide.className = 'swiper-slide';

          const card = document.createElement('article');
          card.className =
            'overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm dark:border-stone-800 dark:bg-stone-900';

          const figure = document.createElement('div');
          figure.className = 'relative aspect-[3/2] overflow-hidden bg-stone-200 dark:bg-stone-800';

          const img = document.createElement('img');
          img.src = art.image;
          img.alt = `${art.title} generated by ${art.artist} (${art.technique})`;
          img.width = Number(art.width) || 1200;
          img.height = Number(art.height) || 800;
          img.loading = idx === 0 ? 'eager' : 'lazy';
          img.className = 'h-full w-full object-cover';

          const badge = document.createElement('span');
          badge.className =
            'absolute left-3 top-3 rounded-full bg-stone-950/75 px-3 py-1 text-xs font-medium text-stone-100 backdrop-blur-sm';
          badge.textContent = art.genre;

          figure.append(img, badge);

          const body = document.createElement('div');
          body.className = 'p-5';

          const title = document.createElement('h3');
          title.className = 'font-display text-xl font-medium text-stone-900 dark:text-stone-50';
          title.textContent = art.title;

          const sub = document.createElement('p');
          sub.className = 'mt-1 text-sm text-stone-600 dark:text-stone-400';
          sub.textContent = `Model: ${art.artist} · ${art.technique}`;

          const link = document.createElement('a');
          link.href = `gallery.html?genre=${encodeURIComponent(art.genre)}`;
          link.className =
            'mt-4 inline-flex items-center text-xs font-semibold uppercase tracking-wider text-accent-600 transition hover:text-accent-700 dark:text-accent-400 dark:hover:text-accent-300';
          link.textContent = `Explore ${art.genre} →`;

          body.append(title, sub, link);
          card.append(figure, body);
          slide.appendChild(card);
          sliderWrapper.appendChild(slide);
        });

        if (typeof window.Swiper === 'function') {
          new window.Swiper('.picto-swiper', {
            slidesPerView: 1,
            spaceBetween: 20,
            loop: slidesData.length > 3,
            grabCursor: true,
            pagination: {
              el: '.picto-swiper-pagination',
              clickable: true,
            },
            navigation: {
              nextEl: '.picto-swiper-next',
              prevEl: '.picto-swiper-prev',
            },
            breakpoints: {
              640: { slidesPerView: 2, spaceBetween: 22 },
              1024: { slidesPerView: 3, spaceBetween: 24 },
            },
          });
        } else {
          sliderWrapper.className = 'grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3';
        }
      }

      // Render Genre Category Previews
      if (categoryGrid) {
        categoryGrid.replaceChildren();
        const genres = getUniqueFieldValues(artworks, 'genre');

        genres.forEach((genre) => {
          const matching = artworks.filter((item) => item.genre === genre);
          const cover = matching[0];
          const card = document.createElement('a');
          card.href = `gallery.html?genre=${encodeURIComponent(genre)}`;
          card.className =
            'group relative overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-accent-400 hover:shadow-md dark:border-stone-800 dark:bg-stone-900 dark:hover:border-accent-500';

          const imgWrap = document.createElement('div');
          imgWrap.className = 'aspect-[3/2] overflow-hidden bg-stone-200 dark:bg-stone-800';

          const img = document.createElement('img');
          img.src = cover.image;
          img.alt = `${genre} artworks preview featuring ${cover.title}`;
          img.width = Number(cover.width) || 1200;
          img.height = Number(cover.height) || 800;
          img.loading = 'lazy';
          img.className =
            'h-full w-full object-cover transition duration-500 group-hover:scale-105';

          imgWrap.appendChild(img);

          const footer = document.createElement('div');
          footer.className = 'flex items-center justify-between gap-2 p-4';

          const info = document.createElement('div');
          info.className = 'min-w-0';
          const name = document.createElement('h3');
          name.className =
            'font-display text-base font-medium leading-snug text-stone-900 dark:text-stone-100';
          name.textContent = genre;

          const countText = document.createElement('p');
          countText.className = 'mt-0.5 text-xs text-stone-500 dark:text-stone-400';
          countText.textContent = `${matching.length} curated ${
            matching.length === 1 ? 'piece' : 'pieces'
          }`;

          info.append(name, countText);

          const arrow = document.createElement('span');
          arrow.className =
            'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-stone-100 text-sm text-stone-700 transition group-hover:bg-accent-600 group-hover:text-white dark:bg-stone-800 dark:text-stone-300';
          arrow.setAttribute('aria-hidden', 'true');
          arrow.textContent = '→';

          footer.append(info, arrow);
          card.append(imgWrap, footer);
          categoryGrid.appendChild(card);
        });
      }

      // Render AI Model Quick Filter Pills
      if (modelPills) {
        modelPills.replaceChildren();
        const models = getUniqueFieldValues(artworks, 'artist');
        models.forEach((modelName) => {
          const count = artworks.filter((item) => item.artist === modelName).length;
          const pill = document.createElement('a');
          pill.href = `gallery.html?artist=${encodeURIComponent(modelName)}`;
          pill.className =
            'inline-flex items-center gap-2 rounded-full border border-sage-600/30 bg-sage-50/70 px-4 py-2 text-sm font-medium text-sage-800 transition hover:border-sage-600 hover:bg-sage-100 dark:border-sage-500/30 dark:bg-sage-950/40 dark:text-sage-300 dark:hover:border-sage-400 dark:hover:bg-sage-900/50';
          pill.textContent = `${modelName} (${count})`;
          modelPills.appendChild(pill);
        });
      }

      // Render Visual Style Quick Filter Pills
      if (techniquePills) {
        techniquePills.replaceChildren();
        const techniques = getUniqueFieldValues(artworks, 'technique');
        techniques.forEach((technique) => {
          const count = artworks.filter((item) => item.technique === technique).length;
          const pill = document.createElement('a');
          pill.href = `gallery.html?technique=${encodeURIComponent(technique)}`;
          pill.className =
            'inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 transition hover:border-accent-500 hover:bg-accent-50 hover:text-accent-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:border-accent-400 dark:hover:bg-accent-950/50 dark:hover:text-accent-300';
          pill.textContent = `${technique} (${count})`;
          techniquePills.appendChild(pill);
        });
      }

      renderHomeCollectionPreview();
    } catch (error) {
      if (sliderWrapper) {
        sliderWrapper.replaceChildren(
          buildErrorBanner(
            error instanceof Error ? error.message : 'Unable to load featured exhibition.',
            loadHomeCatalog,
          ),
        );
      }
    }
  };

  window.addEventListener('picto:collections-changed', renderHomeCollectionPreview);
  await loadHomeCatalog();
}

function initPage() {
  initGalleryPage();
  initHomePage();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPage);
} else {
  initPage();
}
