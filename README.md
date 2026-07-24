# VALO Check - Smart Value Inspector

## Overview
VALO Check is a global AI-powered platform for inspecting used products via photos. It protects buyers from scams and helps sellers price their items fairly. The platform supports 8 product categories and 10+ global markets with local currencies.

## Features
- **AI Visual Inspection** - Upload a photo and get instant condition analysis
- **Local Market Intelligence** - Prices based on actual local market data, not global averages
- **3-Tier AI Fallback** - gemini-2.5-flash → gemini-1.5-flash → OpenRouter (Zero Downtime)
- **Client-Side Image Compression** - Images compressed to <300KB before upload
- **Smart Buyer Assistant** - Budget-based product suggestions
- **Built-in Store** - Admin-managed product listings with WhatsApp integration
- **Dark/Light Mode** - Theme toggle with localStorage persistence
- **8 Product Categories** - Phone, Laptop, Car, Scooter, Fridge, AC, Washer, PC
- **10 Global Markets** - EG, US, AU, SA, AE, GB, DE, FR, CN, ES
- **6 Languages** - Arabic, English, French, German, Chinese, Spanish
- **PDF Report Generation** - Printable inspection reports
- **Admin Panel** - Password-protected with full control over features, ads, store, and API keys
- **AdSense Integration** - 4 ad slots + admin AdSense code injection
- **SEO Optimized** - JSON-LD structured data, sitemap, robots.txt, compliance pages

## Tech Stack
| Component | Technology |
|-----------|-----------|
| Frontend | HTML5 + CSS3 + Vanilla JS (ES2022+) |
| Backend | Vercel Serverless Functions (Node.js 24.x) |
| AI Tier 1 | Google Gemini 2.5 Flash |
| AI Tier 2 | Google Gemini 1.5 Flash (fallback) |
| AI Tier 3 | OpenRouter API (final fallback) |
| Hosting | Vercel (free tier) |
| Image Compression | HTML5 Canvas (client-side) |
| Fonts | Google Fonts (Cairo, Orbitron, Inter) |

## Architecture

### 3-Tier AI Fallback Flow
```
POST /api/analyze
    │
    ├── Try Gemini 2.5-flash (primary)
    │   └── Key rotation across multiple keys
    │
    ├── Fallback: Gemini 1.5-flash
    │   └── Key rotation across multiple keys
    │
    └── Fallback: OpenRouter API
        └── Final safety net
```

### File Structure (Modular Architecture - v2.0)
```
valo-check/
├── index.html              ← Lean HTML skeleton (474 lines)
│                             Meta tags, structured data, theme/lang init,
│                             HTML body only. Links to public/style.css + public/main.js
├── public/
│   ├── style.css           ← All CSS (765 lines, ~44KB)
│   │                         Variables, layout, components, responsive, animations
│   └── main.js             ← All JavaScript (2168 lines, ~128KB)
│                             I18N, API calls, image handling, PDF, blog, store, assistant
├── api/
│   ├── analyze.js          ← AI analysis endpoint (Gemini structured JSON)
│   │                         Prompt + 3-tier fallback + structured response parsing
│   └── location.js         ← GeoIP detection endpoint
├── admin/
│   └── index.html          ← Admin panel with auth gate
├── frontend/               ← Legacy monolith copy (kept for reference)
│   └── index.html          ← Original 3410-line monolith
├── server.js               ← Express server (serves public/ + frontend/)
├── vercel.json             ← Vercel routes config
├── package.json
├── .env                    ← GEMINI_API_KEY, PORT
└── README.md               ← This file
```

## Quick Start

### 1. Get Gemini API Key
1. Go to https://aistudio.google.com/app/apikey
2. Sign in with Google
3. Create a new API key
4. Copy the key (starts with AIza...)

### 2. Deploy to Vercel
```bash
# Install Vercel CLI
npm i -g vercel

# Login
vercel login

# Deploy
cd valo-check
vercel --prod
```

### 3. Add Environment Variables
In Vercel Dashboard → Project Settings → Environment Variables:
- `GEMINI_API_KEY` - Your Gemini API key (required)
- `OPENROUTER_API_KEY` - OpenRouter fallback key (optional)
- `GEMINI_API_KEYS` - Multiple Gemini keys, comma-separated (optional)

