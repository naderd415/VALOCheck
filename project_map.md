# VALO Check - Project Map (Memory External)

> Last Updated: 2026-07-20
> Status: ✅ PHASE 3 + PHASE 4 COMPLETE — Full Audit & Surgical Fixes Applied

---

## [TECH_STACK]

| Component | Technology | Version | Notes |
|-----------|-----------|---------|-------|
| Frontend | HTML5 + CSS3 + Vanilla JS | ES2022+ | Single-page, no framework |
| Backend | Vercel Serverless Functions | Node.js 24.x | `@vercel/node` runtime |
| AI Tier 1 | Google Gemini API | `gemini-2.5-flash` | Primary model |
| AI Tier 2 | Google Gemini API | `gemini-1.5-flash` | Fallback model |
| AI Tier 3 | OpenRouter API | `google/gemini-2.5-flash` | Final fallback |
| Hosting | Vercel | Latest | Free tier |
| Location API | ipwho.is + ipapi.co (fallback) | Free | GeoIP fallback |
| Image Compression | HTML5 Canvas | Client-side | <300KB before upload |
| Fonts | Google Fonts (Cairo, Orbitron, Inter) | Latest | Arabic + Latin |

---

## [SYSTEM_FLOW]

### User Journey (GUI Flow)

```
1. Landing Page
   ├── Auto-detect country (IP → /api/location)
   ├── Select language (AR/EN/FR/DE/ZH/ES)
   ├── Toggle dark/light theme
   │
2. Buyer Assistant (optional)
   ├── Enter budget + category
   └── Get smart suggestions
   │
3. Choose Mode
   ├── "I am Buying" (default) → shows inspection status field
   └── "I am Selling" → hides inspection status, changes price label
   │
4. Select Category
   ├── Phone, Laptop, Car, Scooter, Fridge, AC, Washer, PC, Other
   └── Updates photo guide dynamically
   │
5. Upload Image
   ├── Client-side compression (<300KB)
   ├── Drag & drop OR file picker OR camera
   ├── Preview shown
   ├── Price input (optional)
   ├── Notes textarea (optional)
   └── Inspection status (buy mode only)
   │
6. Analysis (3-Tier Fallback)
   ├── Try Gemini 2.5-flash → Key rotation
   ├── Fallback: Gemini 1.5-flash → Key rotation
   └── Fallback: OpenRouter API
   │
7. Results Display
   ├── Status badge (Good Deal / Fair / Overpriced)
   ├── Condition score gauge (0-100%)
   ├── Dual currency price (Local + USD)
   ├── Analysis details list
   ├── Expert tip
   ├── Defects panel (if any)
   └── Actions: PDF report / New scan
```

### API Data Flow

```
Frontend (index.html)
    │
    ├── Client-side image compression (Canvas API)
    │
    ├── POST /api/analyze
    │   Body: { image (base64, compressed), category, country, price, notes, mode, ... }
    │   │
    │   ├── validatePayload()
    │   ├── checkRateLimit(clientIp)  ← 8 req/min per IP
    │   ├── getAiProviders()          ← reads GEMINI_API_KEY(S) / OPENROUTER_API_KEY(S)
    │   ├── buildPrompt(payload)      ← constructs expert prompt with local market context
    │   ├── callAiWithFallback()      ← 3-tier cascade
    │   │   ├── Gemini 2.5-flash (callGeminiTier with key rotation)
    │   │   ├── Gemini 1.5-flash (callGeminiTier with key rotation)
    │   │   └── OpenRouter API (callOpenRouter with key rotation)
    │   ├── parseGeminiResponse()     ← extracts JSON including fair_price_usd
    │   └── return result
    │
    └── GET /api/location
        ├── Check x-vercel-ip-country header
        ├── Fallback to ipwho.is API
        └── Return { country, region, city, source }
```

---

## [ARCHITECTURE]

### File Structure (FINAL)

