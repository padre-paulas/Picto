/**
 * Picto — Trilingual Internationalization Engine (Ukrainian / Polish / English)
 * Persists language preference in localStorage (picto_lang_v1), updates static DOM
 * attributes strictly via textContent (XSS-safe), handles accurate Ukrainian & Polish pluralization,
 * and broadcasts live picto:lang-changed events for dynamic modules without page reloads.
 */

export const LANG_STORAGE_KEY = 'picto_lang_v1';
export const SUPPORTED_LANGS = ['uk', 'pl', 'en'];

export const GENRE_UK_MAP = {
  'Natural Landscapes': 'Природні пейзажі',
  'Architectural Spaces': 'Архітектурні простори',
  'Botanical & Still Life': 'Ботаніка та натюрморт',
  'Speculative & Surreal': 'Фантастика та сюрреалізм',
  'Abstract & Optical': 'Абстракція та оптика',
};

export const STYLE_UK_MAP = {
  'Photorealism & Optics': 'Фотореалізм та оптика',
  'Painterly & Fluid Media': 'Живопис та флюїдні техніки',
  'Editorial & Printmaking': 'Ілюстрація та естамп',
  'Cinematic Concept Art': 'Кінематографічний концепт-арт',
};

export const GENRE_PL_MAP = {
  'Natural Landscapes': 'Pejzaże naturalne',
  'Architectural Spaces': 'Przestrzenie architektoniczne',
  'Botanical & Still Life': 'Botanika i martwa natura',
  'Speculative & Surreal': 'Fantastyka i surrealizm',
  'Abstract & Optical': 'Abstrakcja i optyka',
};

export const STYLE_PL_MAP = {
  'Photorealism & Optics': 'Fotorealizm i optyka',
  'Painterly & Fluid Media': 'Malarstwo i techniki płynne',
  'Editorial & Printmaking': 'Ilustracja i grafika warsztatowa',
  'Cinematic Concept Art': 'Kinowy concept art',
};

const PAGE_META = {
  home: {
    en: {
      title: 'Picto — AI Art Inspiration Gallery',
      description:
        'Picto is a fast, minimalist AI art inspiration gallery. Explore AI-generated visual studies transparently attributed to the exact model that generated each piece, filter by genre, AI model, and style, and build browser-saved moodboards.',
    },
    uk: {
      title: 'Picto — Галерея ШІ-мистецтва та натхнення',
      description:
        'Picto — швидка й мінімалістична онлайн-галерея ШІ-мистецтва. Переглядайте роботи з чесною вказівкою генеративної моделі, фільтруйте за жанром, моделлю та стилем і збирайте власні добірки просто в браузері.',
    },
    pl: {
      title: 'Picto — Galeria sztuki AI i inspiracji',
      description:
        'Picto to szybka, minimalistyczna galeria sztuki AI. Przeglądaj prace z uczciwym wskazaniem modelu generatywnego, filtruj według gatunku, modelu i stylu oraz twórz własne tablice inspiracji w przeglądarce.',
    },
  },
  gallery: {
    en: {
      title: 'Gallery — Picto AI Art Inspiration',
      description:
        'Explore the Picto AI art inspiration catalog. Filter AI-generated works simultaneously by genre, AI model, visual style, and keyword, inspect fullscreen, and save moodboards locally.',
    },
    uk: {
      title: 'Галерея — Picto ШІ-мистецтво та натхнення',
      description:
        'Досліджуйте каталог ШІ-натхнення Picto. Фільтруйте роботи одночасно за жанром, ШІ-моделлю, візуальним стилем і пошуком, відкривайте на весь екран та зберігайте добірки локально.',
    },
    pl: {
      title: 'Galeria — Picto Sztuka AI i inspiracje',
      description:
        'Odkryj katalog inspiracji AI Picto. Filtruj prace jednocześnie według gatunku, modelu AI, stylu wizualnego i słów kluczowych, oglądaj na pełnym ekranie i zapisuj kolekcje lokalnie.',
    },
  },
  collections: {
    en: {
      title: 'Collections — Picto AI Art Inspiration',
      description:
        'Create and manage multiple named AI art inspiration collections in Picto. Organize different artworks into separate moodboards, compare models and styles, and save everything in your browser.',
    },
    uk: {
      title: 'Добірки — Picto ШІ-мистецтво та натхнення',
      description:
        'Створюйте та впорядковуйте кілька тематичних добірок ШІ-арту в Picto. Зберігайте різні роботи на окремих дошках, порівнюйте моделі та стилі локально в браузері.',
    },
    pl: {
      title: 'Kolekcje — Picto Sztuka AI i inspiracje',
      description:
        'Twórz i porządkuj wiele tematycznych kolekcji sztuki AI w Picto. Zbieraj różne prace na osobnych tablicach, porównuj modele oraz style i zapisuj wszystko lokalnie w przeglądarce.',
    },
  },
  contact: {
    en: {
      title: 'Contact & AI Submissions — Picto AI Art Inspiration',
      description:
        'Contact the Picto team or submit AI-generated visual inspiration studies with transparent model attribution for upcoming collections.',
    },
    uk: {
      title: 'Контакти та подача робіт — Picto ШІ-мистецтво',
      description:
        'Зв’яжіться з командою Picto або запропонуйте власні ШІ-роботи з чесною вказівкою генеративної моделі для майбутніх експозицій.',
    },
    pl: {
      title: 'Kontakt i zgłoszenia prac — Picto Sztuka AI',
      description:
        'Skontaktuj się z zespołem Picto lub zgłoś własne studia wizualne AI z przejrzystym wskazaniem modelu generatywnego do nadchodzących ekspozycji.',
    },
  },
};

