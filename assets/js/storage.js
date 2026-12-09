/**
 * Picto — Safe Multi-Collection Storage, Catalog Fetcher & Toast Utilities
 * Persists multiple named collections with distinct artwork lists in localStorage,
 * automatically migrates legacy single-collection data (picto_collection_v1),
 * enforces limits & uniqueness, recovers from corrupt JSON, and renders XSS-safe toasts.
 */

export const COLLECTION_STORAGE_KEY = 'picto_collections_v2';
export const LEGACY_COLLECTION_STORAGE_KEY = 'picto_collection_v1';
export const THEME_STORAGE_KEY = 'picto_theme_v1';
export const DEFAULT_COLLECTION_ID = 'col-default';
export const DEFAULT_COLLECTION_TITLE = 'My Collection';
export const MAX_COLLECTIONS = 12;
export const MAX_COLLECTION_ITEMS = 20;
export const MAX_TITLE_LENGTH = 60;

/**
 * Normalize a raw collection title string (trim + collapse spaces + bound 60 chars).
 * Returns empty string if input has no non-whitespace characters.
 * @param {unknown} rawTitle
 * @returns {string}
 */
export function cleanCollectionTitleInput(rawTitle) {
  if (typeof rawTitle !== 'string') {
    return '';
  }
  return rawTitle.trim().replace(/\s+/g, ' ').slice(0, MAX_TITLE_LENGTH);
}

/**
 * Normalize a collection title with a guaranteed non-empty fallback.
 * @param {unknown} rawTitle
 * @param {string} [fallback=DEFAULT_COLLECTION_TITLE]
 * @returns {string}
 */
export function normalizeCollectionTitle(rawTitle, fallback = DEFAULT_COLLECTION_TITLE) {
  const cleaned = cleanCollectionTitleInput(rawTitle);
  return cleaned || fallback;
}

/**
 * Generate a unique, URL-safe collection ID.
 * @param {Set<string>} [existingIds]
 * @returns {string}
 */
function generateCollectionId(existingIds = new Set()) {
  let candidate = '';
  let attempts = 0;
  do {
    const timePart = Date.now().toString(36);
    const randPart = Math.random().toString(36).slice(2, 6);
    candidate = `col-${timePart}-${randPart}`;
    attempts += 1;
  } while (existingIds.has(candidate) && attempts < 10);
  return candidate;
}

/**
 * Create a clean default multi-collection store with one starter collection.
 * @returns {{
 *   version: 2,
 *   activeCollectionId: string,
 *   collections: Array<{ id: string, title: string, items: string[], createdAt: number, updatedAt: number }>
 * }}
 */
export function createDefaultCollectionsState() {
  const now = Date.now();
  return {
    version: 2,
    activeCollectionId: DEFAULT_COLLECTION_ID,
    collections: [
      {
        id: DEFAULT_COLLECTION_ID,
        title: DEFAULT_COLLECTION_TITLE,
        items: [],
        createdAt: now,
        updatedAt: now,
      },
    ],
  };
}

/**
 * Sanitize an artwork ID array (unique non-empty strings, capped at MAX_COLLECTION_ITEMS).
 * @param {unknown} rawItems
 * @returns {{ items: string[], changed: boolean }}
 */
function sanitizeItemsList(rawItems) {
  if (!Array.isArray(rawItems)) {
    return { items: [], changed: true };
  }

  const uniqueItems = [];
  const seen = new Set();
  let changed = false;

  for (const entry of rawItems) {
    if (typeof entry === 'string' && entry.trim().length > 0) {
      const cleanId = entry.trim();
      if (!seen.has(cleanId) && uniqueItems.length < MAX_COLLECTION_ITEMS) {
        seen.add(cleanId);
        uniqueItems.push(cleanId);
      } else {
        changed = true;
      }
    } else {
      changed = true;
    }
  }

  return { items: uniqueItems, changed };
}

