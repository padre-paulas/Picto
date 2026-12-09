/**
 * Picto — Home Page Showcase (index.html)
 * Lightweight module powering the native CSS scroll-snap featured exhibition slider,
 * genre/model/style quick-filter previews, and multi-collection overview.
 */

import {
  fetchCatalogData,
  getCollectionsState,
  getTotalSavedReferencesCount,
} from './storage.js';

function getUniqueSorted(items, key) {
  return [...new Set(items.map((item) => item[key]).filter(Boolean))].sort((a, b) =>
    String(a).localeCompare(String(b)),
  );
}

function applyResponsiveCardImage(img, art, sizesAttr, eager = false) {
  const thumb = art.thumb || art.image;
  img.src = thumb;
  if (art.thumb) {
    img.srcset = `${art.thumb} 600w, ${art.image} ${Number(art.width) || 1200}w`;
    img.sizes = sizesAttr;
  }
  img.width = 600;
  img.height = 400;
  img.loading = eager ? 'eager' : 'lazy';
  img.decoding = 'async';
}

function buildHomeMosaic(artworks, collectionTitle) {
  const wrap = document.createElement('div');
  wrap.className = 'aspect-[3/2] w-full overflow-hidden bg-stone-100 dark:bg-stone-800/80';

  if (artworks.length === 0) {
    wrap.className += ' flex flex-col items-center justify-center gap-1 p-4 text-center';
    const icon = document.createElement('span');
    icon.className = 'font-mono-meta text-lg text-stone-600 dark:text-stone-400';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = '□';

    const label = document.createElement('span');
    label.className = 'text-xs text-stone-600 dark:text-stone-400';
    label.textContent = 'Empty board';

    wrap.append(icon, label);
    return wrap;
  }

  if (artworks.length === 1) {
    const img = document.createElement('img');
    img.src = artworks[0].thumb || artworks[0].image;
    img.alt = `${collectionTitle} cover featuring ${artworks[0].title}`;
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
      img.alt = `${art.title} in ${collectionTitle}`;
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

  const grid = document.createElement('div');
  grid.className = 'grid h-full w-full grid-cols-3 grid-rows-2 gap-0.5 bg-white dark:bg-stone-900';
  artworks.slice(0, 3).forEach((art, idx) => {
    const img = document.createElement('img');
    img.src = art.thumb || art.image;
    img.alt = `${art.title} in ${collectionTitle}`;
    img.width = idx === 0 ? 400 : 200;
    img.height = idx === 0 ? 400 : 200;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.className =
      idx === 0
        ? 'col-span-2 row-span-2 h-full w-full object-cover'
        : 'h-full w-full object-cover';
    grid.appendChild(img);
  });
  wrap.appendChild(grid);
  return wrap;
}

function wireNativeCarousel(track, prevBtn, nextBtn, dotsContainer, slideCount) {
  if (!track || slideCount === 0) {
    return;
  }

  const getStepWidth = () => {
    const firstSlide = track.firstElementChild;
    if (!firstSlide) return track.clientWidth || 360;
    const style = window.getComputedStyle(track);
    const gap = parseFloat(style.columnGap || style.gap || '20') || 20;
    return firstSlide.getBoundingClientRect().width + gap;
  };

  const prefersReduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scrollBehavior = prefersReduced ? 'auto' : 'smooth';

  const scrollBySlides = (delta) => {
    const step = getStepWidth();
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    if (delta > 0 && track.scrollLeft >= maxScroll - 8) {
      track.scrollTo({ left: 0, behavior: scrollBehavior });
    } else if (delta < 0 && track.scrollLeft <= 8) {
      track.scrollTo({ left: maxScroll, behavior: scrollBehavior });
    } else {
      track.scrollBy({ left: delta * step, behavior: scrollBehavior });
    }
  };

  prevBtn?.addEventListener('click', () => scrollBySlides(-1));
  nextBtn?.addEventListener('click', () => scrollBySlides(1));

  if (dotsContainer) {
    dotsContainer.replaceChildren();
    const dots = [];
    for (let i = 0; i < slideCount; i += 1) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = i === 0 ? 'picto-carousel-dot is-active' : 'picto-carousel-dot';
      dot.setAttribute('aria-label', `Go to featured artwork ${i + 1}`);
      dot.setAttribute('aria-pressed', String(i === 0));
      dot.addEventListener('click', () => {
        track.scrollTo({ left: i * getStepWidth(), behavior: scrollBehavior });
      });
      dots.push(dot);
      dotsContainer.appendChild(dot);
    }

    let rafId = 0;
    const updateActiveDot = () => {
      rafId = 0;
      const step = getStepWidth();
      const idx = Math.max(0, Math.min(slideCount - 1, Math.round(track.scrollLeft / step)));
      dots.forEach((dot, i) => {
        const active = i === idx;
        dot.classList.toggle('is-active', active);
        dot.setAttribute('aria-pressed', String(active));
      });
    };

    track.addEventListener(
      'scroll',
      () => {
        if (!rafId) {
          rafId = window.requestAnimationFrame(updateActiveDot);
        }
      },
      { passive: true },
    );
  }
}

