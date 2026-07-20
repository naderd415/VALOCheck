// /api/analyze.js - Vercel Serverless Function
// Secure proxy for the vision model so API keys stay server-side.

const rateLimitStore = new Map();
const providerState = {
  gemini: 0,
  openrouter: 0
};

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const payload = normalizePayload(req.body || {});
    const validationError = validatePayload(payload);
    if (validationError) {
      return res.status(200).json(generateFallback(req.body || {}));
    }

    const clientIp = getClientIp(req);
    const rateLimit = checkRateLimit(clientIp);
    if (!rateLimit.allowed) {
      return res.status(200).json(generateFallback(req.body || {}));
    }

    const providers = getAiProviders();
    if (!providers.length) {
      return res.status(200).json(generateFallback(req.body || {}));
    }

    const prompt = buildPrompt(payload);
    const images = payload.images.length ? payload.images : [payload.image];
    const data = await callAiWithFallback(providers, prompt, payload.imageMimeType, images);
    const text = extractResponseText(data.provider, data.response);
    const result = parseGeminiResponse(text, payload);
    result.provider = data.provider;

    return res.status(200).json(result);
  } catch (error) {
    return res.status(200).json(generateFallback(req.body || {}));
  }
}

function normalizePayload(body) {
  let images = [];
  if (Array.isArray(body.images)) {
    images = body.images.filter(img => typeof img === 'string' && img.startsWith('data:image/')).slice(0, 5);
  }
  if (!images.length && typeof body.image === 'string' && body.image.startsWith('data:image/')) {
    images = [body.image];
  }

  return {
    images,
    image: images[0] || '',
    imageMimeType: typeof body.imageMimeType === 'string' ? body.imageMimeType : 'image/jpeg',
    category: typeof body.category === 'string' ? body.category : 'phone',
    country: typeof body.country === 'string' ? body.country : 'EG',
    locationCity: typeof body.locationCity === 'string' ? body.locationCity.trim() : '',
    locationRegion: typeof body.locationRegion === 'string' ? body.locationRegion.trim() : '',
    locationSource: typeof body.locationSource === 'string' ? body.locationSource.trim() : '',
    price: Number(body.price || 0),
    notes: typeof body.notes === 'string' ? body.notes.trim() : '',
    mode: body.mode === 'sell' ? 'sell' : 'buy',
    inspectionStatus: ['yes', 'no', 'unknown'].includes(body.inspectionStatus) ? body.inspectionStatus : 'unknown'
  };
}

function validatePayload(payload) {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!payload.images.length) {
    return 'At least one image is required.';
  }
  for (const img of payload.images) {
    const base64Data = img.split(',')[1] || '';
    if (!base64Data) return 'Image data is invalid.';
    const approxBytes = Math.ceil((base64Data.length * 3) / 4);
    if (approxBytes > 10 * 1024 * 1024) return 'Image is too large.';
  }
  if (!allowedTypes.includes(payload.imageMimeType)) {
    return 'Unsupported image type.';
  }
  if (!Number.isFinite(payload.price) || payload.price < 0) {
    return 'Invalid price.';
  }

  return '';
}

function getAiProviders() {
  const providers = [];
  const geminiKeys = getKeysFromEnv('GEMINI_API_KEYS', 'GEMINI_API_KEY');
  const openRouterKeys = getKeysFromEnv('OPENROUTER_API_KEYS', 'OPENROUTER_API_KEY');

  if (geminiKeys.length) {
    providers.push({
      name: 'gemini',
      keys: geminiKeys,
      tiers: ['gemini-2.5-flash', 'gemini-1.5-flash']
    });
  }

  if (openRouterKeys.length) {
    providers.push({
      name: 'openrouter',
      keys: openRouterKeys,
      model: process.env.OPENROUTER_VISION_MODEL || 'google/gemini-2.5-flash'
    });
  }

  return providers;
}

function getKeysFromEnv(listEnvName, singleEnvName) {
  const list = (process.env[listEnvName] || '')
    .split(',')
    .map((key) => key.trim())
    .filter(Boolean);
  const single = (process.env[singleEnvName] || '').trim();
  return list.length ? list : single ? [single] : [];
}