const DICTIONARY = {
  en: {
    // Shared Shell & Navigation
    'skip.main': 'Skip to main content',
    'brand.tagline': 'AI Art Inspiration',
    'brand.logoAlt': 'Picto logo',
    'nav.primaryAria': 'Primary navigation',
    'nav.mobileAria': 'Mobile navigation',
    'nav.footerAria': 'Footer navigation',
    'nav.home': 'Home',
    'nav.gallery': 'Gallery',
    'nav.collections': 'Collections',
    'nav.contact': 'Contact',
    'theme.dark': 'Dark',
    'theme.light': 'Light',
    'theme.toDark': 'Switch to dark mode',
    'theme.toLight': 'Switch to light mode',
    'lang.groupAria': 'Select language',
    'lang.label': 'Language',
    'lang.switchAria': 'Switch language',
    'lang.switchTitle': 'Switch language',
    'menu.open': 'Open navigation menu',
    'menu.close': 'Close navigation menu',
    'footer.title': 'Picto AI Art Gallery',
    'footer.tagline': 'Transparent AI art inspiration & model style archive.',
    'footer.copy': '© 2026 Picto Artspace',
    'toast.dismiss': 'Dismiss notification',

    // Home Page
    'home.eyebrow': 'AI Art Inspiration Archive · 2026',
    'home.heroTitle': 'A calm gallery for AI art inspiration & visual style studies.',
    'home.heroBody':
      'Every artwork in Picto is AI-generated and transparently credited to the exact image model that created it. Filter by genre, AI model, and visual style, inspect fullscreen, and build inspiration moodboards in your browser with zero sign-up.',
    'home.ctaExplore': 'Explore Gallery',
    'home.ctaCollections': 'View My Collections',
    'home.statArtworks': 'AI Artworks',
    'home.statModels': 'AI Models',
    'home.statStyles': 'Visual Styles',
    'home.heroPieceTitle': 'Quiet Morning Over the River',
    'home.heroPieceMeta': 'Model: Gemini Nano Banana 3 · Painterly & Fluid Media · 2026',
    'home.heroPieceAlt':
      'Quiet Morning Over the River — AI-generated painterly study by Gemini Nano Banana 3',
    'home.heroInspect': 'Inspect',
    'home.featuredEyebrow': 'Curated AI Showcase',
    'home.featuredHeading': 'Featured AI Generations',
    'home.prevSlide': 'Previous exhibition slide',
    'home.nextSlide': 'Next exhibition slide',
    'home.slidePaginationAria': 'Exhibition slide pagination',
    'home.slideDotAria': 'Go to featured artwork {n}',
    'home.exploreGenre': 'Explore {genre} →',
    'home.genresEyebrow': 'Direct Filter Entry',
    'home.genresHeading': 'Browse by Subject Genre',
    'home.openMultiFilter': 'Open full multi-filter →',
    'home.filterByModel': 'Filter by Generating AI Model',
    'home.jumpToStyle': 'Jump Straight to a Visual Style',
    'home.collectionPreviewAria': 'Curated collection preview',
    'home.loadingCollection': 'Loading your saved collection…',
    'home.collectionEyebrow': 'Browser-Saved AI Moodboards',
    'home.yourCollections': 'Your Inspiration Collections',
    'home.collectionEmptySub':
      'Create multiple named moodboards with different images directly in your browser — no sign-up required.',
    'home.manageCollectionsArrow': 'Manage Collections →',
    'home.createCurateArrow': 'Create & Curate →',
    'home.emptyBoard': 'Empty board',
    'home.activeBadge': 'Active',
    'home.calloutEyebrow': 'Community AI Inspiration',
    'home.calloutHeading': 'Want to share AI visual studies in Picto?',
    'home.calloutBody':
      'Submit inspiring AI-generated concepts with transparent model attribution, visual style tags, and creative direction notes for upcoming showcase collections.',
    'home.calloutCta': 'Submit Inquiry →',
    'home.sliderError': 'Unable to load featured exhibition.',
    'home.categoryAlt': '{genre} artworks preview featuring {title}',
    'mosaic.coverAlt': '{col} cover featuring {art}',
    'mosaic.itemAlt': '{art} in {col}',
    'art.imgAltShort': '{title} generated by {model} ({style})',
    'art.imgAltFull': '{title} generated by {model} — {style}, {genre}',
    'gallery.unexpectedError': 'Unexpected error loading gallery data.',
    'col.catalogError': 'Unable to load catalog details.',

    // Gallery Page
    'gallery.eyebrow': 'AI Inspiration Archive',
    'gallery.heading': 'Interactive AI Art Gallery',
    'gallery.intro':
      'Every visual piece below is AI-generated and credited directly to its generating model. Combine genre, AI model, visual style, and search terms to gather references for your own creative work.',
    'gallery.manageBtn': 'Manage Collections',
    'gallery.filtersAria': 'Artwork filters',
    'gallery.labelGenre': 'Subject Genre',
    'gallery.allGenres': 'All Genres',
    'gallery.labelModel': 'AI Model',
    'gallery.allModels': 'All AI Models',
    'gallery.labelStyle': 'Visual Style',
    'gallery.allStyles': 'All Styles',
    'gallery.labelSearch': 'Search',
    'gallery.searchPlaceholder': 'Title, AI model, style…',
    'gallery.loadingCatalog': 'Loading exhibition catalog…',
    'gallery.catalogUnavailable': 'Catalog unavailable',
    'gallery.resetFilters': 'Reset Filters',
    'gallery.activeTargetAria': 'Active target collection',
    'gallery.quickSaveInto': 'Quick-Save Into:',
    'gallery.newCollectionBtn': '+ New Collection',
    'gallery.quickSaveHintStart': 'Use ',
    'gallery.quickSaveHintSave': 'Save',
    'gallery.quickSaveHintMid': ' for 1-click adding, or ',
    'gallery.quickSaveHintLists': 'Lists',
    'gallery.quickSaveHintEnd': ' on any card to assign across multiple collections.',
    'gallery.newColInputAria': 'New collection name',
    'gallery.newColPlaceholder': 'e.g. Surreal Architecture, FLUX Warm Studies…',
    'gallery.createSelectBtn': 'Create & Select',
    'gallery.cancel': 'Cancel',
    'gallery.gridAria': 'Artwork catalog grid',
    'gallery.chipGenre': 'Genre',
    'gallery.chipModel': 'AI Model',
    'gallery.chipStyle': 'Style',
    'gallery.chipSearch': 'Search',
    'gallery.removeFilterAria': 'Remove {label} filter: {value}',
    'gallery.emptyTitle': 'No matching artworks found',
    'gallery.emptyBody':
      'Try broadening your genre, AI model, or visual style combination to explore more AI art inspiration in Picto.',
    'gallery.viewFullscreen': 'View Fullscreen',
    'gallery.enlarge': 'Enlarge ↗',
    'gallery.enlargeAria': 'Enlarge AI artwork: {title} generated by {model}',
    'gallery.modelPrefix': 'Model: {model}',
    'gallery.modelYearPrefix': 'Model: {model} · {year}',
    'gallery.saveBtn': '+ Save',
    'gallery.savedBtn': '✓ Saved',
    'gallery.addToColAria': 'Add {title} to {collection}',
    'gallery.removeFromColAria': 'Remove {title} from {collection}',
    'gallery.addToColTitle': 'Save to "{collection}"',
    'gallery.removeFromColTitle': 'Remove from "{collection}"',
    'gallery.listsBtn': 'Lists ▾',
    'gallery.chooseColsAria': 'Choose collections for {title} (currently in {count})',
    'gallery.errorHeading': 'Unable to load artworks',
    'gallery.retryLoading': 'Retry Loading',

    // Lightbox & Lists Modal
    'lb.swipeHint': 'Swipe ← / →',
    'lb.kbdHint': '← / → navigate · Esc close',
    'lb.closeAria': 'Close fullscreen artwork view',
    'lb.prevAria': 'Previous artwork',
    'lb.nextAria': 'Next artwork',
    'lb.carouselAria': 'Fullscreen artwork carousel',
    'lb.detailsAria': 'Artwork details',
    'lb.specModel': 'AI Model',
    'lb.specProvider': 'Provider',
    'lb.specYear': 'Year',
    'lb.specResolution': 'Resolution',
    'lb.prevStep': '← Previous',
    'lb.nextStep': 'Next →',
    'lb.saveInto': '+ Save to "{title}"',
    'lb.inCollection': '✓ In "{title}"',
    'lb.assignAria': 'Assign {title} to collections (currently in {count})',
    'modal.eyebrow': 'Assign to Collections',
    'modal.closeAria': 'Close collections dialog',
    'modal.createLabel': 'Create a new collection & add',
    'modal.createPlaceholder': 'Collection name…',
    'modal.createBtn': '+ Create',
    'modal.openStudio': 'Open Collections Studio →',
    'modal.done': 'Done',
    'modal.checkboxAdd': 'Add to {title}',
    'modal.checkboxRemove': 'Remove from {title}',

    // Collections Page
    'col.eyebrow': 'Multi-Board Studio · LocalStorage',
    'col.heading': 'AI Inspiration Collections',
    'col.intro':
      'Create separate named collections for different themes, color studies, or AI models. Switch between boards below, rename or delete collections, and curate different pictures in each.',
    'col.createLabel': 'Create New Collection',
    'col.createPlaceholder': 'e.g. Surreal Architecture, Botanical Prints, FLUX Warm Studies…',
    'col.createSubmit': '+ Create Collection',
    'col.yourBoards': 'Your Boards (click to open)',
    'col.selectedEyebrow': 'Selected Collection',
    'col.selectedBadge': 'Selected',
    'col.addArtworksLink': '+ Add Artworks to "{title}"',
    'col.renameLabel': 'Rename Selected Collection',
    'col.renamePlaceholder': 'Collection title',
    'col.saveTitle': 'Save Title',
    'col.clearBtn': 'Clear Artworks',
    'col.deleteBtn': 'Delete Collection',
    'col.deleteHint':
      'Create another collection first to delete this one, or use Clear Artworks to empty it.',
    'col.clearConfirm': 'Remove all artworks from "{title}"?',
    'col.yesClear': 'Yes, Clear',
    'col.deleteConfirm': 'Permanently delete "{title}"?',
    'col.yesDelete': 'Yes, Delete',
    'col.statRefs': 'Saved References',
    'col.statModels': 'AI Models Included',
    'col.statGenres': 'Genres Included',
    'col.statStyles': 'Visual Styles Included',
    'col.noGenresYet': 'No genres yet',
    'col.noStylesYet': 'No styles yet',
    'col.artworksIn': 'Artworks in "{title}"',
    'col.backToBoards': '↑ Back to Boards',
    'col.emptyHeading': '"{title}" has no artworks yet',
    'col.emptyBody':
      'Open the gallery to add AI visual studies directly into this collection, or copy artworks from another board using the Lists menu.',
    'col.browseFor': 'Browse Gallery for "{title}" →',
    'col.removeBtn': 'Remove',
    'col.manageColsForAria': 'Manage collections for {title} (in {count})',

    // Contact Page & Validation
    'contact.eyebrow': 'AI Curation Desk',
    'contact.heading': 'Contact & AI Art Submissions',
    'contact.intro':
      'Reach out to propose a new AI model showcase, submit transparently attributed AI visual studies, or suggest style categories for Picto.',
    'contact.deskHeading': 'Gallery Desk',
    'contact.labelEmail': 'Email',
    'contact.labelPhone': 'Phone',
    'contact.labelLocation': 'Studio Base',
    'contact.locationValue': 'Lviv, Ukraine · Online Artspace',
    'contact.labelHours': 'Review Hours',
    'contact.hoursValue': 'Monday – Friday, 10:00 – 18:00 EET',
    'contact.rulesHeading': 'AI Submission Guidelines',
    'contact.rule1Lead': 'Honest Model Attribution:',
    'contact.rule1Body':
      ' Every submission must name the exact AI image model and version that generated the piece (never fictional artist personas).',
    'contact.rule2Lead': 'Image Specification:',
    'contact.rule2Pre': ' High-resolution 3:2 landscape exports (at least 1200×800 px) optimized in ',
    'contact.rule2Post': ' format without watermarks.',
    'contact.rule3Lead': 'Taxonomy & Prompt Context:',
    'contact.rule3Body':
      ' Tag each piece with its Subject Genre (Natural Landscapes, Architectural Spaces, Botanical & Still Life, Speculative & Surreal, or Abstract & Optical), Visual Style (Photorealism & Optics, Painterly & Fluid Media, Editorial & Printmaking, or Cinematic Concept Art), and a concise 1–2 sentence visual direction note.',
    'contact.rule4Lead': 'Response Window:',
    'contact.rule4Body': ' Every inquiry receives a reply within 2 business days.',
    'contact.formHeading': 'Send an Inquiry',
    'contact.requiredNotePre': 'All fields marked with ',
    'contact.requiredNotePost': ' are required and validated before submission.',
    'contact.nameLabel': 'Full Name',
    'contact.namePlaceholder': 'Alex Morgan',
    'contact.emailLabel': 'Email Address',
    'contact.emailPlaceholder': 'you@example.com',
    'contact.phoneLabel': 'Phone Number',
    'contact.phonePlaceholder': '+380 67 123 45 67',
    'contact.topicLabel': 'Inquiry Topic',
    'contact.topicDefault': 'Select a topic…',
    'contact.topic1': 'AI Artwork & Model Submission',
    'contact.topic2': 'Model Showcase Suggestion',
    'contact.topic3': 'Visual Style & Prompt Inquiry',
    'contact.topic4': 'General Gallery Question',
    'contact.messageLabel': 'Message',
    'contact.messagePlaceholder':
      'Share the AI model name, visual style, and context behind the inspiration pieces you would like to feature…',
    'contact.xssNote': 'Validated client-side with XSS-safe text output.',
    'contact.submitBtn': 'Send Inquiry →',
    'contact.errNameShort': 'Please enter at least 2 characters for your full name.',
    'contact.errNameInvalid': 'Name may only contain letters, spaces, hyphens, or apostrophes.',
    'contact.errEmailEmpty': 'Please enter your email address.',
    'contact.errEmailInvalid': 'Please enter a valid email address (for example, name@studio.com).',
    'contact.errPhoneEmpty': 'Please enter your phone number.',
    'contact.errPhoneInvalid':
      'Please enter a valid phone number with 10 to 15 digits (for example, +380 67 123 45 67).',
    'contact.errTopicEmpty': 'Please select an inquiry topic.',
    'contact.errMsgShort': 'Please enter a message of at least 10 characters.',
    'contact.errMsgLong': 'Message must be 1,500 characters or fewer.',
    'contact.bannerErrTitle': 'Please correct the highlighted fields',
    'contact.bannerOkTitle': 'Inquiry received',
    'contact.bannerOkDetail':
      'Thank you, {name}. Your "{subject}" message has been validated and prepared for the Picto curatorial team. We reply within 2 business days.',
    'contact.toastErr': 'Please check the form fields and fix the validation errors.',
    'contact.toastOk': 'Message sent. Thank you for reaching out, {name}.',

    // Feedback, Errors & Toasts
    'err.emptyColName': 'Please enter a name for your new collection.',
    'err.emptyColNameShort': 'Please enter a collection name.',
    'err.colNameBlank': 'Collection name cannot be empty.',
    'err.duplicateCol': 'A collection with that name already exists. Choose a different name.',
    'err.duplicateColShort': 'A collection with that name already exists.',
    'err.duplicateOtherCol': 'Another collection already uses this name.',
    'err.maxCols': 'You have reached the maximum of {max} collections.',
    'err.maxColsShort': 'Maximum of {max} collections reached.',
    'err.storageSaveNew': 'Could not save the new collection in browser storage.',
    'err.storageUpdateCol': 'Could not update your collection in browser storage.',
    'err.storageRename': 'Could not update collection title.',
    'err.storageClear': 'Could not clear collection in browser storage.',
    'err.lastColDelete': 'Cannot delete the last remaining collection.',
    'err.deleteCol': 'Could not delete collection.',
    'err.catalogNetwork':
      'Network error while loading the gallery catalog. Please check your connection and retry.',
    'err.catalogHttp': 'Unable to load the gallery catalog (HTTP {status}).',
    'err.catalogJson': 'The gallery catalog file contains malformed JSON data.',
    'err.catalogStructure': 'The gallery catalog structure is invalid: expected an artworks list.',
    'err.catalogEmpty': 'No valid artwork entries were found in the gallery catalog.',
    'toast.added': 'Added "{art}" to "{col}".',
    'toast.removed': 'Removed "{art}" from "{col}".',
    'toast.limitReached': '"{col}" reached the {max}-artwork limit.',
    'toast.limitSwitch':
      '"{col}" reached the {max}-artwork limit. Switch collections or create a new one.',
    'toast.createdAndAdded': 'Created "{col}" and added "{art}".',
    'toast.createdActive': 'Created "{col}" — now active for quick-saving.',
    'toast.created': 'Created collection "{col}".',
    'toast.renamed': 'Collection renamed to "{col}".',
    'toast.savedTitle': 'Saved title "{col}".',
    'toast.cleared': 'Cleared all artworks from "{col}".',
    'toast.deleted': 'Deleted collection "{col}".',
    'toast.targetSwitched': 'Quick-save target switched to "{col}".',
  },

  uk: {
    // Shared Shell & Navigation
    'skip.main': 'Перейти до основного вмісту',
    'brand.tagline': 'ШІ-арт і натхнення',
    'brand.logoAlt': 'Логотип Picto',
    'nav.primaryAria': 'Основна навігація',
    'nav.mobileAria': 'Мобільна навігація',
    'nav.footerAria': 'Навігація в підвалі',
    'nav.home': 'Головна',
    'nav.gallery': 'Галерея',
    'nav.collections': 'Добірки',
    'nav.contact': 'Контакти',
    'theme.dark': 'Темна',
    'theme.light': 'Світла',
    'theme.toDark': 'Увімкнути темну тему',
    'theme.toLight': 'Увімкнути світлу тему',
    'lang.groupAria': 'Вибір мови',
    'lang.label': 'Мова',
    'lang.switchAria': 'Змінити мову',
    'lang.switchTitle': 'Змінити мову',
    'menu.open': 'Відкрити меню навігації',
    'menu.close': 'Закрити меню навігації',
    'footer.title': 'ШІ-арт галерея Picto',
    'footer.tagline': 'Прозорий архів ШІ-натхнення та візуальних стилів моделей.',
    'footer.copy': '© 2026 Picto Artspace',
    'toast.dismiss': 'Закрити сповіщення',

    // Home Page
    'home.eyebrow': 'Архів ШІ-натхнення · 2026',
    'home.heroTitle': 'Спокійна галерея ШІ-мистецтва та візуальних стилів.',
    'home.heroBody':
      'Кожна робота в Picto створена штучним інтелектом і чесно підписана точною моделлю-генератором. Фільтруйте за жанром, ШІ-моделлю та стилем, переглядайте у повноекранному режимі й збирайте мудборди просто в браузері без реєстрації.',
    'home.ctaExplore': 'Перейти до галереї',
    'home.ctaCollections': 'Мої добірки',
    'home.statArtworks': 'ШІ-робіт',
    'home.statModels': 'ШІ-моделей',
    'home.statStyles': 'Візуальних стилів',
    'home.heroPieceTitle': 'Тихий ранок над річкою',
    'home.heroPieceMeta': 'Модель: Gemini Nano Banana 3 · Живопис та флюїдні техніки · 2026',
    'home.heroPieceAlt':
      'Тихий ранок над річкою — живописна ШІ-робота моделі Gemini Nano Banana 3',
    'home.heroInspect': 'Оглянути',
    'home.featuredEyebrow': 'Кураторська ШІ-експозиція',
    'home.featuredHeading': 'Вибрані ШІ-генерації',
    'home.prevSlide': 'Попередній слайд експозиції',
    'home.nextSlide': 'Наступний слайд експозиції',
    'home.slidePaginationAria': 'Навігація слайдами експозиції',
    'home.slideDotAria': 'Перейти до вибраної роботи {n}',
    'home.exploreGenre': 'Дивитись «{genre}» →',
    'home.genresEyebrow': 'Швидкий перехід до фільтрів',
    'home.genresHeading': 'Огляд за сюжетним жанром',
    'home.openMultiFilter': 'Відкрити повний мультифільтр →',
    'home.filterByModel': 'Фільтр за генеративною ШІ-моделлю',
    'home.jumpToStyle': 'Перейти до візуального стилю',
    'home.collectionPreviewAria': 'Попередній перегляд добірки',
    'home.loadingCollection': 'Завантаження вашої збереженої добірки…',
    'home.collectionEyebrow': 'Збережені у браузері ШІ-мудборди',
    'home.yourCollections': 'Ваші добірки натхнення',
    'home.collectionEmptySub':
      'Створіть кілька тематичних добірок із різними зображеннями просто в браузері — без реєстрації.',
    'home.manageCollectionsArrow': 'Керувати добірками →',
    'home.createCurateArrow': 'Створити добірку →',
    'home.emptyBoard': 'Порожня дошка',
    'home.activeBadge': 'Активна',
    'home.calloutEyebrow': 'Спільнота ШІ-натхнення',
    'home.calloutHeading': 'Хочете поділитися ШІ-роботами в Picto?',
    'home.calloutBody':
      'Надсилайте виразні ШІ-концепти з чесною вказівкою моделі, тегами візуального стилю та коротким описом художнього задуму для майбутніх експозицій.',
    'home.calloutCta': 'Надіслати заявку →',
    'home.sliderError': 'Не вдалося завантажити вибрану експозицію.',
    'home.categoryAlt': 'Прев’ю жанру «{genre}» із роботою «{title}»',
    'mosaic.coverAlt': 'Обкладинка добірки «{col}» із роботою «{art}»',
    'mosaic.itemAlt': '«{art}» у добірці «{col}»',
    'art.imgAltShort': '«{title}», згенеровано {model} ({style})',
    'art.imgAltFull': '«{title}», згенеровано {model} — {style}, {genre}',
    'gallery.unexpectedError': 'Непередбачена помилка під час завантаження каталогу галереї.',
    'col.catalogError': 'Не вдалося завантажити дані каталогу.',

    // Gallery Page
    'gallery.eyebrow': 'Архів ШІ-натхнення',
    'gallery.heading': 'Інтерактивна галерея ШІ-арту',
    'gallery.intro':
      'Кожну роботу нижче згенеровано штучним інтелектом із прямою вказівкою моделі-генератора. Поєднуйте жанр, ШІ-модель, візуальний стиль і пошук, щоб зібрати референси для власної творчості.',
    'gallery.manageBtn': 'Керувати добірками',
    'gallery.filtersAria': 'Фільтри робіт',
    'gallery.labelGenre': 'Сюжетний жанр',
    'gallery.allGenres': 'Усі жанри',
    'gallery.labelModel': 'ШІ-модель',
    'gallery.allModels': 'Усі ШІ-моделі',
    'gallery.labelStyle': 'Візуальний стиль',
    'gallery.allStyles': 'Усі стилі',
    'gallery.labelSearch': 'Пошук',
    'gallery.searchPlaceholder': 'Назва, ШІ-модель, стиль…',
    'gallery.loadingCatalog': 'Завантаження каталогу експозиції…',
    'gallery.catalogUnavailable': 'Каталог недоступний',
    'gallery.resetFilters': 'Скинути фільтри',
    'gallery.activeTargetAria': 'Активна цільова добірка',
    'gallery.quickSaveInto': 'Швидке збереження в:',
    'gallery.newCollectionBtn': '+ Нова добірка',
    'gallery.quickSaveHintStart': 'Натисніть ',
    'gallery.quickSaveHintSave': 'Зберегти',
    'gallery.quickSaveHintMid': ' для додавання в один клік або ',
    'gallery.quickSaveHintLists': 'Добірки',
    'gallery.quickSaveHintEnd': ' на картці, щоб додати роботу в кілька добірок.',
    'gallery.newColInputAria': 'Назва нової добірки',
    'gallery.newColPlaceholder': 'напр. Сюрреалістична архітектура, Теплі етюди FLUX…',
    'gallery.createSelectBtn': 'Створити й обрати',
    'gallery.cancel': 'Скасувати',
    'gallery.gridAria': 'Сітка каталогу робіт',
    'gallery.chipGenre': 'Жанр',
    'gallery.chipModel': 'ШІ-модель',
    'gallery.chipStyle': 'Стиль',
    'gallery.chipSearch': 'Пошук',
    'gallery.removeFilterAria': 'Прибрати фільтр {label}: {value}',
    'gallery.emptyTitle': 'Відповідних робіт не знайдено',
    'gallery.emptyBody':
      'Спробуйте змінити поєднання жанру, ШІ-моделі чи візуального стилю, щоб побачити більше робіт у Picto.',
    'gallery.viewFullscreen': 'На весь екран',
    'gallery.enlarge': 'Збільшити ↗',
    'gallery.enlargeAria': 'Відкрити на весь екран: {title} (модель {model})',
    'gallery.modelPrefix': 'Модель: {model}',
    'gallery.modelYearPrefix': 'Модель: {model} · {year}',
    'gallery.saveBtn': '+ Зберегти',
    'gallery.savedBtn': '✓ Збережено',
    'gallery.addToColAria': 'Додати «{title}» до «{collection}»',
    'gallery.removeFromColAria': 'Прибрати «{title}» із «{collection}»',
    'gallery.addToColTitle': 'Зберегти до «{collection}»',
    'gallery.removeFromColTitle': 'Прибрати з «{collection}»',
    'gallery.listsBtn': 'Добірки ▾',
    'gallery.chooseColsAria': 'Обрати добірки для «{title}» (зараз у {count})',
    'gallery.errorHeading': 'Не вдалося завантажити роботи',
    'gallery.retryLoading': 'Спробувати ще раз',

    // Lightbox & Lists Modal
    'lb.swipeHint': 'Свайп ← / →',
    'lb.kbdHint': '← / → навігація · Esc закрити',
    'lb.closeAria': 'Закрити повноекранний перегляд',
    'lb.prevAria': 'Попередня робота',
    'lb.nextAria': 'Наступна робота',
    'lb.carouselAria': 'Повноекранна карусель робіт',
    'lb.detailsAria': 'Опис роботи',
    'lb.specModel': 'ШІ-модель',
    'lb.specProvider': 'Провайдер',
    'lb.specYear': 'Рік',
    'lb.specResolution': 'Роздільність',
    'lb.prevStep': '← Попередня',
    'lb.nextStep': 'Наступна →',
    'lb.saveInto': '+ Зберегти в «{title}»',
    'lb.inCollection': '✓ У добірці «{title}»',
    'lb.assignAria': 'Додати «{title}» до добірок (зараз у {count})',
    'modal.eyebrow': 'Додати до добірок',
    'modal.closeAria': 'Закрити вікно добірок',
    'modal.createLabel': 'Створити нову добірку й додати',
    'modal.createPlaceholder': 'Назва добірки…',
    'modal.createBtn': '+ Створити',
    'modal.openStudio': 'Відкрити студію добірок →',
    'modal.done': 'Готово',
    'modal.checkboxAdd': 'Додати до «{title}»',
    'modal.checkboxRemove': 'Прибрати з «{title}»',

    // Collections Page
    'col.eyebrow': 'Студія добірок · LocalStorage',
    'col.heading': 'Добірки ШІ-натхнення',
    'col.intro':
      'Створюйте окремі тематичні добірки для різних настроїв, колірних студій або ШІ-моделей. Перемикайтеся між дошками нижче, перейменовуйте чи видаляйте їх та зберігайте різні роботи в кожній.',
    'col.createLabel': 'Створити нову добірку',
    'col.createPlaceholder': 'напр. Сюрреалістична архітектура, Ботанічні принти, Теплі етюди FLUX…',
    'col.createSubmit': '+ Створити добірку',
    'col.yourBoards': 'Ваші дошки (натисніть, щоб відкрити)',
    'col.selectedEyebrow': 'Обрана добірка',
    'col.selectedBadge': 'Обрано',
    'col.addArtworksLink': '+ Додати роботи до «{title}»',
    'col.renameLabel': 'Перейменувати обрану добірку',
    'col.renamePlaceholder': 'Назва добірки',
    'col.saveTitle': 'Зберегти назву',
    'col.clearBtn': 'Очистити роботи',
    'col.deleteBtn': 'Видалити добірку',
    'col.deleteHint':
      'Створіть ще одну добірку, щоб видалити цю, або скористайтеся «Очистити роботи».',
    'col.clearConfirm': 'Прибрати всі роботи з «{title}»?',
    'col.yesClear': 'Так, очистити',
    'col.deleteConfirm': 'Назавжди видалити добірку «{title}»?',
    'col.yesDelete': 'Так, видалити',
    'col.statRefs': 'Збережені референси',
    'col.statModels': 'ШІ-моделей у добірці',
    'col.statGenres': 'Жанри у добірці',
    'col.statStyles': 'Візуальні стилі',
    'col.noGenresYet': 'Жанрів ще немає',
    'col.noStylesYet': 'Стилів ще немає',
    'col.artworksIn': 'Роботи в добірці «{title}»',
    'col.backToBoards': '↑ До списку дощок',
    'col.emptyHeading': 'У добірці «{title}» ще немає робіт',
    'col.emptyBody':
      'Відкрийте галерею, щоб додати ШІ-роботи до цієї добірки, або скопіюйте твори з іншої дошки через меню «Добірки».',
    'col.browseFor': 'Перейти до галереї для «{title}» →',
    'col.removeBtn': 'Прибрати',
    'col.manageColsForAria': 'Керувати добірками для «{title}» (у {count})',

    // Contact Page & Validation
    'contact.eyebrow': 'Кураторський відділ ШІ',
    'contact.heading': 'Контакти та подача ШІ-робіт',
    'contact.intro':
      'Зв’яжіться з нами, щоб запропонувати експозицію нової ШІ-моделі, надіслати чесно підписані ШІ-роботи або запропонувати категорії стилів для Picto.',
    'contact.deskHeading': 'Контакти галереї',
    'contact.labelEmail': 'Електронна пошта',
    'contact.labelPhone': 'Телефон',
    'contact.labelLocation': 'Локація студії',
    'contact.locationValue': 'Львів, Україна · Онлайн-артпростір',
    'contact.labelHours': 'Години розгляду',
    'contact.hoursValue': 'Понеділок – п’ятниця, 10:00 – 18:00 EET',
    'contact.rulesHeading': 'Правила подачі ШІ-робіт',
    'contact.rule1Lead': 'Чесна вказівка моделі:',
    'contact.rule1Body':
      ' у кожній заявці потрібно вказати точну ШІ-модель та її версію, яка згенерувала роботу (без вигаданих псевдонімів художників).',
    'contact.rule2Lead': 'Вимоги до зображень:',
    'contact.rule2Pre': ' горизонтальні файли 3:2 високої роздільності (щонайменше 1200×800 px), оптимізовані у форматі ',
    'contact.rule2Post': ' без водяних знаків.',
    'contact.rule3Lead': 'Таксономія та контекст промпту:',
    'contact.rule3Body':
      ' додайте сюжетний жанр (Природні пейзажі, Архітектурні простори, Ботаніка та натюрморт, Фантастика та сюрреалізм або Абстракція та оптика), візуальний стиль (Фотореалізм та оптика, Живопис та флюїдні техніки, Ілюстрація та естамп або Кінематографічний концепт-арт) та короткий опис художнього задуму на 1–2 речення.',
    'contact.rule4Lead': 'Термін відповіді:',
    'contact.rule4Body': ' на кожне звернення ми відповідаємо протягом 2 робочих днів.',
    'contact.formHeading': 'Надіслати звернення',
    'contact.requiredNotePre': 'Усі поля, позначені ',
    'contact.requiredNotePost': ', обов’язкові та перевіряються перед відправкою.',
    'contact.nameLabel': 'Повне ім’я',
    'contact.namePlaceholder': 'Олена Коваль',
    'contact.emailLabel': 'Електронна пошта',
    'contact.emailPlaceholder': 'you@example.com',
    'contact.phoneLabel': 'Номер телефону',
    'contact.phonePlaceholder': '+380 67 123 45 67',
    'contact.topicLabel': 'Тема звернення',
    'contact.topicDefault': 'Оберіть тему…',
    'contact.topic1': 'Подача ШІ-роботи та моделі',
    'contact.topic2': 'Пропозиція експозиції ШІ-моделі',
    'contact.topic3': 'Запит щодо візуального стилю та промптів',
    'contact.topic4': 'Загальне питання щодо галереї',
    'contact.messageLabel': 'Повідомлення',
    'contact.messagePlaceholder':
      'Вкажіть назву ШІ-моделі, візуальний стиль і контекст робіт, які ви хочете запропонувати для експозиції…',
    'contact.xssNote': 'Клієнтська валідація з XSS-безпечним виводом тексту.',
    'contact.submitBtn': 'Надіслати звернення →',
    'contact.errNameShort': 'Введіть щонайменше 2 символи для вашого імені.',
    'contact.errNameInvalid': 'Ім’я може містити лише літери, пробіли, дефіс або апостроф.',
    'contact.errEmailEmpty': 'Введіть вашу електронну адресу.',
    'contact.errEmailInvalid': 'Введіть коректну електронну адресу (наприклад, name@studio.com).',
    'contact.errPhoneEmpty': 'Введіть ваш номер телефону.',
    'contact.errPhoneInvalid':
      'Введіть коректний номер телефону з 10–15 цифр (наприклад, +380 67 123 45 67).',
    'contact.errTopicEmpty': 'Оберіть тему звернення.',
    'contact.errMsgShort': 'Повідомлення має містити щонайменше 10 символів.',
    'contact.errMsgLong': 'Повідомлення не може перевищувати 1 500 символів.',
    'contact.bannerErrTitle': 'Будь ласка, виправте позначені поля',
    'contact.bannerOkTitle': 'Звернення отримано',
    'contact.bannerOkDetail':
      'Дякуємо, {name}. Ваше повідомлення на тему «{subject}» пройшло перевірку та підготовлене для кураторської команди Picto. Ми відповімо протягом 2 робочих днів.',
    'contact.toastErr': 'Перевірте поля форми та виправте помилки валідації.',
    'contact.toastOk': 'Повідомлення надіслано. Дякуємо за звернення, {name}.',

    // Feedback, Errors & Toasts
    'err.emptyColName': 'Введіть назву для нової добірки.',
    'err.emptyColNameShort': 'Введіть назву добірки.',
    'err.colNameBlank': 'Назва добірки не може бути порожньою.',
    'err.duplicateCol': 'Добірка з такою назвою вже існує. Оберіть іншу назву.',
    'err.duplicateColShort': 'Добірка з такою назвою вже існує.',
    'err.duplicateOtherCol': 'Інша добірка вже має таку назву.',
    'err.maxCols': 'Досягнуто ліміту — максимум {max} добірок.',
    'err.maxColsShort': 'Досягнуто максимуму ({max} добірок).',
    'err.storageSaveNew': 'Не вдалося зберегти нову добірку в сховищі браузера.',
    'err.storageUpdateCol': 'Не вдалося оновити добірку в сховищі браузера.',
    'err.storageRename': 'Не вдалося змінити назву добірки.',
    'err.storageClear': 'Не вдалося очистити добірку в сховищі браузера.',
    'err.lastColDelete': 'Не можна видалити єдину добірку.',
    'err.deleteCol': 'Не вдалося видалити добірку.',
    'err.catalogNetwork':
      'Помилка мережі під час завантаження каталогу галереї. Перевірте з’єднання і спробуйте ще раз.',
    'err.catalogHttp': 'Не вдалося завантажити каталог галереї (HTTP {status}).',
    'err.catalogJson': 'Файл каталогу галереї містить пошкоджений JSON.',
    'err.catalogStructure': 'Некоректна структура каталогу: очікувався масив робіт.',
    'err.catalogEmpty': 'У каталозі галереї не знайдено коректних записів.',
    'toast.added': 'Додано «{art}» до «{col}».',
    'toast.removed': 'Прибрано «{art}» із «{col}».',
    'toast.limitReached': 'У «{col}» досягнуто ліміту в {max} робіт.',
    'toast.limitSwitch':
      'У «{col}» досягнуто ліміту в {max} робіт. Оберіть іншу добірку або створіть нову.',
    'toast.createdAndAdded': 'Створено «{col}» і додано «{art}».',
    'toast.createdActive': 'Створено «{col}» — тепер це активна добірка для швидкого збереження.',
    'toast.created': 'Створено добірку «{col}».',
    'toast.renamed': 'Добірку перейменовано на «{col}».',
    'toast.savedTitle': 'Назву «{col}» збережено.',
    'toast.cleared': 'Усі роботи прибрано з «{col}».',
    'toast.deleted': 'Добірку «{col}» видалено.',
    'toast.targetSwitched': 'Швидке збереження перемкнуто на «{col}».',
  },

  pl: {
    // Shared Shell & Navigation
    'skip.main': 'Przejdź do głównej treści',
    'brand.tagline': 'Sztuka AI i inspiracje',
    'brand.logoAlt': 'Logo Picto',
    'nav.primaryAria': 'Nawigacja główna',
    'nav.mobileAria': 'Nawigacja mobilna',
    'nav.footerAria': 'Nawigacja w stopce',
    'nav.home': 'Główna',
    'nav.gallery': 'Galeria',
    'nav.collections': 'Kolekcje',
    'nav.contact': 'Kontakt',
    'theme.dark': 'Ciemny',
    'theme.light': 'Jasny',
    'theme.toDark': 'Przełącz na tryb ciemny',
    'theme.toLight': 'Przełącz na tryb jasny',
    'lang.groupAria': 'Wybierz język',
    'lang.label': 'Język',
    'lang.switchAria': 'Zmień język',
    'lang.switchTitle': 'Zmień język',
    'menu.open': 'Otwórz menu nawigacji',
    'menu.close': 'Zamknij menu nawigacji',
    'footer.title': 'Galeria sztuki AI Picto',
    'footer.tagline': 'Przejrzyste archiwum inspiracji AI oraz stylów wizualnych modeli.',
    'footer.copy': '© 2026 Picto Artspace',
    'toast.dismiss': 'Zamknij powiadomienie',

    // Home Page
    'home.eyebrow': 'Archiwum inspiracji AI · 2026',
    'home.heroTitle': 'Spokojna galeria sztuki AI i studiów stylów wizualnych.',
    'home.heroBody':
      'Każda praca w Picto została wygenerowana przez sztuczną inteligencję i uczciwie podpisana dokładnym modelem, który ją stworzył. Filtruj według gatunku, modelu AI i stylu, oglądaj na pełnym ekranie oraz twórz własne tablice inspiracji w przeglądarce bez rejestracji.',
    'home.ctaExplore': 'Przejdź do galerii',
    'home.ctaCollections': 'Moje kolekcje',
    'home.statArtworks': 'Prac AI',
    'home.statModels': 'Modeli AI',
    'home.statStyles': 'Stylów wizualnych',
    'home.heroPieceTitle': 'Cichy poranek nad rzeką',
    'home.heroPieceMeta': 'Model: Gemini Nano Banana 3 · Malarstwo i techniki płynne · 2026',
    'home.heroPieceAlt':
      'Cichy poranek nad rzeką — malarskie studium AI wygenerowane przez Gemini Nano Banana 3',
    'home.heroInspect': 'Obejrzyj',
    'home.featuredEyebrow': 'Kuratorska wystawa AI',
    'home.featuredHeading': 'Wybrane generacje AI',
    'home.prevSlide': 'Poprzedni slajd wystawy',
    'home.nextSlide': 'Następny slajd wystawy',
    'home.slidePaginationAria': 'Nawigacja po slajdach wystawy',
    'home.slideDotAria': 'Przejdź do wybranej pracy {n}',
    'home.exploreGenre': 'Zobacz „{genre}” →',
    'home.genresEyebrow': 'Bezpośredni filtr',
    'home.genresHeading': 'Przeglądaj według gatunku',
    'home.openMultiFilter': 'Otwórz pełny multifiltr →',
    'home.filterByModel': 'Filtruj według modelu AI',
    'home.jumpToStyle': 'Przejdź do stylu wizualnego',
    'home.collectionPreviewAria': 'Podgląd zapisanych kolekcji',
    'home.loadingCollection': 'Wczytywanie zapisanej kolekcji…',
    'home.collectionEyebrow': 'Tablice AI zapisane w przeglądarce',
    'home.yourCollections': 'Twoje kolekcje inspiracji',
    'home.collectionEmptySub':
      'Stwórz wiele tematycznych tablic z różnymi obrazami bezpośrednio w przeglądarce — bez zakładania konta.',
    'home.manageCollectionsArrow': 'Zarządzaj kolekcjami →',
    'home.createCurateArrow': 'Utwórz kolekcję →',
    'home.emptyBoard': 'Pusta tablica',
    'home.activeBadge': 'Aktywna',
    'home.calloutEyebrow': 'Społeczność inspiracji AI',
    'home.calloutHeading': 'Chcesz podzielić się swoimi pracami AI w Picto?',
    'home.calloutBody':
      'Prześlij wyraziste koncepty AI z uczciwym wskazaniem modelu, tagami stylu wizualnego i krótkim opisem kierunku artystycznego do nadchodzących wystaw.',
    'home.calloutCta': 'Wyślij zgłoszenie →',
    'home.sliderError': 'Nie udało się wczytać wybranej wystawy.',
    'home.categoryAlt': 'Podgląd gatunku „{genre}” z pracą „{title}”',
    'mosaic.coverAlt': 'Okładka kolekcji „{col}” z pracą „{art}”',
    'mosaic.itemAlt': '„{art}” w kolekcji „{col}”',
    'art.imgAltShort': '„{title}”, wygenerowano przez {model} ({style})',
    'art.imgAltFull': '„{title}”, wygenerowano przez {model} — {style}, {genre}',
    'gallery.unexpectedError': 'Nieoczekiwany błąd podczas wczytywania katalogu galerii.',
    'col.catalogError': 'Nie udało się wczytać danych katalogu.',

    // Gallery Page
    'gallery.eyebrow': 'Archiwum inspiracji AI',
    'gallery.heading': 'Interaktywna galeria sztuki AI',
    'gallery.intro':
      'Każda praca poniżej została wygenerowana przez AI i przypisana bezpośrednio do swojego modelu. Łącz gatunek, model AI, styl wizualny oraz wyszukiwanie, aby zebrać referencje do własnych projektów.',
    'gallery.manageBtn': 'Zarządzaj kolekcjami',
    'gallery.filtersAria': 'Filtry prac',
    'gallery.labelGenre': 'Gatunek tematyczny',
    'gallery.allGenres': 'Wszystkie gatunki',
    'gallery.labelModel': 'Model AI',
    'gallery.allModels': 'Wszystkie modele AI',
    'gallery.labelStyle': 'Styl wizualny',
    'gallery.allStyles': 'Wszystkie style',
    'gallery.labelSearch': 'Szukaj',
    'gallery.searchPlaceholder': 'Tytuł, model AI, styl…',
    'gallery.loadingCatalog': 'Wczytywanie katalogu wystawy…',
    'gallery.catalogUnavailable': 'Katalog niedostępny',
    'gallery.resetFilters': 'Resetuj filtry',
    'gallery.activeTargetAria': 'Aktywna kolekcja docelowa',
    'gallery.quickSaveInto': 'Szybki zapis do:',
    'gallery.newCollectionBtn': '+ Nowa kolekcja',
    'gallery.quickSaveHintStart': 'Użyj ',
    'gallery.quickSaveHintSave': 'Zapisz',
    'gallery.quickSaveHintMid': ', aby dodać jednym kliknięciem, lub ',
    'gallery.quickSaveHintLists': 'Kolekcje',
    'gallery.quickSaveHintEnd': ' na dowolnej karcie, aby przypisać pracę do wielu tablic.',
    'gallery.newColInputAria': 'Nazwa nowej kolekcji',
    'gallery.newColPlaceholder': 'np. Surrealistyczna architektura, Ciepłe studia FLUX…',
    'gallery.createSelectBtn': 'Utwórz i wybierz',
    'gallery.cancel': 'Anuluj',
    'gallery.gridAria': 'Siatka katalogu prac',
    'gallery.chipGenre': 'Gatunek',
    'gallery.chipModel': 'Model AI',
    'gallery.chipStyle': 'Styl',
    'gallery.chipSearch': 'Szukaj',
    'gallery.removeFilterAria': 'Usuń filtr {label}: {value}',
    'gallery.emptyTitle': 'Nie znaleziono pasujących prac',
    'gallery.emptyBody':
      'Spróbuj poszerzyć wybrane połączenie gatunku, modelu AI lub stylu wizualnego, aby odkryć więcej inspiracji w Picto.',
    'gallery.viewFullscreen': 'Pełny ekran',
    'gallery.enlarge': 'Powiększ ↗',
    'gallery.enlargeAria': 'Otwórz na pełnym ekranie: {title} (model {model})',
    'gallery.modelPrefix': 'Model: {model}',
    'gallery.modelYearPrefix': 'Model: {model} · {year}',
    'gallery.saveBtn': '+ Zapisz',
    'gallery.savedBtn': '✓ Zapisano',
    'gallery.addToColAria': 'Dodaj „{title}” do „{collection}”',
    'gallery.removeFromColAria': 'Usuń „{title}” z „{collection}”',
    'gallery.addToColTitle': 'Zapisz w „{collection}”',
    'gallery.removeFromColTitle': 'Usuń z „{collection}”',
    'gallery.listsBtn': 'Kolekcje ▾',
    'gallery.chooseColsAria': 'Wybierz kolekcje dla „{title}” (obecnie w {count})',
    'gallery.errorHeading': 'Nie udało się wczytać prac',
    'gallery.retryLoading': 'Spróbuj ponownie',

    // Lightbox & Lists Modal
    'lb.swipeHint': 'Przesuń ← / →',
    'lb.kbdHint': '← / → nawigacja · Esc zamknij',
    'lb.closeAria': 'Zamknij widok pełnoekranowy',
    'lb.prevAria': 'Poprzednia praca',
    'lb.nextAria': 'Następna praca',
    'lb.carouselAria': 'Pełnoekranowa karuzela prac',
    'lb.detailsAria': 'Szczegóły pracy',
    'lb.specModel': 'Model AI',
    'lb.specProvider': 'Dostawca',
    'lb.specYear': 'Rok',
    'lb.specResolution': 'Rozdzielczość',
    'lb.prevStep': '← Poprzednia',
    'lb.nextStep': 'Następna →',
    'lb.saveInto': '+ Zapisz w „{title}”',
    'lb.inCollection': '✓ W kolekcji „{title}”',
    'lb.assignAria': 'Przypisz „{title}” do kolekcji (obecnie w {count})',
    'modal.eyebrow': 'Przypisz do kolekcji',
    'modal.closeAria': 'Zamknij okno kolekcji',
    'modal.createLabel': 'Utwórz nową kolekcję i dodaj',
    'modal.createPlaceholder': 'Nazwa kolekcji…',
    'modal.createBtn': '+ Utwórz',
    'modal.openStudio': 'Otwórz studio kolekcji →',
    'modal.done': 'Gotowe',
    'modal.checkboxAdd': 'Dodaj do „{title}”',
    'modal.checkboxRemove': 'Usuń z „{title}”',

    // Collections Page
    'col.eyebrow': 'Studio kolekcji · LocalStorage',
    'col.heading': 'Kolekcje inspiracji AI',
    'col.intro':
      'Twórz osobne nazwane kolekcje dla różnych tematów, studiów kolorystycznych lub modeli AI. Przełączaj się między tablicami poniżej, zmieniaj ich nazwy, usuwaj i zbieraj różne obrazy w każdej z nich.',
    'col.createLabel': 'Utwórz nową kolekcję',
    'col.createPlaceholder': 'np. Surrealistyczna architektura, Grafiki botaniczne, Ciepłe studia FLUX…',
    'col.createSubmit': '+ Utwórz kolekcję',
    'col.yourBoards': 'Twoje tablice (kliknij, aby otworzyć)',
    'col.selectedEyebrow': 'Wybrana kolekcja',
    'col.selectedBadge': 'Wybrano',
    'col.addArtworksLink': '+ Dodaj prace do „{title}”',
    'col.renameLabel': 'Zmień nazwę wybranej kolekcji',
    'col.renamePlaceholder': 'Nazwa kolekcji',
    'col.saveTitle': 'Zapisz nazwę',
    'col.clearBtn': 'Wyczyść prace',
    'col.deleteBtn': 'Usuń kolekcję',
    'col.deleteHint':
      'Najpierw utwórz inną kolekcję, aby móc usunąć tę, lub użyj opcji „Wyczyść prace”.',
    'col.clearConfirm': 'Usunąć wszystkie prace z „{title}”?',
    'col.yesClear': 'Tak, wyczyść',
    'col.deleteConfirm': 'Trwale usunąć kolekcję „{title}”?',
    'col.yesDelete': 'Tak, usuń',
    'col.statRefs': 'Zapisane referencje',
    'col.statModels': 'Modele AI w kolekcji',
    'col.statGenres': 'Gatunki w kolekcji',
    'col.statStyles': 'Style wizualne',
    'col.noGenresYet': 'Brak gatunków',
    'col.noStylesYet': 'Brak stylów',
    'col.artworksIn': 'Prace w kolekcji „{title}”',
    'col.backToBoards': '↑ Wróć do tablic',
    'col.emptyHeading': 'Kolekcja „{title}” jest jeszcze pusta',
    'col.emptyBody':
      'Otwórz galerię, aby dodać studia wizualne AI bezpośrednio do tej kolekcji, lub skopiuj prace z innej tablicy przez menu „Kolekcje”.',
    'col.browseFor': 'Przeglądaj galerię dla „{title}” →',
    'col.removeBtn': 'Usuń',
    'col.manageColsForAria': 'Zarządzaj kolekcjami dla „{title}” (w {count})',

    // Contact Page & Validation
    'contact.eyebrow': 'Dział kuratorski AI',
    'contact.heading': 'Kontakt i zgłoszenia prac AI',
    'contact.intro':
      'Skontaktuj się z nami, aby zaproponować przegląd nowego modelu AI, przesłać uczciwie opisane studia wizualne AI lub zasugerować kategorie stylów dla Picto.',
    'contact.deskHeading': 'Kontakt z galerią',
    'contact.labelEmail': 'E-mail',
    'contact.labelPhone': 'Telefon',
    'contact.labelLocation': 'Baza studia',
    'contact.locationValue': 'Lwów, Ukraina · Galeria online',
    'contact.labelHours': 'Godziny rozpatrywania',
    'contact.hoursValue': 'Poniedziałek – piątek, 10:00 – 18:00 EET',
    'contact.rulesHeading': 'Zasady zgłaszania prac AI',
    'contact.rule1Lead': 'Uczciwe wskazanie modelu:',
    'contact.rule1Body':
      ' każde zgłoszenie musi podawać dokładną nazwę i wersję modelu AI, który wygenerował pracę (bez fikcyjnych pseudonimów artystów).',
    'contact.rule2Lead': 'Specyfikacja obrazu:',
    'contact.rule2Pre': ' poziome pliki 3:2 w wysokiej rozdzielczości (co najmniej 1200×800 px), zoptymalizowane w formacie ',
    'contact.rule2Post': ' bez znaków wodnych.',
    'contact.rule3Lead': 'Taksonomia i kontekst promptu:',
    'contact.rule3Body':
      ' oznacz każdą pracę jej gatunkiem (Pejzaże naturalne, Przestrzenie architektoniczne, Botanika i martwa natura, Fantastyka i surrealizm lub Abstrakcja i optyka), stylem wizualnym (Fotorealizm i optyka, Malarstwo i techniki płynne, Ilustracja i grafika warsztatowa lub Kinowy concept art) oraz krótkim 1–2 zdaniowym opisem koncepcji.',
    'contact.rule4Lead': 'Czas odpowiedzi:',
    'contact.rule4Body': ' na każde zgłoszenie odpowiadamy w ciągu 2 dni roboczych.',
    'contact.formHeading': 'Wyślij wiadomość',
    'contact.requiredNotePre': 'Wszystkie pola oznaczone ',
    'contact.requiredNotePost': ' są wymagane i sprawdzane przed wysłaniem.',
    'contact.nameLabel': 'Imię i nazwisko',
    'contact.namePlaceholder': 'Anna Kowalska',
    'contact.emailLabel': 'Adres e-mail',
    'contact.emailPlaceholder': 'you@example.com',
    'contact.phoneLabel': 'Numer telefonu',
    'contact.phonePlaceholder': '+380 67 123 45 67',
    'contact.topicLabel': 'Temat zgłoszenia',
    'contact.topicDefault': 'Wybierz temat…',
    'contact.topic1': 'Zgłoszenie pracy i modelu AI',
    'contact.topic2': 'Propozycja przeglądu modelu AI',
    'contact.topic3': 'Pytanie o styl wizualny i prompty',
    'contact.topic4': 'Ogólne pytanie dotyczące galerii',
    'contact.messageLabel': 'Wiadomość',
    'contact.messagePlaceholder':
      'Podaj nazwę modelu AI, styl wizualny oraz kontekst prac, które chcesz zaproponować do wystawy…',
    'contact.xssNote': 'Walidacja po stronie klienta z bezpiecznym wyjściem tekstowym (ochrona XSS).',
    'contact.submitBtn': 'Wyślij wiadomość →',
    'contact.errNameShort': 'Wpisz co najmniej 2 znaki w polu imię i nazwisko.',
    'contact.errNameInvalid': 'Imię i nazwisko może zawierać wyłącznie litery, spacje, myślniki lub apostrofy.',
    'contact.errEmailEmpty': 'Wpisz swój adres e-mail.',
    'contact.errEmailInvalid': 'Wpisz poprawny adres e-mail (np. name@studio.com).',
    'contact.errPhoneEmpty': 'Wpisz swój numer telefonu.',
    'contact.errPhoneInvalid':
      'Wpisz poprawny numer telefonu zawierający od 10 do 15 cyfr (np. +380 67 123 45 67).',
    'contact.errTopicEmpty': 'Wybierz temat zgłoszenia.',
    'contact.errMsgShort': 'Wiadomość musi zawierać co najmniej 10 znaków.',
    'contact.errMsgLong': 'Wiadomość może mieć maksymalnie 1 500 znaków.',
    'contact.bannerErrTitle': 'Popraw zaznaczone pola',
    'contact.bannerOkTitle': 'Wiadomość odebrana',
    'contact.bannerOkDetail':
      'Dziękujemy, {name}. Twoja wiadomość w temacie „{subject}” została zweryfikowana i przygotowana dla zespołu kuratorskiego Picto. Odpowiadamy w ciągu 2 dni roboczych.',
    'contact.toastErr': 'Sprawdź pola formularza i popraw błędy walidacji.',
    'contact.toastOk': 'Wiadomość wysłana. Dziękujemy za kontakt, {name}.',

    // Feedback, Errors & Toasts
    'err.emptyColName': 'Wpisz nazwę nowej kolekcji.',
    'err.emptyColNameShort': 'Wpisz nazwę kolekcji.',
    'err.colNameBlank': 'Nazwa kolekcji nie może być pusta.',
    'err.duplicateCol': 'Kolekcja o takiej nazwie już istnieje. Wybierz inną nazwę.',
    'err.duplicateColShort': 'Kolekcja o takiej nazwie już istnieje.',
    'err.duplicateOtherCol': 'Inna kolekcja ma już taką nazwę.',
    'err.maxCols': 'Osiągnięto maksymalny limit {max} kolekcji.',
    'err.maxColsShort': 'Osiągnięto limit ({max} kolekcji).',
    'err.storageSaveNew': 'Nie udało się zapisać nowej kolekcji w pamięci przeglądarki.',
    'err.storageUpdateCol': 'Nie udało się zaktualizować kolekcji w pamięci przeglądarki.',
    'err.storageRename': 'Nie udało się zmienić nazwy kolekcji.',
    'err.storageClear': 'Nie udało się wyczyścić kolekcji w pamięci przeglądarki.',
    'err.lastColDelete': 'Nie można usunąć ostatniej pozostałej kolekcji.',
    'err.deleteCol': 'Nie udało się usunąć kolekcji.',
    'err.catalogNetwork':
      'Błąd sieci podczas wczytywania katalogu galerii. Sprawdź połączenie i spróbuj ponownie.',
    'err.catalogHttp': 'Nie udało się wczytać katalogu galerii (HTTP {status}).',
    'err.catalogJson': 'Plik katalogu galerii zawiera uszkodzony format JSON.',
    'err.catalogStructure': 'Nieprawidłowa struktura katalogu: oczekiwano listy prac.',
    'err.catalogEmpty': 'W katalogu galerii nie znaleziono poprawnych wpisów.',
    'toast.added': 'Dodano „{art}” do „{col}”.',
    'toast.removed': 'Usunięto „{art}” z „{col}”.',
    'toast.limitReached': 'Kolekcja „{col}” osiągnęła limit {max} prac.',
    'toast.limitSwitch':
      'Kolekcja „{col}” osiągnęła limit {max} prac. Wybierz inną kolekcję lub utwórz nową.',
    'toast.createdAndAdded': 'Utworzono „{col}” i dodano „{art}”.',
    'toast.createdActive': 'Utworzono „{col}” — teraz to aktywna kolekcja do szybkiego zapisu.',
    'toast.created': 'Utworzono kolekcję „{col}”.',
    'toast.renamed': 'Zmieniono nazwę kolekcji na „{col}”.',
    'toast.savedTitle': 'Zapisano nazwę „{col}”.',
    'toast.cleared': 'Usunięto wszystkie prace z „{col}”.',
    'toast.deleted': 'Usunięto kolekcję „{col}”.',
    'toast.targetSwitched': 'Szybki zapis przełączono na „{col}”.',
  },
};

