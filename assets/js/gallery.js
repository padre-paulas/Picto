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
  isArtworkInCollection,
  setActiveCollection,
  showToast,
  toggleArtworkInCollection,
} from './storage.js';
import {
  GENRE_PL_MAP,
  GENRE_UK_MAP,
  STYLE_PL_MAP,
  STYLE_UK_MAP,
  applyTranslations,
  displayCollectionTitle,
  formatCountPhrase,
  getArtworkDescription,
  getArtworkTitle,
  t,
  translateGenre,
  translateStyle,
} from './i18n.js';

/**
 * Pure multi-criteria filter using logical AND across all active filters.
 * Supports trilingual keyword matching across English, Ukrainian, and Polish metadata.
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
        artwork.title_uk || '',
        artwork.title_pl || '',
        artwork.artist,
        artwork.provider || '',
        artwork.genre,
        GENRE_UK_MAP[artwork.genre] || '',
        GENRE_PL_MAP[artwork.genre] || '',
        artwork.technique,
        STYLE_UK_MAP[artwork.technique] || '',
        STYLE_PL_MAP[artwork.technique] || '',
        artwork.description || '',
        artwork.description_uk || '',
        artwork.description_pl || '',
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

  const swipeHint = document.createElement('span');
  swipeHint.id = 'picto-lb-swipe-hint';
  swipeHint.className = 'picto-lb-swipe-hint';
  swipeHint.setAttribute('data-i18n', 'lb.swipeHint');
  swipeHint.textContent = t('lb.swipeHint');

  const kbdHint = document.createElement('span');
  kbdHint.className = 'picto-lb-kbd-hint';
  kbdHint.setAttribute('data-i18n', 'lb.kbdHint');
  kbdHint.textContent = t('lb.kbdHint');

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.dataset.lbClose = 'true';
  closeBtn.className = 'picto-lb-close';
  closeBtn.setAttribute('data-i18n-aria', 'lb.closeAria');
  closeBtn.setAttribute('aria-label', t('lb.closeAria'));
  closeBtn.appendChild(createSvgIcon('close', 18));

  topActions.append(swipeHint, kbdHint, closeBtn);
  topbar.append(topMeta, topActions);

  // Main body: Horizontal Scroll-Snap Image Stage + Exhibition Placard
  const body = document.createElement('div');
  body.className = 'picto-lb-body';

  const stage = document.createElement('div');
  stage.className = 'picto-lb-stage';
  stage.dataset.lbStage = 'true';

  const prevStageBtn = document.createElement('button');
  prevStageBtn.type = 'button';
  prevStageBtn.dataset.lbPrev = 'true';
  prevStageBtn.className = 'picto-lb-nav picto-lb-nav-prev';
  prevStageBtn.setAttribute('data-i18n-aria', 'lb.prevAria');
  prevStageBtn.setAttribute('aria-label', t('lb.prevAria'));
  prevStageBtn.appendChild(createSvgIcon('prev', 20));

  const track = document.createElement('div');
  track.id = 'picto-lb-track';
  track.className = 'picto-lb-track';
  track.dataset.lbTrack = 'true';
  track.setAttribute('role', 'region');
  track.setAttribute('data-i18n-aria', 'lb.carouselAria');
  track.setAttribute('aria-label', t('lb.carouselAria'));

  const nextStageBtn = document.createElement('button');
  nextStageBtn.type = 'button';
  nextStageBtn.dataset.lbNext = 'true';
  nextStageBtn.className = 'picto-lb-nav picto-lb-nav-next';
  nextStageBtn.setAttribute('data-i18n-aria', 'lb.nextAria');
  nextStageBtn.setAttribute('aria-label', t('lb.nextAria'));
  nextStageBtn.appendChild(createSvgIcon('next', 20));

  stage.append(prevStageBtn, track, nextStageBtn);

  // Exhibition Placard Sidebar
  const placard = document.createElement('aside');
  placard.className = 'picto-lb-placard';
  placard.setAttribute('data-i18n-aria', 'lb.detailsAria');
  placard.setAttribute('aria-label', t('lb.detailsAria'));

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

  const makeSpecRow = (i18nKey, valueId) => {
    const row = document.createElement('div');
    row.className = 'picto-lb-spec-row';
    row.dataset.specRow = valueId;

    const dt = document.createElement('dt');
    dt.className = 'picto-lb-spec-label';
    dt.setAttribute('data-i18n', i18nKey);
    dt.textContent = t(i18nKey);

    const dd = document.createElement('dd');
    dd.id = valueId;
    dd.className = 'picto-lb-spec-value';

    row.append(dt, dd);
    return row;
  };

  specs.append(
    makeSpecRow('lb.specModel', 'picto-lb-model'),
    makeSpecRow('lb.specProvider', 'picto-lb-provider'),
    makeSpecRow('lb.specYear', 'picto-lb-year'),
    makeSpecRow('lb.specResolution', 'picto-lb-resolution'),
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
  prevFooterBtn.setAttribute('data-i18n', 'lb.prevStep');
  prevFooterBtn.textContent = t('lb.prevStep');

  const nextFooterBtn = document.createElement('button');
  nextFooterBtn.type = 'button';
  nextFooterBtn.dataset.lbNext = 'true';
  nextFooterBtn.className = 'picto-lb-step-btn';
  nextFooterBtn.setAttribute('data-i18n', 'lb.nextStep');
  nextFooterBtn.textContent = t('lb.nextStep');

  footerNav.append(prevFooterBtn, nextFooterBtn);

  placard.append(tagsRow, title, desc, specs, actions, footerNav);
  body.append(stage, placard);
  overlay.append(topbar, body);
  document.body.appendChild(overlay);

  return overlay;
}

/**
 * Purpose-built museum-grade fullscreen artwork lightbox controller.
 * Features a full-width mobile & desktop horizontal scroll-snap stage,
 * instant first-click display, smooth horizontal slide transitions,
 * lazy neighbor image hydration, structured placard metadata, and live collection controls.
 */