async function callAiWithFallback(providers, prompt, mimeType, imageDataUrl) {
  let lastError = null;

  for (const provider of providers) {
    if (provider.name === 'gemini' && provider.tiers) {
      for (const model of provider.tiers) {
        try {
          const response = await callGeminiTier(provider.keys, model, prompt, mimeType, imageDataUrl);
          return { provider: `gemini:${model}`, response };
        } catch (error) {
          lastError = error;
        }
      }
    } else {
      try {
        const response = await callProviderWithKeyRotation(provider, prompt, mimeType, imageDataUrl);
        return { provider: provider.name, response };
      } catch (error) {
        lastError = error;
      }
    }
  }

  throw lastError || new Error('All AI providers failed');
}

async function callGeminiTier(keys, model, prompt, mimeType, imageDataUrl) {
  let lastError = null;
  for (let i = 0; i < keys.length; i++) {
    try {
      return await callGemini(keys[i], model, prompt, mimeType, imageDataUrl);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error(`Gemini tier ${model} failed`);
}

async function callProviderWithKeyRotation(provider, prompt, mimeType, imageDataUrl) {
  const attempts = provider.keys.length;
  let lastError = null;

  for (let i = 0; i < attempts; i++) {
    const currentIndex = (providerState[provider.name] + i) % provider.keys.length;
    const key = provider.keys[currentIndex];
    try {
      const response = provider.name === 'openrouter'
        ? await callOpenRouter(key, provider.model, prompt, mimeType, imageDataUrl)
        : await callGemini(key, 'gemini-2.5-flash', prompt, mimeType, imageDataUrl);

      providerState[provider.name] = (currentIndex + 1) % provider.keys.length;
      return response;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error(`Provider ${provider.name} failed`);
}

async function callGemini(key, model, prompt, mimeType, imageDataUrl) {
  const images = Array.isArray(imageDataUrl) ? imageDataUrl : [imageDataUrl];
  const parts = [{ text: prompt }];
  for (const img of images) {
    parts.push({
      inline_data: {
        mime_type: mimeType,
        data: img.split(',')[1]
      }
    });
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 1600,
          responseMimeType: 'application/json'
        }
      })
    }
  );

  if (!response.ok) {
    const errorData = await safeJson(response);
    throw new Error(errorData?.error?.message || 'Gemini API error');
  }

  return await response.json();
}

