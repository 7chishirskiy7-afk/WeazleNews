import { getMajesticCatalog } from '../lib/majestic-wiki.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const type = String(req.query?.type || 'vehicles').toLowerCase();
  if (!['vehicles', 'clothing'].includes(type)) {
    return res.status(400).json({ error: 'type must be vehicles or clothing' });
  }

  res.setHeader('Vary', 'Accept-Encoding');

  try {
    const catalog = await getMajesticCatalog(type, { force: req.query?.refresh === '1' });
    res.setHeader('Cache-Control', catalog.partial ? 'no-store' : 'public, s-maxage=21600, stale-while-revalidate=86400');
    return res.status(200).json(catalog);
  } catch (error) {
    console.error('Majestic Wiki catalog error:', error);
    return res.status(502).json({
      error: 'Не удалось загрузить каталог Majestic Wiki.',
      details: String(error?.message || error),
      type
    });
  }
}
