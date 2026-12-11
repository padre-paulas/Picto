# Picto — AI Art Inspiration Gallery MVP

**Picto** is a fast, minimalist client-side web application for exploring **AI-generated art inspiration** across visual styles, genres, and image generation models. Every piece in the 62-artwork catalog is transparently attributed to the exact AI model that generated it and its actual generation year (`2026`). Built with semantic **HTML5**, **Tailwind CSS**, and **Vanilla JavaScript (ES Modules)** with no backend required, Picto lets visitors filter works simultaneously by **Genre**, **AI Model**, and **Visual Style**, inspect pieces fullscreen in a lightbox, and assemble multiple browser-saved inspiration moodboards in `localStorage`.

## Catalog Models Represented

| AI Model | Provider | Works in Catalog |
| --- | --- | --- |
| **Gemini Nano Banana 3** | Google | 32 |
| **FLUX.2 Dev** | Black Forest Labs | 11 |
| **Leonardo Lucid Origin** | Leonardo.Ai | 6 |
| **Leonardo Phoenix 1.0** | Leonardo.Ai | 5 |
| **FLUX.2 Klein 9B** | Black Forest Labs | 4 |
| **FLUX.1 Schnell** | Black Forest Labs | 3 |
| **FLUX.2 Klein 4B** | Black Forest Labs | 1 |

## Classification System (2-Axis AI Art Taxonomy)

Because every artwork in Picto is AI-generated, the taxonomy avoids redundant labels like "Generative Art" and separates **what is depicted** from **what aesthetic/medium is emulated**:

- **Subject Genres (5):** `Natural Landscapes` (14), `Architectural Spaces` (13), `Speculative & Surreal` (13), `Botanical & Still Life` (11), `Abstract & Optical` (11).
- **Visual Styles (4):** `Cinematic Concept Art` (18), `Photorealism & Optics` (17), `Painterly & Fluid Media` (14), `Editorial & Printmaking` (13). Every single one of the 20 Genre × Style intersections is populated.

## Project Structure

```text
Picto/
├── index.html                  # Home: AI art inspiration showcase, native carousel, genre/model/style previews & moodboard summary
├── gallery.html                # Interactive AI gallery: multi-criteria filtering, artwork grid & fullscreen viewer
├── collections.html            # AI moodboard builder: rename, model/style stats summary, remove/clear, localStorage sync
├── contact.html                # Contact details, transparent AI submission guidelines & RegExp-validated inquiry form
├── assets/
│   ├── css/
│   │   ├── tailwind.min.css    # Pre-compiled, purged Tailwind CSS utility bundle (~5.8 KB gzipped)
│   │   └── styles.css          # Warm archival palette tokens, focus states, carousel, lightbox & toast styles
│   ├── data/
│   │   └── data.json           # Curated trilingual (UA/PL/EN) catalog of 62 AI artworks across 7 real generating models
│   ├── img/
│   │   ├── logo.svg            # Postmodern sculptural equilibrium Picto emblem
│   │   └── artworks/           # 62 full-res 3:2 .webp studies + thumbs/ 600×400 responsive card thumbnails
│   └── js/
│       ├── i18n.js             # Native Ukrainian / Polish / English (UA / PL / EN) i18n engine, pluralization & live DOM translation
│       ├── theme.js            # Dark/Light Mode toggle, language switcher init, mobile menu & live collection counter sync
│       ├── storage.js          # Safe multi-collection localStorage CRUD, catalog fetch & toasts
│       ├── home.js             # Lightweight home module: native scroll-snap showcase slider & collection previews
│       ├── gallery.js          # Multi-filter engine (trilingual search), XSS-safe DOM rendering, fullscreen lightbox & Lists modal
│       ├── collections.js      # Multi-collection studio: create, switch, rename, delete, analytics & scroll
│       └── form.js             # Unicode RegExp contact form validation (Latin, Polish & Cyrillic), textContent errors & toasts
├── vercel.json                 # Immutable static asset Cache-Control headers for Vercel
├── _headers                    # Immutable static asset Cache-Control headers for Netlify
└── README.md
```

## Key Features

- **Transparent Multi-Model Attribution (`assets/data/data.json`):** Every image stores the real AI model that generated it in the catalog's `artist` (AI Model) field along with its provider and true generation year (`2026`).
- **Dynamic JSON Catalog & Multi-Criteria Filtering (`gallery.html`):** Fetches `assets/data/data.json` with error handling and retry support. Combines **Genre**, **AI Model**, **Visual Style**, and keyword search using logical AND (`&&`), syncs filters with URL query parameters, displays removable filter chips, and offers an empty state with one-click reset.
- **Native Trilingual Interface (Ukrainian / Polish / English):** Switch live between Ukrainian (`UA`), Polish (`PL`), and English (`EN`) without reloading via a 3-position animated header slider on desktop (and inside the mobile hamburger menu on small screens), with language-invariant header slot sizing. Translates all UI controls, filters, modals, lightbox placards, error/toast feedback, page `<title>` / `<meta description>`, and all 62 artwork titles and descriptions (`title_uk`, `description_uk`, `title_pl`, `description_pl`) with accurate Ukrainian and Polish grammatical pluralization, trilingual keyword search, Unicode Latin/Polish/Cyrillic name validation, and `localStorage` persistence (`picto_lang_v1`), while keeping brand/model/provider names (`Picto`, `Gemini Nano Banana 3`, `FLUX.2 Dev`, etc.) authentic.
- **Museum-Grade Fullscreen Lightbox Viewer:** Custom accessible fullscreen viewer with a native horizontal scroll-snap stage (full horizontal viewport width on mobile with 1:1 swipe and smooth horizontal scroll transitions on desktop), high-contrast exhibition placard (localized title, AI model, provider, year, resolution, description, direct collection save/lists actions), and keyboard `←`/`→`/`Esc` support.
- **Featured AI Generations Carousel (`index.html`):** Native zero-dependency CSS scroll-snap carousel showcasing curated highlights across all 7 AI models, plus direct quick-filter entry points by genre, AI model, and visual style.
- **Multi-Collection AI Moodboards (`collections.html` & `gallery.html`):** Create up to 12 distinct named collections (`1–60` characters, duplicate-name protected) with unlimited unique artworks per collection, persisted under `picto_collections_v2` in `localStorage` (with automatic migration from legacy `picto_collection_v1` data). Switch quick-save target collections directly from `gallery.html`, assign any artwork to multiple collections via the accessible **Lists** checklist modal, rename or delete collections, and inspect per-collection model/genre/style breakdowns.
- **RegExp-Validated Contact & Submission Form (`contact.html`):** Validates full name (supporting both Latin and Ukrainian Cyrillic alphabets, hyphens, and apostrophes), email address, phone number (10–15 normalized digits), inquiry topic, and message length. Outputs all errors and confirmations exclusively via `.textContent` (XSS-safe) alongside custom toast notifications without `window.alert()`.
- **Dark / Light Mode:** Powered by Tailwind `dark:` classes and persisted in `localStorage` under `picto_theme_v1` with zero flash of unstyled theme on reload.

## Running Locally

Because ES Modules and `fetch('assets/data/data.json')` require HTTP(S), serve the directory using any static server:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser.

## Deployment

Picto is a static client-side project with zero build step. Push the repository to GitHub and connect it directly to **Vercel** or **Netlify** with the repository root as the publish directory. Note that `.env` is ignored via `.gitignore` and never deployed.
