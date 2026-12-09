/**
 * Picto — Curated Collection Builder (collections.html)
 * Lets visitors name their collection, review saved artworks, view genre/technique summaries,
 * inspect enlarged views, remove individual items, or clear the collection in localStorage.
 */

import {
  DEFAULT_COLLECTION_TITLE,
  MAX_COLLECTION_ITEMS,
  MAX_TITLE_LENGTH,
  clearCollectionItems,
  fetchCatalogData,
  getCollection,
  normalizeCollectionTitle,
  removeArtworkFromCollection,
  showToast,
  updateCollectionTitle,
} from './storage.js';
import { ArtworkLightboxController, buildErrorBanner } from './gallery.js';

async function initCollectionsPage() {
  const grid = document.getElementById('collection-grid');
  if (!grid) {
    return;
  }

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
  const clearConfirmAccept = document.getElementById('clear-confirm-accept');
  const clearConfirmCancel = document.getElementById('clear-confirm-cancel');

  const lightbox = new ArtworkLightboxController();
  let catalogMap = new Map();

  const updateTitleCharCount = () => {
    if (!titleInput || !titleCounter) {
      return;
    }
    const len = titleInput.value.trim().length;
    titleCounter.textContent = `${len} / ${MAX_TITLE_LENGTH}`;
  };

  const renderBadgeList = (container, values, emptyLabel) => {
    if (!container) {
      return;
    }
    container.replaceChildren();
    if (values.length === 0) {
      const none = document.createElement('span');
      none.className = 'text-xs text-stone-500 dark:text-stone-400';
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

  const hideClearConfirm = () => {
    clearConfirmBox?.classList.add('hidden');
  };

  const renderCollection = () => {
    const collection = getCollection();

    if (titleInput && document.activeElement !== titleInput) {
      titleInput.value = collection.title;
      updateTitleCharCount();
    }

    const savedArtworks = collection.items
      .map((id) => catalogMap.get(id))
      .filter(Boolean);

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
    renderBadgeList(summaryGenres, uniqueGenres, 'No genres yet');
    renderBadgeList(summaryTechniques, uniqueTechniques, 'No styles yet');

    if (clearBtn) {
      clearBtn.disabled = savedArtworks.length === 0;
      clearBtn.classList.toggle('opacity-45', savedArtworks.length === 0);
      clearBtn.classList.toggle('cursor-not-allowed', savedArtworks.length === 0);
    }

    if (savedArtworks.length === 0) {
      hideClearConfirm();
    }

    grid.replaceChildren();

    if (savedArtworks.length === 0) {
      const empty = document.createElement('div');
      empty.className =
        'col-span-full rounded-2xl border border-dashed border-stone-300 bg-white/75 px-6 py-16 text-center dark:border-stone-700 dark:bg-stone-900/60';

      const heading = document.createElement('h2');
      heading.className = 'font-display text-2xl font-medium text-stone-900 dark:text-stone-100';
      heading.textContent = 'Your collection is currently empty';

      const copy = document.createElement('p');
      copy.className = 'mx-auto mt-2 max-w-md text-sm text-stone-600 dark:text-stone-400';
      copy.textContent =
        'Browse the Picto AI art gallery and click "Add to Collection" on visual studies that inspire your next prompt or design. Everything stays saved locally in your browser.';

      const cta = document.createElement('a');
      cta.href = 'gallery.html';
      cta.className =
        'mt-6 inline-flex items-center justify-center rounded-xl bg-accent-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-700 dark:bg-accent-500 dark:hover:bg-accent-400';
      cta.textContent = 'Explore Gallery →';

      empty.append(heading, copy, cta);
      grid.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    savedArtworks.forEach((art, index) => {
      const card = document.createElement('article');
      card.className =
        'artwork-card group flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition hover:shadow-md dark:border-stone-800 dark:bg-stone-900';
      card.dataset.artworkId = art.id;

      const mediaBtn = document.createElement('button');
      mediaBtn.type = 'button';
      mediaBtn.className =
        'relative block aspect-[3/2] w-full overflow-hidden bg-stone-200 text-left dark:bg-stone-800';
      mediaBtn.setAttribute('aria-label', `Enlarge ${art.title} generated by ${art.artist}`);
      mediaBtn.addEventListener('click', () => {
        lightbox.openAt(index, mediaBtn);
      });

      const img = document.createElement('img');
      img.src = art.image;
      img.alt = `${art.title} generated by ${art.artist} (${art.technique})`;
      img.width = Number(art.width) || 1200;
      img.height = Number(art.height) || 800;
      img.loading = index < 3 ? 'eager' : 'lazy';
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
      genreTag.textContent = art.genre;

      const techTag = document.createElement('span');
      techTag.className =
        'rounded-full bg-stone-100 px-2.5 py-0.5 text-stone-700 dark:bg-stone-800 dark:text-stone-300';
      techTag.textContent = art.technique;

      metaTags.append(genreTag, techTag);

      const title = document.createElement('h3');
      title.className = 'font-display mt-3 text-xl font-medium text-stone-900 dark:text-stone-50';
      title.textContent = art.title;

      const artist = document.createElement('p');
      artist.className = 'mt-1 text-sm text-stone-600 dark:text-stone-400';
      artist.textContent = art.year ? `Model: ${art.artist} · ${art.year}` : `Model: ${art.artist}`;

      const desc = document.createElement('p');
      desc.className = 'mt-2 flex-1 text-sm leading-relaxed text-stone-600 dark:text-stone-400';
      desc.textContent = art.description || '';

      const footer = document.createElement('div');
      footer.className =
        'mt-5 flex items-center justify-between gap-2 border-t border-stone-100 pt-4 dark:border-stone-800';

      const enlargeBtn = document.createElement('button');
      enlargeBtn.type = 'button';
      enlargeBtn.className =
        'text-xs font-semibold text-stone-700 transition hover:text-accent-600 dark:text-stone-300 dark:hover:text-accent-400';
      enlargeBtn.textContent = 'Enlarge ↗';
      enlargeBtn.addEventListener('click', () => {
        lightbox.openAt(index, enlargeBtn);
      });

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className =
        'rounded-xl border border-red-200 bg-red-50/70 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-900/50';
      removeBtn.setAttribute('aria-label', `Remove ${art.title} from collection`);
      removeBtn.textContent = 'Remove';
      removeBtn.addEventListener('click', () => {
        const result = removeArtworkFromCollection(art.id);
        if (result.removed) {
          showToast(`Removed "${art.title}" from ${result.collection.title}.`, 'info');
          renderCollection();
        }
      });

      footer.append(enlargeBtn, removeBtn);
      body.append(metaTags, title, artist, desc, footer);
      card.append(mediaBtn, body);
      fragment.appendChild(card);
    });

    grid.appendChild(fragment);
  };

  const commitTitleChange = (showSuccessToast = true) => {
    if (!titleInput) {
      return;
    }
    const rawValue = titleInput.value;
    const normalized = normalizeCollectionTitle(rawValue);
    const wasResetToDefault = rawValue.trim().length === 0;

    titleInput.value = normalized;
    updateTitleCharCount();
    updateCollectionTitle(normalized);

    if (titleFeedback) {
      titleFeedback.textContent = wasResetToDefault
        ? `Empty title reset to default "${DEFAULT_COLLECTION_TITLE}".`
        : `Saved title "${normalized}".`;
    }

    if (showSuccessToast) {
      showToast(
        wasResetToDefault
          ? `Collection title reset to "${DEFAULT_COLLECTION_TITLE}".`
          : `Collection renamed to "${normalized}".`,
        'success',
      );
    }
  };

  titleInput?.addEventListener('input', () => {
    if (titleInput.value.length > MAX_TITLE_LENGTH) {
      titleInput.value = titleInput.value.slice(0, MAX_TITLE_LENGTH);
    }
    updateTitleCharCount();
    if (titleFeedback) {
      titleFeedback.textContent = '';
    }
  });

  titleForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    commitTitleChange(true);
  });

  clearBtn?.addEventListener('click', () => {
    if (clearBtn.disabled) {
      return;
    }
    clearConfirmBox?.classList.remove('hidden');
    clearConfirmAccept?.focus();
  });

  clearConfirmCancel?.addEventListener('click', () => {
    hideClearConfirm();
    clearBtn?.focus();
  });

  clearConfirmAccept?.addEventListener('click', () => {
    const result = clearCollectionItems();
    hideClearConfirm();
    if (result.saved) {
      showToast(`Cleared all artworks from "${result.collection.title}".`, 'info');
      renderCollection();
    } else {
      showToast('Could not clear collection in browser storage.', 'error');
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
      renderCollection();
    } catch (error) {
      grid.replaceChildren(
        buildErrorBanner(
          error instanceof Error ? error.message : 'Unable to load catalog details.',
          loadCollectionCatalog,
        ),
      );
    }
  };

  window.addEventListener('picto:collection-changed', () => {
    if (catalogMap.size > 0) {
      renderCollection();
    }
  });

  await loadCollectionCatalog();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCollectionsPage);
} else {
  initCollectionsPage();
}