/**
 * Validate and sanitize any parsed storage payload into a clean v2 multi-collection state.
 * Also supports upgrading legacy v1 `{ title, items }` objects seamlessly.
 * @param {unknown} parsed
 * @returns {{
 *   state: {
 *     version: 2,
 *     activeCollectionId: string,
 *     collections: Array<{ id: string, title: string, items: string[], createdAt: number, updatedAt: number }>
 *   },
 *   wasModified: boolean
 * }}
 */
function sanitizeCollectionsState(parsed) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { state: createDefaultCollectionsState(), wasModified: true };
  }

  const obj = /** @type {Record<string, unknown>} */ (parsed);

  // Seamless migration from legacy v1 single-collection payload: { title, items }
  if (!Array.isArray(obj.collections) && Array.isArray(obj.items)) {
    const now = Date.now();
    const { items } = sanitizeItemsList(obj.items);
    const title = normalizeCollectionTitle(obj.title);
    return {
      state: {
        version: 2,
        activeCollectionId: DEFAULT_COLLECTION_ID,
        collections: [
          {
            id: DEFAULT_COLLECTION_ID,
            title,
            items,
            createdAt: now,
            updatedAt: now,
          },
        ],
      },
      wasModified: true,
    };
  }

  if (!Array.isArray(obj.collections) || obj.collections.length === 0) {
    return { state: createDefaultCollectionsState(), wasModified: true };
  }

  const now = Date.now();
  const cleanCollections = [];
  const seenIds = new Set();
  const seenTitles = new Set();
  let wasModified = obj.version !== 2;

  for (const rawCol of obj.collections) {
    if (cleanCollections.length >= MAX_COLLECTIONS) {
      wasModified = true;
      break;
    }
    if (!rawCol || typeof rawCol !== 'object' || Array.isArray(rawCol)) {
      wasModified = true;
      continue;
    }

    const col = /** @type {Record<string, unknown>} */ (rawCol);
    let id =
      typeof col.id === 'string' && col.id.trim().length > 0
        ? col.id.trim()
        : generateCollectionId(seenIds);
    if (seenIds.has(id)) {
      id = generateCollectionId(seenIds);
      wasModified = true;
    }
    seenIds.add(id);

    let title = normalizeCollectionTitle(
      col.title,
      cleanCollections.length === 0
        ? DEFAULT_COLLECTION_TITLE
        : `Collection ${cleanCollections.length + 1}`,
    );
    if (typeof col.title !== 'string' || col.title.trim() !== title) {
      wasModified = true;
    }

    // Deduplicate colliding titles cleanly
    if (seenTitles.has(title.toLowerCase())) {
      let suffix = 2;
      let nextTitle = title;
      while (seenTitles.has(nextTitle.toLowerCase())) {
        const suffixStr = ` (${suffix})`;
        nextTitle = `${title.slice(0, MAX_TITLE_LENGTH - suffixStr.length)}${suffixStr}`;
        suffix += 1;
      }
      title = nextTitle;
      wasModified = true;
    }
    seenTitles.add(title.toLowerCase());

    const { items, changed } = sanitizeItemsList(col.items);
    if (changed) {
      wasModified = true;
    }

    const createdAt =
      typeof col.createdAt === 'number' && Number.isFinite(col.createdAt) ? col.createdAt : now;
    const updatedAt =
      typeof col.updatedAt === 'number' && Number.isFinite(col.updatedAt) ? col.updatedAt : now;

    cleanCollections.push({
      id,
      title,
      items,
      createdAt,
      updatedAt,
    });
  }

  if (cleanCollections.length === 0) {
    return { state: createDefaultCollectionsState(), wasModified: true };
  }

  let activeCollectionId =
    typeof obj.activeCollectionId === 'string' ? obj.activeCollectionId.trim() : '';
  if (!cleanCollections.some((c) => c.id === activeCollectionId)) {
    activeCollectionId = cleanCollections[0].id;
    wasModified = true;
  }

  return {
    state: {
      version: 2,
      activeCollectionId,
      collections: cleanCollections,
    },
    wasModified,
  };
}

/**
 * Internal write helper wrapped in try/catch.
 * @param {{ version: 2, activeCollectionId: string, collections: Array<any> }} state
 * @returns {boolean}
 */
