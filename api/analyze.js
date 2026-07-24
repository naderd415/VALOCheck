const { GoogleGenerativeAI } = require('@google/generative-ai');

/* ═══════════════════════════════════════════════════════
   Utilities
   ═══════════════════════════════════════════════════════ */

function cleanNumber(val, defaultVal = 0) {
  if (typeof val === 'number' && !isNaN(val)) return val;
  if (!val) return defaultVal;
  const cleaned = String(val).replace(/[^0-9]/g, '');
  return cleaned ? parseInt(cleaned, 10) : defaultVal;
}

function buildFallbackResponse(category, country) {
  const cat = CATEGORY_NAMES[category] || CATEGORY_NAMES.other;
  const cur = CURRENCY_MAP[country] || CURRENCY_MAP.EG;
  const timestamp = new Date().toISOString();
  console.warn(`[${timestamp}] FALLBACK: returning estimated response for ${cat.en} in ${country}`);
  return {
    _fallback: true,
    _message: 'تم استخدام تقييم تقديري — تحقق يدويًا قبل اتخاذ قرار الشراء/البيع.',
    device_title: `${cat.en} (${cat.ar})`,
    overall_condition_score: 70,
    market_min_price: 0,
    fair_price: 0,
    market_max_price: 0,
    currency: cur.symbol,
    defects_analysis: [],
    total_estimated_repair_cost: 0,
    total_recommended_deduction: 0,
    fair_price_after_deductions: 0,
    checked_visually: [],
    unchecked_requires_manual: ['يحتاج فحص يدوي شامل — التحليل التلقائي غير متاح حاليًا'],
    pros: ['—'],
    cons: ['لم يتم التحليل بالذكاء الاصطناعي — يدوياً فقط'],
    verdict: '⚠️ فحص يدوي مطلوب — لا يمكن الاعتماد على التحليل التلقائي الآن',
    actionable_advice: 'أعد المحاولة بعد قليل أو قم بفحص يدوي للجهاز. التحليل الذكي غير متاح حاليًا.'
  };
}

/* ═══════════════════════════════════════════════════════
   Multi-Key Rotation
   ═══════════════════════════════════════════════════════ */

function getGeminiKeys() {
  const raw = process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY || '';
  return raw.split(',').map(k => k.trim()).filter(Boolean);
}

let keyIndex = 0;
const failedKeys = new Set();

function nextKey() {
  const keys = getGeminiKeys();
  if (!keys.length) return null;
  let attempts = 0;
  while (attempts < keys.length) {
    const key = keys[keyIndex % keys.length];
    keyIndex++;
    if (!failedKeys.has(key)) return key;
    attempts++;
  }
  failedKeys.clear();
  const key = keys[keyIndex % keys.length];
  keyIndex++;
  return key;
}

function markKeyFailed(key) {
  failedKeys.add(key);
  const keys = getGeminiKeys();
  if (failedKeys.size >= keys.length) failedKeys.clear();
}

/* ═══════════════════════════════════════════════════════
   Error Classification
   ═══════════════════════════════════════════════════════ */

function isQuotaError(err) {
  const msg = String(err?.message || err || '').toLowerCase();
  const code = err?.status || err?.code || 0;
  return code === 429 || code === 403
    || msg.includes('quota')
    || msg.includes('429')
    || msg.includes('resource exhausted')
    || msg.includes('rate limit')
    || msg.includes('too many requests');
}

function isRetryableError(err) {
  return isQuotaError(err);
}

/* ═══════════════════════════════════════════════════════
   OpenRouter Fallback (final resort)
   ═══════════════════════════════════════════════════════ */