```
valo-check/
├── frontend/
│   ├── index.html         ← Main SPA with all features (~3400 lines)
│   ├── about.html         ← About Us page
│   ├── privacy.html       ← Privacy Policy
│   ├── cookies.html       ← Cookie Policy
│   ├── terms.html         ← Terms of Use
│   ├── robots.txt         ← Global crawl rules
│   └── sitemap.xml        ← All pages indexed
├── admin/
│   └── index.html         ← Admin panel (auth gate + store + AdSense + stats)
├── api/
│   ├── analyze.js         ← AI analysis with 3-tier fallback + local market prompt
│   └── location.js        ← GeoIP detection
├── vercel.json            ← Routes: /, /about, /privacy, /cookies, /terms, /admin, /api/*
├── package.json
├── README.md              ← Full documentation
├── project_map.md         ← This file
├── .gitignore
└── index.html             ← Root copy (kept for reference)
```

### vercel.json Route Mapping (verified)

| Route | Destination | Status |
|-------|-------------|--------|
| `/` | `/frontend/index.html` | ✅ WORKS |
| `/robots.txt` | `/frontend/robots.txt` | ✅ WORKS |
| `/sitemap.xml` | `/frontend/sitemap.xml` | ✅ WORKS |
| `/api/(.*)` | `/api/$1` | ✅ WORKS |
| `/admin` | `/admin/index.html` | ✅ WORKS |
| `/about` | `/frontend/about.html` | ✅ WORKS |
| `/privacy` | `/frontend/privacy.html` | ✅ WORKS |
| `/cookies` | `/frontend/cookies.html` | ✅ WORKS |
| `/terms` | `/frontend/terms.html` | ✅ WORKS |

---

## [FEATURES_LOG]

### M1: Local Market Intelligence ✅
- Country auto-detection via IP (ipwho.is + Vercel headers)
- 10-country dropdown (EG, US, AU, SA, AE, GB, DE, FR, CN, ES)
- Enhanced AI prompt: mandatory local market research per country
- Dual currency display: local price + USD equivalent

### M2: Dynamic UI ✅
- Dark/Light mode toggle (localStorage persistence)
- Category picker (9 categories with dynamic photo guides)
- Client-side image compression (Canvas → <300KB)
- Responsive design (mobile-first)

### M3: 3-Tier API Fallback ✅
- Tier 1: gemini-2.5-flash (primary)
- Tier 2: gemini-1.5-flash (fallback)
- Tier 3: OpenRouter API (final fallback)
- Key rotation within each tier
- Zero downtime — user never sees errors from provider failures

### M4: Buyer Assistant + Store ✅
- Budget-based product suggestions per category
- Built-in store with admin-managed products
- WhatsApp integration for contact
- Store toggle from admin panel

### M5: Global SEO/SGO ✅
- JSON-LD WebApplication structured data
- robots.txt for global crawling
- sitemap.xml with all pages
- Blog section with device inspection guide
- 4 ad slots (header, mid, footer, extra)
- AdSense code injection from admin

### M6: Compliance Pages ✅
- /about — About Us
- /privacy — Privacy Policy
- /cookies — Cookie Policy
- /terms — Terms of Use
- All pages share consistent design

### M7: Admin Panel Enhancements ✅
- Password-protected (SHA-256, session-based)
- API key management
- Feature toggles
- Ad management (4 slots)
- AdSense code injection
- Store management (add/edit/delete products)
- Category management
- Rate limit configuration
- Statistics dashboard
- Settings export/import

