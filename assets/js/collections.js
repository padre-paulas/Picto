/**
 * Picto — Multi-Collection Studio (collections.html)
 * Lets visitors create multiple named collections, switch between boards, rename or delete collections,
 * review per-collection model/genre/style analytics, copy artworks across collections,
 * inspect fullscreen views, remove individual items, or clear a collection in localStorage.
 */

import {
  MAX_COLLECTIONS,
  MAX_COLLECTION_ITEMS,
  MAX_TITLE_LENGTH,
  clearCollectionItems,
  createCollection,
  deleteCollection,
  fetchCatalogData,
  getActiveCollection,
  getCollectionsContainingArtwork,
  getCollectionsState,
  removeArtworkFromCollection,
  renameCollection,
  setActiveCollection,
  showToast,
} from './storage.js';
import {
  ArtworkLightboxController,
  SaveToCollectionsModal,
  buildCollectionCoverMosaic,
  buildErrorBanner,
} from './gallery.js';
import {
  displayCollectionTitle,
  formatCountPhrase,
  getArtworkDescription,
  getArtworkTitle,
  t,
  translateGenre,
  translateStyle,
} from './i18n.js';

async function initCollectionsPage() {
  const grid = document.getElementById('collection-grid');
  const collectionsList = document.getElementById('collections-list');
  if (!grid || !collectionsList) {
    return;
  }

  const countBadge = document.getElementById('collections-count-badge');
  const newForm = /** @type {HTMLFormElement | null} */ (
    document.getElementById('new-collection-form')
  );
  const newInput = /** @type {HTMLInputElement | null} */ (
    document.getElementById('new-collection-input')
  );
  const newCounter = document.getElementById('new-collection-counter');
  const newSubmitBtn = /** @type {HTMLButtonElement | null} */ (
    document.getElementById('new-collection-submit')
  );
  const newError = document.getElementById('new-collection-error');

  const activeHeading = document.getElementById('active-collection-heading');
  const imagesSection = document.getElementById('collection-images-section');
  const imagesHeading = document.getElementById('collection-images-heading');
  const addToActiveLink = /** @type {HTMLAnchorElement | null} */ (
    document.getElementById('add-to-active-gallery-link')
  );

  const titleForm = /** @type {HTMLFormElement | null} */ (
    document.getElementById('collection-title-form')
  );
  const titleInput = /** @type {HTMLInputElement | null} */ (
    document.getElementById('collection-title-input')
  );
  const titleCounter = document.getElementById('collection-title-counter');
  const titleFeedback = document.getElementById('collection-title-feedback');

  const summaryCount = document.getElementById('summary-artwork-count');
  const summaryArtists = document.getElementById('summary-artist-count');
  const summaryGenres = document.getElementById('summary-genres-list');
  const summaryTechniques = document.getElementById('summary-techniques-list');

  const clearBtn = /** @type {HTMLButtonElement | null} */ (
    document.getElementById('clear-collection-btn')
  );
  const clearConfirmBox = document.getElementById('clear-confirm-bar');
  const clearConfirmTitle = document.getElementById('clear-confirm-title');
  const clearConfirmAccept = document.getElementById('clear-confirm-accept');
  const clearConfirmCancel = document.getElementById('clear-confirm-cancel');

  const deleteBtn = /** @type {HTMLButtonElement | null} */ (
    document.getElementById('delete-collection-btn')
  );
  const deleteHint = document.getElementById('delete-collection-hint');
  const deleteConfirmBox = document.getElementById('delete-confirm-bar');
  const deleteConfirmTitle = document.getElementById('delete-confirm-title');
  const deleteConfirmAccept = document.getElementById('delete-confirm-accept');
  const deleteConfirmCancel = document.getElementById('delete-confirm-cancel');

  const saveModal = new SaveToCollectionsModal();
  const lightbox = new ArtworkLightboxController(saveModal);
  let catalogMap = new Map();

  const updateCharCount = (input, counter) => {
    if (!input || !counter) {
      return;
    }
    const len = input.value.trim().length;
    counter.textContent = `${len} / ${MAX_TITLE_LENGTH}`;
  };

  const syncCollectionUrlParam = (collectionId) => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('collection', collectionId);
      window.history.replaceState({}, '', url);
    } catch {
      // Ignore history errors on restricted protocols
    }
  };

  const hideConfirmBars = () => {
    clearConfirmBox?.classList.add('hidden');
    deleteConfirmBox?.classList.add('hidden');
  };

  const setTitleFeedback = (message, isError = false) => {
    if (!titleFeedback) {
      return;
    }
    titleFeedback.textContent = message;
    titleFeedback.className = isError
      ? 'mt-2 min-h-[1rem] text-xs font-medium text-red-700 dark:text-red-400'
      : 'mt-2 min-h-[1rem] text-xs text-sage-700 dark:text-sage-400';
  };

  const setNewFormError = (message) => {
    if (!newError) {
      return;
    }
    newError.textContent = message;
    newError.classList.toggle('hidden', !message);
  };

  const scrollToCollectionImages = () => {
    const target = imagesSection || grid;
    if (!target || typeof target.scrollIntoView !== 'function') {
      return;
    }
    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const performScroll = () => {
      target.scrollIntoView({
        behavior: prefersReduced ? 'auto' : 'smooth',
        block: 'start',
      });
    };
    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(performScroll);
    } else {
      performScroll();
    }
  };

  const renderBadgeList = (container, values, emptyLabel) => {
    if (!container) {
      return;
    }
    container.replaceChildren();
    if (values.length === 0) {
      const none = document.createElement('span');
      none.className = 'text-xs text-stone-600 dark:text-stone-400';
      none.textContent = emptyLabel;
      container.appendChild(none);
      return;
    }
    values.forEach((value) => {
      const pill = document.createElement('span');
      pill.className =
        'rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300';
      pill.textContent = value;
      container.appendChild(pill);
    });
  };

  const renderCollectionsSwitcher = (state) => {
    collectionsList.replaceChildren();

    if (countBadge) {
      countBadge.textContent = formatCountPhrase(
        'collectionsCap',
        state.collections.length,
        MAX_COLLECTIONS,
      );
    }

    const atLimit = state.collections.length >= MAX_COLLECTIONS;
    if (newSubmitBtn) {
      newSubmitBtn.disabled = atLimit;
      newSubmitBtn.classList.toggle('opacity-50', atLimit);
      newSubmitBtn.classList.toggle('cursor-not-allowed', atLimit);
    }

    const fragment = document.createDocumentFragment();
    state.collections.forEach((col) => {
      const isSelected = col.id === state.activeCollectionId;
      const colArtworks = col.items.map((id) => catalogMap.get(id)).filter(Boolean);
      const colTitle = displayCollectionTitle(col.title);

      const cardBtn = document.createElement('button');
      cardBtn.type = 'button';
      cardBtn.dataset.selectCollectionId = col.id;
      cardBtn.setAttribute('aria-pressed', String(isSelected));
      cardBtn.className = isSelected
        ? 'group flex flex-col overflow-hidden rounded-2xl border-2 border-accent-600 bg-white text-left shadow-md transition dark:border-accent-400 dark:bg-stone-900'
        : 'group flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:border-stone-400 hover:shadow-md dark:border-stone-800 dark:bg-stone-900 dark:hover:border-stone-600';

      const mosaic = buildCollectionCoverMosaic(colArtworks, colTitle);

      const meta = document.createElement('div');
      meta.className = 'flex w-full items-center justify-between gap-2 p-3.5';

      const textGroup = document.createElement('div');
      textGroup.className = 'min-w-0';

      const name = document.createElement('p');
      name.className = 'font-display truncate text-base font-medium text-stone-900 dark:text-stone-50';
      name.textContent = colTitle;

      const count = document.createElement('p');
      count.className = 'font-mono-meta mt-0.5 text-[11px] text-stone-600 dark:text-stone-400';
      count.textContent = formatCountPhrase('piecesCap', colArtworks.length, MAX_COLLECTION_ITEMS);

      textGroup.append(name, count);
      meta.appendChild(textGroup);

      if (isSelected) {
        const activeBadge = document.createElement('span');
        activeBadge.className =
          'shrink-0 rounded-full bg-accent-600 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white dark:bg-accent-600';
        activeBadge.textContent = t('col.selectedBadge');
        meta.appendChild(activeBadge);
      }

      cardBtn.append(mosaic, meta);
      cardBtn.addEventListener('click', () => {
        if (col.id !== getActiveCollection().id) {
          hideConfirmBars();
          setTitleFeedback('');
          setActiveCollection(col.id);
        }
        scrollToCollectionImages();
      });

      fragment.appendChild(cardBtn);
    });

    collectionsList.appendChild(fragment);
  };

  const renderWorkspace = () => {
    const state = getCollectionsState();
    const active = getActiveCollection();
    const activeTitle = displayCollectionTitle(active.title);

    syncCollectionUrlParam(active.id);
    renderCollectionsSwitcher(state);

    if (activeHeading) {
      activeHeading.textContent = activeTitle;
    }

    if (imagesHeading) {
      imagesHeading.textContent = t('col.artworksIn', { title: activeTitle });
    }

    if (addToActiveLink) {
      addToActiveLink.href = `gallery.html?collection=${encodeURIComponent(active.id)}`;
      addToActiveLink.textContent = t('col.addArtworksLink', { title: activeTitle });
    }

    if (titleInput && document.activeElement !== titleInput) {
      titleInput.value = activeTitle;
      updateCharCount(titleInput, titleCounter);
    }

    const savedArtworks = active.items.map((id) => catalogMap.get(id)).filter(Boolean);
    lightbox.setArtworks(savedArtworks);

    const uniqueArtists = [...new Set(savedArtworks.map((a) => a.artist))];
    const uniqueGenres = [...new Set(savedArtworks.map((a) => a.genre))].sort();
    const uniqueTechniques = [...new Set(savedArtworks.map((a) => a.technique))].sort();

    if (summaryCount) {
      summaryCount.textContent = `${savedArtworks.length} / ${MAX_COLLECTION_ITEMS}`;
    }
    if (summaryArtists) {
      summaryArtists.textContent = String(uniqueArtists.length);
    }
    renderBadgeList(summaryGenres, uniqueGenres.map(translateGenre), t('col.noGenresYet'));
    renderBadgeList(summaryTechniques, uniqueTechniques.map(translateStyle), t('col.noStylesYet'));

    // Clear button state
    if (clearBtn) {
      const disableClear = savedArtworks.length === 0;
      clearBtn.disabled = disableClear;
      clearBtn.classList.toggle('opacity-50', disableClear);
      clearBtn.classList.toggle('cursor-not-allowed', disableClear);
    }
    if (savedArtworks.length === 0) {
      clearConfirmBox?.classList.add('hidden');
    }

    // Delete collection button state (cannot delete sole remaining collection)
    const isOnlyCollection = state.collections.length <= 1;
    if (deleteBtn) {
      deleteBtn.disabled = isOnlyCollection;
      deleteBtn.classList.toggle('opacity-50', isOnlyCollection);
      deleteBtn.classList.toggle('cursor-not-allowed', isOnlyCollection);
    }
    if (deleteHint) {
      deleteHint.classList.toggle('hidden', !isOnlyCollection);
    }
    if (isOnlyCollection) {
      deleteConfirmBox?.classList.add('hidden');
    }

    grid.replaceChildren();

    if (savedArtworks.length === 0) {
      const empty = document.createElement('div');
      empty.className =
        'col-span-full rounded-2xl border border-dashed border-stone-300 bg-white/75 px-6 py-16 text-center dark:border-stone-700 dark:bg-stone-900/60';

      const heading = document.createElement('h3');
      heading.className = 'font-display text-2xl font-medium text-stone-900 dark:text-stone-100';
      heading.textContent = t('col.emptyHeading', { title: activeTitle });

      const copy = document.createElement('p');
      copy.className = 'mx-auto mt-2 max-w-md text-sm text-stone-600 dark:text-stone-400';
      copy.textContent = t('col.emptyBody');

      const cta = document.createElement('a');
      cta.href = `gallery.html?collection=${encodeURIComponent(active.id)}`;
      cta.className =
        'mt-6 inline-flex items-center justify-center rounded-xl bg-accent-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-700 dark:bg-accent-600 dark:hover:bg-accent-700';
      cta.textContent = t('col.browseFor', { title: activeTitle });

      empty.append(heading, copy, cta);
      grid.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    savedArtworks.forEach((art, index) => {
      const artTitle = getArtworkTitle(art);
      const genreLabel = translateGenre(art.genre);
      const styleLabel = translateStyle(art.technique);

      const card = document.createElement('article');
      card.className =
        'artwork-card group flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition hover:shadow-md dark:border-stone-800 dark:bg-stone-900';
      card.dataset.artworkId = art.id;

      const mediaBtn = document.createElement('button');
      mediaBtn.type = 'button';
      mediaBtn.className =
        'relative block aspect-[3/2] w-full overflow-hidden bg-stone-200 text-left dark:bg-stone-800';
      mediaBtn.setAttribute(
        'aria-label',
        t('gallery.enlargeAria', { title: artTitle, model: art.artist }),
      );
      mediaBtn.addEventListener('click', () => {
        lightbox.openAt(index, mediaBtn);
      });

      const img = document.createElement('img');
      img.src = art.thumb || art.image;
      if (art.thumb) {
        img.srcset = `${art.thumb} 600w, ${art.image} ${Number(art.width) || 1200}w`;
        img.sizes = '(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 380px';
      }
      img.alt = t('art.imgAltShort', {
        title: artTitle,
        model: art.artist,
        style: styleLabel,
      });
      img.width = 600;
      img.height = 400;
      img.loading = index < 3 ? 'eager' : 'lazy';
      img.decoding = 'async';
      img.className = 'artwork-card-image h-full w-full object-cover';

      const orderPill = document.createElement('span');
      orderPill.className =
        'font-mono-meta absolute left-3 top-3 rounded-full bg-stone-950/75 px-2.5 py-0.5 text-[11px] text-white backdrop-blur-sm';
      orderPill.textContent = `#${String(index + 1).padStart(2, '0')}`;

      mediaBtn.append(img, orderPill);

      const body = document.createElement('div');
      body.className = 'flex flex-1 flex-col p-5';

      const metaTags = document.createElement('div');
      metaTags.className = 'flex flex-wrap gap-1.5 text-[11px] font-medium';

      const genreTag = document.createElement('span');
      genreTag.className =
        'rounded-full bg-accent-50 px-2.5 py-0.5 text-accent-700 dark:bg-accent-950/60 dark:text-accent-300';
      genreTag.textContent = genreLabel;

      const techTag = document.createElement('span');
      techTag.className =
        'rounded-full bg-stone-100 px-2.5 py-0.5 text-stone-700 dark:bg-stone-800 dark:text-stone-300';
      techTag.textContent = styleLabel;

      metaTags.append(genreTag, techTag);

      const title = document.createElement('h3');
      title.className = 'font-display mt-3 text-xl font-medium text-stone-900 dark:text-stone-50';
      title.textContent = artTitle;

      const artist = document.createElement('p');
      artist.className = 'mt-1 text-sm text-stone-600 dark:text-stone-400';
      artist.textContent = art.year
        ? t('gallery.modelYearPrefix', { model: art.artist, year: art.year })
        : t('gallery.modelPrefix', { model: art.artist });

      const desc = document.createElement('p');
      desc.className = 'mt-2 flex-1 text-sm leading-relaxed text-stone-600 dark:text-stone-400';
      desc.textContent = getArtworkDescription(art);

      const footer = document.createElement('div');
      footer.className =
        'mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-4 dark:border-stone-800';

      const enlargeBtn = document.createElement('button');
      enlargeBtn.type = 'button';
      enlargeBtn.className =
        'inline-flex items-center py-1.5 px-1 -ml-1 text-xs font-semibold text-stone-700 transition hover:text-accent-700 dark:text-stone-300 dark:hover:text-accent-400';
      enlargeBtn.textContent = t('gallery.enlarge');
      enlargeBtn.addEventListener('click', () => {
        lightbox.openAt(index, enlargeBtn);
      });

      const rightBtns = document.createElement('div');
      rightBtns.className = 'flex items-center gap-1.5';

      const listCount = getCollectionsContainingArtwork(art.id).length;
      const assignBtn = document.createElement('button');
      assignBtn.type = 'button';
      assignBtn.className =
        'rounded-xl border border-stone-300 bg-[#F7F5F0] px-2.5 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-accent-500 hover:text-accent-700 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-300 dark:hover:border-accent-400';
      assignBtn.setAttribute(
        'aria-label',
        t('col.manageColsForAria', { title: artTitle, count: listCount }),
      );
      assignBtn.textContent =
        listCount > 1 ? formatCountPhrase('listsBadge', listCount) : t('gallery.listsBtn');
      assignBtn.addEventListener('click', () => {
        saveModal.open(art, assignBtn);
      });

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className =
        'rounded-xl border border-red-200 bg-red-50/70 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-900/50';
      removeBtn.setAttribute(
        'aria-label',
        t('gallery.removeFromColAria', { title: artTitle, collection: activeTitle }),
      );
      removeBtn.textContent = t('col.removeBtn');
      removeBtn.addEventListener('click', () => {
        const result = removeArtworkFromCollection(art.id, active.id);
        if (result.removed && result.collection) {
          showToast(
            t('toast.removed', {
              art: getArtworkTitle(art),
              col: displayCollectionTitle(result.collection.title),
            }),
            'info',
          );
        }
      });

      rightBtns.append(assignBtn, removeBtn);
      footer.append(enlargeBtn, rightBtns);
      body.append(metaTags, title, artist, desc, footer);
      card.append(mediaBtn, body);
      fragment.appendChild(card);
    });

    grid.appendChild(fragment);
  };

  // Create New Collection handlers
  newInput?.addEventListener('input', () => {
    if (newInput.value.length > MAX_TITLE_LENGTH) {
      newInput.value = newInput.value.slice(0, MAX_TITLE_LENGTH);
    }
    updateCharCount(newInput, newCounter);
    setNewFormError('');
  });

  newForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!newInput) {
      return;
    }
    const result = createCollection(newInput.value);
    if (result.status === 'empty_title') {
      setNewFormError(t('err.emptyColName'));
      newInput.focus();
      return;
    }
    if (result.status === 'duplicate') {
      setNewFormError(t('err.duplicateCol'));
      newInput.focus();
      return;
    }
    if (result.status === 'limit') {
      setNewFormError(t('err.maxCols', { max: MAX_COLLECTIONS }));
      return;
    }
    if (result.status === 'created' && result.collection) {
      newInput.value = '';
      updateCharCount(newInput, newCounter);
      setNewFormError('');
      hideConfirmBars();
      setTitleFeedback('');
      showToast(
        t('toast.created', { col: displayCollectionTitle(result.collection.title) }),
        'success',
      );
    } else {
      setNewFormError(t('err.storageSaveNew'));
    }
  });

  // Rename Active Collection handlers
  titleInput?.addEventListener('input', () => {
    if (titleInput.value.length > MAX_TITLE_LENGTH) {
      titleInput.value = titleInput.value.slice(0, MAX_TITLE_LENGTH);
    }
    updateCharCount(titleInput, titleCounter);
    setTitleFeedback('');
  });

  titleForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!titleInput) {
      return;
    }
    const active = getActiveCollection();
    const res = renameCollection(active.id, titleInput.value);

    if (res.status === 'empty_title') {
      setTitleFeedback(t('err.colNameBlank'), true);
      titleInput.focus();
      return;
    }
    if (res.status === 'duplicate') {
      setTitleFeedback(t('err.duplicateOtherCol'), true);
      titleInput.focus();
      return;
    }
    if (res.status === 'renamed' && res.collection) {
      const savedTitle = displayCollectionTitle(res.collection.title);
      titleInput.value = savedTitle;
      updateCharCount(titleInput, titleCounter);
      setTitleFeedback(t('toast.savedTitle', { col: savedTitle }), false);
      showToast(t('toast.renamed', { col: savedTitle }), 'success');
    } else {
      setTitleFeedback(t('err.storageRename'), true);
    }
  });

  // Clear Artworks confirmation handlers
  clearBtn?.addEventListener('click', () => {
    if (clearBtn.disabled) {
      return;
    }
    deleteConfirmBox?.classList.add('hidden');
    const active = getActiveCollection();
    if (clearConfirmTitle) {
      clearConfirmTitle.textContent = t('col.clearConfirm', {
        title: displayCollectionTitle(active.title),
      });
    }
    clearConfirmBox?.classList.remove('hidden');
    clearConfirmAccept?.focus();
  });

  clearConfirmCancel?.addEventListener('click', () => {
    clearConfirmBox?.classList.add('hidden');
    clearBtn?.focus();
  });

  clearConfirmAccept?.addEventListener('click', () => {
    const active = getActiveCollection();
    const result = clearCollectionItems(active.id);
    clearConfirmBox?.classList.add('hidden');
    if (result.saved && result.collection) {
      showToast(
        t('toast.cleared', { col: displayCollectionTitle(result.collection.title) }),
        'info',
      );
    } else {
      showToast(t('err.storageClear'), 'error');
    }
  });

  // Delete Collection confirmation handlers
  deleteBtn?.addEventListener('click', () => {
    if (deleteBtn.disabled) {
      return;
    }
    clearConfirmBox?.classList.add('hidden');
    const active = getActiveCollection();
    if (deleteConfirmTitle) {
      deleteConfirmTitle.textContent = t('col.deleteConfirm', {
        title: displayCollectionTitle(active.title),
      });
    }
    deleteConfirmBox?.classList.remove('hidden');
    deleteConfirmAccept?.focus();
  });

  deleteConfirmCancel?.addEventListener('click', () => {
    deleteConfirmBox?.classList.add('hidden');
    deleteBtn?.focus();
  });

  deleteConfirmAccept?.addEventListener('click', () => {
    const active = getActiveCollection();
    const result = deleteCollection(active.id);
    deleteConfirmBox?.classList.add('hidden');
    if (result.status === 'deleted') {
      setTitleFeedback('');
      showToast(
        t('toast.deleted', { col: displayCollectionTitle(result.deletedTitle) }),
        'info',
      );
    } else if (result.status === 'last_collection') {
      showToast(t('err.lastColDelete'), 'error');
    } else {
      showToast(t('err.deleteCol'), 'error');
    }
  });

  const loadCollectionCatalog = async () => {
    grid.replaceChildren();
    for (let i = 0; i < 3; i += 1) {
      const skel = document.createElement('div');
      skel.className =
        'h-72 animate-pulse rounded-2xl border border-stone-200 bg-stone-200/60 dark:border-stone-800 dark:bg-stone-800/60';
      skel.setAttribute('aria-hidden', 'true');
      grid.appendChild(skel);
    }

    try {
      const { artworks } = await fetchCatalogData();
      catalogMap = new Map(artworks.map((item) => [item.id, item]));

      // Honor deep links like collections.html?collection=<id>
      const params = new URLSearchParams(window.location.search);
      const requestedId = params.get('collection');
      if (requestedId) {
        setActiveCollection(requestedId);
      }

      renderWorkspace();
    } catch (error) {
      grid.replaceChildren(
        buildErrorBanner(
          error instanceof Error ? error.message : t('col.catalogError'),
          loadCollectionCatalog,
        ),
      );
    }
  };

  window.addEventListener('picto:collections-changed', () => {
    if (catalogMap.size > 0) {
      renderWorkspace();
    }
  });

  window.addEventListener('picto:lang-changed', () => {
    if (catalogMap.size > 0) {
      renderWorkspace();
      const active = getActiveCollection();
      const activeTitle = displayCollectionTitle(active.title);
      if (clearConfirmBox && !clearConfirmBox.classList.contains('hidden') && clearConfirmTitle) {
        clearConfirmTitle.textContent = t('col.clearConfirm', { title: activeTitle });
      }
      if (deleteConfirmBox && !deleteConfirmBox.classList.contains('hidden') && deleteConfirmTitle) {
        deleteConfirmTitle.textContent = t('col.deleteConfirm', { title: activeTitle });
      }
    }
  });

  updateCharCount(newInput, newCounter);
  await loadCollectionCatalog();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCollectionsPage);
} else {
  initCollectionsPage();
}
