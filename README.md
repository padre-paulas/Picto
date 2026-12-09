# Picto — AI Art Inspiration Gallery MVP

**Picto** is a fast, minimalist client-side web application for exploring **AI-generated art inspiration** across visual styles, genres, and image generation models. Every piece in the 18-artwork catalog is transparently attributed to the exact AI model that generated it and its actual generation year (`2026`). Built with semantic **HTML5**, **Tailwind CSS**, and **Vanilla JavaScript (ES Modules)** with no backend required, Picto lets visitors filter works simultaneously by **Genre**, **AI Model**, and **Visual Style**, inspect pieces fullscreen in a lightbox, and assemble browser-saved inspiration moodboards in `localStorage`.

## Catalog Models Represented

| AI Model | Provider | Works in Catalog |
| --- | --- | --- |
| **Gemini Nano Banana 3** | Google | 8 |
| **FLUX.1 Schnell** | Black Forest Labs | 3 |
| **Leonardo Lucid Origin** | Leonardo.Ai | 3 |
| **Leonardo Phoenix 1.0** | Leonardo.Ai | 2 |
| **FLUX.2 Dev** | Black Forest Labs | 2 |

## Project Structure

```text
Picto/
├── index.html                  # Home: AI art inspiration showcase, Swiper slider, genre/model/style previews & moodboard summary
├── gallery.html                # Interactive AI gallery: multi-criteria filtering, artwork grid & GLightbox viewer
├── collections.html            # AI moodboard builder: rename, model/style stats summary, remove/clear, localStorage sync
├── contact.html                # Contact details, transparent AI submission guidelines & RegExp-validated inquiry form
├── assets/
│   ├── css/
│   │   └── styles.css          # Warm archival palette tokens, focus states, custom toasts & vendor overrides
│   ├── data/
│   │   └── data.json           # Curated catalog of 18 AI artworks across 5 real generating models
│   ├── img/
│   │   ├── logo.svg            # Minimalist Picto gallery emblem
│   │   └── artworks/           # 18 optimized 1200×800 .webp AI-generated visual studies
│   └── js/
│       ├── theme.js            # Dark/Light Mode toggle, mobile menu & live collection counter sync
│       ├── storage.js          # Safe localStorage CRUD (try/catch, validation, 20-item limit), catalog fetch & toasts
│       ├── gallery.js          # Multi-filter engine, XSS-safe DOM rendering, GLightbox + fallback modal & home previews
│       ├── collections.js      # Collection title editing, summary analytics & item management
│       └── form.js             # RegExp contact form validation, textContent inline errors & toast notifications
└── README.md
```

## Key Features

- **Transparent Multi-Model Attribution (`assets/data/data.json`):** Every image stores the real AI model that generated it in the catalog's `artist` (AI Model) field along with its provider and true generation year (`2026`).
- **Dynamic JSON Catalog & Multi-Criteria Filtering (`gallery.html`):** Fetches `assets/data/data.json` with error handling and retry support. Combines **Genre**, **AI Model**, **Visual Style**, and keyword search using logical AND (`&&`), syncs filters with URL query parameters, displays removable filter chips, and offers an empty state with one-click reset.
- **Enlarged Lightbox View:** Integrates **GLightbox** via CDN with full generation metadata (title, AI model, visual style, genre, year, description) and includes a built-in keyboard-accessible fallback modal if external CDN scripts are unavailable.
- **Featured AI Generations Slider (`index.html`):** Integrates **Swiper.js** via CDN showcasing highlights across all 5 AI models, plus direct quick-filter entry points by genre, AI model, and visual style.
- **Browser-Persisted Inspiration Collection (`collections.html`):** Stores collection title (1–60 characters, defaults to `"My Collection"`) and up to 20 unique artwork IDs in `localStorage` under key `picto_collection_v1`. Gracefully recovers from corrupted storage entries without console crashes.
- **RegExp-Validated Contact & Submission Form (`contact.html`):** Validates full name, email address, phone number (10–15 normalized digits), inquiry topic, and message length. Outputs all errors and confirmations exclusively via `.textContent` (XSS-safe) alongside custom toast notifications without `window.alert()`.
- **Dark / Light Mode:** Powered by Tailwind `dark:` classes and persisted in `localStorage` under `picto_theme_v1` with zero flash of unstyled theme on reload.

## Running Locally

Because ES Modules and `fetch('assets/data/data.json')` require HTTP(S), serve the directory using any static server:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser.

## Deployment

Picto is a static client-side project with zero build step. Push the repository to GitHub and connect it directly to **Vercel** or **Netlify** with the repository root as the publish directory. Note that `.env` is ignored via `.gitignore` and never deployed.