async function initHomePage() {
  const sliderTrack = document.getElementById('featured-slider-wrapper');
  const categoryGrid = document.getElementById('category-preview-grid');
  const modelPills = document.getElementById('model-quick-links');
  const techniquePills = document.getElementById('technique-quick-links');
  const collectionPreview = document.getElementById('home-collection-preview');

  if (!sliderTrack && !categoryGrid && !collectionPreview) {
    return;
  }

  let catalogArtworks = [];

  const renderHomeCollectionPreview = () => {
    if (!collectionPreview) return;

    const state = getCollectionsState();
    const totalSaved = getTotalSavedReferencesCount(state);
    const artworkMap = new Map(catalogArtworks.map((item) => [item.id, item]));

    collectionPreview.replaceChildren();

    const header = document.createElement('div');
    header.className = 'flex flex-wrap items-end justify-between gap-4';

    const titleGroup = document.createElement('div');
    const eyebrow = document.createElement('p');
    eyebrow.className =
      'font-mono-meta text-xs uppercase tracking-widest text-accent-700 dark:text-accent-400';
    eyebrow.textContent = 'Browser-Saved AI Moodboards';

    const heading = document.createElement('h2');
    heading.className = 'font-display mt-1 text-3xl font-medium text-stone-900 dark:text-stone-50';
    heading.textContent =
      state.collections.length > 1 ? 'Your Inspiration Collections' : state.collections[0].title;

    const subtitle = document.createElement('p');
    subtitle.className = 'mt-1.5 text-sm text-stone-600 dark:text-stone-400';
    subtitle.textContent =
      totalSaved > 0
        ? `${state.collections.length} ${
            state.collections.length === 1 ? 'collection' : 'collections'
          } · ${totalSaved} saved AI art ${
            totalSaved === 1 ? 'reference' : 'references'
          } stored locally in your browser.`
        : 'Create multiple named moodboards with different images directly in your browser — no sign-up required.';

    titleGroup.append(eyebrow, heading, subtitle);

    const openLink = document.createElement('a');
    openLink.href = 'collections.html';
    openLink.className =
      'inline-flex items-center gap-2 rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-600 dark:bg-stone-100 dark:text-stone-950 dark:hover:bg-accent-400 dark:hover:text-stone-950';
    openLink.textContent =
      totalSaved > 0 || state.collections.length > 1
        ? 'Manage Collections →'
        : 'Create & Curate →';

    header.append(titleGroup, openLink);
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
          'group flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-[#F7F5F0]/60 transition hover:-translate-y-0.5 hover:border-accent-500 hover:shadow-sm dark:border-stone-800 dark:bg-stone-950/60 dark:hover:border-accent-400';

        const mosaic = buildHomeMosaic(colArtworks, col.title);

        const meta = document.createElement('div');
        meta.className = 'flex items-center justify-between gap-2 p-4';

        const left = document.createElement('div');
        left.className = 'min-w-0';

        const name = document.createElement('h3');
        name.className = 'font-display truncate text-lg font-medium text-stone-900 dark:text-stone-100';
        name.textContent = col.title;

        const count = document.createElement('p');
        count.className = 'text-xs text-stone-600 dark:text-stone-400';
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
      if (statArtists) statArtists.textContent = String(getUniqueSorted(artworks, 'artist').length);
      if (statTechniques) {
        statTechniques.textContent = String(getUniqueSorted(artworks, 'technique').length);
      }

      if (sliderTrack) {
        sliderTrack.replaceChildren();
        const featured = artworks.filter((item) => item.featured);
        const slidesData = featured.length >= 3 ? featured : artworks.slice(0, 6);

        const frag = document.createDocumentFragment();
        slidesData.forEach((art) => {
          const slide = document.createElement('div');
          slide.className = 'picto-carousel-slide';

          const card = document.createElement('article');
          card.className =
            'h-full overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm dark:border-stone-800 dark:bg-stone-900';

          const figure = document.createElement('div');
          figure.className = 'relative aspect-[3/2] overflow-hidden bg-stone-200 dark:bg-stone-800';

          const img = document.createElement('img');
          applyResponsiveCardImage(img, art, '(max-width: 640px) 88vw, (max-width: 1024px) 46vw, 380px', false);
          img.alt = `${art.title} generated by ${art.artist} (${art.technique})`;
          img.className = 'h-full w-full object-cover';

          const badge = document.createElement('span');
          badge.className =
            'absolute left-3 top-3 rounded-full bg-stone-950/80 px-3 py-1 text-xs font-medium text-stone-100 backdrop-blur-sm';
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
            'mt-2.5 inline-flex items-center py-1.5 text-xs font-semibold uppercase tracking-wider text-accent-700 transition hover:text-accent-800 dark:text-accent-400 dark:hover:text-accent-300';
          link.textContent = `Explore ${art.genre} →`;

          body.append(title, sub, link);
          card.append(figure, body);
          slide.appendChild(card);
          frag.appendChild(slide);
        });
        sliderTrack.appendChild(frag);

        wireNativeCarousel(
          sliderTrack,
          document.querySelector('.picto-swiper-prev'),
          document.querySelector('.picto-swiper-next'),
          document.querySelector('.picto-carousel-dots'),
          slidesData.length,
        );
      }

      if (categoryGrid) {
        categoryGrid.replaceChildren();
        const genres = getUniqueSorted(artworks, 'genre');

        const frag = document.createDocumentFragment();
        genres.forEach((genre) => {
          const matching = artworks.filter((item) => item.genre === genre);
          const cover = matching[0];
          const card = document.createElement('a');
          card.href = `gallery.html?genre=${encodeURIComponent(genre)}`;
          card.className =
            'group relative overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-accent-500 hover:shadow-md dark:border-stone-800 dark:bg-stone-900 dark:hover:border-accent-400';

          const imgWrap = document.createElement('div');
          imgWrap.className = 'aspect-[3/2] overflow-hidden bg-stone-200 dark:bg-stone-800';

          const img = document.createElement('img');
          applyResponsiveCardImage(img, cover, '(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 240px', false);
          img.alt = `${genre} artworks preview featuring ${cover.title}`;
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
          countText.className = 'mt-0.5 text-xs text-stone-600 dark:text-stone-400';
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
          frag.appendChild(card);
        });
        categoryGrid.appendChild(frag);
      }

      if (modelPills) {
        modelPills.replaceChildren();
        const models = getUniqueSorted(artworks, 'artist');
        models.forEach((modelName) => {
          const count = artworks.filter((item) => item.artist === modelName).length;
          const pill = document.createElement('a');
          pill.href = `gallery.html?artist=${encodeURIComponent(modelName)}`;
          pill.className =
            'inline-flex items-center gap-2 rounded-full border border-sage-600/30 bg-sage-50/80 px-4 py-2 text-sm font-medium text-sage-800 transition hover:border-sage-600 hover:bg-sage-100 dark:border-sage-500/30 dark:bg-sage-950/40 dark:text-sage-300 dark:hover:border-sage-400 dark:hover:bg-sage-900/50';
          pill.textContent = `${modelName} (${count})`;
          modelPills.appendChild(pill);
        });
      }

      if (techniquePills) {
        techniquePills.replaceChildren();
        const techniques = getUniqueSorted(artworks, 'technique');
        techniques.forEach((technique) => {
          const count = artworks.filter((item) => item.technique === technique).length;
          const pill = document.createElement('a');
          pill.href = `gallery.html?technique=${encodeURIComponent(technique)}`;
          pill.className =
            'inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 transition hover:border-accent-600 hover:bg-accent-50 hover:text-accent-800 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:border-accent-400 dark:hover:bg-accent-950/50 dark:hover:text-accent-300';
          pill.textContent = `${technique} (${count})`;
          techniquePills.appendChild(pill);
        });
      }

      renderHomeCollectionPreview();
    } catch (error) {
      if (sliderTrack) {
        const errBox = document.createElement('div');
        errBox.className =
          'w-full rounded-2xl border border-red-200 bg-white p-8 text-center dark:border-red-900/50 dark:bg-stone-900';
        errBox.setAttribute('role', 'alert');
        const msg = document.createElement('p');
        msg.className = 'text-sm text-stone-700 dark:text-stone-300';
        msg.textContent =
          error instanceof Error ? error.message : 'Unable to load featured exhibition.';
        errBox.appendChild(msg);
        sliderTrack.replaceChildren(errBox);
      }
    }
  };

  window.addEventListener('picto:collections-changed', renderHomeCollectionPreview);
  await loadHomeCatalog();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initHomePage);
} else {
  initHomePage();
}
