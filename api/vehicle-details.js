export default async function handler(req, res) {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'Method not allowed' }); }
  let url;
  try { url = new URL(String(req.query?.url || '')); } catch { return res.status(400).json({ error: 'Invalid Wiki URL' }); }
  if (url.protocol !== 'https:' || url.hostname !== 'wiki.majestic-rp.ru' || !/^\\/ru\\/vehicles\\//.test(url.pathname)) return res.status(400).json({ error: 'Недопустимая ссылка Majestic Wiki' });
  url.search = '';
  try {
    const response = await fetch(url.href, { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; WeazelNews/1.0)', 'Accept': 'text/html', 'Accept-Language': 'ru-RU,ru;q=1,en;q=0.7', 'Referer': 'https://wiki.majestic-rp.ru/ru/vehicles' }, signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error('Wiki HTTP ' + response.status);
    const html = await response.text();
    const plain = html.replace(/<script[\\s\\S]*?<\\/script>/gi, ' ').replace(/<style[\\s\\S]*?<\\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/\\s+/g, ' ');
    const readFlag = (labels) => {
      for (const label of labels) {
        const at = plain.toLowerCase().indexOf(label.toLowerCase());
        if (at < 0) continue;
        const nearby = plain.slice(at, at + label.length + 70);
        const match = nearby.match(/(?:^|[^а-яё])(Да|Нет|Можно|Нельзя|Есть|Отсутствует)(?=$|[^а-яё])/i);
        if (match) return /^(да|можно|есть)$/i.test(match[1]);
      }
      return null;
    };
    const transferable = readFlag(['Возможность передачи', 'Можно передать', 'Передача']);
    const sellable = readFlag(['Можно продать', 'Возможность продажи', 'Можно купить', 'Продажа']);
    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
    return res.status(200).json({ transferable, sellable, source: url.href });
  } catch (error) { return res.status(502).json({ error: 'Не удалось получить сведения о транспорте из Majestic Wiki.', details: String(error.message || error) }); }
}