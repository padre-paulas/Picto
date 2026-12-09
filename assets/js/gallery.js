/**
 * Picto — Gallery Filtering, Card Rendering, Lightbox & Home Exhibition Preview
 * Implements multi-criteria AND filtering (Genre, Artist, Technique, Search),
 * GLightbox integration with an accessible built-in fallback modal, and XSS-safe DOM creation.
 */

import {
  MAX_COLLECTION_ITEMS,
  fetchCatalogData,
  getCollection,
  isArtworkInCollection,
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
 * Create a lightweight accessible fallback lightbox modal if GLightbox CDN is unavailable.
 */
function createFallbackLightbox() {
  let modal = document.getElementById('picto-fallback-lightbox');
  if (modal) {
    return modal;
  }

  modal = document.createElement('div');
  modal.id = 'picto-fallback-lightbox';
  modal.className =
    'picto-modal-backdrop fixed inset-0 z-50 hidden items-center justify-center p-4 sm:p-6';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'picto-lb-title');

  const panel = document.createElement('div');
  panel.className =
    'relative w-full max-w-4xl overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl dark:border-stone-800 dark:bg-stone-900';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.dataset.lbClose = 'true';
  closeBtn.className =
    'absolute right-3 top-3 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-stone-950/75 text-lg font-semibold text-white transition hover:bg-stone-950';
  closeBtn.setAttribute('aria-label', 'Close enlarged artwork view');
  closeBtn.textContent = '×';

  const imgWrap = document.createElement('div');
  imgWrap.className = 'bg-stone-950/95 flex items-center justify-center max-h-[70vh] overflow-hidden';

  const img = document.createElement('img');
  img.id = 'picto-lb-image';
  img.className = 'max-h-[70vh] w-auto object-contain';
  img.alt = '';

  imgWrap.appendChild(img);

  const caption = document.createElement('div');
  caption.className = 'p-5 sm:p-6 flex flex-col gap-2';

  const metaRow = document.createElement('div');
  metaRow.className = 'flex flex-wrap items-center justify-between gap-2';

  const title = document.createElement('h3');
  title.id = 'picto-lb-title';
  title.className = 'font-display text-2xl font-medium text-stone-900 dark:text-stone-100';

  const meta = document.createElement('p');
  meta.id = 'picto-lb-meta';
  meta.className = 'text-sm font-medium text-accent-600 dark:text-accent-400';

  const desc = document.createElement('p');
  desc.id = 'picto-lb-desc';
  desc.className = 'text-sm leading-relaxed text-stone-600 dark:text-stone-300';

  const navRow = document.createElement('div');
  navRow.className = 'mt-2 flex items-center justify-between border-t border-stone-200 pt-3 dark:border-stone-800';

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.dataset.lbPrev = 'true';
  prevBtn.className =
    'rounded-lg border border-stone-300 px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800';
  prevBtn.textContent = '← Previous';

  const counter = document.createElement('span');
  counter.id = 'picto-lb-counter';
  counter.className = 'font-mono-meta text-xs text-stone-500 dark:text-stone-400';

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.dataset.lbNext = 'true';
  nextBtn.className =
    'rounded-lg border border-stone-300 px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800';
  nextBtn.textContent = 'Next →';

  navRow.append(prevBtn, counter, nextBtn);
  metaRow.append(title, meta);
  caption.append(metaRow, desc, navRow);
  panel.append(closeBtn, imgWrap, caption);
  modal.appendChild(panel);
  document.body.appendChild(modal);

  return modal;
}

/**
 * Lightbox controller that prefers CDN GLightbox and seamlessly falls back to a native accessible modal.
 */
export class ArtworkLightboxController {
  constructor() {
    this.glightboxInstance = null;
    this.artworks = [];
    this.currentIndex = 0;
    this.lastTrigger = null;
    this.boundKeyHandler = (event) => this.handleKeydown(event);
  }

