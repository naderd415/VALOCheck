export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const vercelCountry = normalizeCountryCode(req.headers['x-vercel-ip-country']);
    const vercelRegion = req.headers['x-vercel-ip-country-region'] || '';
    const vercelCity = req.headers['x-vercel-ip-city'] || '';

    if (vercelCountry) {
      return res.status(200).json({
        country: vercelCountry,
        region: vercelRegion,
        city: vercelCity,
        source: 'vercel-header'
      });
    }

    const clientIp = getClientIp(req);
    if (!clientIp || clientIp === 'unknown' || isLocalIp(clientIp)) {
      return res.status(200).json({
        country: 'EG',
        region: '',
        city: '',
        source: 'local-fallback'
      });
    }

    const response = await fetch(`https://ipwho.is/${encodeURIComponent(clientIp)}`);
    const data = await response.json();

    return res.status(200).json({
      country: normalizeCountryCode(data?.country_code) || 'EG',
      region: data?.region || '',
      city: data?.city || '',
      source: 'ipwhois'
    });
  } catch (error) {
    return res.status(200).json({
      country: 'EG',
      region: '',
      city: '',
      source: 'safe-fallback'
    });
  }
}

function normalizeCountryCode(value) {
  return typeof value === 'string' && /^[A-Z]{2}$/i.test(value.trim()) ? value.trim().toUpperCase() : '';
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function isLocalIp(ip) {
  return ip === '127.0.0.1' || ip === '::1' || ip.startsWith('192.168.') || ip.startsWith('10.');
}