async function callOpenRouter(base64Data, mimeType, prompt) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error('OPENROUTER_API_KEY not set');

  const models = ['google/gemini-2.0-flash-001', 'openai/gpt-4o-mini'];
  let lastError;

  for (const model of models) {
    try {
      const body = {
        model,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64Data}` } }
            ]
          }
        ],
        temperature: 0.3,
        max_tokens: 2048
      };

      const resp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
          'HTTP-Referer': 'https://valo-check.vercel.app',
          'X-Title': 'VALO Check'
        },
        body: JSON.stringify(body)
      });

      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        throw new Error(`OpenRouter ${model} ${resp.status}: ${errText.slice(0, 200)}`);
      }

      const data = await resp.json();
      const text = data?.choices?.[0]?.message?.content || '';
      if (!text) throw new Error('Empty OpenRouter response');
      console.log(`✓ OpenRouter ${model} OK`);
      return text;
    } catch (err) {
      console.warn(`OpenRouter ${model} failed:`, err.message);
      lastError = err;
    }
  }
  throw lastError || new Error('All OpenRouter models failed');
}

/* ═══════════════════════════════════════════════════════
   Gemini Call — Key + Model Fallback Chain
   ═══════════════════════════════════════════════════════ */

const GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];

async function callGemini(base64Data, mimeType, prompt) {
  const keys = getGeminiKeys();
  const maxKeyAttempts = Math.min(keys.length * GEMINI_MODELS.length, 12);
  let lastError;

  for (let attempt = 0; attempt < maxKeyAttempts; attempt++) {
    const apiKey = nextKey();
    if (!apiKey) break;

    const mi = attempt % GEMINI_MODELS.length;
    const modelName = GEMINI_MODELS[mi];
    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent([
        prompt,
        { inlineData: { data: base64Data, mimeType } }
      ]);
      const response = await result.response;
      const text = response.text();
      if (!text || !text.trim()) throw new Error('Empty response');
      console.log(`✓ Gemini ${modelName} OK (key ...${apiKey.slice(-4)}, attempt ${attempt + 1})`);
      return text;
    } catch (err) {
      console.warn(`✗ Gemini ${modelName} key ...${apiKey.slice(-4)} attempt ${attempt + 1}:`, err.message);
      lastError = err;
      if (isRetryableError(err)) {
        markKeyFailed(apiKey);
      }
    }
  }

  if (process.env.OPENROUTER_API_KEY) {
    console.log('Gemini exhausted — falling back to OpenRouter...');
    try {
      return await callOpenRouter(base64Data, mimeType, prompt);
    } catch (orErr) {
      console.error('OpenRouter also failed:', orErr.message);
      lastError = orErr;
    }
  }

  throw lastError || new Error('All providers failed');
}

/* ═══════════════════════════════════════════════════════
   Category & Currency Maps
   ═══════════════════════════════════════════════════════ */

const CATEGORY_NAMES = {
  phone:   { ar: 'هاتف محمول',    en: 'Smartphone' },
  laptop:  { ar: 'لابتوب',        en: 'Laptop' },
  pc:      { ar: 'كمبيوتر مكتبي', en: 'Desktop PC' },
  car:     { ar: 'سيارة',         en: 'Car' },
  scooter: { ar: 'سكوتر / دراجة نارية', en: 'Scooter / Motorcycle' },
  fridge:  { ar: 'ثلاجة',         en: 'Refrigerator' },
  ac:      { ar: 'تكييف / جهاز تكييف', en: 'Air Conditioner' },
  washer:  { ar: 'غسالة',         en: 'Washing Machine' },
  other:   { ar: 'منتج عام',      en: 'General Product' }
};

const CURRENCY_MAP = {
  EG: { symbol: 'ج.م', name: 'جنيه مصري',   nameEn: 'Egyptian Pound' },
  SA: { symbol: 'ر.س', name: 'ريال سعودي',   nameEn: 'Saudi Riyal' },
  AE: { symbol: 'د.إ', name: 'درهم إماراتي', nameEn: 'UAE Dirham' },
  GB: { symbol: '£',    name: 'جنيه إسترليني', nameEn: 'British Pound' },
  DE: { symbol: '€',    name: 'يورو',          nameEn: 'Euro' },
  FR: { symbol: '€',    name: 'يورو',          nameEn: 'Euro' },
  ES: { symbol: '€',    name: 'يورو',          nameEn: 'Euro' },
  CN: { symbol: '¥',    name: 'يوان صيني',    nameEn: 'Chinese Yuan' },
  TR: { symbol: '₺',    name: 'ليرة تركية',   nameEn: 'Turkish Lira' },
  IN: { symbol: '₹',    name: 'روبية هندية',  nameEn: 'Indian Rupee' }
};

/* ═══════════════════════════════════════════════════════
   Prompt Builder
   ═══════════════════════════════════════════════════════ */

function buildPrompt({ category, country, specs, notes, price, mode, inspectionStatus }) {
  const cat = CATEGORY_NAMES[category] || CATEGORY_NAMES.other;
  const cur = CURRENCY_MAP[country] || CURRENCY_MAP.EG;

  const specsBlock = specs && Object.keys(specs).length
    ? `\nالمواصفات المدخلة يدويًا:\n${Object.entries(specs).map(([k, v]) => `  - ${k}: ${v}`).join('\n')}`
    : '';

  const intentLine = mode === 'sell'
    ? 'المستخدم بائع — قيّم المنتج من منظور البائع ورشّح سعر البيع المناسب مع توضيح أين يمكن للبائع تحسين العرض.'
    : 'المستخدم مشتري — قيّم المنتج من منظور المشتري، احذّر من أي عيوب مخفية، وأشر إلى ما يجب فحصه يدويًا قبل الشراء.';

  const priceLine = price > 0 ? `\nالسعر المعروض من البائع: ${price} ${cur.symbol}` : '';
  const notesLine = notes ? `\nملاحظات إضافية من المستخدم:\n${notes}` : '';
  const inspectionLine = inspectionStatus && inspectionStatus !== 'unknown'
    ? `\nحالة الفحص: ${inspectionStatus}`
    : '';

  return `أنت خبير فني وتثمين محترف متخصص في فحص وتقييم المنتجات المستعملة في الأسواق العربية والعالمية.
الآن تُحلل صورة: **${cat.ar} (${cat.en})**
الدولة: ${country || 'EG'} — العملة: ${cur.name} (${cur.symbol})
${intentLine}
${priceLine}
${specsBlock}
${notesLine}
${inspectionLine}

═══════════════════════════════════════════════════════════
═══ تعليمات التحليل ═══
═══════════════════════════════════════════════════════════
1. قيّم **ما هو ظاهر فقط بالعين المجردة** في الصورة فقط — لا تختلق معلومات.
2. إذا كانت الصورة لا تُظهر جزءًا (شاشة مطفية، بطارية، محرك)، وضعه في unchecked_requires_manual.
3. كل عيب يجب أن يكون كائنًا في defects_analysis يحتوي: defect_name, severity, estimated_repair_cost, recommended_price_deduction, details.
4. severity يجب أن تكون واحدة من: "بسيط" / "متوسط" / "عالي" / "جسيم".
5. احسب estimated_repair_cost بناءً على أسعار الإصلاح الحقيقية في سوق ${country || 'EG'} المستعمل.
6. recommended_price_deduction = تكلفة الإصلاح + 20-40% هامش أمان.
7. total_estimated_repair_cost = مجموع كل estimated_repair_cost.
8. total_recommended_deduction = مجموع كل recommended_price_deduction.
9. fair_price_after_deductions = fair_price − total_recommended_deduction.
10. لا تُخرج أي نص خارج JSON — فقط JSON فقط.

═══════════════════════════════════════════════════════════
═══ تنسيق الأرقام — حاسم جداً ═══
═══════════════════════════════════════════════════════════
⚠️  ALL numeric fields MUST be pure integers — NO text, NO currency symbols, NO units.
⚠️  مثال خاطئ: "5000 ج.م" أو "5,000" أو "5000 EGP"  ← ❌ مرفوض
⚠️  مثال صحيح: 5000  ← ✅ مقبول
- overall_condition_score: رقم صحيح فقط (مثال: 85)
- market_min_price: رقم صحيح فقط (مثال: 4000)
- fair_price: رقم صحيح فقط (مثال: 5000)
- market_max_price: رقم صحيح فقط (مثال: 6000)
- estimated_repair_cost: رقم صحيح فقط (مثال: 400)
- recommended_price_deduction: رقم صحيح فقط (مثال: 600)
- total_estimated_repair_cost: رقم صحيح فقط
- total_recommended_deduction: رقم صحيح فقط
- fair_price_after_deductions: رقم صحيح فقط
- currency: حرف/رمز العملة فقط (مثال: "ج.م") — لا أرقام معها

═══════════════════════════════════════════════════════════
═══ هيكل JSON المطلوب بالضبط ═══
═══════════════════════════════════════════════════════════

{
  "device_title": "اسم ورقم موديل الجهاز بدقة (مثال: Samsung Galaxy S24 Ultra 256GB)",
  "overall_condition_score": 85,
  "market_min_price": 4000,
  "fair_price": 5000,
  "market_max_price": 6000,
  "currency": "${cur.symbol}",
  "defects_analysis": [
    {
      "defect_name": "شرخ في الزجاج الخارجي للشاشة",
      "severity": "متوسط",
      "estimated_repair_cost": 400,
      "recommended_price_deduction": 600,
      "details": "يحتاج تغيير باغة أو شاشة كاملة حسب الفحص اليدوي"
    }
  ],
  "total_estimated_repair_cost": 400,
  "total_recommended_deduction": 600,
  "fair_price_after_deductions": 4400,
  "checked_visually": [
    "الشاشة تعمل ولا يوجد بقع سوداء",
    "ظهر الجهاز بحالة جيدة بدون خدوش عميقة"
  ],
  "unchecked_requires_manual": [
    "فحص صحة البطارية من الإعدادات",
    "اختبار البصمة / السماعات / الواي فاي"
  ],
  "pros": ["سعر المعروض عادل مقارنة بالسوق", "الحالة العامة ممتازة"],
  "cons": ["توجد تكلفة إصلاح متوقعة للباغة"],
  "verdict": "صفقة جيدة بشرط خصم تكلفة الإصلاح من البائع",
  "actionable_advice": "اطلب من البائع خصم 600 ج.م من السعر المعروض نظير تكلفة تغيير الباغة والمجهود."
}

═══ مثال على التقييم ═══
إذا كان ${cat.ar} بحالة 85/100 في ${country || 'EG'}:
- market_min_price = 4000
- fair_price = 5000
- market_max_price = 6000
- إذا يوجد عيب واحد بتكلفة 400，则 fair_price_after_deductions = 4400`;
}

/* ═══════════════════════════════════════════════════════
   Data Sanitization — clean + coerce all numeric fields
   ═══════════════════════════════════════════════════════ */

function sanitizeResult(parsed, country) {
  const cur = CURRENCY_MAP[country] || CURRENCY_MAP.EG;

  if (parsed.pricing && !parsed.market_min_price) {
    parsed.market_min_price = parsed.pricing.market_min_price;
    parsed.market_max_price = parsed.pricing.market_max_price;
    parsed.fair_price = parsed.pricing.fair_price;
    parsed.currency = parsed.pricing.currency;
  }

  if (parsed.detected_model && !parsed.device_title) parsed.device_title = parsed.detected_model;
  if (parsed.condition_score && !parsed.overall_condition_score) parsed.overall_condition_score = parsed.condition_score;

  parsed.overall_condition_score = cleanNumber(parsed.overall_condition_score, 70);
  parsed.fair_price = cleanNumber(parsed.fair_price, 2500);
  parsed.market_min_price = cleanNumber(parsed.market_min_price, Math.round(parsed.fair_price * 0.85));
  parsed.market_max_price = cleanNumber(parsed.market_max_price, Math.round(parsed.fair_price * 1.15));

  if (!Array.isArray(parsed.defects_analysis)) parsed.defects_analysis = [];

  parsed.defects_analysis = parsed.defects_analysis.map(d => ({
    defect_name: String(d?.defect_name || '—').trim(),
    severity: String(d?.severity || 'متوسط').trim(),
    estimated_repair_cost: cleanNumber(d?.estimated_repair_cost, 0),
    recommended_price_deduction: cleanNumber(d?.recommended_price_deduction, 0),
    details: String(d?.details || '—').trim()
  }));

  parsed.total_estimated_repair_cost = cleanNumber(
    parsed.total_estimated_repair_cost,
    parsed.defects_analysis.reduce((s, d) => s + d.estimated_repair_cost, 0)
  );
  parsed.total_recommended_deduction = cleanNumber(
    parsed.total_recommended_deduction,
    parsed.defects_analysis.reduce((s, d) => s + d.recommended_price_deduction, 0)
  );
  parsed.fair_price_after_deductions = cleanNumber(
    parsed.fair_price_after_deductions,
    parsed.fair_price - parsed.total_recommended_deduction
  );

  if (!parsed.currency || typeof parsed.currency !== 'string' || /\d/.test(parsed.currency)) {
    parsed.currency = cur.symbol;
  }

  if (!Array.isArray(parsed.checked_visually)) parsed.checked_visually = [];
  if (!Array.isArray(parsed.unchecked_requires_manual)) parsed.unchecked_requires_manual = [];
  if (!Array.isArray(parsed.pros)) parsed.pros = [];
  if (!Array.isArray(parsed.cons)) parsed.cons = [];
  if (!parsed.verdict) parsed.verdict = '—';
  if (!parsed.actionable_advice) parsed.actionable_advice = '—';

  return parsed;
}

/* ═══════════════════════════════════════════════════════
   Main Handler
   ═══════════════════════════════════════════════════════ */

async function analyzeHandler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: true, message: 'Method Not Allowed' });
  }

  const { image, category, notes, specs, price, country, mode, inspectionStatus } = req.body || {};

  if (!image) {
    return res.status(400).json({ error: true, message: 'الصورة مطلوبة للتحليل' });
  }

  if (!getGeminiKeys().length && !process.env.OPENROUTER_API_KEY) {
    return res.status(500).json({ error: true, message: 'لا توجد مفاتيح API معرفة — أضف GEMINI_API_KEY أو OPENROUTER_API_KEY في .env' });
  }

  const base64Data = image.includes(',') ? image.split(',')[1] : image;
  const mimeMatch = image.match(/^data:(image\/\w+);base64,/);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

  const prompt = buildPrompt({ category, country, specs, notes, price, mode, inspectionStatus });

  console.log(`[${new Date().toISOString()}] analyze: cat=${category} country=${country} mode=${mode} keys=${getGeminiKeys().length}`);

  try {
    const text = await callGemini(base64Data, mimeType, prompt);

    console.log('=== AI Raw Response ===');
    console.log(text);

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('لم يتم استخراج JSON صحيح من الذكاء الاصطناعي');
    }

    let parsed = JSON.parse(jsonMatch[0]);
    parsed = sanitizeResult(parsed, country);

    return res.status(200).json(parsed);

  } catch (error) {
    console.error(`[${new Date().toISOString()}] analyze error — returning fallback:`, error.message);
    const fallback = buildFallbackResponse(category, country);
    return res.status(200).json(fallback);
  }
}

module.exports = analyzeHandler;
module.exports.analyzeHandler = analyzeHandler;
module.exports.handler = analyzeHandler;
module.exports.default = analyzeHandler;