  /**
   * Bind a list of currently rendered artworks to the lightbox.
   * @param {Array<Record<string, any>>} artworks
   */
  setArtworks(artworks) {
    this.artworks = artworks;
    if (this.glightboxInstance && typeof this.glightboxInstance.destroy === 'function') {
      this.glightboxInstance.destroy();
      this.glightboxInstance = null;
    }

    if (typeof window.GLightbox === 'function' && artworks.length > 0) {
      const elements = artworks.map((art) => ({
        href: art.image,
        type: 'image',
        title: art.title,
        description: `Model: ${art.artist} · ${art.technique} · ${art.genre}${art.year ? ` (${art.year})` : ''}${
          art.description ? ` — ${art.description}` : ''
        }`,
      }));

      this.glightboxInstance = window.GLightbox({
        elements,
        touchNavigation: true,
        loop: artworks.length > 1,
        closeOnOutsideClick: true,
        zoomable: true,
      });
    }
  }

  /**
   * Open the enlarged artwork view at the specified index.
   * @param {number} index
   * @param {HTMLElement | null} [triggerEl]
   */
  openAt(index, triggerEl = null) {
    if (index < 0 || index >= this.artworks.length) {
      return;
    }
    this.currentIndex = index;
    this.lastTrigger = triggerEl;

    if (this.glightboxInstance && typeof this.glightboxInstance.openAt === 'function') {
      this.glightboxInstance.openAt(index);
      return;
    }

    this.openFallbackModal(index);
  }

  openFallbackModal(index) {
    const modal = createFallbackLightbox();
    this.renderFallbackSlide(modal, index);
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.body.style.overflow = 'hidden';

    if (!modal.dataset.bound) {
      modal.dataset.bound = 'true';
      modal.addEventListener('click', (event) => {
        if (event.target === modal) {
          this.closeFallbackModal();
        }
      });
      modal.querySelector('[data-lb-close]')?.addEventListener('click', () => {
        this.closeFallbackModal();
      });
      modal.querySelector('[data-lb-prev]')?.addEventListener('click', () => {
        this.stepFallback(-1);
      });
      modal.querySelector('[data-lb-next]')?.addEventListener('click', () => {
        this.stepFallback(1);
      });
    }

    document.addEventListener('keydown', this.boundKeyHandler);
    /** @type {HTMLElement | null} */ (modal.querySelector('[data-lb-close]'))?.focus();
  }

  renderFallbackSlide(modal, index) {
    const art = this.artworks[index];
    if (!art) {
      return;
    }
    const img = /** @type {HTMLImageElement | null} */ (modal.querySelector('#picto-lb-image'));
    const title = modal.querySelector('#picto-lb-title');
    const meta = modal.querySelector('#picto-lb-meta');
    const desc = modal.querySelector('#picto-lb-desc');
    const counter = modal.querySelector('#picto-lb-counter');
    const prevBtn = /** @type {HTMLButtonElement | null} */ (modal.querySelector('[data-lb-prev]'));
    const nextBtn = /** @type {HTMLButtonElement | null} */ (modal.querySelector('[data-lb-next]'));

    if (img) {
      img.src = art.image;
      img.alt = `${art.title} generated by ${art.artist} (${art.technique})`;
    }
    if (title) {
      title.textContent = art.title;
    }
    if (meta) {
      meta.textContent = `Model: ${art.artist} · ${art.technique} · ${art.genre}${art.year ? ` (${art.year})` : ''}`;
    }
    if (desc) {
      desc.textContent = art.description || '';
    }
    if (counter) {
      counter.textContent = `${index + 1} / ${this.artworks.length}`;
    }
    const showNav = this.artworks.length > 1;
    if (prevBtn) {
      prevBtn.disabled = !showNav;
      prevBtn.classList.toggle('opacity-40', !showNav);
    }
    if (nextBtn) {
      nextBtn.disabled = !showNav;
      nextBtn.classList.toggle('opacity-40', !showNav);
    }
  }

  stepFallback(delta) {
    if (this.artworks.length <= 1) {
      return;
    }
    const modal = document.getElementById('picto-fallback-lightbox');
    if (!modal) {
      return;
    }
    this.currentIndex = (this.currentIndex + delta + this.artworks.length) % this.artworks.length;
    this.renderFallbackSlide(modal, this.currentIndex);
  }

  closeFallbackModal() {
    const modal = document.getElementById('picto-fallback-lightbox');
    if (!modal) {
      return;
    }
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    document.body.style.overflow = '';
    document.removeEventListener('keydown', this.boundKeyHandler);
    this.lastTrigger?.focus();
  }