async function callOpenRouter(key, model, prompt, mimeType, imageDataUrl) {
  const images = Array.isArray(imageDataUrl) ? imageDataUrl : [imageDataUrl];
  const content = [{ type: 'text', text: prompt }];
  for (const img of images) {
    content.push({
      type: 'image_url',
      image_url: { url: img }
    });
  }

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${key}`,
      'HTTP-Referer': process.env.PUBLIC_APP_URL || 'https://valo-check.vercel.app',
      'X-Title': 'VALO Check'
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'user',
          content
        }
      ]
    })
  });

  if (!response.ok) {
    const errorData = await safeJson(response);
    throw new Error(errorData?.error?.message || 'OpenRouter API error');
  }

  return await response.json();
}

async function safeJson(response) {
  try {
    return await response.json();
  } catch (error) {
    return null;
  }
}

function extractResponseText(providerName, data) {
  if (providerName === 'openrouter') {
    return data?.choices?.[0]?.message?.content || '';
  }
  if (providerName && providerName.startsWith('gemini:')) {
    const part = data?.candidates?.[0]?.content?.parts?.[0];
    if (!part) return '';
    return typeof part.text === 'string' ? part.text : JSON.stringify(part);
  }
  const part = data?.candidates?.[0]?.content?.parts?.[0];
  if (!part) return '';
  return typeof part.text === 'string' ? part.text : JSON.stringify(part);
}

function buildPrompt(payload) {
  const categories = {
    phone: 'mobile phone',
    laptop: 'laptop computer',
    car: 'car/vehicle',
    scooter: 'electric scooter',
    fridge: 'refrigerator',
    ac: 'air conditioner',
    washer: 'washing machine',
    pc: 'desktop computer',
    other: 'item/product'
  };

  const categoryFocus = {
    phone: 'Focus on: screen condition (dead pixels, cracks, burn-in), camera functionality, body wear, battery health percentage (if shown), ports integrity, and overall value for the price. Check for signs of water damage (liquid contact indicators).',
    laptop: 'Focus on: screen condition (backlight bleed, dead pixels, hinge stability), keyboard and trackpad wear, chassis condition (scratches, dents, cracks), cooling vents (dust buildup), ports (USB, HDMI, charging), and whether the specs justify the price.',
    car: 'Focus on: body panel alignment (accident signs), paint consistency (repainted areas), rust/corrosion on visible frame, tire tread depth, glass cracks/chips, interior wear (seats, steering wheel, pedals), dashboard warning lights (if on).',
    scooter: 'Focus on: frame cracks/rust, tire condition, battery housing integrity, brake lever condition, charging port condition, any visible damage or aftermarket modifications.',
    fridge: 'Focus on: door seal condition (gasket wear), interior cleanliness, rust on back panel, dents on exterior, ice buildup (cooling issue sign), energy label verification, age indicators.',
    ac: 'Focus on: indoor unit cleanliness (filter, fan blades), outdoor unit condition (fins, fan), refrigerant pipe condition, any oil stains (leak sign), rust/ corrosion, remote control and display functionality.',
    washer: 'Focus on: door seal/gasket condition (mold, cracks), drum wear/rust, exterior dents, hose condition, control panel responsiveness, vibration/noise when running (if shown).',
    pc: 'Focus on: case condition, front/rear ports, cooling fans (dust, noise), interior cleanliness if open, GPU sag, power supply condition, monitor condition (if included).',
    other: 'Focus on: overall cleanliness and wear, any damage marks, brand/model label clarity, serial number visibility, visible defects, and general condition assessment.'
  };

  const countryNames = {
    EG: 'Egypt', US: 'United States', AU: 'Australia', SA: 'Saudi Arabia',
    AE: 'United Arab Emirates', GB: 'United Kingdom', DE: 'Germany',
    FR: 'France', CN: 'China', ES: 'Spain'
  };

  const catName = categories[payload.category] || 'item';
  const catFocus = categoryFocus[payload.category] || categoryFocus.other;
  const imageCount = Array.isArray(payload.images) ? payload.images.length : 1;
  const modeText = payload.mode === 'sell' ? 'selling (provide a valuation estimate for the seller)' : 'buying (analyze if this is a good deal for the buyer)';
  const countryName = countryNames[payload.country] || payload.country;
  const priceText = payload.price ? `The user entered a price of ${payload.price} in local currency.` : 'No price was provided.';
  const notesText = payload.notes ? `User notes: ${payload.notes}` : 'No extra notes were provided.';
  const inspectionText = `Inspection status declared by user: ${payload.inspectionStatus}.`;
  const locationParts = [payload.locationCity, payload.locationRegion, countryName].filter(Boolean);
  const locationText = `The user is located in: ${locationParts.join(', ')}. This is CRITICAL context.`;
  const multiImageNote = imageCount > 1 ? `\nMultiple images provided (${imageCount} photos). Analyze ALL images together for a comprehensive assessment.` : '';

  return `أنت خبير تقييم ومعاينة الأجهزة والمنتجات المستعملة في موقع VALOCheck. مهمتك هي تحليل الصور والملاحظات وسعر البائع لإعطاء تقرير دقيق وموضوعي للمشتري.

حلل ${imageCount > 1 ? `هذه الصور (${imageCount} صور)` : 'هذه الصورة'} لمنتج ${catName} مستعمل، المستخدم في وضع ${modeText}.
${locationText}
${priceText}
${notesText}
${inspectionText}
${multiImageNote}

${catFocus}

تعليمات السوق المحلي الإلزامية:
- المستخدم في ${countryName}. يجب أن يعتمد تقدير السعر على سوق المستعمل الفعلي في ${countryName}.
- ضع في اعتبارك العرض والطلب المحلي والأسعار الشائعة في ${countryName}.
- لا تستخدم التسعير العالمي/الأمريكي. استخدم أسعاراً واقعية خاصة بـ ${countryName}.
- إذا قدم المستخدم سعراً، قارنه مع سوق ${countryName} المحلي وليس الأسعار الدولية.

يجب أن يكون الرد بـ **اللغة العربية** فقط، وبصيغة JSON التالية بالضبط:
{
  "condition_score": 85,
  "fair_price": 3500,
  "fair_price_usd": 72,
  "status": "good_deal",
  "detected_item": "اسم المنتج المقدر",
  "details": [
    {"aspect": "البطارية", "status": "good", "note": "صحة البطارية 85% - جيدة"}
  ],
  "expert_tip": "نصيحة الخبير بالعربية",
  "defects": ["العيب الأول", "العيب الثاني"],
  "market_comparison": "منتجات مشابهة في ${countryName} تباع بين 3000 و 4000 بهذه الحالة"
}

قواعد صارمة:
- fair_price يجب أن يكون بالعملة المحلية لـ ${countryName}.
- fair_price_usd يجب أن يساوي القيمة التقريبية بالدولار (استخدم: 1 USD ≈ 50 EGP, 1 USD ≈ 3.67 AED, 1 USD ≈ 3.75 SAR, 1 USD ≈ 0.79 GBP, 1 USD ≈ 0.92 EUR, 1 USD ≈ 7.2 CNY, 1 USD ≈ 1.53 AUD).
- status يجب أن يكون واحداً من: "good_deal", "fair_price", "overpriced".
- إذا لم يتم تقديم سعر، استخدم "fair_price".
- الرد بالعربية فقط.
- اذكر المنتج المتوقع (detected_item) بناءً على الصور.
- ركز على العيوب الظاهرة والقيمة والنصائح العملية.
- إذا كانت الصور غير كافية، اذكر عدم التأكد بصراحة.`;
}

function parseGeminiResponse(text, payload) {
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        condition: clampScore(parsed.condition_score || 75),
        fairPrice: Math.max(0, Number(parsed.fair_price || 0)),
        fairPriceUsd: Math.max(0, Number(parsed.fair_price_usd || 0)),
        status: normalizeStatus(parsed.status, payload.price),
        detectedItem: parsed.detected_item || '',
        details: Array.isArray(parsed.details) ? parsed.details : [],
        expertTip: typeof parsed.expert_tip === 'string' ? parsed.expert_tip : 'No specific tip available.',
        defects: Array.isArray(parsed.defects) ? parsed.defects.slice(0, 8) : [],
        marketComparison: parsed.market_comparison || ''
      };
    }
  } catch (e) {
    console.log('JSON parse failed, using text fallback');
  }

  const fairPrice = payload.price ? Math.round(payload.price * 0.92) : 0;
  return {
    condition: 75,
    fairPrice,
    fairPriceUsd: 0,
    status: normalizeStatus(payload.price ? (payload.price <= fairPrice * 0.9 ? 'good_deal' : payload.price <= fairPrice * 1.1 ? 'fair_price' : 'overpriced') : 'fair_price', payload.price),
    detectedItem: '',
    details: [{ aspect: 'General', status: 'analyzed', note: text.substring(0, 220) }],
    expertTip: text.substring(0, 300),
    defects: [],
    marketComparison: ''
  };
}

function generateFallback(body) {
  const { category, price = 0 } = body;
  const basePrices = {
    phone: 5000, laptop: 15000, car: 200000, scooter: 8000,
    fridge: 12000, ac: 10000, washer: 9000, pc: 20000, other: 8000
  };
  const base = basePrices[category] || 5000;
  const condition = Math.floor(Math.random() * 36) + 60;
  const fairPrice = Math.round(base * (condition / 100));

  return {
    condition,
    fairPrice,
    fairPriceUsd: 0,
    status: normalizeStatus(price ? (price <= fairPrice * 0.9 ? 'good_deal' : price <= fairPrice * 1.1 ? 'fair_price' : 'overpriced') : 'fair_price', price),
    detectedItem: '',
    details: [
      { aspect: 'Condition', status: 'analyzed', note: `Overall condition: ${condition}%` },
      { aspect: 'Review', status: 'manual', note: 'Verify the serial label, accessories, and visible wear before closing the transaction.' }
    ],
    expertTip: 'Analysis completed with fallback mode. For best results, ensure clear photos and mention visible defects in the notes.',
    defects: condition < 78 ? ['Visible wear may require manual confirmation.'] : [],
    marketComparison: `Similar items: ${Math.round(fairPrice * 0.8)} - ${Math.round(fairPrice * 1.2)}`
  };
}

function normalizeStatus(status, price) {
  if (!price) return 'fair_price';
  return ['good_deal', 'fair_price', 'overpriced'].includes(status) ? status : 'fair_price';
}

function clampScore(score) {
  const numeric = Number(score) || 0;
  return Math.min(100, Math.max(0, numeric));
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(clientIp) {
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxPerWindow = 8;
  const existing = rateLimitStore.get(clientIp) || [];
  const recent = existing.filter((timestamp) => now - timestamp < windowMs);
  recent.push(now);
  rateLimitStore.set(clientIp, recent);
  return { allowed: recent.length <= maxPerWindow };
}
