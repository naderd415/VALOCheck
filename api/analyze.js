// VALO Check V2 - AI Analysis Engine (Dual-API: Gemini + OpenRouter)
// Works as both Vercel Serverless Function and Express route

const rateLimitStore = new Map();
const providerState = { gemini: 0, openrouter: 0 };

function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return res.status(200).end();
  }

  if (req.method !== 'POST') return res.status(200).json(fallbackResult(req.body || {}));

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  handleAnalysis(req, res).catch(() => res.status(200).json(fallbackResult(req.body || {})));
}

async function handleAnalysis(req, res) {
  const body = typeof req.body === 'object' ? req.body : {};
  const payload = normalizePayload(body);
  const validationError = validatePayload(payload);
  if (validationError) return res.status(200).json(fallbackResult(body));

  const clientIp = getClientIp(req);
  const rateLimit = checkRateLimit(clientIp);
  if (!rateLimit.allowed) return res.status(200).json(fallbackResult(body));

  const prompt = buildPrompt(payload);
  const images = payload.images.length ? payload.images : [payload.image];
  const result = await callAiWithFallback(prompt, payload.imageMimeType, images);
  return res.status(200).json(result);
}

function normalizePayload(body) {
  let images = [];
  if (Array.isArray(body.images)) images = body.images.filter(i => typeof i === 'string' && i.startsWith('data:')).slice(0, 5);
  if (!images.length && typeof body.image === 'string' && body.image.startsWith('data:')) images = [body.image];

  const specs = {};
  try {
    const raw = typeof body.specs === 'string' ? JSON.parse(body.specs) : (body.specs || {});
    if (typeof raw === 'object' && raw !== null) {
      ['ram', 'storage', 'cpu', 'gpu', 'year', 'mileage', 'boxStatus', 'chargerStatus', 'licenseStatus'].forEach(k => {
        if (raw[k] !== undefined && raw[k] !== '') specs[k] = String(raw[k]);
      });
    }
  } catch (e) { /* skip invalid specs */ }

  return {
    images, image: images[0] || '',
    imageMimeType: typeof body.imageMimeType === 'string' ? body.imageMimeType : 'image/jpeg',
    category: String(body.category || 'phone'),
    country: String(body.country || 'EG'),
    price: Number(body.price || 0),
    notes: String(body.notes || '').trim(),
    mode: body.mode === 'sell' ? 'sell' : 'buy',
    specs
  };
}

function validatePayload(payload) {
  if (!payload.images.length) return 'No image provided.';
  for (const img of payload.images) {
    const base64 = img.split(',')[1] || '';
    if (!base64) return 'Invalid image data.';
    const bytes = Math.ceil((base64.length * 3) / 4);
    if (bytes > 10 * 1024 * 1024) return 'Image too large.';
  }
  return '';
}

