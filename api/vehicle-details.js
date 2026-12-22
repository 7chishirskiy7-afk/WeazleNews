export default async function handler(req, res) {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'Method not allowed' }); }
  let url;
  try { url = new URL(String(req.query?.url || '')); } catch { return res.status(400).json({ error: 'Invalid Wiki URL' }); }
  if (url.protocol !== 'https:' || url.hostname !== 'wiki.majestic-rp.ru' || !/^\\/ru\\/vehicles\\//.test(url.pathname)) {
    return res.status(400).json({ error: 'Недопустимая ссылка Majestic Wiki' });
  }
  url.search = '';
  try {
    const response = await fetch(url.href, {
      redirect: 'follow',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; WeazelNews/1.0)', 'Accept': 'text/html', 'Accept-Language': 'ru-RU,ru;q=1,en;q=0.7', 'Referer': 'https://wiki.majestic-rp.ru/ru/vehicles' },
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) throw new Error('Wiki HTTP ' + response.status);
    const html = await response.text();
    const plain = html.replace(/<script[\\s\\S]*?<\\/script>/gi, ' ').replace(/<style[\\s\\S]*?<\\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/\\s+/g, ' ');
    const readPrevious = (label, pattern) => {
      const at = plain.toLocaleLowerCase('ru-RU').indexOf(label.toLocaleLowerCase('ru-RU'));
      if (at < 0) return null;
      const before = plain.slice(Math.max(0, at - 140), at).trim();
      const matches = [...before.matchAll(pattern)];
      return matches.length ? matches[matches.length - 1][1].trim() : null;
    };
    const toFlag = value => value == null ? null : /^(да|yes|можно)$/i.test(value);
    const transferable = toFlag(readPrevious('Возможность передачи', /\\b(Да|Нет|Yes|No)\\b/gi));
    const sellable = toFlag(readPrevious('Можно продать', /\\b(Да|Нет|Yes|No)\\b/gi));
    const nitro = toFlag(readPrevious('Нитро', /\\b(Да|Нет|Yes|No)\\b/gi));
    const fuel = readPrevious('Тип топлива', /\\b(Diesel|Regular|Plus|Premium|Electro|Electric|Дизель|Бензин|Электро)\\b/gi);
    const trunk = readPrevious('Вместимость багажника', /(\\d+(?:[.,]\\d+)?\\s*(?:кг|т|kg|t))/gi);
    const acceleration = readPrevious('Разгон до 100 км/ч', /(\\d+(?:[.,]\\d+)?\\s*(?:сек|с|sec))/gi);
    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
    return res.status(200).json({ transferable, sellable, nitro, fuel, trunk, acceleration });
  } catch (error) {
    return res.status(502).json({ error: 'Не удалось получить сведения о транспорте из Majestic Wiki.', details: String(error.message || error) });
  }
}