export class ArtworkLightboxController {
  /**
   * @param {SaveToCollectionsModal | null} [saveModal=null]
   */
  constructor(saveModal = null) {
    this.artworks = [];
    this.slideImages = [];
    this.currentIndex = 0;
    this.isOpen = false;
    this.slidesDirty = true;
    this.lastTrigger = null;
    this.saveModal = saveModal;
    this.programmaticTargetIndex = null;
    this.programmaticTimer = null;
    this.wrapFadeTimer = null;
    this.scrollRafId = 0;
    this.boundKeyHandler = (event) => this.handleKeydown(event);
    this.boundResizeHandler = () => this.alignTrackToCurrent();
    this.boundCollectionSync = () => {
      if (this.isOpen) {
        this.syncCollectionControls();
      }
    };
    this.boundLangSync = () => {
      const overlay = document.getElementById('picto-lightbox');
      if (!overlay) {
        return;
      }
      applyTranslations(overlay);
      this.slideImages.forEach((img, idx) => {
        const art = this.artworks[idx];
        if (img && art) {
          img.alt = t('art.imgAltFull', {
            title: getArtworkTitle(art),
            model: art.artist,
            style: translateStyle(art.technique),
            genre: translateGenre(art.genre),
          });
        }
      });
      if (this.isOpen) {
        this.renderPlacard(overlay, this.currentIndex);
      }
    };
  }

  /**
   * Bind the list of currently rendered artworks to the lightbox.
   * @param {Array<Record<string, any>>} artworks
   */
  setArtworks(artworks) {
    this.artworks = Array.isArray(artworks) ? artworks : [];
    this.slidesDirty = true;
    if (this.isOpen) {
      if (this.artworks.length === 0) {
        this.close();
      } else {
        this.currentIndex = Math.min(this.currentIndex, this.artworks.length - 1);
        const overlay = document.getElementById('picto-lightbox');
        if (overlay) {
          this.buildSlides(overlay);
          this.hydrateWindow(this.currentIndex);
          this.renderPlacard(overlay, this.currentIndex);
          this.scrollTrackToIndex(overlay, this.currentIndex, false);
        }
      }
    }
  }

  /**
   * Build one scroll-snap slide per artwork inside the horizontal track using DOM APIs only.
   * Image sources are hydrated lazily around the active index to avoid bulk downloads.
   * @param {HTMLElement} overlay
   */
  buildSlides(overlay) {
    const track = overlay.querySelector('#picto-lb-track');
    if (!track) {
      return;
    }

    track.replaceChildren();
    this.slideImages = [];

    const frag = document.createDocumentFragment();
    this.artworks.forEach((art, idx) => {
      const slide = document.createElement('div');
      slide.className = 'picto-lb-slide';
      slide.dataset.slideIndex = String(idx);

      const img = document.createElement('img');
      img.className = 'picto-lb-image';
      img.alt = t('art.imgAltFull', {
        title: getArtworkTitle(art),
        model: art.artist,
        style: translateStyle(art.technique),
        genre: translateGenre(art.genre),
      });
      img.decoding = 'async';
      img.draggable = false;
      if (art.width) img.width = Number(art.width);
      if (art.height) img.height = Number(art.height);

      slide.appendChild(img);
      frag.appendChild(slide);
      this.slideImages.push(img);
    });

    track.appendChild(frag);
    this.slidesDirty = false;
  }

  /**
   * Hydrate the active artwork image and two neighbors in each direction,
   * and keep #picto-lb-image uniquely assigned to the active slide image.
   * @param {number} index
   */
  hydrateWindow(index) {
    const len = this.artworks.length;
    if (len === 0 || this.slideImages.length !== len) {
      return;
    }

    const offsets = len === 1 ? [0] : [-2, -1, 0, 1, 2];
    offsets.forEach((offset) => {
      const i = (index + offset + len) % len;
      const img = this.slideImages[i];
      const art = this.artworks[i];
      if (img && art && !img.dataset.loaded) {
        img.src = art.image;
        img.dataset.loaded = 'true';
      }
    });

    // Move #picto-lb-image cleanly to the currently visible slide
    this.slideImages.forEach((img, idx) => {
      if (idx === index) {
        img.id = 'picto-lb-image';
      } else if (img.id === 'picto-lb-image') {
        img.id = '';
        if (typeof img.removeAttribute === 'function') {
          img.removeAttribute('id');
        }
      }
    });
  }

  /**
   * Scroll the horizontal track to a slide index (instant on open/resize/wrap, smooth on step).
   * @param {HTMLElement} overlay
   * @param {number} index
   * @param {boolean} smooth
   */
  scrollTrackToIndex(overlay, index, smooth) {
    const track = /** @type {HTMLElement | null} */ (overlay.querySelector('#picto-lb-track'));
    if (!track) {
      return;
    }

    const slideWidth = track.clientWidth || 0;
    const targetLeft = index * slideWidth;
    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const useSmooth = Boolean(smooth && !prefersReduced && slideWidth > 0);

    if (this.programmaticTimer) {
      window.clearTimeout(this.programmaticTimer);
      this.programmaticTimer = null;
    }

    if (useSmooth && typeof track.scrollTo === 'function') {
      this.programmaticTargetIndex = index;
      track.scrollTo({ left: targetLeft, behavior: 'smooth' });
      this.programmaticTimer = window.setTimeout(() => {
        this.programmaticTargetIndex = null;
        this.programmaticTimer = null;
      }, 600);
    } else {
      this.programmaticTargetIndex = null;
      track.scrollLeft = targetLeft;
    }
  }