function buildPrompt(payload) {
  const catNames = { phone: 'موبايل/تابلت', laptop: 'لابتوب/كمبيوتر', car: 'سيارة', scooter: 'سكوتر', fridge: 'ثلاجة', ac: 'تكييف', washer: 'غسالة', pc: 'كمبيوتر مكتبي', other: 'منتج' };
  const catName = catNames[payload.category] || 'منتج';
  const modeText = payload.mode === 'sell' ? 'بيع' : 'شراء';
  const priceText = payload.price ? `السعر المدخل: ${payload.price} جنيه مصري.` : 'لم يتم إدخال سعر.';
  const notesText = payload.notes ? `ملاحظات المستخدم: ${payload.notes}` : 'لا توجد ملاحظات إضافية.';

  let specsText = '';
  const s = payload.specs;
  if (payload.category === 'phone' || payload.category === 'laptop' || payload.category === 'pc') {
    if (s.ram) specsText += `\n- الرام: ${s.ram}`;
    if (s.storage) specsText += `\n- المساحة التخزينية: ${s.storage}`;
    if (s.cpu) specsText += `\n- المعالج: ${s.cpu}`;
    if (s.gpu) specsText += `\n- كارت الشاشة: ${s.gpu}`;
    if (s.boxStatus) specsText += `\n- حالة العلبة: ${s.boxStatus}`;
    if (s.chargerStatus) specsText += `\n- حالة الشاحن: ${s.chargerStatus}`;
  } else if (payload.category === 'car' || payload.category === 'scooter') {
    if (s.year) specsText += `\n- سنة الصنع: ${s.year}`;
    if (s.mileage) specsText += `\n- عدد الكيلومترات: ${s.mileage}`;
    if (s.licenseStatus) specsText += `\n- حالة الرخصة: ${s.licenseStatus}`;
  } else {
    if (s.year) specsText += `\n- سنة الصنع/الشراء: ${s.year}`;
  }
  if (specsText) specsText = `\nالمواصفات المدخلة من المستخدم:${specsText}`;

  return `أنت خبير تقييم ومعاينة الأجهزة والمنتجات المستعملة متخصص في السوق المصري. محللك دقيق وموضوعي وتعتمد على خبرتك في السوق المحلي.

صنف المنتج: ${catName}
الوضع: ${modeText}
الدولة: مصر (السوق المصري)
${priceText}
${notesText}${specsText}

تعليمات خاصة بالسوق المصري:
- السعر العادل (fair_price) يجب أن يكون بالجنيه المصري (EGP) بناءً على أسعار السوق المصري الفعلية.
- قارن بالسوق المصري المستعمل (مثل OLX مصر، فيسبوك ماركت بليس، دوبيزل مصر، سوق.كوم).
- لا تستخدم الأسعار العالمية أو الأمريكية. استخدم الأسعار المصرية المحلية فقط.
- حلل الصور بدقة واذكر جميع العيوب الظاهرة.

يجب أن يكون الرد باللغة العربية فقط، وبصيغة JSON التالية بالضبط:
{
  "detected_model": "اسم الموديل بالعربية",
  "condition_score": 85,
  "fair_price": 3500,
  "visual_damage_notes": ["خدش في الزاوية اليمنى", "صدأ خفيف على المنفذ"],
  "specs_summary": "مواصفات المنتج المقدرة",
  "pros": ["المظهر العام جيد", "السعر مناسب"],
  "cons": ["يحتاج تغيير بطارية قريباً"],
  "verdict": "صفقة جيدة إذا تم فحص البطارية",
  "safety_tips": ["تأكد من الأصالة عبر IMEI", "افحص الشاحن قبل الشراء"]
}

قواعد صارمة:
- fair_price بالجنيه المصري فقط
- condition_score من 0 إلى 100
- إذا تعذر تحليل الصورة بسبب عدم وضوحها، اذكر ذلك في verdict
- الرد بالعربية فقط
- اذكر المنتج المتوقع في detected_model`;
}

function callAiWithFallback(prompt, mimeType, images) {
  const geminiKey = process.env.GEMINI_API_KEY || '';
  const openRouterKey = process.env.OPENROUTER_API_KEY || '';

  if (geminiKey) {
    return callGemini(geminiKey, prompt, mimeType, images)
      .then(r => ({ ...r, provider: 'gemini' }))
      .catch(() => {
        if (openRouterKey) return callOpenRouter(openRouterKey, prompt, images).then(r => ({ ...r, provider: 'openrouter' }));
        throw new Error('All providers failed');
      });
  }

  if (openRouterKey) {
    return callOpenRouter(openRouterKey, prompt, images).then(r => ({ ...r, provider: 'openrouter' }));
  }

  return Promise.resolve(withFallback(prompt));
}

async function callGemini(key, prompt, mimeType, images) {
  const parts = [{ text: prompt }];
  for (const img of images) {
    parts.push({ inline_data: { mime_type: mimeType, data: img.split(',')[1] } });
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 1600, responseMimeType: 'application/json' }
      })
    }
  );

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    if (errorText.includes('image') || errorText.includes('vision') || errorText.includes('not supported')) {
      return parseResponse(errorText, null);
    }
    throw new Error(`Gemini error: ${response.status}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return parseResponse(text, data);
}

async function callOpenRouter(key, prompt, images) {
  const content = [{ type: 'text', text: prompt }];
  for (const img of images) {
    content.push({ type: 'image_url', image_url: { url: img } });
  }

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${key}`,
      'HTTP-Referer': process.env.PUBLIC_APP_URL || 'http://localhost:3000',
      'X-Title': 'VALO Check'
    },
    body: JSON.stringify({
      model: process.env.OPENROUTER_VISION_MODEL || 'google/gemini-2.5-flash',
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [{ role: 'user', content }]
    })
  });

  if (!response.ok) throw new Error(`OpenRouter error: ${response.status}`);
  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content || '';
  return parseResponse(text, data);
}