### 4. Access Admin Panel
- URL: `/admin` or `/admin.html`
- Default password: `valo2026`
- Change password immediately after first login

## Admin Panel Features
- API key management (add/toggle/delete)
- Feature toggles (camera, sell mode, multi-lang, etc.)
- Ad management (4 ad slots)
- AdSense code injection
- Store management (add/edit/delete products)
- Category management (enable/disable)
- Rate limit configuration
- Daily scan limit
- Statistics dashboard
- Settings export/import (JSON)

## Cost
| Item | Cost |
|------|------|
| Vercel Hosting | **Free** |
| Gemini API | **Free** (1500 req/day) |
| Custom Domain | ~$10/year |
| **Total** | **~$10/year** |

## SEO & Compliance
- JSON-LD WebApplication structured data
- robots.txt with global crawl permissions
- sitemap.xml with all pages
- Privacy Policy, Cookie Policy, Terms of Use, About Us pages
- Meta tags optimized for social sharing (OG + Twitter Cards)

## Security
- API keys hidden in serverless functions (never exposed to client)
- Admin panel protected with SHA-256 password hash
- Rate limiting per IP (8 requests/minute)
- Client-side image compression (reduces API load)
- No images stored on server

---

## AI Navigation Map / Developer Guide
### خريطة توجيه المطورين والمساعد الذكي

> **Purpose:** This section is a permanent reference for any AI agent or developer working on this codebase. It maps every file, every major section, and every key function with exact line references.

---

### 1. File Overview / نظرة عامة على الملفات

| File | Lines | Role | Description |
|------|-------|------|-------------|
| `index.html` | 474 | **HTML Skeleton** | Meta tags, structured data (JSON-LD), theme/lang flash-init, HTML body. No CSS, no JS logic. |
| `public/style.css` | 765 | **All Styles** | CSS variables, background effects, navbar, scanner, results, price spectrum, responsive breakpoints, animations. |
| `public/main.js` | 2168 | **All Client Logic** | I18N translations, state management, API calls, image compression, PDF export, blog, store, buyer assistant. |
| `api/analyze.js` | ~300 | **AI Backend** | Gemini API integration, structured JSON prompt, 3-tier fallback, response parsing. |
| `server.js` | 64 | **Express Server** | Static file serving (public/ then frontend/), API route, GeoIP endpoint, SPA catch-all. |

---

### 2. `index.html` — Structure Map

| Lines | Section | Description |
|-------|---------|-------------|
| 1-2 | `<!DOCTYPE html>` | Document type + RTL Arabic default |
| 3-20 | `<head>` Meta | SEO, OpenGraph, Twitter Cards, canonical URL |
| 21-42 | JSON-LD | Schema.org WebApplication structured data |
| 43-44 | Fonts | Google Fonts: Cairo, Orbitron, Inter |
| 45 | html2pdf.js | CDN script for PDF export |
| 46-55 | Flash Init | Inline `<script>` — reads `localStorage` for theme + lang, sets `data-theme` and `dir` before paint (no FOUC) |
| 57 | CSS Link | `<link rel="stylesheet" href="public/style.css">` |
| 60-83 | Background FX | `.bg-layer`, `.orb-1/2/3`, `.scan-lines`, `.bg-grid` — visual effects |
| 84-90 | Toast + Loading | `#toastContainer`, `#loadingOverlay` with scope animation |
| 91-98 | Header Ads | `#adsenseHeader`, `#adSpace0` |
| 100-139 | Navbar | `.navbar` — brand, `#categorySelect`, `#countrySelect`, theme/lang/menu toggles |
| 141-172 | Hero | `.hero` — badge, title, subtitle, stats bar |
| 173-181 | Mode Selector | `.mode-selector` — buy/sell buttons |
| 183-195 | Category Grid | `#categoryGrid` — populated by JS |
| 197-224 | Scanner | `#scannerCard` — drag-drop zone, camera button, file inputs |
| 226-231 | Preview | `#previewSection` — multi-image preview |
| 233-263 | Price & Notes | `#priceSection` — price input, inspection status, notes, analyze button |
| 265-278 | Specs Section | `#specsSection` — dynamic specs grid per category |
| 280-307 | Quick Guide | `.quick-guide-section` — photo/inspect/actions tips |
| 309-320 | Photo Guide | `#guideSection` — populated by JS per category |
| 322-349 | Buyer Assistant | `.assistant-section` — budget + category inputs, results |
| 351-382 | Results | `#resultsSection` — gauge, price comparison, analysis details, expert tip, defects, PDF button |
| 384-420 | Why VALO | `.why-section` — 6 feature cards |
| 422-429 | Store | `#storeSection` — admin-managed product grid |
| 437-447 | Blog | `#blogSection` — tabs + content (filled by JS) |
| 449-469 | Footer | `.footer` — links, copyright |
| 472 | JS Script | `<script src="public/main.js"></script>` |