/**
 * Safely read persisted language preference ('uk' | 'pl' | 'en').
 * @returns {'uk' | 'pl' | 'en'}
 */
export function getLanguage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const stored = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (stored === 'uk' || stored === 'pl' || stored === 'en') {
        return stored;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  const docLang =
    typeof document !== 'undefined'
      ? document.documentElement?.dataset?.lang || document.documentElement?.lang
      : '';
  if (docLang === 'uk' || docLang === 'pl') {
    return docLang;
  }
  return 'en';
}

/**
 * Select proper Ukrainian grammatical plural form (1, 21 / 2-4, 22-24 / 0, 5-20).
 * @param {number} count
 * @param {string} one
 * @param {string} few
 * @param {string} many
 * @returns {string}
 */
export function pluralUk(count, one, few, many) {
  const abs = Math.abs(Math.trunc(Number(count) || 0));
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

/**
 * Select proper Polish grammatical plural form (1 / 2-4, 22-24 / 0, 5-21, 25-31).
 * @param {number} count
 * @param {string} one
 * @param {string} few
 * @param {string} many
 * @returns {string}
 */
export function pluralPl(count, one, few, many) {
  const abs = Math.abs(Math.trunc(Number(count) || 0));
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (abs === 1) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

/**
 * Format localized count phrases with accurate EN / UK / PL pluralization.
 */
export function formatCountPhrase(kind, count, extra = null) {
  const lang = getLanguage();
  const n = Number(count) || 0;

  if (kind === 'showing') {
    const total = Number(extra) || 0;
    if (lang === 'uk') {
      return `Показано ${n} із ${total} ${pluralUk(total, 'роботи', 'робіт', 'робіт')}`;
    }
    if (lang === 'pl') {
      return `Wyświetlono ${n} z ${total} ${total === 1 ? 'pracy' : 'prac'}`;
    }
    return `Showing ${n} of ${total} ${n === 1 ? 'artwork' : 'artworks'}`;
  }

  if (kind === 'curatedPieces') {
    if (lang === 'uk') {
      return `${n} ${pluralUk(n, 'робота', 'роботи', 'робіт')}`;
    }
    if (lang === 'pl') {
      return `${n} ${pluralPl(n, 'praca', 'prace', 'prac')}`;
    }
    return `${n} curated ${n === 1 ? 'piece' : 'pieces'}`;
  }

  if (kind === 'artworksCount') {
    if (lang === 'uk') {
      return `${n} ${pluralUk(n, 'робота', 'роботи', 'робіт')}`;
    }
    if (lang === 'pl') {
      return `${n} ${pluralPl(n, 'praca', 'prace', 'prac')}`;
    }
    return `${n} ${n === 1 ? 'artwork' : 'artworks'}`;
  }

  if (kind === 'piecesCap') {
    const cap = Number(extra) || 20;
    if (lang === 'uk') {
      return `${n} / ${cap} ${pluralUk(cap, 'роботи', 'робіт', 'робіт')}`;
    }
    if (lang === 'pl') {
      return `${n} / ${cap} ${cap === 1 ? 'pracy' : 'prac'}`;
    }
    return `${n} / ${cap} ${n === 1 ? 'piece' : 'pieces'}`;
  }

  if (kind === 'collectionsCap') {
    const cap = Number(extra) || 12;
    if (lang === 'uk') {
      return `${n} / ${cap} ${pluralUk(cap, 'добірки', 'добірок', 'добірок')}`;
    }
    if (lang === 'pl') {
      return `${n} / ${cap} kolekcji`;
    }
    return `${n} / ${cap} ${n === 1 ? 'collection' : 'collections'}`;
  }

  if (kind === 'listsBadge') {
    if (n <= 0) return t('gallery.listsBtn');
    if (lang === 'uk') {
      return `${n} ${pluralUk(n, 'добірка', 'добірки', 'добірок')} ▾`;
    }
    if (lang === 'pl') {
      return `${n} ${pluralPl(n, 'kolekcja', 'kolekcje', 'kolekcji')} ▾`;
    }
    return n === 1 ? '1 list ▾' : `${n} lists ▾`;
  }

  if (kind === 'navSummaryAria') {
    const colCount = Number(extra) || 1;
    if (lang === 'uk') {
      return `Добірки (${n} ${pluralUk(n, 'збережена робота', 'збережені роботи', 'збережених робіт')} у ${colCount} ${pluralUk(colCount, 'добірці', 'добірках', 'добірках')})`;
    }
    if (lang === 'pl') {
      return `Kolekcje (${n} ${pluralPl(n, 'zapisana praca', 'zapisane prace', 'zapisanych prac')} w ${colCount} ${colCount === 1 ? 'kolekcji' : 'kolekcjach'})`;
    }
    return `Collections (${n} saved ${n === 1 ? 'artwork' : 'artworks'} across ${colCount} ${
      colCount === 1 ? 'collection' : 'collections'
    })`;
  }

  if (kind === 'homeColSubtitle') {
    const totalSaved = Number(extra) || 0;
    if (lang === 'uk') {
      return `${n} ${pluralUk(n, 'добірка', 'добірки', 'добірок')} · ${totalSaved} ${pluralUk(totalSaved, 'збережений ШІ-референс', 'збережені ШІ-референси', 'збережених ШІ-референсів')} у сховищі браузера.`;
    }
    if (lang === 'pl') {
      return `${n} ${pluralPl(n, 'kolekcja', 'kolekcje', 'kolekcji')} · ${totalSaved} ${pluralPl(totalSaved, 'zapisana referencja AI', 'zapisane referencje AI', 'zapisanych referencji AI')} w pamięci przeglądarki.`;
    }
    return `${n} ${n === 1 ? 'collection' : 'collections'} · ${totalSaved} saved AI art ${
      totalSaved === 1 ? 'reference' : 'references'
    } stored locally in your browser.`;
  }

  if (kind === 'charsCount') {
    const max = Number(extra) || 1500;
    if (lang === 'uk') {
      return `${n} / ${max} ${pluralUk(max, 'символ', 'символи', 'символів')}`;
    }
    if (lang === 'pl') {
      return `${n} / ${max} ${pluralPl(max, 'znak', 'znaki', 'znaków')}`;
    }
    return `${n} / ${max} characters`;
  }

  if (kind === 'fieldsNeedAttention') {
    if (lang === 'uk') {
      return `${n} ${pluralUk(n, 'поле потребує', 'поля потребують', 'полів потребують')} уваги перед відправкою звернення.`;
    }
    if (lang === 'pl') {
      return `${n} ${pluralPl(n, 'pole wymaga', 'pola wymagają', 'pól wymaga')} poprawy przed wysłaniem wiadomości.`;
    }
    return `${n} ${n === 1 ? 'field needs' : 'fields need'} attention before your inquiry can be submitted.`;
  }

  return String(count);
}

/**
 * Translate a UI dictionary key for the active language, substituting {placeholders}.
 * @param {string} key
 * @param {Record<string, string | number>} [vars={}]
 * @returns {string}
 */
export function t(key, vars = {}) {
  const lang = getLanguage();
  const table = DICTIONARY[lang] || DICTIONARY.en;
  let template = table[key] ?? DICTIONARY.en[key] ?? key;
  for (const [k, v] of Object.entries(vars)) {
    template = template.replaceAll(`{${k}}`, String(v));
  }
  return template;
}

/**
 * Translate canonical English Subject Genre name for UI display.
 * @param {string} genre
 * @returns {string}
 */
export function translateGenre(genre) {
  const lang = getLanguage();
  if (lang === 'uk' && GENRE_UK_MAP[genre]) {
    return GENRE_UK_MAP[genre];
  }
  if (lang === 'pl' && GENRE_PL_MAP[genre]) {
    return GENRE_PL_MAP[genre];
  }
  return genre;
}

/**
 * Translate canonical English Visual Style name for UI display.
 * @param {string} style
 * @returns {string}
 */
export function translateStyle(style) {
  const lang = getLanguage();
  if (lang === 'uk' && STYLE_UK_MAP[style]) {
    return STYLE_UK_MAP[style];
  }
  if (lang === 'pl' && STYLE_PL_MAP[style]) {
    return STYLE_PL_MAP[style];
  }
  return style;
}

/**
 * Return localized artwork title (falls back safely to English).
 * @param {Record<string, any>} art
 * @returns {string}
 */
export function getArtworkTitle(art) {
  if (!art) return '';
  const lang = getLanguage();
  if (lang === 'uk' && art.title_uk) return art.title_uk;
  if (lang === 'pl' && art.title_pl) return art.title_pl;
  return art.title || '';
}

/**
 * Return localized artwork description (falls back safely to English).
 * @param {Record<string, any>} art
 * @returns {string}
 */
export function getArtworkDescription(art) {
  if (!art) return '';
  const lang = getLanguage();
  if (lang === 'uk' && art.description_uk) return art.description_uk;
  if (lang === 'pl' && art.description_pl) return art.description_pl;
  return art.description || '';
}

/**
 * Localize the built-in default collection name while preserving custom user titles verbatim.
 * @param {string} rawTitle
 * @returns {string}
 */
export function displayCollectionTitle(rawTitle) {
  if (rawTitle === 'My Collection') {
    const lang = getLanguage();
    if (lang === 'uk') return 'Моя добірка';
    if (lang === 'pl') return 'Moja kolekcja';
  }
  return rawTitle;
}

/**
 * Apply translations to static HTML elements annotated with data-i18n* attributes
 * and synchronize 3-way language sliders and document metadata.
 * @param {Document | HTMLElement} [root=document]
 */
export function applyTranslations(root = typeof document !== 'undefined' ? document : null) {
  const lang = getLanguage();
  const hasDoc = typeof document !== 'undefined' && document !== null;

  if (hasDoc && document.documentElement) {
    document.documentElement.lang = lang;
    if (document.documentElement.dataset) {
      document.documentElement.dataset.lang = lang;
    }

    const pageKey = document.documentElement.dataset?.page;
    const meta = pageKey && PAGE_META[pageKey]?.[lang];
    if (meta) {
      if (typeof document.title === 'string') {
        document.title = meta.title;
      }
      if (typeof document.querySelector === 'function') {
        const descMeta = document.querySelector('meta[name="description"]');
        if (descMeta) {
          descMeta.setAttribute('content', meta.description);
        }
      }
    }
  }

  if (!root || typeof root.querySelectorAll !== 'function') {
    return;
  }

  root.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key) {
      el.textContent = t(key);
    }
  });

  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (key) {
      el.setAttribute('placeholder', t(key));
      if ('placeholder' in el) {
        /** @type {HTMLInputElement} */ (el).placeholder = t(key);
      }
    }
  });

  root.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    const key = el.getAttribute('data-i18n-aria');
    if (key) {
      el.setAttribute('aria-label', t(key));
    }
  });

  root.querySelectorAll('[data-i18n-title]').forEach((el) => {
    const key = el.getAttribute('data-i18n-title');
    if (key) {
      el.setAttribute('title', t(key));
    }
  });

  root.querySelectorAll('[data-i18n-alt]').forEach((el) => {
    const key = el.getAttribute('data-i18n-alt');
    if (key) {
      el.setAttribute('alt', t(key));
    }
  });

  // Sync 3-position language sliders (desktop header + mobile hamburger menu)
  if (hasDoc && typeof document.querySelectorAll === 'function') {
    document.querySelectorAll('[data-lang-switcher]').forEach((group) => {
      if (group.dataset) {
        group.dataset.activeLang = lang;
      }
    });

    document.querySelectorAll('[data-lang-set]').forEach((btn) => {
      const targetLang = btn.getAttribute('data-lang-set') || btn.dataset?.langSet || '';
      const isActive = targetLang === lang;
      btn.setAttribute('aria-pressed', String(isActive));
      if (btn.classList) {
        btn.classList.toggle('is-active', isActive);
      }
    });
  }
}