  handleKeydown(event) {
    if (event.key === 'Escape') {
      this.closeFallbackModal();
    } else if (event.key === 'ArrowLeft') {
      this.stepFallback(-1);
    } else if (event.key === 'ArrowRight') {
      this.stepFallback(1);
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
 * Apply visual styling and labels to a "Save to Collection" toggle button.
 * @param {HTMLButtonElement} button
 * @param {boolean} saved
 * @param {string} artworkTitle
 */
function styleCollectionButton(button, saved, artworkTitle) {
  button.setAttribute('aria-pressed', String(saved));
  button.setAttribute(
    'aria-label',
    saved
      ? `Remove ${artworkTitle} from your collection`
      : `Add ${artworkTitle} to your collection`,
  );

  if (saved) {
    button.className =
      'inline-flex items-center justify-center gap-1.5 rounded-xl border border-sage-600/30 bg-sage-50 px-3.5 py-2 text-xs font-semibold text-sage-700 transition hover:bg-sage-100 dark:border-sage-500/40 dark:bg-sage-950/60 dark:text-sage-300 dark:hover:bg-sage-900/60';
    button.textContent = '✓ In Collection';
  } else {
    button.className =
      'inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 transition hover:border-accent-500 hover:text-accent-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100 dark:hover:border-accent-400 dark:hover:text-accent-300';
    button.textContent = '+ Add to Collection';
  }
}

/**
 * Build an accessible artwork card element strictly with DOM APIs and textContent.
 * @param {Record<string, any>} artwork
 * @param {number} index
 * @param {ArtworkLightboxController} lightbox
 * @returns {HTMLElement}
 */
function buildArtworkCard(artwork, index, lightbox) {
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

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.dataset.collectionToggleId = artwork.id;
  styleCollectionButton(saveBtn, isArtworkInCollection(artwork.id), artwork.title);

  saveBtn.addEventListener('click', () => {
    const result = toggleArtworkInCollection(artwork.id);
    if (result.status === 'added') {
      styleCollectionButton(saveBtn, true, artwork.title);
      showToast(`Added "${artwork.title}" to ${result.collection.title}.`, 'success');
    } else if (result.status === 'removed') {
      styleCollectionButton(saveBtn, false, artwork.title);
      showToast(`Removed "${artwork.title}" from ${result.collection.title}.`, 'info');
    } else if (result.status === 'limit') {
      showToast(
        `Collection limit reached (${MAX_COLLECTION_ITEMS} artworks max). Remove an artwork to add another.`,
        'error',
      );
    } else {
      showToast('Could not update your collection in browser storage.', 'error');
    }
  });

  actionsRow.append(viewBtn, saveBtn);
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

  const lightbox = new ArtworkLightboxController();
  let allArtworks = [];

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
      fragment.appendChild(buildArtworkCard(artwork, index, lightbox));
    });
    grid.appendChild(fragment);
  };