function persistRawCollectionsState(state) {
  try {
    window.localStorage.setItem(COLLECTION_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    console.warn('[Picto] Unable to write collections to localStorage.', error);
    return false;
  }
}

/**
 * Safely read the full multi-collection store from localStorage.
 * Automatically migrates legacy picto_collection_v1 data if v2 is not yet present,
 * and resets safely if data is corrupted.
 * @returns {{
 *   version: 2,
 *   activeCollectionId: string,
 *   collections: Array<{ id: string, title: string, items: string[], createdAt: number, updatedAt: number }>
 * }}
 */
export function getCollectionsState() {
  try {
    const rawV2 = window.localStorage.getItem(COLLECTION_STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      const { state, wasModified } = sanitizeCollectionsState(parsed);
      if (wasModified) {
        persistRawCollectionsState(state);
      }
      return state;
    }

    // Attempt seamless migration from legacy single-collection key
    const rawLegacy = window.localStorage.getItem(LEGACY_COLLECTION_STORAGE_KEY);
    if (rawLegacy) {
      const parsedLegacy = JSON.parse(rawLegacy);
      const { state } = sanitizeCollectionsState(parsedLegacy);
      persistRawCollectionsState(state);
      return state;
    }

    return createDefaultCollectionsState();
  } catch (error) {
    console.warn(
      '[Picto] Corrupted or unreadable collections state detected; resetting to default.',
      error,
    );
    const fallback = createDefaultCollectionsState();
    persistRawCollectionsState(fallback);
    return fallback;
  }
}

/**
 * Sanitize, persist, and broadcast a full multi-collection state update.
 * @param {unknown} nextRawState
 */
export function saveCollectionsState(nextRawState) {
  const { state } = sanitizeCollectionsState(nextRawState);
  const saved = persistRawCollectionsState(state);

  window.dispatchEvent(
    new CustomEvent('picto:collections-changed', {
      detail: state,
    }),
  );

  return { saved, state };
}

/**
 * Return all collections in order.
 */
export function getAllCollections() {
  return getCollectionsState().collections;
}

/**
 * Find a single collection by its ID.
 * @param {string} collectionId
 */
export function getCollectionById(collectionId) {
  if (typeof collectionId !== 'string' || !collectionId.trim()) {
    return null;
  }
  const state = getCollectionsState();
  return state.collections.find((c) => c.id === collectionId.trim()) || null;
}

/**
 * Return the currently active collection (always guaranteed to exist).
 */
export function getActiveCollection() {
  const state = getCollectionsState();
  return (
    state.collections.find((c) => c.id === state.activeCollectionId) || state.collections[0]
  );
}

/**
 * Compute total saved artwork references across all collections.
 * @param {{ collections: Array<{ items: string[] }> }} [state]
 * @returns {number}
 */
export function getTotalSavedReferencesCount(state = getCollectionsState()) {
  return state.collections.reduce((sum, col) => sum + col.items.length, 0);
}

/**
 * Compute total unique artwork IDs saved across all collections.
 * @param {{ collections: Array<{ items: string[] }> }} [state]
 * @returns {number}
 */
export function getUniqueSavedArtworksCount(state = getCollectionsState()) {
  const unique = new Set();
  state.collections.forEach((col) => {
    col.items.forEach((id) => unique.add(id));
  });
  return unique.size;
}

/**
 * Return all collections that currently contain a given artwork ID.
 * @param {string} artworkId
 */
export function getCollectionsContainingArtwork(artworkId) {
  const state = getCollectionsState();
  return state.collections.filter((col) => col.items.includes(artworkId));
}

/**
 * Check whether an artwork is saved inside a specific collection (or the active collection).
 * @param {string} artworkId
 * @param {string | null} [collectionId]
 * @returns {boolean}
 */
export function isArtworkInCollection(artworkId, collectionId = null) {
  const target = collectionId ? getCollectionById(collectionId) : getActiveCollection();
  return Boolean(target && target.items.includes(artworkId));
}

/**
 * Set the active collection ID and persist.
 * @param {string} collectionId
 */
export function setActiveCollection(collectionId) {
  const state = getCollectionsState();
  const match = state.collections.find((c) => c.id === collectionId);
  if (!match) {
    return { saved: false, state, activeCollection: getActiveCollection() };
  }
  if (state.activeCollectionId === match.id) {
    return { saved: true, state, activeCollection: match };
  }
  const { saved, state: nextState } = saveCollectionsState({
    ...state,
    activeCollectionId: match.id,
  });
  return {
    saved,
    state: nextState,
    activeCollection:
      nextState.collections.find((c) => c.id === match.id) || nextState.collections[0],
  };
}

/**
 * Create a new named collection, optionally pre-populated with artwork IDs,
 * and make it the active collection.
 * @param {string} rawTitle
 * @param {string[]} [initialItems=[]]
 */
export function createCollection(rawTitle, initialItems = []) {
  const title = cleanCollectionTitleInput(rawTitle);
  const state = getCollectionsState();

  if (!title) {
    return { status: 'empty_title', collection: null, state };
  }

  if (state.collections.length >= MAX_COLLECTIONS) {
    return { status: 'limit', collection: null, state };
  }

  const isDuplicate = state.collections.some(
    (c) => c.title.toLowerCase() === title.toLowerCase(),
  );
  if (isDuplicate) {
    return { status: 'duplicate', collection: null, state };
  }

  const existingIds = new Set(state.collections.map((c) => c.id));
  const id = generateCollectionId(existingIds);
  const now = Date.now();
  const { items } = sanitizeItemsList(initialItems);

  const newCollection = {
    id,
    title,
    items,
    createdAt: now,
    updatedAt: now,
  };

  const { saved, state: nextState } = saveCollectionsState({
    version: 2,
    activeCollectionId: id,
    collections: [...state.collections, newCollection],
  });

  const persisted = nextState.collections.find((c) => c.id === id) || newCollection;
  return {
    status: saved ? 'created' : 'error',
    collection: persisted,
    state: nextState,
  };
}

/**
 * Rename an existing collection, enforcing non-empty and unique titles (case-insensitive).
 * @param {string} collectionId
 * @param {string} rawTitle
 */
export function renameCollection(collectionId, rawTitle) {
  const title = cleanCollectionTitleInput(rawTitle);
  const state = getCollectionsState();
  const target = state.collections.find((c) => c.id === collectionId);

  if (!target) {
    return { status: 'not_found', collection: null, state };
  }

  if (!title) {
    return { status: 'empty_title', collection: target, state };
  }

  const isDuplicate = state.collections.some(
    (c) => c.id !== collectionId && c.title.toLowerCase() === title.toLowerCase(),
  );
  if (isDuplicate) {
    return { status: 'duplicate', collection: target, state };
  }

  const now = Date.now();
  const nextCollections = state.collections.map((c) =>
    c.id === collectionId ? { ...c, title, updatedAt: now } : c,
  );

  const { saved, state: nextState } = saveCollectionsState({
    ...state,
    collections: nextCollections,
  });

  const updated = nextState.collections.find((c) => c.id === collectionId) || target;
  return {
    status: saved ? 'renamed' : 'error',
    collection: updated,
    state: nextState,
  };
}

/**
 * Delete a collection by ID. Blocks deleting the last remaining collection so users
 * always have a valid active target collection.
 * @param {string} collectionId
 */
export function deleteCollection(collectionId) {
  const state = getCollectionsState();
  const target = state.collections.find((c) => c.id === collectionId);

  if (!target) {
    return { status: 'not_found', deletedTitle: '', state };
  }

  if (state.collections.length <= 1) {
    return { status: 'last_collection', deletedTitle: target.title, state };
  }

  const nextCollections = state.collections.filter((c) => c.id !== collectionId);
  const nextActiveId =
    state.activeCollectionId === collectionId
      ? nextCollections[0].id
      : state.activeCollectionId;

  const { saved, state: nextState } = saveCollectionsState({
    version: 2,
    activeCollectionId: nextActiveId,
    collections: nextCollections,
  });

  return {
    status: saved ? 'deleted' : 'error',
    deletedTitle: target.title,
    state: nextState,
  };
}

/**
 * Toggle an artwork ID in or out of a specific collection (defaults to the active collection).
 * Enforces uniqueness within that collection and MAX_COLLECTION_ITEMS cap.
 * @param {string} artworkId
 * @param {string | null} [collectionId=null]
 */
export function toggleArtworkInCollection(artworkId, collectionId = null) {
  const state = getCollectionsState();
  if (typeof artworkId !== 'string' || !artworkId.trim()) {
    return { status: 'error', collection: getActiveCollection(), state };
  }

  const cleanArtworkId = artworkId.trim();
  const targetId = collectionId || state.activeCollectionId;
  const target = state.collections.find((c) => c.id === targetId);

  if (!target) {
    return { status: 'not_found', collection: null, state };
  }

  const exists = target.items.includes(cleanArtworkId);
  const now = Date.now();

  if (exists) {
    const nextCollections = state.collections.map((c) =>
      c.id === target.id
        ? { ...c, items: c.items.filter((id) => id !== cleanArtworkId), updatedAt: now }
        : c,
    );
    const { saved, state: nextState } = saveCollectionsState({
      ...state,
      collections: nextCollections,
    });
    const updated = nextState.collections.find((c) => c.id === target.id) || target;
    return { status: saved ? 'removed' : 'error', collection: updated, state: nextState };
  }

  if (target.items.length >= MAX_COLLECTION_ITEMS) {
    return { status: 'limit', collection: target, state };
  }

  const nextCollections = state.collections.map((c) =>
    c.id === target.id
      ? { ...c, items: [...c.items, cleanArtworkId], updatedAt: now }
      : c,
  );
  const { saved, state: nextState } = saveCollectionsState({
    ...state,
    collections: nextCollections,
  });
  const updated = nextState.collections.find((c) => c.id === target.id) || target;
  return { status: saved ? 'added' : 'error', collection: updated, state: nextState };
}

/**
 * Remove a specific artwork from a specific collection (or active collection).
 * @param {string} artworkId
 * @param {string | null} [collectionId=null]
 */
export function removeArtworkFromCollection(artworkId, collectionId = null) {
  const state = getCollectionsState();
  const targetId = collectionId || state.activeCollectionId;
  const target = state.collections.find((c) => c.id === targetId);

  if (!target || !target.items.includes(artworkId)) {
    return { removed: false, collection: target || null, state };
  }

  const now = Date.now();
  const nextCollections = state.collections.map((c) =>
    c.id === target.id
      ? { ...c, items: c.items.filter((id) => id !== artworkId), updatedAt: now }
      : c,
  );

  const { saved, state: nextState } = saveCollectionsState({
    ...state,
    collections: nextCollections,
  });
  const updated = nextState.collections.find((c) => c.id === target.id) || target;
  return { removed: saved, collection: updated, state: nextState };
}

/**
 * Clear all artworks from a specific collection (or active collection) while keeping its title.
 * @param {string | null} [collectionId=null]
 */
export function clearCollectionItems(collectionId = null) {
  const state = getCollectionsState();
  const targetId = collectionId || state.activeCollectionId;
  const target = state.collections.find((c) => c.id === targetId);

  if (!target) {
    return { saved: false, collection: null, state };
  }

  const now = Date.now();
  const nextCollections = state.collections.map((c) =>
    c.id === target.id ? { ...c, items: [], updatedAt: now } : c,
  );

  const { saved, state: nextState } = saveCollectionsState({
    ...state,
    collections: nextCollections,
  });
  const updated = nextState.collections.find((c) => c.id === target.id) || target;
  return { saved, collection: updated, state: nextState };
}

/**
 * Safely read a theme preference from localStorage.
 * @returns {'light' | 'dark' | null}
 */
export function getStoredTheme() {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    return value === 'dark' || value === 'light' ? value : null;
  } catch {
    return null;
  }
}