/**
 * Set language, persist in localStorage, re-apply DOM translations, and notify modules.
 * @param {'uk' | 'pl' | 'en'} nextLang
 * @returns {'uk' | 'pl' | 'en'}
 */
export function setLanguage(nextLang) {
  const normalized = nextLang === 'uk' || nextLang === 'pl' ? nextLang : 'en';
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(LANG_STORAGE_KEY, normalized);
    }
  } catch (error) {
    console.warn('[Picto] Unable to persist language preference.', error);
  }
  if (typeof document !== 'undefined' && document?.documentElement) {
    document.documentElement.lang = normalized;
    if (document.documentElement.dataset) {
      document.documentElement.dataset.lang = normalized;
    }
  }
  if (typeof document !== 'undefined') {
    applyTranslations(document);
  }
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(
      new CustomEvent('picto:lang-changed', {
        detail: { lang: normalized },
      }),
    );
  }
  return normalized;
}

/**
 * Cycle through supported languages (uk → pl → en → uk).
 * @returns {'uk' | 'pl' | 'en'}
 */
export function toggleLanguage() {
  const idx = SUPPORTED_LANGS.indexOf(getLanguage());
  const next = SUPPORTED_LANGS[(idx + 1) % SUPPORTED_LANGS.length];
  return setLanguage(next);
}

/**
 * Initialize i18n bindings (called from theme.js shell across all 4 pages).
 */
export function initI18n() {
  if (typeof document === 'undefined') {
    return;
  }
  applyTranslations(document);

  if (typeof document.querySelectorAll === 'function') {
    document.querySelectorAll('[data-lang-set]').forEach((button) => {
      if (button.dataset?.langBound) return;
      if (button.dataset) {
        button.dataset.langBound = 'true';
      }
      button.addEventListener('click', () => {
        const targetLang = button.getAttribute('data-lang-set') || button.dataset?.langSet || 'en';
        setLanguage(/** @type {'uk' | 'pl' | 'en'} */ (targetLang));
      });
    });
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('storage', (event) => {
      if (event.key === LANG_STORAGE_KEY) {
        applyTranslations(document);
        window.dispatchEvent(
          new CustomEvent('picto:lang-changed', {
            detail: { lang: getLanguage() },
          }),
        );
      }
    });
  }
}
