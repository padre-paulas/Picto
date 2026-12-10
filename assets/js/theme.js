/**
 * Picto — Theme Switcher, Mobile Navigation & Live Multi-Collection Badge Sync
 * Loaded on all 4 pages to keep Dark/Light Mode, navigation, and collection counts consistent.
 */

import {
  COLLECTION_STORAGE_KEY,
  LEGACY_COLLECTION_STORAGE_KEY,
  THEME_STORAGE_KEY,
  getCollectionsState,
  getStoredTheme,
  getTotalSavedReferencesCount,
  setStoredTheme,
} from './storage.js';
import {
  displayCollectionTitle,
  formatCountPhrase,
  initI18n,
  t,
} from './i18n.js';

/**
 * Resolve the initial theme from localStorage or system preference.
 * @returns {'light' | 'dark'}
 */
export function resolvePreferredTheme() {
  const stored = getStoredTheme();
  if (stored) {
    return stored;
  }
  const prefersDark =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  return prefersDark ? 'dark' : 'light';
}

/**
 * Apply the given theme class to <html> and synchronize all toggle button UI states.
 * @param {'light' | 'dark'} theme
 */
export function applyTheme(theme) {
  const isDark = theme === 'dark';
  document.documentElement.classList.toggle('dark', isDark);
  document.documentElement.dataset.theme = theme;

  const togglePrompt = isDark ? t('theme.toLight') : t('theme.toDark');
  const toggles = document.querySelectorAll('[data-theme-toggle]');
  toggles.forEach((button) => {
    button.setAttribute('aria-pressed', String(isDark));
    button.setAttribute('aria-label', togglePrompt);
    button.setAttribute('title', togglePrompt);

    const sunIcon = button.querySelector('[data-theme-icon="sun"]');
    const moonIcon = button.querySelector('[data-theme-icon="moon"]');
    const label = button.querySelector('[data-theme-label]');

    if (sunIcon) {
      sunIcon.classList.toggle('hidden', !isDark);
    }
    if (moonIcon) {
      moonIcon.classList.toggle('hidden', isDark);
    }
    if (label) {
      label.textContent = isDark ? t('theme.light') : t('theme.dark');
    }
  });
}

/**
 * Toggle between light and dark themes and persist the choice.
 * @returns {'light' | 'dark'}
 */
export function toggleTheme() {
  const isCurrentlyDark = document.documentElement.classList.contains('dark');
  const nextTheme = isCurrentlyDark ? 'light' : 'dark';
  applyTheme(nextTheme);
  setStoredTheme(nextTheme);
  return nextTheme;
}

/**
 * Update all collection counter badges across header, mobile nav, and CTAs.
 * Displays total saved references across all collections with descriptive aria-labels.
 * @param {{ collections: Array<{ id: string, title: string, items: string[] }>, activeCollectionId: string }} [state]
 */
export function syncCollectionBadges(state = getCollectionsState()) {
  const totalSaved = getTotalSavedReferencesCount(state);
  const collectionCount = state.collections.length;
  const activeCol =
    state.collections.find((c) => c.id === state.activeCollectionId) || state.collections[0];
  const summaryLabel = formatCountPhrase('navSummaryAria', totalSaved, collectionCount);

  document.querySelectorAll('[data-collection-count]').forEach((badge) => {
    badge.textContent = String(totalSaved);
    const parentLink = typeof badge.closest === 'function' ? badge.closest('a') : null;
    if (parentLink) {
      parentLink.setAttribute('aria-label', summaryLabel);
    }
  });

  document.querySelectorAll('[data-collections-total]').forEach((el) => {
    el.textContent = String(collectionCount);
  });

  document.querySelectorAll('[data-collection-title-display]').forEach((el) => {
    el.textContent = activeCol ? displayCollectionTitle(activeCol.title) : '';
  });
}

/**
 * Wire up accessible mobile menu toggle behavior.
 */
function initMobileMenu() {
  const toggleBtn = document.querySelector('[data-mobile-menu-toggle]');
  const mobileMenu = document.querySelector('[data-mobile-menu]');
  if (!toggleBtn || !mobileMenu) {
    return;
  }

  const openIcon = toggleBtn.querySelector('[data-menu-icon="open"]');
  const closeIcon = toggleBtn.querySelector('[data-menu-icon="close"]');

  const setOpen = (open) => {
    mobileMenu.classList.toggle('hidden', !open);
    toggleBtn.setAttribute('aria-expanded', String(open));
    toggleBtn.setAttribute(
      'aria-label',
      open ? t('menu.close') : t('menu.open'),
    );
    if (openIcon) {
      openIcon.classList.toggle('hidden', open);
    }
    if (closeIcon) {
      closeIcon.classList.toggle('hidden', !open);
    }
  };

  toggleBtn.addEventListener('click', () => {
    const isCurrentlyOpen = toggleBtn.getAttribute('aria-expanded') === 'true';
    setOpen(!isCurrentlyOpen);
  });

  mobileMenu.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => setOpen(false));
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && toggleBtn.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      toggleBtn.focus();
    }
  });
  window.addEventListener('picto:lang-changed', () => {
    const isCurrentlyOpen = toggleBtn.getAttribute('aria-expanded') === 'true';
    toggleBtn.setAttribute('aria-label', isCurrentlyOpen ? t('menu.close') : t('menu.open'));
  });
}

/**
 * Initialize i18n, theme controls, mobile menu, and cross-tab storage listeners.
 */
export function initShell() {
  initI18n();
  applyTheme(resolvePreferredTheme());
  syncCollectionBadges();
  initMobileMenu();

  document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
    button.addEventListener('click', () => {
      toggleTheme();
    });
  });

  window.addEventListener('picto:lang-changed', () => {
    applyTheme(resolvePreferredTheme());
    syncCollectionBadges();
  });

  window.addEventListener('picto:collections-changed', (event) => {
    const customEvent = /** @type {CustomEvent<any>} */ (event);
    syncCollectionBadges(customEvent.detail || getCollectionsState());
  });

  window.addEventListener('storage', (event) => {
    if (event.key === THEME_STORAGE_KEY) {
      applyTheme(resolvePreferredTheme());
    }
    if (
      event.key === COLLECTION_STORAGE_KEY ||
      event.key === LEGACY_COLLECTION_STORAGE_KEY
    ) {
      const latest = getCollectionsState();
      syncCollectionBadges(latest);
      window.dispatchEvent(
        new CustomEvent('picto:collections-changed', {
          detail: latest,
        }),
      );
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initShell);
} else {
  initShell();
}