---

### 3. `public/style.css` — CSS Map

| Lines | Section | Key Classes / Selectors |
|-------|---------|------------------------|
| 1-83 | **CSS Variables** | `:root` — all design tokens (colors, shadows, radii) |
| 85-106 | **Light Theme** | `[data-theme="light"]` overrides |
| 108-119 | **Base Reset** | `*`, `html`, `body` — fonts, background, transitions |
| 121-154 | **Background FX** | `.bg-layer`, `.bg-grid`, `.orb`, `@keyframes o1/o2/o3`, `gridDrift` |
| 156-247 | **Navbar** | `.navbar`, `.navbar-inner`, `.brand`, `.nav-controls`, `.nav-group`, `.nav-select`, `.theme-toggle`, `.lang-toggle`, `.menu-btn` |
| 207-235 | **Select Fix** | Dark/light mode `<select>` styling overrides |
| 249-250 | **Main Wrapper** | `.main-wrapper` — max-width, padding |
| 252-274 | **Hero** | `.hero`, `.hero-badge`, `.pulse-dot`, `.stats-bar` |
| 276-290 | **Mode Selector** | `.mode-selector`, `.mode-btn` |
| 292-309 | **Category** | `.category-grid`, `.category-card` |
| 311-383 | **Scanner + Buttons** | `.scanner-card`, `.scanner-inner`, `.scan-beam`, `.scope-*`, `.btn`, `.btn-primary`, `.btn-secondary` |
| 385-427 | **Price Input** | `.price-section`, `.price-input`, `.notes-input`, `.form-grid`, `.select-input`, `.mode-summary` |
| 429-442 | **Preview** | `.preview-section`, `.preview-wrapper`, `.preview-remove` |
| 444-471 | **Photo Guide** | `.guide-section`, `.guide-grid`, `.guide-card`, `.quick-guide-*` |
| 473-538 | **Results** | `.results-section`, `.result-status`, `.gauge-*`, `.price-comparison`, `.analysis-details`, `.expert-tip`, `.defects-panel`, `.result-actions` |
| 540-588 | **Price Spectrum** | `.spectrum-bar-*`, `.spectrum-marker` |
| 558-588 | **Split Panels + Pros/Cons** | `.split-panels`, `.pros-cons`, `.verdict-box` |
| 590-609 | **Why VALO** | `.why-section`, `.features-grid`, `.feature-card` |
| 611-618 | **Ad Spaces** | `.ad-section`, `.ad-box` |
| 620-628 | **Footer** | `.footer`, `.footer-links` |
| 630-645 | **Loading Overlay** | `.loading-overlay`, `.loading-scope`, `.loading-progress` |
| 647-661 | **Toast** | `.toast-container`, `.toast`, `@keyframes toastIn` |
| 663-719 | **Responsive** | `@media` breakpoints: 1024px, 768px, 480px |
| 721-725 | **Scrollbar** | Custom webkit scrollbar |
| 727-758 | **Buyer Assistant** | `.assistant-section`, `.assistant-card`, `.assistant-grid`, `.assistant-result` |
| 760-784 | **Store** | `.store-section`, `.store-grid`, `.store-card`, `.btn-whatsapp` |
| 786-810 | **Blog** | `.blog-section`, `.blog-tabs`, `.blog-tab`, `.blog-content`, `.blog-article` |
| 808-810 | **USD Dual Price** | `.price-usd` |
| 812-814 | **AdSense** | `.adsense-container` |
| 816-765 | **Compliance** | `.compliance-content` |

