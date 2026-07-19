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

### File Structure
```
valo-check/
├── frontend/
│   ├── index.html         ← Main SPA (160KB)
│   ├── about.html         ← About Us page
│   ├── privacy.html       ← Privacy Policy
│   ├── cookies.html       ← Cookie Policy
│   ├── terms.html         ← Terms of Use
│   ├── robots.txt         ← Global crawl rules
│   └── sitemap.xml        ← All pages indexed
├── admin/
│   └── index.html         ← Admin panel with auth gate
├── api/
│   ├── analyze.js         ← AI analysis with 3-tier fallback
│   └── location.js        ← GeoIP detection
├── vercel.json            ← Routes and config
├── package.json
├── README.md              ← This file
└── project_map.md         ← Technical memory map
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

**Built with passion by the VALO Check Team**
© 2026 - All rights reserved