  const loadCatalog = async () => {
    grid.replaceChildren();
    if (resultsSummary) {
      resultsSummary.textContent = 'Loading exhibition catalog…';
    }

    // Minimalist loading skeletons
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

  window.addEventListener('picto:collection-changed', () => {
    const savedSet = new Set(getCollection().items);
    grid.querySelectorAll('[data-collection-toggle-id]').forEach((btn) => {
      const button = /** @type {HTMLButtonElement} */ (btn);
      const id = button.dataset.collectionToggleId || '';
      const art = allArtworks.find((item) => item.id === id);
      if (art) {
        styleCollectionButton(button, savedSet.has(id), art.title);
      }
    });
  });

  await loadCatalog();
}

/**
 * Initialize the Home page (index.html) exhibition slider, category previews & collection summary.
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
    const collection = getCollection();
    const artworkMap = new Map(catalogArtworks.map((item) => [item.id, item]));
    const savedArtworks = collection.items
      .map((id) => artworkMap.get(id))
      .filter(Boolean);

    collectionPreview.replaceChildren();

    const header = document.createElement('div');
    header.className = 'flex flex-wrap items-end justify-between gap-4';

    const titleGroup = document.createElement('div');
    const eyebrow = document.createElement('p');
    eyebrow.className =
      'font-mono-meta text-xs uppercase tracking-widest text-accent-600 dark:text-accent-400';
    eyebrow.textContent = 'Browser-Saved AI Moodboard';

    const heading = document.createElement('h2');
    heading.className = 'font-display mt-1 text-3xl font-medium text-stone-900 dark:text-stone-50';
    heading.textContent = collection.title;

    const subtitle = document.createElement('p');
    subtitle.className = 'mt-1.5 text-sm text-stone-600 dark:text-stone-400';
    subtitle.textContent =
      savedArtworks.length > 0
        ? `${savedArtworks.length} of ${MAX_COLLECTION_ITEMS} AI art references saved locally in your browser.`
        : 'No references saved yet. Bookmark AI-generated style studies in the gallery to assemble a personal inspiration board without signing up.';

    titleGroup.append(eyebrow, heading, subtitle);

    const openLink = document.createElement('a');
    openLink.href = savedArtworks.length > 0 ? 'collections.html' : 'gallery.html';
    openLink.className =
      'inline-flex items-center gap-2 rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-600 dark:bg-stone-100 dark:text-stone-950 dark:hover:bg-accent-400 dark:hover:text-stone-950';
    openLink.textContent =
      savedArtworks.length > 0 ? 'Manage Collection →' : 'Start Curating →';

    header.append(titleGroup, openLink);
    collectionPreview.appendChild(header);

    if (savedArtworks.length > 0) {
      const thumbsGrid = document.createElement('div');
      thumbsGrid.className = 'mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4';

      savedArtworks.slice(0, 4).forEach((art) => {
        const card = document.createElement('a');
        card.href = 'collections.html';
        card.className =
          'group overflow-hidden rounded-xl border border-stone-200 bg-white transition hover:border-accent-400 dark:border-stone-800 dark:bg-stone-900';

        const img = document.createElement('img');
        img.src = art.image;
        img.alt = `${art.title} generated by ${art.artist}`;
        img.width = Number(art.width) || 1200;
        img.height = Number(art.height) || 800;
        img.loading = 'lazy';
        img.className = 'aspect-[3/2] w-full object-cover transition duration-300 group-hover:scale-105';

        const meta = document.createElement('div');
        meta.className = 'p-3';

        const t = document.createElement('p');
        t.className = 'truncate text-sm font-semibold text-stone-900 dark:text-stone-100';
        t.textContent = art.title;

        const a = document.createElement('p');
        a.className = 'truncate text-xs text-stone-500 dark:text-stone-400';
        a.textContent = art.artist;

        meta.append(t, a);
        card.append(img, meta);
        thumbsGrid.appendChild(card);
      });

      collectionPreview.appendChild(thumbsGrid);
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
          // Graceful CSS grid fallback if Swiper CDN is unreachable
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
          footer.className = 'flex items-center justify-between p-4';

          const info = document.createElement('div');
          const name = document.createElement('h3');
          name.className = 'font-display text-lg font-medium text-stone-900 dark:text-stone-100';
          name.textContent = genre;

          const countText = document.createElement('p');
          countText.className = 'text-xs text-stone-500 dark:text-stone-400';
          countText.textContent = `${matching.length} curated ${
            matching.length === 1 ? 'piece' : 'pieces'
          }`;

          info.append(name, countText);

          const arrow = document.createElement('span');
          arrow.className =
            'inline-flex h-8 w-8 items-center justify-center rounded-full bg-stone-100 text-sm text-stone-700 transition group-hover:bg-accent-600 group-hover:text-white dark:bg-stone-800 dark:text-stone-300';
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

      // Render Technique Quick Filter Pills
      if (techniquePills) {
        techniquePills.replaceChildren();
        const techniques = getUniqueFieldValues(artworks, 'technique');
        techniques.forEach((technique) => {
          const pill = document.createElement('a');
          pill.href = `gallery.html?technique=${encodeURIComponent(technique)}`;
          pill.className =
            'inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 transition hover:border-accent-500 hover:bg-accent-50 hover:text-accent-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:border-accent-400 dark:hover:bg-accent-950/50 dark:hover:text-accent-300';
          pill.textContent = technique;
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

  window.addEventListener('picto:collection-changed', renderHomeCollectionPreview);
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