  /**
   * Realign the scroll track after viewport resize or orientation change.
   */
  alignTrackToCurrent() {
    if (!this.isOpen) {
      return;
    }
    const overlay = document.getElementById('picto-lightbox');
    if (overlay) {
      this.scrollTrackToIndex(overlay, this.currentIndex, false);
    }
  }

  /**
   * Synchronize active artwork index & placard as the user swipes or scrolls horizontally.
   * @param {HTMLElement} overlay
   */
  handleTrackScroll(overlay) {
    const track = /** @type {HTMLElement | null} */ (overlay.querySelector('#picto-lb-track'));
    if (!track || !this.isOpen || this.artworks.length <= 1) {
      return;
    }

    const slideWidth = track.clientWidth || 0;
    if (slideWidth <= 0) {
      return;
    }

    if (this.programmaticTargetIndex !== null) {
      const targetLeft = this.programmaticTargetIndex * slideWidth;
      if (Math.abs(track.scrollLeft - targetLeft) <= 2) {
        this.programmaticTargetIndex = null;
        if (this.programmaticTimer) {
          window.clearTimeout(this.programmaticTimer);
          this.programmaticTimer = null;
        }
      }
      return;
    }

    const nearest = Math.max(
      0,
      Math.min(this.artworks.length - 1, Math.round(track.scrollLeft / slideWidth)),
    );
    if (nearest !== this.currentIndex) {
      this.currentIndex = nearest;
      this.hydrateWindow(nearest);
      this.renderPlacard(overlay, nearest);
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

      const stageEl = overlay.querySelector('[data-lb-stage]');
      stageEl?.addEventListener('click', (event) => {
        const target = /** @type {HTMLElement | null} */ (event.target);
        if (
          target === stageEl ||
          target?.dataset?.lbTrack === 'true' ||
          target?.classList?.contains('picto-lb-slide')
        ) {
          this.close();
        }
      });

      overlay.querySelectorAll('[data-lb-prev]').forEach((btn) => {
        btn.addEventListener('click', () => this.step(-1));
      });

      overlay.querySelectorAll('[data-lb-next]').forEach((btn) => {
        btn.addEventListener('click', () => this.step(1));
      });

      const trackEl = overlay.querySelector('#picto-lb-track');
      trackEl?.addEventListener(
        'scroll',
        () => {
          if (typeof window.requestAnimationFrame === 'function') {
            if (!this.scrollRafId) {
              this.scrollRafId = window.requestAnimationFrame(() => {
                this.scrollRafId = 0;
                this.handleTrackScroll(overlay);
              });
            }
          } else {
            this.handleTrackScroll(overlay);
          }
        },
        { passive: true },
      );

      trackEl?.addEventListener('scrollend', () => {
        if (this.programmaticTargetIndex !== null) {
          this.programmaticTargetIndex = null;
          if (this.programmaticTimer) {
            window.clearTimeout(this.programmaticTimer);
            this.programmaticTimer = null;
          }
        }
      });

      overlay.querySelector('#picto-lb-save')?.addEventListener('click', () => {
        const art = this.artworks[this.currentIndex];
        if (!art) return;
        const target = getActiveCollection();
        const result = toggleArtworkInCollection(art.id, target.id);
        const artTitle = getArtworkTitle(art);
        if (result.status === 'added' && result.collection) {
          showToast(
            t('toast.added', { art: artTitle, col: displayCollectionTitle(result.collection.title) }),
            'success',
          );
        } else if (result.status === 'removed' && result.collection) {
          showToast(
            t('toast.removed', { art: artTitle, col: displayCollectionTitle(result.collection.title) }),
            'info',
          );
        } else if (result.status === 'limit' && result.collection) {
          showToast(
            t('toast.limitReached', {
              col: displayCollectionTitle(result.collection.title),
              max: MAX_COLLECTION_ITEMS,
            }),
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
    }

    if (this.slidesDirty || this.slideImages.length !== this.artworks.length) {
      this.buildSlides(overlay);
    }

    applyTranslations(overlay);
    this.hydrateWindow(index);
    this.renderPlacard(overlay, index);
    this.isOpen = true;
    overlay.classList.add('is-open');
    document.body.style.overflow = 'hidden';

    // Jump straight to the clicked artwork on frame 1 (zero scroll jump from index 0)
    this.scrollTrackToIndex(overlay, index, false);
    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => {
        if (this.isOpen && this.currentIndex === index) {
          this.scrollTrackToIndex(overlay, index, false);
        }
      });
    }

    document.addEventListener('keydown', this.boundKeyHandler);
    window.addEventListener?.('resize', this.boundResizeHandler);
    window.addEventListener?.('picto:collections-changed', this.boundCollectionSync);
    window.addEventListener?.('picto:lang-changed', this.boundLangSync);
    /** @type {HTMLElement | null} */ (overlay.querySelector('[data-lb-close]'))?.focus();
  }

  renderPlacard(overlay, index) {
    const art = this.artworks[index];
    if (!art) {
      return;
    }

    const idChip = overlay.querySelector('#picto-lb-id');
    const counter = overlay.querySelector('#picto-lb-counter');
    const swipeHint = overlay.querySelector('#picto-lb-swipe-hint');
    const genreBadge = overlay.querySelector('#picto-lb-genre');
    const styleBadge = overlay.querySelector('#picto-lb-style');
    const title = overlay.querySelector('#picto-lb-title');
    const desc = overlay.querySelector('#picto-lb-desc');
    const modelEl = overlay.querySelector('#picto-lb-model');
    const providerEl = overlay.querySelector('#picto-lb-provider');
    const providerRow = overlay.querySelector('[data-spec-row="picto-lb-provider"]');
    const yearEl = overlay.querySelector('#picto-lb-year');
    const resolutionEl = overlay.querySelector('#picto-lb-resolution');

    if (idChip) {
      idChip.textContent = art.id;
    }
    if (counter) {
      counter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(
        this.artworks.length,
      ).padStart(2, '0')}`;
    }
    if (genreBadge) {
      genreBadge.textContent = translateGenre(art.genre);
    }
    if (styleBadge) {
      styleBadge.textContent = translateStyle(art.technique);
    }
    if (title) {
      title.textContent = getArtworkTitle(art);
    }
    if (desc) {
      desc.textContent = getArtworkDescription(art);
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
    if (swipeHint) {
      swipeHint.classList.toggle('hidden', !canNavigate);
    }
    overlay.querySelectorAll('[data-lb-prev], [data-lb-next]').forEach((btn) => {
      /** @type {HTMLButtonElement} */ (btn).disabled = !canNavigate;
    });

    this.syncCollectionControls();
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
    const colTitle = displayCollectionTitle(activeCol.title);

    if (saveBtn) {
      saveBtn.classList.toggle('is-saved', inActive);
      saveBtn.setAttribute('aria-pressed', String(inActive));
      saveBtn.textContent = inActive
        ? t('lb.inCollection', { title: colTitle })
        : t('lb.saveInto', { title: colTitle });
    }

    if (listsBtn) {
      listsBtn.textContent = formatCountPhrase('listsBadge', totalLists);
      listsBtn.setAttribute(
        'aria-label',
        t('lb.assignAria', { title: getArtworkTitle(art), count: totalLists }),
      );
    }
  }

  step(delta) {
    const len = this.artworks.length;
    if (len <= 1) {
      return;
    }
    const overlay = document.getElementById('picto-lightbox');
    if (!overlay) {
      return;
    }

    const prevIndex = this.currentIndex;
    const nextIndex = (prevIndex + delta + len) % len;
    const isWrap = Math.abs(nextIndex - prevIndex) > 1;

    this.currentIndex = nextIndex;
    this.hydrateWindow(nextIndex);
    this.renderPlacard(overlay, nextIndex);

    if (isWrap) {
      this.scrollTrackToIndex(overlay, nextIndex, false);
      const track = overlay.querySelector('#picto-lb-track');
      if (track) {
        track.classList.remove('is-wrap-fade');
        // Force reflow only when supported in browser DOM
        void track.offsetWidth;
        track.classList.add('is-wrap-fade');
        if (this.wrapFadeTimer) {
          window.clearTimeout(this.wrapFadeTimer);
        }
        this.wrapFadeTimer = window.setTimeout(() => {
          track.classList.remove('is-wrap-fade');
          this.wrapFadeTimer = null;
        }, 220);
      }
    } else {
      this.scrollTrackToIndex(overlay, nextIndex, true);
    }
  }

  close() {
    const overlay = document.getElementById('picto-lightbox');
    if (!overlay) {
      return;
    }
    this.isOpen = false;
    this.programmaticTargetIndex = null;
    if (this.programmaticTimer) {
      window.clearTimeout(this.programmaticTimer);
      this.programmaticTimer = null;
    }
    if (this.wrapFadeTimer) {
      window.clearTimeout(this.wrapFadeTimer);
      this.wrapFadeTimer = null;
    }
    if (this.scrollRafId && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(this.scrollRafId);
      this.scrollRafId = 0;
    }
    overlay.classList.remove('is-open');
    document.body.style.overflow = '';
    document.removeEventListener('keydown', this.boundKeyHandler);
    window.removeEventListener?.('resize', this.boundResizeHandler);
    window.removeEventListener?.('picto:collections-changed', this.boundCollectionSync);
    window.removeEventListener?.('picto:lang-changed', this.boundLangSync);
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
    this.boundLangSync = () => {
      if (!this.modal || !this.currentArtwork) {
        return;
      }
      applyTranslations(this.modal);
      this.renderHeader();
      this.renderChecklist();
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
      'font-mono-meta text-[10px] uppercase tracking-widest text-accent-700 dark:text-accent-400';
    eyebrow.setAttribute('data-i18n', 'modal.eyebrow');
    eyebrow.textContent = t('modal.eyebrow');

    const title = document.createElement('h3');
    title.id = 'picto-save-modal-title';
    title.className = 'font-display truncate text-lg font-medium text-stone-900 dark:text-stone-50';

    const sub = document.createElement('p');
    sub.id = 'picto-save-modal-meta';
    sub.className = 'truncate text-xs text-stone-600 dark:text-stone-400';

    titleWrap.append(eyebrow, title, sub);
    artSummary.append(thumb, titleWrap);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.dataset.saveModalClose = 'true';
    closeBtn.className =
      'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-stone-600 transition hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100';
    closeBtn.setAttribute('data-i18n-aria', 'modal.closeAria');
    closeBtn.setAttribute('aria-label', t('modal.closeAria'));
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
    formLabel.setAttribute('data-i18n', 'modal.createLabel');
    formLabel.textContent = t('modal.createLabel');

    const inputRow = document.createElement('div');
    inputRow.className = 'mt-2 flex gap-2';

    const input = document.createElement('input');
    input.id = 'picto-save-modal-new-input';
    input.type = 'text';
    input.maxLength = MAX_TITLE_LENGTH;
    input.setAttribute('data-i18n-placeholder', 'modal.createPlaceholder');
    input.placeholder = t('modal.createPlaceholder');
    input.autocomplete = 'off';
    input.className =
      'flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-600 transition focus:border-accent-500 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:placeholder:text-stone-400';

    const createBtn = document.createElement('button');
    createBtn.type = 'submit';
    createBtn.className =
      'shrink-0 rounded-xl bg-accent-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-accent-700 dark:bg-accent-600 dark:hover:bg-accent-700';
    createBtn.setAttribute('data-i18n', 'modal.createBtn');
    createBtn.textContent = t('modal.createBtn');

    inputRow.append(input, createBtn);

    const errText = document.createElement('p');
    errText.id = 'picto-save-modal-error';
    errText.setAttribute('role', 'alert');
    errText.className = 'mt-1.5 hidden text-xs font-medium text-red-700 dark:text-red-400';

    form.append(formLabel, inputRow, errText);

    const bottomRow = document.createElement('div');
    bottomRow.className = 'mt-4 flex items-center justify-between gap-2';

    const manageLink = document.createElement('a');
    manageLink.href = 'collections.html';
    manageLink.className =
      'inline-flex items-center py-1.5 text-xs font-semibold text-accent-700 transition hover:text-accent-800 dark:text-accent-400 dark:hover:text-accent-300';
    manageLink.setAttribute('data-i18n', 'modal.openStudio');
    manageLink.textContent = t('modal.openStudio');

    const doneBtn = document.createElement('button');
    doneBtn.type = 'button';
    doneBtn.dataset.saveModalDone = 'true';
    doneBtn.className =
      'rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-700 dark:bg-stone-100 dark:text-stone-950 dark:hover:bg-stone-300';
    doneBtn.setAttribute('data-i18n', 'modal.done');
    doneBtn.textContent = t('modal.done');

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
        errText.textContent = t('err.emptyColName');
        errText.classList.remove('hidden');
        input.focus();
        return;
      }
      if (res.status === 'duplicate') {
        errText.textContent = t('err.duplicateColShort');
        errText.classList.remove('hidden');
        input.focus();
        return;
      }
      if (res.status === 'limit') {
        errText.textContent = t('err.maxColsShort', { max: MAX_COLLECTIONS });
        errText.classList.remove('hidden');
        return;
      }
      if (res.status === 'created' && res.collection) {
        input.value = '';
        errText.textContent = '';
        errText.classList.add('hidden');
        showToast(
          t('toast.createdAndAdded', {
            col: displayCollectionTitle(res.collection.title),
            art: getArtworkTitle(this.currentArtwork),
          }),
          'success',
        );
        this.renderChecklist();
      } else {
        errText.textContent = t('err.storageSaveNew');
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

  renderHeader() {
    if (!this.modal || !this.currentArtwork) {
      return;
    }
    const artwork = this.currentArtwork;
    const artTitle = getArtworkTitle(artwork);
    const thumb = /** @type {HTMLImageElement | null} */ (
      this.modal.querySelector('#picto-save-modal-thumb')
    );
    const title = this.modal.querySelector('#picto-save-modal-title');
    const meta = this.modal.querySelector('#picto-save-modal-meta');

    if (thumb) {
      thumb.src = artwork.thumb || artwork.image;
      thumb.alt = artTitle;
    }
    if (title) {
      title.textContent = artTitle;
    }
    if (meta) {
      meta.textContent = `${t('gallery.modelPrefix', { model: artwork.artist })} · ${translateStyle(artwork.technique)}`;
    }
  }

  open(artwork, triggerEl = null) {
    this.currentArtwork = artwork;
    this.lastTrigger = triggerEl;
    const modal = this.ensureDom();
    applyTranslations(modal);
    this.renderHeader();

    const errText = modal.querySelector('#picto-save-modal-error');
    const newInput = /** @type {HTMLInputElement | null} */ (
      modal.querySelector('#picto-save-modal-new-input')
    );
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
    window.addEventListener?.('picto:lang-changed', this.boundLangSync);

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
    const artTitle = getArtworkTitle(artwork);
    list.replaceChildren();

    state.collections.forEach((col) => {
      const checked = col.items.includes(artwork.id);
      const isFull = !checked && col.items.length >= MAX_COLLECTION_ITEMS;
      const isActive = col.id === state.activeCollectionId;
      const colTitle = displayCollectionTitle(col.title);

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
        checked ? t('modal.checkboxRemove', { title: colTitle }) : t('modal.checkboxAdd', { title: colTitle }),
      );

      checkbox.addEventListener('change', () => {
        const result = toggleArtworkInCollection(artwork.id, col.id);
        if (result.status === 'added') {
          showToast(t('toast.added', { art: artTitle, col: colTitle }), 'success');
        } else if (result.status === 'removed') {
          showToast(t('toast.removed', { art: artTitle, col: colTitle }), 'info');
        } else if (result.status === 'limit') {
          checkbox.checked = false;
          showToast(
            t('toast.limitReached', { col: colTitle, max: MAX_COLLECTION_ITEMS }),
            'error',
          );
        } else {
          checkbox.checked = checked;
          showToast(t('err.storageUpdateCol'), 'error');
        }
        this.renderChecklist();
      });

      const nameWrap = document.createElement('div');
      nameWrap.className = 'flex items-center gap-2 min-w-0';

      const nameText = document.createElement('span');
      nameText.className = 'truncate text-sm font-medium text-stone-900 dark:text-stone-100';
      nameText.textContent = colTitle;
      nameWrap.appendChild(nameText);

      if (isActive) {
        const activeTag = document.createElement('span');
        activeTag.className =
          'shrink-0 rounded-full bg-accent-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent-700 dark:bg-accent-950/60 dark:text-accent-300';
        activeTag.textContent = t('home.activeBadge');
        nameWrap.appendChild(activeTag);
      }

      left.append(checkbox, nameWrap);

      const countSpan = document.createElement('span');
      countSpan.className = isFull
        ? 'font-mono-meta shrink-0 text-xs font-medium text-red-700 dark:text-red-400'
        : 'font-mono-meta shrink-0 text-xs text-stone-600 dark:text-stone-400';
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
    window.removeEventListener?.('picto:lang-changed', this.boundLangSync);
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
  heading.textContent = t('gallery.errorHeading');

  const body = document.createElement('p');
  body.className = 'mx-auto mt-2 max-w-md text-sm text-stone-600 dark:text-stone-400';
  body.textContent = message;

  const retryBtn = document.createElement('button');
  retryBtn.type = 'button';
  retryBtn.className =
    'mt-5 inline-flex items-center justify-center rounded-xl bg-accent-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-700 dark:bg-accent-600 dark:hover:bg-accent-700';
  retryBtn.textContent = t('gallery.retryLoading');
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
  const colLabel = displayCollectionTitle(activeCollectionTitle);
  button.setAttribute('aria-pressed', String(savedInActive));
  button.setAttribute(
    'aria-label',
    savedInActive
      ? t('gallery.removeFromColAria', { title: artworkTitle, collection: colLabel })
      : t('gallery.addToColAria', { title: artworkTitle, collection: colLabel }),
  );
  button.setAttribute(
    'title',
    savedInActive
      ? t('gallery.removeFromColTitle', { collection: colLabel })
      : t('gallery.addToColTitle', { collection: colLabel }),
  );

  if (savedInActive) {
    button.className =
      'inline-flex items-center justify-center gap-1 rounded-xl border border-sage-600/35 bg-sage-50 px-3 py-2 text-xs font-semibold text-sage-700 transition hover:bg-sage-100 dark:border-sage-500/40 dark:bg-sage-950/60 dark:text-sage-300 dark:hover:bg-sage-900/60';
    button.textContent = t('gallery.savedBtn');
  } else {
    button.className =
      'inline-flex items-center justify-center gap-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800 transition hover:border-accent-500 hover:text-accent-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100 dark:hover:border-accent-400 dark:hover:text-accent-300';
    button.textContent = t('gallery.saveBtn');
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
    t('gallery.chooseColsAria', { title: artworkTitle, count: membershipCount }),
  );

  if (membershipCount > 0) {
    button.className =
      'inline-flex items-center justify-center gap-1 rounded-xl border border-accent-500/35 bg-accent-50 px-2.5 py-2 text-xs font-semibold text-accent-700 transition hover:bg-accent-100 dark:border-accent-400/35 dark:bg-accent-950/50 dark:text-accent-300 dark:hover:bg-accent-900/50';
    button.textContent = formatCountPhrase('listsBadge', membershipCount);
  } else {
    button.className =
      'inline-flex items-center justify-center gap-1 rounded-xl border border-stone-200 bg-[#F7F5F0] px-2.5 py-2 text-xs font-medium text-stone-600 transition hover:border-stone-400 hover:text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-400 dark:hover:border-stone-500 dark:hover:text-stone-200';
    button.textContent = t('gallery.listsBtn');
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
  const artTitle = getArtworkTitle(artwork);
  const genreLabel = translateGenre(artwork.genre);
  const styleLabel = translateStyle(artwork.technique);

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
    t('gallery.enlargeAria', { title: artTitle, model: artwork.artist }),
  );
  mediaButton.addEventListener('click', () => {
    lightbox.openAt(index, mediaButton);
  });

  const img = document.createElement('img');
  img.src = artwork.thumb || artwork.image;
  if (artwork.thumb) {
    img.srcset = `${artwork.thumb} 600w, ${artwork.image} ${Number(artwork.width) || 1200}w`;
    img.sizes = '(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 380px';
  }
  img.alt = t('art.imgAltFull', {
    title: artTitle,
    model: artwork.artist,
    style: styleLabel,
    genre: genreLabel,
  });
  img.width = 600;
  img.height = 400;
  img.loading = index < 3 ? 'eager' : 'lazy';
  if (index === 0) {
    img.setAttribute('fetchpriority', 'high');
  }
  img.decoding = 'async';
  img.className = 'artwork-card-image h-full w-full object-cover';

  const zoomHint = document.createElement('span');
  zoomHint.className =
    'pointer-events-none absolute bottom-3 right-3 rounded-full bg-stone-950/75 px-3 py-1 text-xs font-medium text-white opacity-0 backdrop-blur-sm transition group-hover:opacity-100 group-focus-within:opacity-100';
  zoomHint.textContent = t('gallery.viewFullscreen');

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
  genreTag.textContent = genreLabel;

  const techTag = document.createElement('span');
  techTag.className =
    'rounded-full bg-stone-100 px-2.5 py-0.5 text-stone-700 dark:bg-stone-800 dark:text-stone-300';
  techTag.textContent = styleLabel;

  tagsRow.append(genreTag, techTag);

  const titleEl = document.createElement('h2');
  titleEl.className =
    'font-display mt-3 text-xl font-medium leading-snug text-stone-900 dark:text-stone-50';
  titleEl.textContent = artTitle;

  const artistRow = document.createElement('p');
  artistRow.className = 'mt-1 text-sm font-medium text-stone-600 dark:text-stone-400';
  artistRow.textContent = artwork.year
    ? t('gallery.modelYearPrefix', { model: artwork.artist, year: artwork.year })
    : t('gallery.modelPrefix', { model: artwork.artist });

  const descEl = document.createElement('p');
  descEl.className =
    'mt-2.5 flex-1 text-sm leading-relaxed text-stone-600 dark:text-stone-400';
  descEl.textContent = getArtworkDescription(artwork);

  const actionsRow = document.createElement('div');
  actionsRow.className =
    'mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-4 dark:border-stone-800';

  const viewBtn = document.createElement('button');
  viewBtn.type = 'button';
  viewBtn.className =
    'inline-flex items-center gap-1 py-1.5 px-1 -ml-1 text-xs font-semibold text-stone-700 transition hover:text-accent-700 dark:text-stone-300 dark:hover:text-accent-400';
  viewBtn.textContent = t('gallery.enlarge');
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
    artTitle,
    activeCol.title,
  );

  saveBtn.addEventListener('click', () => {
    const target = getActiveCollection();
    const result = toggleArtworkInCollection(artwork.id, target.id);
    const currentTitle = getArtworkTitle(artwork);
    if (result.status === 'added' && result.collection) {
      showToast(
        t('toast.added', { art: currentTitle, col: displayCollectionTitle(result.collection.title) }),
        'success',
      );
    } else if (result.status === 'removed' && result.collection) {
      showToast(
        t('toast.removed', {
          art: currentTitle,
          col: displayCollectionTitle(result.collection.title),
        }),
        'info',
      );
    } else if (result.status === 'limit' && result.collection) {
      showToast(
        t('toast.limitSwitch', {
          col: displayCollectionTitle(result.collection.title),
          max: MAX_COLLECTION_ITEMS,
        }),
        'error',
      );
    } else {
      showToast(t('err.storageUpdateCol'), 'error');
    }
  });

  const listsBtn = document.createElement('button');
  listsBtn.type = 'button';
  listsBtn.dataset.collectionPickerId = artwork.id;
  styleListsPickerButton(listsBtn, membershipCount, artTitle);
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
 * Keeps canonical option values intact while supporting localized display labels.
 * @param {HTMLSelectElement | null} select
 * @param {string[]} values
 * @param {string} defaultLabel
 * @param {string} [initialValue='']
 * @param {(val: string) => string} [labelFormatter]
 */
function populateSelect(
  select,
  values,
  defaultLabel,
  initialValue = '',
  labelFormatter = (val) => val,
) {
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
    opt.textContent = labelFormatter(value);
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
  const resetBtn = /** @type {HTMLButtonElement | null} */ (
    document.getElementById('filter-reset')
  );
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
      opt.textContent = `${displayCollectionTitle(col.title)} (${col.items.length}/${MAX_COLLECTION_ITEMS})`;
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
        styleQuickSaveButton(button, activeSet.has(id), getArtworkTitle(art), activeCol.title);
      }
    });

    grid.querySelectorAll('[data-collection-picker-id]').forEach((btn) => {
      const button = /** @type {HTMLButtonElement} */ (btn);
      const id = button.dataset.collectionPickerId || '';
      const art = allArtworks.find((item) => item.id === id);
      if (art) {
        const count = getCollectionsContainingArtwork(id).length;
        styleListsPickerButton(button, count, getArtworkTitle(art));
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
      showToast(
        t('toast.targetSwitched', { col: displayCollectionTitle(res.activeCollection.title) }),
        'info',
        2400,
      );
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
        newColError.textContent = t('err.emptyColNameShort');
        newColError.classList.remove('hidden');
      }
      newColInput.focus();
      return;
    }
    if (res.status === 'duplicate') {
      if (newColError) {
        newColError.textContent = t('err.duplicateColShort');
        newColError.classList.remove('hidden');
      }
      newColInput.focus();
      return;
    }
    if (res.status === 'limit') {
      if (newColError) {
        newColError.textContent = t('err.maxColsShort', { max: MAX_COLLECTIONS });
        newColError.classList.remove('hidden');
      }
      return;
    }
    if (res.status === 'created' && res.collection) {
      setNewColFormOpen(false);
      showToast(
        t('toast.createdActive', { col: displayCollectionTitle(res.collection.title) }),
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

  const populateFilterSelects = (genreVal, artistVal, techniqueVal) => {
    populateSelect(
      genreSelect,
      getUniqueFieldValues(allArtworks, 'genre'),
      t('gallery.allGenres'),
      genreVal,
      translateGenre,
    );
    populateSelect(
      artistSelect,
      getUniqueFieldValues(allArtworks, 'artist'),
      t('gallery.allModels'),
      artistVal,
    );
    populateSelect(
      techniqueSelect,
      getUniqueFieldValues(allArtworks, 'technique'),
      t('gallery.allStyles'),
      techniqueVal,
      translateStyle,
    );
  };

  const renderActiveChips = (filters) => {
    if (!activeFiltersContainer) {
      return;
    }
    activeFiltersContainer.replaceChildren();

    const entries = [
      {
        label: t('gallery.chipGenre'),
        value: filters.genre,
        displayValue: filters.genre ? translateGenre(filters.genre) : '',
        clear: () => genreSelect && (genreSelect.value = ''),
      },
      {
        label: t('gallery.chipModel'),
        value: filters.artist,
        displayValue: filters.artist,
        clear: () => artistSelect && (artistSelect.value = ''),
      },
      {
        label: t('gallery.chipStyle'),
        value: filters.technique,
        displayValue: filters.technique ? translateStyle(filters.technique) : '',
        clear: () => techniqueSelect && (techniqueSelect.value = ''),
      },
      {
        label: t('gallery.chipSearch'),
        value: filters.query.trim(),
        displayValue: filters.query.trim(),
        clear: () => searchInput && (searchInput.value = ''),
      },
    ].filter((entry) => entry.value);

    activeFiltersContainer.classList.toggle('hidden', entries.length === 0);
    activeFiltersContainer.classList.toggle('flex', entries.length > 0);

    entries.forEach((entry) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className =
        'inline-flex items-center gap-1.5 rounded-full border border-accent-500/30 bg-accent-50 px-3 py-1.5 text-xs font-medium text-accent-700 transition hover:bg-accent-100 dark:border-accent-400/30 dark:bg-accent-950/50 dark:text-accent-300';
      chip.textContent = `${entry.label}: ${entry.displayValue} ×`;
      chip.setAttribute(
        'aria-label',
        t('gallery.removeFilterAria', { label: entry.label, value: entry.displayValue }),
      );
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
      resultsSummary.textContent = formatCountPhrase('showing', filtered.length, allArtworks.length);
    }

    const hasActiveFilter = Boolean(
      filters.genre || filters.artist || filters.technique || filters.query.trim(),
    );
    if (resetBtn) {
      resetBtn.disabled = !hasActiveFilter;
      resetBtn.classList.toggle('opacity-50', !hasActiveFilter);
      resetBtn.classList.toggle('cursor-not-allowed', !hasActiveFilter);
    }

    grid.replaceChildren();

    if (filtered.length === 0) {
      const emptyBox = document.createElement('div');
      emptyBox.className =
        'col-span-full rounded-2xl border border-dashed border-stone-300 bg-white/70 px-6 py-14 text-center dark:border-stone-700 dark:bg-stone-900/60';

      const emptyTitle = document.createElement('h3');
      emptyTitle.className = 'font-display text-2xl font-medium text-stone-900 dark:text-stone-100';
      emptyTitle.textContent = t('gallery.emptyTitle');

      const emptyText = document.createElement('p');
      emptyText.className = 'mx-auto mt-2 max-w-md text-sm text-stone-600 dark:text-stone-400';
      emptyText.textContent = t('gallery.emptyBody');

      const emptyResetBtn = document.createElement('button');
      emptyResetBtn.type = 'button';
      emptyResetBtn.className =
        'mt-6 inline-flex items-center justify-center rounded-xl bg-accent-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-700 dark:bg-accent-600 dark:hover:bg-accent-700';
      emptyResetBtn.textContent = t('gallery.resetFilters');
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
      resultsSummary.textContent = t('gallery.loadingCatalog');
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

      populateFilterSelects(
        params.get('genre') || '',
        params.get('artist') || '',
        params.get('technique') || '',
      );
      if (searchInput && params.get('q')) {
        searchInput.value = params.get('q') || '';
      }

      renderFilteredGallery();
    } catch (error) {
      grid.replaceChildren(
        buildErrorBanner(
          error instanceof Error ? error.message : t('gallery.unexpectedError'),
          loadCatalog,
        ),
      );
      if (resultsSummary) {
        resultsSummary.textContent = t('gallery.catalogUnavailable');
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

  window.addEventListener('picto:lang-changed', () => {
    syncTargetCollectionSelect();
    if (allArtworks.length > 0) {
      const current = getCurrentFilters();
      populateFilterSelects(current.genre, current.artist, current.technique);
      renderFilteredGallery();
    }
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
  const colLabel = displayCollectionTitle(collectionTitle);

  if (artworks.length === 0) {
    wrap.className += ' flex flex-col items-center justify-center gap-1 p-4 text-center';
    const icon = document.createElement('span');
    icon.className = 'font-mono-meta text-lg text-stone-600 dark:text-stone-400';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = '□';

    const label = document.createElement('span');
    label.className = 'text-xs text-stone-600 dark:text-stone-400';
    label.textContent = t('home.emptyBoard');

    wrap.append(icon, label);
    return wrap;
  }

  if (artworks.length === 1) {
    const img = document.createElement('img');
    img.src = artworks[0].thumb || artworks[0].image;
    img.alt = t('mosaic.coverAlt', { col: colLabel, art: getArtworkTitle(artworks[0]) });
    img.width = 600;
    img.height = 400;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.className = 'h-full w-full object-cover transition duration-500 group-hover:scale-105';
    wrap.appendChild(img);
    return wrap;
  }

  if (artworks.length === 2) {
    const grid = document.createElement('div');
    grid.className = 'grid h-full w-full grid-cols-2 gap-0.5 bg-white dark:bg-stone-900';
    artworks.slice(0, 2).forEach((art) => {
      const img = document.createElement('img');
      img.src = art.thumb || art.image;
      img.alt = t('mosaic.itemAlt', { art: getArtworkTitle(art), col: colLabel });
      img.width = 300;
      img.height = 400;
      img.loading = 'lazy';
      img.decoding = 'async';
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
  first.src = artworks[0].thumb || artworks[0].image;
  first.alt = t('mosaic.itemAlt', { art: getArtworkTitle(artworks[0]), col: colLabel });
  first.width = 400;
  first.height = 400;
  first.loading = 'lazy';
  first.decoding = 'async';
  first.className = 'col-span-2 row-span-2 h-full w-full object-cover';

  const second = document.createElement('img');
  second.src = artworks[1].thumb || artworks[1].image;
  second.alt = t('mosaic.itemAlt', { art: getArtworkTitle(artworks[1]), col: colLabel });
  second.width = 200;
  second.height = 200;
  second.loading = 'lazy';
  second.decoding = 'async';
  second.className = 'h-full w-full object-cover';

  const third = document.createElement('img');
  third.src = artworks[2].thumb || artworks[2].image;
  third.alt = t('mosaic.itemAlt', { art: getArtworkTitle(artworks[2]), col: colLabel });
  third.width = 200;
  third.height = 200;
  third.loading = 'lazy';
  third.decoding = 'async';
  third.className = 'h-full w-full object-cover';

  grid.append(first, second, third);
  wrap.appendChild(grid);
  return wrap;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initGalleryPage);
} else {
  initGalleryPage();
}