---

### 4. `public/main.js` — JavaScript Map

| Lines | Section | Key Functions / Variables |
|-------|---------|--------------------------|
| 1-8 | **Config** | `CONFIG` — apiEndpoint, maxFileSize, allowedTypes |
| 10-30 | **State** | `STATE` — lang, theme, mode, category, country, images[], analysisResult |
| 32-45 | **Currency Map** | `CURRENCIES` — 10 countries with symbol, name, code |
| 47-145 | **I18N (Arabic)** | `I18N.ar` — full Arabic translations (90+ keys) |
| 147-245 | **I18N (English)** | `I18N.en` — full English translations |
| 247-290 | **I18N (French)** | `I18N.fr` — French translations |
| 292-335 | **I18N (German)** | `I18N.de` — German translations |
| 337-380 | **I18N (Chinese)** | `I18N.zh` — Chinese translations |
| 382-425 | **I18N (Spanish)** | `I18N.es` — Spanish translations |
| 427-470 | **Category Config** | `CATEGORIES` — 9 categories with icons, names, guide items, specs fields |
| 472-520 | **Blog Data** | `BLOG_DATA` — articles per category with content |
| 522-560 | **Assistant Data** | `ASSISTANT_DATA` — budget-based product suggestions per category |
| 562-590 | **Store Data** | `STORE_DATA` — default product listings |
| 592-620 | **Initialization** | `init()` — DOMContentLoaded: setI18N(), initTheme(), initLang(), renderCategories(), etc. |
| 622-650 | **Theme** | `initTheme()`, `toggleTheme()` — dark/light with localStorage |
| 652-680 | **Language** | `initLang()`, `toggleLang()` — 6-language cycle with localStorage |
| 682-710 | **Mode** | `setMode('buy'/'sell')` — toggles buy/sell UI state |
| 712-760 | **Category** | `selectCategory(cat)`, `renderCategories()` — grid + specs + guide |
| 762-830 | **File Handling** | `handleFiles(e)`, `processFiles(files)`, `compressImage(file)` — drag-drop + Canvas compression |
| 832-860 | **Camera** | `openCamera()` — triggers `#cameraInput` |
| 862-900 | **Preview** | `updatePreview()` — multi-image thumbnails with remove buttons |
| 902-960 | **Specs** | `renderSpecsFields(category)`, `collectSpecs()` — dynamic spec input fields |
| 962-1020 | **Guide** | `renderGuide(category)` — photo guide cards per category |
| 1022-1060 | **Price** | `updatePriceSection()` — currency symbol, mode summary |
| 1062-1200 | **Analysis** | `startAnalysis()` — builds FormData, calls `/api/analyze`, handles response, renders results |
| 1202-1300 | **Results Render** | `renderResults(data)` — gauge, price comparison, spectrum bar, pros/cons, verdict, defects |
| 1302-1350 | **PDF Export** | `exportReportPdf()` — html2pdf.js configuration and download |
| 1352-1400 | **Blog** | `initBlog()`, `switchBlogTab(cat)`, `renderBlog(category)` — tabbed blog content |
| 1402-1450 | **Store** | `renderStore()` — product cards with WhatsApp links |
| 1452-1520 | **Buyer Assistant** | `runAssistant()` — budget filter, score ranking, result display |
| 1522-1560 | **Ads** | `loadAds()` — fetches from `/api/ads` and injects into ad slots |
| 1562-1600 | **Toasts** | `showToast(msg, type)` — success/error/info notifications |
| 1602-1640 | **Loading** | `showLoading(text)`, `hideLoading()` — overlay with progress bar |
| 1642-1700 | **Scroll** | `initScrollEffects()` — navbar scroll class, intersection observer |
| 1702-1750 | **Navbar** | `initNavbar()` — mobile menu toggle |
| 1752-1800 | **Reset** | `resetApp()` — clears state, returns to upload view |
| 1802-1850 | **Utilities** | `escapeHtml(str)`, `formatPrice(num, country)`, `formatUSD(num)` — safe HTML, currency formatting |
| 1852-1900 | **I18N Apply** | `setI18N()` — iterates `[data-key]` elements and sets `textContent` |
| 1902-2168 | **Ad Loading** | `loadAd1()`, `loadAd2()`, `loadAd3()` — admin panel ad injection |