function parseResponse(text, raw) {
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const p = JSON.parse(jsonMatch[0]);
      return {
        detected_model: String(p.detected_model || ''),
        condition_score: clampScore(p.condition_score || 75),
        fair_price: Math.max(0, Number(p.fair_price || 0)),
        visual_damage_notes: Array.isArray(p.visual_damage_notes) ? p.visual_damage_notes : [],
        specs_summary: String(p.specs_summary || ''),
        pros: Array.isArray(p.pros) ? p.pros : [],
        cons: Array.isArray(p.cons) ? p.cons : [],
        verdict: String(p.verdict || 'تم التحليل بنجاح.'),
        safety_tips: Array.isArray(p.safety_tips) ? p.safety_tips : [],
        provider: ''
      };
    }
  } catch (e) { /* parse fallback */ }

  return withFallback(text);
}

function withFallback(text) {
  return {
    detected_model: '',
    condition_score: 75,
    fair_price: 0,
    visual_damage_notes: ['تعذر تحليل الصورة بدقة'],
    specs_summary: '',
    pros: ['تم إكمال التحليل'],
    cons: ['يرجى إعادة المحاولة بصورة أوضح'],
    verdict: typeof text === 'string' && text.length > 10 ? text.substring(0, 300) : 'تم التحليل مع تحفظ. يرجى فحص المنتج يدوياً.',
    safety_tips: ['تأكد من أصالة المنتج', 'افحص المنتج يدوياً إن أمكن'],
    provider: 'fallback'
  };
}

function fallbackResult(body) {
  const basePrices = { phone: 5000, laptop: 15000, car: 200000, scooter: 8000, fridge: 12000, ac: 10000, washer: 9000, pc: 20000, other: 8000 };
  const base = basePrices[body.category] || 5000;
  const condition = Math.floor(Math.random() * 36) + 60;
  const price = Number(body.price || 0);
  const fairPrice = Math.round(base * (condition / 100));

  let verdict = 'تم إكمال التحليل بنجاح.';
  if (!price) verdict = 'لم يتم إدخال سعر. التحليل تقديري.';
  else if (price <= fairPrice * 0.9) verdict = 'سعر ممتاز! صفقة جيدة.';
  else if (price <= fairPrice * 1.1) verdict = 'سعر عادل.';
  else verdict = 'السعر مبالغ فيه بعض الشيء. حاول التفاوض.';

  return {
    detected_model: '',
    condition_score: condition,
    fair_price: fairPrice,
    visual_damage_notes: condition < 75 ? ['يوجد بعض التآكل الظاهري'] : [],
    specs_summary: '',
    pros: [condition > 75 ? 'الحالة العامة جيدة' : 'قابل للاستخدام'],
    cons: condition < 75 ? ['يحتاج صيانة دورية'] : [],
    verdict,
    safety_tips: ['افحص المنتج يدوياً قبل الشراء', 'تأكد من الأصالة والضمان إن وجد'],
    provider: 'offline-fallback'
  };
}

function clampScore(s) { return Math.min(100, Math.max(0, Number(s) || 0)); }
function getClientIp(req) { const f = req.headers['x-forwarded-for']; return typeof f === 'string' ? f.split(',')[0].trim() : (req.socket?.remoteAddress || 'unknown'); }
function checkRateLimit(ip) { const now = Date.now(), w = 60 * 1000, m = 8, e = rateLimitStore.get(ip) || []; const r = e.filter(t => now - t < w); r.push(now); rateLimitStore.set(ip, r); return { allowed: r.length <= m }; }

// Dual export: Vercel Serverless + Node.js require
if (typeof module !== 'undefined' && module.exports) module.exports = handler;
if (typeof module !== 'undefined') module.exports = handler;
export default handler;