/**
 * Safely persist the selected theme to localStorage.
 * @param {'light' | 'dark'} theme
 */
export function setStoredTheme(theme) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch (error) {
    console.warn('[Picto] Unable to persist theme preference.', error);
  }
}

/**
 * Fetch and validate the gallery catalog from assets/data/data.json.
 * @param {string} [url='assets/data/data.json']
 * @returns {Promise<{ artworks: Array<Record<string, any>>, models: Array<Record<string, any>>, artists: Array<Record<string, any>> }>}
 */
export async function fetchCatalogData(url = 'assets/data/data.json') {
  let response;
  try {
    response = await fetch(url, {
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new Error('Network error while loading the gallery catalog. Please check your connection and retry.');
  }

  if (!response.ok) {
    throw new Error(`Unable to load the gallery catalog (HTTP ${response.status}).`);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('The gallery catalog file contains malformed JSON data.');
  }

  if (!data || !Array.isArray(data.artworks)) {
    throw new Error('The gallery catalog structure is invalid: expected an artworks list.');
  }

  const validArtworks = data.artworks.filter(
    (item) =>
      item &&
      typeof item === 'object' &&
      typeof item.id === 'string' &&
      typeof item.title === 'string' &&
      typeof item.artist === 'string' &&
      typeof item.genre === 'string' &&
      typeof item.technique === 'string' &&
      typeof item.image === 'string',
  );

  if (validArtworks.length === 0) {
    throw new Error('No valid artwork entries were found in the gallery catalog.');
  }

  const models = Array.isArray(data.models)
    ? data.models
    : Array.isArray(data.artists)
      ? data.artists
      : [];
  return { artworks: validArtworks, models, artists: models };
}

/**
 * Display a non-blocking, XSS-safe custom toast notification using textContent only.
 * @param {string} message
 * @param {'info' | 'success' | 'error'} [variant='info']
 * @param {number} [durationMs=3600]
 */
export function showToast(message, variant = 'info', durationMs = 3600) {
  let container = document.getElementById('picto-toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'picto-toast-container';
    container.setAttribute('aria-live', 'polite');
    container.setAttribute('aria-atomic', 'false');
    document.body.appendChild(container);
  }

  // Keep toast stack clean (max 3 visible)
  while (container.children.length >= 3) {
    container.firstElementChild?.remove();
  }

  const toast = document.createElement('div');
  toast.className = 'picto-toast';
  toast.dataset.variant = variant;
  toast.setAttribute('role', variant === 'error' ? 'alert' : 'status');

  const dot = document.createElement('span');
  dot.className = 'picto-toast-dot';
  dot.setAttribute('aria-hidden', 'true');

  const text = document.createElement('p');
  text.className = 'flex-1 font-medium';
  text.textContent = String(message);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className =
    'ml-1 -mr-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-stone-600 transition hover:bg-stone-200/70 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100';
  closeBtn.setAttribute('aria-label', 'Dismiss notification');

  const ns = 'http://www.w3.org/2000/svg';
  const makeEl = (tag) =>
    typeof document.createElementNS === 'function'
      ? document.createElementNS(ns, tag)
      : document.createElement(tag);
  const closeSvg = makeEl('svg');
  closeSvg.setAttribute('width', '13');
  closeSvg.setAttribute('height', '13');
  closeSvg.setAttribute('viewBox', '0 0 24 24');
  closeSvg.setAttribute('fill', 'none');
  closeSvg.setAttribute('stroke', 'currentColor');
  closeSvg.setAttribute('stroke-width', '2.2');
  closeSvg.setAttribute('stroke-linecap', 'round');
  closeSvg.setAttribute('aria-hidden', 'true');
  const closePath = makeEl('path');
  closePath.setAttribute('d', 'M6 6L18 18M18 6L6 18');
  closeSvg.appendChild(closePath);
  closeBtn.appendChild(closeSvg);

  const dismiss = () => {
    if (!toast.isConnected || toast.classList.contains('is-leaving')) {
      return;
    }
    toast.classList.add('is-leaving');
    window.setTimeout(() => {
      toast.remove();
    }, 200);
  };

  closeBtn.addEventListener('click', dismiss);

  toast.append(dot, text, closeBtn);
  container.appendChild(toast);

  if (durationMs > 0) {
    window.setTimeout(dismiss, durationMs);
  }
}