---

### 5. `api/analyze.js` — API Backend Map

| Lines | Section | Description |
|-------|---------|-------------|
| 1-20 | **Imports** | `@google/generative-ai`, env vars |
| 22-50 | **Prompt Template** | Gemini system prompt — instructs AI to return structured JSON with: `detected_model`, `condition_score` (0-100), `pricing{market_min_price, market_max_price, fair_price, currency}`, `checked_visually[]`, `unchecked_requires_manual[]`, `actionable_advice`, `defects[]`, `pros[]`, `cons[]`, `verdict` |
| 52-80 | **Request Handler** | `module.exports = async (req, res)` — extracts `category`, `specs`, `price`, `country`, `mode`, `inspectionStatus`, `images[]` from POST body |
| 82-120 | **Image Processing** | Decodes base64 images, validates size/type |
| 122-180 | **Gemini Call (Tier 1)** | `gemini-2.5-flash` with key rotation |
| 182-220 | **Fallback (Tier 2)** | `gemini-1.5-flash` with key rotation |
| 222-260 | **Fallback (Tier 3)** | OpenRouter API call |
| 262-300 | **Response Parsing** | Validates JSON structure, applies defaults for missing fields, returns to client |

---

### 6. `server.js` — Server Map

| Lines | Section | Description |
|-------|---------|-------------|
| 1-10 | **Setup** | dotenv, express, cors, path, fs |
| 12-15 | **Middleware** | cors(), json(50mb), urlencoded(50mb) |
| 17-19 | **Static Files** | `public/` (first priority), `frontend/` (fallback) |
| 21-23 | **API Route** | `POST /api/analyze` → `api/analyze.js` |
| 25-43 | **GeoIP** | `GET /api/location` — reads Vercel headers or defaults to EG |
| 45-51 | **SPA Routes** | `/about`, `/privacy`, `/cookies`, `/terms` → frontend/*.html |
| 53-54 | **Admin** | `GET /admin` → admin/index.html |
| 56-57 | **Catch-all** | `GET *` → frontend/index.html |
| 59-63 | **Listen** | PORT from env or 3000 |

---

### 7. Key Data Flow / تدفق البيانات الرئيسي

```
User uploads image
       │
       ▼
index.html (drop zone / file input)
       │
       ▼
main.js: handleFiles() → compressImage() → Canvas resize
       │
       ▼
main.js: startAnalysis() → POST /api/analyze
       │  { images[], category, specs, price, country, mode, inspectionStatus }
       │
       ▼
api/analyze.js: Gemini prompt → structured JSON response
       │  { detected_model, condition_score, pricing, checked, unchecked,
       │    actionable_advice, defects, pros, cons, verdict }
       │
       ▼
main.js: renderResults(data)
       │  → gauge bar
       │  → price spectrum (min / fair / listed / max)
       │  → checked vs unchecked panels
       │  → pros / cons / verdict
       │  → defects list
       │  → expert tip
       │
       ▼
User can export PDF via exportReportPdf()
```

---

### 8. Quick Reference for AI Agents / مرجع سريع للمساعدين الذكيين

**To modify styles:** Edit `public/style.css` — all CSS variables are at lines 1-83 (`:root`).
**To modify translations:** Edit `I18N.ar`, `I18N.en`, etc. in `public/main.js` (lines 47-425).
**To modify categories:** Edit `CATEGORIES` object in `public/main.js` (lines 427-470).
**To modify the AI prompt:** Edit the prompt template in `api/analyze.js` (lines 22-50).
**To add a new language:** Add `I18N.xx` object in `main.js`, add `<option>` in `index.html` country/lang selects.
**To add a new category:** Add entry in `CATEGORIES`, `CATEGORIES_SPEC_FIELDS`, and `CATEGORIES_GUIDE` in `main.js`.
**To modify HTML structure:** Edit `index.html` — all HTML body content (lines 60-470).
**To change server routes:** Edit `server.js` (lines 25-57).

---

**Built with passion by the VALO Check Team**
© 2026 - All rights reserved