### Phase 3: UI/UX Enhancements ✅
- **T1**: Language toggle fixed — LANG_LABELS map, clean cycling, button shows current language
- **T1**: Theme FOUC fixed — blocking `<script>` in `<head>` for instant theme restore
- **T1**: Placeholders translated for all 6 languages (buy/sell mode)
- **T2**: "Other" (أخرى) category added — guides, assistant suggestions, mock prices, backend support
- **T4**: cookies.html rewritten — professional/legal, no internal variable table exposed
- **T5**: Layout restructured — Scanner section moved above Buyer Assistant for better UX flow
- **T6**: Multi-image upload — file input `multiple`, up to 5 images, multi-preview with remove, backend accepts `images[]` array, Gemini/OpenRouter send multiple parts
- **T7a**: Blog section tabbed — category-specific SEO articles for all 9 categories in 6 languages
- **T7b**: Responsive CSS — enhanced breakpoints at 1024/768/480 for blog tabs, cards, store, footer, assistant
- **T7c**: Full I18N — fr/de/zh/es now have complete translations (~100 keys each)
- **T8**: Admin panel routing — `/?` regex in vercel.json, "other" category added to admin panel

### Phase 4: Full Audit & Surgical Fixes ✅
- **T1**: Backend fallback hardened — all error paths return `200` with `generateFallback()` JSON instead of 5xx errors; validation errors, rate limits, and missing keys all return structured fallback
- **T2**: Geo-IP with localStorage caching — `valo_detected_country` + `valo_detected_at` with 24h TTL; auto-selects country dropdown; fallback to EG
- **T3**: Admin password changed to `01024926212` (SHA-256: `adad355c193488c6b622abf7cb1a639a65b00de91901e7232f63bdd218a8a9fe`); `OLD_HASHES` array auto-resets stored hash
- **T4**: PDF button removed from user results section; admin-only PDF export form added to admin panel after system logs
- **T5**: Lang toggle replaced with `<select id="langDropdown">` dropdown (6 languages with flags); `switchLang()` handler; CSS dropdown arrows; no more `#langToggle` or `.lang-toggle` classes
- **T6**: Dynamic blog category sync — `syncBlogWithCategory()` called on category select change & card click; auto-switches blog tab to match selected product category
- **T7**: WhatsApp share button in results section (`shareOnWhatsApp()`); scan history persisted in localStorage (`saveScanToHistory()` after each scan, max 5 entries); `renderScanHistory()` on init + on new scan; `loadScanFromHistory()` restores previous category; 7 new I18N keys per language (shareWhatsApp, scanHistory, noHistory, analysisResult, verdict, condition)
- **T8**: Dead code removed (`pdfBtn` references, `langToggle` listener); `.lang-toggle` CSS removed; `applyFeatureVisibility()` cleaned up; responsive breakpoints verified at 480/768/1024px

---

## [ORPHANS & PENDING]

### Known Limitations (Acceptable)

| # | Issue | Severity | Notes |
|---|-------|----------|-------|
| 1 | Rate limiting uses in-memory Map | LOW | Resets on cold start — Vercel limitation |
| 2 | Store data in localStorage | LOW | Admin-only, not database-backed |
| 3 | No unit tests | LOW | Vanilla JS project — manual testing preferred |
| 4 | Scan history in localStorage only | LOW | Max 5 entries, survives page reload |

### Future Enhancements (Out of Scope)

| # | Feature | Status |
|---|---------|--------|
| 1 | Database for scan history | Not in scope |
| 2 | User authentication (non-admin) | Not in scope |
| 3 | PWA support | Not in scope |
| 4 | CI/CD pipeline | Not in scope |
| 5 | Server-side PDF generation | Not in scope |

---

## [ENV_VARS]

| Variable | Required | Description |
|----------|----------|-------------|
| `GEMINI_API_KEY` | Yes | Primary Gemini API key |
| `GEMINI_API_KEYS` | No | Multiple Gemini keys (comma-separated) |
| `OPENROUTER_API_KEY` | No | OpenRouter fallback key |
| `OPENROUTER_API_KEYS` | No | Multiple OpenRouter keys (comma-separated) |
| `OPENROUTER_VISION_MODEL` | No | Override OpenRouter model |
| `PUBLIC_APP_URL` | No | Public URL for OpenRouter referrer |
