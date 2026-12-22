const WIKI_HOST = 'wiki.gta5majestic.com';
const VEHICLE_WIKI_HOST = 'wiki.majestic-rp.ru';
const ALLOWED_WIKI_HOSTS = new Set([WIKI_HOST, VEHICLE_WIKI_HOST]);
const BASE_URLS = {
  vehicles: 'https://wiki.majestic-rp.ru/ru/vehicles?layout=list',
  clothing: 'https://wiki.gta5majestic.com/ru/clothes/male'
};
const CACHE_TTL = 4 * 60 * 60 * 1000;
const memoryCache = new Map();

function decodeHtml(value = '') {
  return String(value)
    .replace(/&amp;/gi, '&').replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'").replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>').replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}

function stripHtml(value = '') {
  return decodeHtml(String(value)
    .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
  ).replace(/\s+/g, ' ').trim();
}

function getAttribute(source, name) {
  const match = String(source || '').match(new RegExp("(?:^|\\s)" + name + "\\s*=\\s*([\"'])(.*?)\\1", "i"));
  return match ? decodeHtml(match[2]) : '';
}

function getImageData(inner) {
  const image = String(inner || '').match(/<img\b([^>]*)>/i);
  if (!image) return { image_url: '', image_alt: '' };
  const attrs = image[1];
  const image_alt = getAttribute(attrs, 'alt');
  const srcset = getAttribute(attrs, 'srcset')
    .split(',')
    .map(candidate => candidate.trim().split(/\s+/)[0])
    .filter(Boolean);
  const candidates = [
    getAttribute(attrs, 'src'),
    getAttribute(attrs, 'data-src'),
    getAttribute(attrs, 'data-lazy-src'),
    getAttribute(attrs, 'data-original'),
    ...srcset
  ].filter(Boolean);
  let image_url = '';
  for (const raw of candidates) {
    try {
      const parsed = new URL(raw, 'https://' + WIKI_HOST);
      if (parsed.protocol === 'https:' && (ALLOWED_WIKI_HOSTS.has(parsed.hostname) || parsed.hostname.endsWith('.majestic-files.net'))) {
        image_url = parsed.href;
        break;
      }
    } catch {}
  }
  return { image_url, image_alt };
}

const REAL_WORLD_VEHICLE_NAMES = {
  mclarenw1: 'McLaren W1',
  mclaren570s: 'McLaren 570S',
  mclarengt: 'McLaren GT',
  mp1: 'McLaren P1',
  speedtail: 'McLaren Speedtail',
  artura: 'McLaren Artura',
  laferrari: 'Ferrari LaFerrari',
  ferrari296: 'Ferrari 296',
  ferrarif80: 'Ferrari F80',
  ferrari812: 'Ferrari 812',
  roma: 'Ferrari Roma',
  bdivo: 'Bugatti Divo',
  chiron19: 'Bugatti Chiron',
  bolide: 'Bugatti Bolide',
  jesko20: 'Koenigsegg Jesko',
  agera: 'Koenigsegg Agera',
  nevera: 'Rimac Nevera',
  valhalla: 'Aston Martin Valhalla',
  '918s': 'Porsche 918 Spyder',
  revuelto: 'Lamborghini Revuelto',
  imola: 'Pagani Imola',
  batur: 'Bentley Batur',
  monza: 'Ferrari Monza SP2'
};

const REAL_WORLD_MAKES = [
  ['mclaren', 'McLaren'], ['ferrari', 'Ferrari'], ['lamborghini', 'Lamborghini'],
  ['bugatti', 'Bugatti'], ['porsche', 'Porsche'], ['koenigsegg', 'Koenigsegg'],
  ['astonmartin', 'Aston Martin'], ['mercedesamg', 'Mercedes-AMG'], ['mercedes', 'Mercedes-Benz'],
  ['bmw', 'BMW'], ['audi', 'Audi'], ['tesla', 'Tesla'], ['rimac', 'Rimac'],
  ['pagani', 'Pagani'], ['bentley', 'Bentley'], ['rollsroyce', 'Rolls-Royce'],
  ['maserati', 'Maserati'], ['ford', 'Ford'], ['chevrolet', 'Chevrolet'],
  ['dodge', 'Dodge'], ['nissan', 'Nissan'], ['toyota', 'Toyota'],
  ['honda', 'Honda'], ['mazda', 'Mazda'], ['subaru', 'Subaru'],
  ['mitsubishi', 'Mitsubishi'], ['lexus', 'Lexus'], ['volkswagen', 'Volkswagen'],
  ['hyundai', 'Hyundai'], ['kia', 'Kia'], ['jaguar', 'Jaguar'],
  ['volvo', 'Volvo'], ['skoda', 'Škoda'], ['renault', 'Renault'],
  ['peugeot', 'Peugeot'], ['fiat', 'Fiat'], ['opel', 'Opel'],
  ['jeep', 'Jeep'], ['landrover', 'Land Rover'], ['alfa', 'Alfa Romeo']
].sort((a, b) => b[0].length - a[0].length);

function getRealWorldVehicleName(uniqueId) {
  const id = String(uniqueId || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!id) return '';
  if (REAL_WORLD_VEHICLE_NAMES[id]) return REAL_WORLD_VEHICLE_NAMES[id];

  const make = REAL_WORLD_MAKES.find(([prefix]) => id.startsWith(prefix));
  if (!make) return '';
  const suffix = id.slice(make[0].length);
  if (!suffix) return '';
  const model = (suffix.match(/\d+[a-z]*|[a-z]+/gi) || [])
    .map(part => /^\d/.test(part) ? part.toUpperCase() : part[0].toUpperCase() + part.slice(1))
    .join(' ');
  return model ? make[1] + ' ' + model : '';
}

function getVehicleImageUrl(uniqueId) {
  const id = String(uniqueId || '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
  return id ? 'https://cdn.majestic-files.net/public/master/static/img/vehicles/' + encodeURIComponent(id) + '.png' : '';
}

function normalizeCatalogImageName(value) {
  return String(value || '').replace(/^Image:\s*/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function cleanCatalogName(value, type) {
  let name = stripHtml(String(value || '').replace(/^Image:\s*/i, ''))
    .replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim();
  const markers = type === 'vehicles'
    ? [/\s+(?:nitro|нитро)(?=$|[^a-zа-яё0-9])/i, /\s+(?:government\s+price|гос\.?\s*стоимость|государственная\s+стоимость|real[- ]world\s+counterpart|источник(?:и)?\s+получения|sources)(?=$|[^a-zа-яё0-9])/i, /\s+\$\s*[\d,.]/i, /\s+(?:halloween|хэллоуин|standard\s+case|стандартный\s+кейс)(?=$|[^a-zа-яё0-9])/i]
    : [/\s+(?:government\s+price|гос\.?\s*стоимость|real[- ]world\s+counterpart|источник(?:и)?\s+получения|sources)(?=$|[^a-zа-яё0-9])/i, /\s+\$\s*[\d,.]/i];
  let cutAt = name.length;
  for (const marker of markers) { const match = marker.exec(name); if (match && match.index < cutAt) cutAt = match.index; }
  return name.slice(0, cutAt).replace(/[\s|,;:–—-]+$/g, '').trim();
}


function getCatalogImageIndex(html) {
  const images = new Map();
  const addImage = (key, url) => {
    const normalized = normalizeCatalogImageName(key);
    if (normalized && url && !images.has(normalized)) images.set(normalized, url);
  };

  // The Wiki puts the picture URL in a separate CDN anchor. Its filename is the vehicle unique ID.
  const anchorRegex = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let anchor;
  while ((anchor = anchorRegex.exec(String(html || ''))) !== null) {
    const attrs = anchor[1] || '';
    const href = getAttribute(attrs, 'href');
    if (!href) continue;
    try {
      const parsed = new URL(href, 'https://' + WIKI_HOST);
      if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.majestic-files.net')) continue;
      const filename = parsed.pathname.split('/').pop() || '';
      const imageId = filename.replace(/\.(?:png|webp|jpe?g)$/i, '');
      addImage(imageId, parsed.href);

      const imageData = getImageData(anchor[2]);
      const label = imageData.image_alt ||
        getAttribute(attrs, 'aria-label') ||
        getAttribute(attrs, 'title') ||
        stripHtml(anchor[2]).replace(/^Image:\s*/i, '');
      addImage(label, parsed.href);
    } catch {}
  }

  // Also index image tags, including lazy-loaded attributes.
  const imageRegex = /<img\b([^>]*)>/gi;
  let match;
  while ((match = imageRegex.exec(String(html || ''))) !== null) {
    const attrs = match[1] || '';
    const { image_url, image_alt } = getImageData('<img ' + attrs + '>');
    addImage(image_alt, image_url);
    for (const attr of ['src', 'data-src', 'data-lazy-src', 'data-original']) {
      const raw = getAttribute(attrs, attr);
      if (!raw) continue;
      try {
        const parsed = new URL(raw, 'https://' + WIKI_HOST);
        if (parsed.protocol === 'https:' && parsed.hostname.endsWith('.majestic-files.net')) {
          const filename = parsed.pathname.split('/').pop() || '';
          addImage(filename.replace(/\.(?:png|webp|jpe?g)$/i, ''), parsed.href);
        }
      } catch {}
    }
  }
  return images;
}

function parseCatalogItems(html, type) {
  const items = new Map();
  // Wiki stores each preview image in its own link, separate from the vehicle-name link.
  const imageIndex = getCatalogImageIndex(html);
  const anchorRegex = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let match;

  while ((match = anchorRegex.exec(String(html || ''))) !== null) {
    const attrs = match[1] || '';
    const inner = match[2] || '';
    const href = getAttribute(attrs, 'href');
    if (!href) continue;

    let url;
    try { url = new URL(href, 'https://' + WIKI_HOST); } catch { continue; }
    if (!ALLOWED_WIKI_HOSTS.has(url.hostname) || url.protocol !== 'https:') continue;

    const parts = url.pathname.split('/').filter(Boolean);
    const { image_url, image_alt } = getImageData(inner);
    const title = getAttribute(attrs, 'title') || getAttribute(attrs, 'aria-label');
    let item = null;

    if (type === 'vehicles') {
      if (!['en','ru'].includes(parts[0]) || parts[1] !== 'vehicles' || parts[2] === 'irl') continue;
      const knownCategories = new Set(['car', 'freight', 'motorcycle', 'bicycle', 'helicopter', 'plane', 'water', 'boat', 'cargo', 'undefined']);
      let unique_id = '';
      let category = 'Транспорт';
      if (knownCategories.has(parts[2])) {
        if (!parts[3] || !/^[a-z0-9_-]+$/i.test(parts[3])) continue;
        unique_id = parts[3];
        category = parts[2] === 'undefined' ? 'car' : parts[2];
      } else {
        if (!parts[2] || !/^[a-z0-9_-]+$/i.test(parts[2])) continue;
        unique_id = parts[2];
      }
      const rawLabel = title || stripHtml(inner) || image_alt;
      const name = cleanCatalogName(rawLabel || image_alt, 'vehicles');
      const nitroText = [image_alt, title, stripHtml(inner)].join(' ');
      const nitro = /\bnitro\b/i.test(nitroText) || /нитро/i.test(nitroText);
      if (!name || name.length > 110 || /^(all|passenger cars|cargo|motorcycles|bicycles|helicopters|planes|water transport)$/i.test(name)) continue;
      item = {
        type: 'vehicle',
        name,
        nitro,
        real_name: getRealWorldVehicleName(unique_id),
        unique_id,
        category,
        url: url.href.split('?')[0],
        image_url: imageIndex.get(normalizeCatalogImageName(unique_id)) || imageIndex.get(normalizeCatalogImageName(name)) || image_url || getVehicleImageUrl(unique_id)
      };
    } else {
      if (!['en','ru'].includes(parts[0]) || parts[1] !== 'clothes' || !['male', 'female'].includes(parts[2])) continue;
      if (!parts[3] || !parts[4] || !/^\d+$/.test(parts[4])) continue;
      const category = parts[3];
      const item_id = parts[4];
      const rawLabel = title || stripHtml(inner) || image_alt;
      const name = cleanCatalogName(rawLabel || image_alt, 'clothing');
      if (!name || name.length > 140) continue;
      item = {
        type: 'clothing',
        name,
        unique_id: item_id,
        item_id,
        gender: parts[2],
        category,
        url: url.href.split('?')[0],
        image_url: imageIndex.get(normalizeCatalogImageName(item_id)) || imageIndex.get(normalizeCatalogImageName(name)) || image_url
      };
    }

    if (!item) continue;
    const key = type === 'vehicles'
      ? item.unique_id
      : item.gender + '|' + item.item_id;
    const existing = items.get(key);
    if (!existing || item.name.length < existing.name.length || (!existing.image_url && item.image_url)) {
      item.image_url = item.image_url || existing?.image_url || '';
      if (type === 'vehicles') item.nitro = item.nitro || existing?.nitro || false;
      items.set(key, item);
    } else {
      if (type === 'vehicles') existing.nitro = existing.nitro || item.nitro || false;
      if (!existing.image_url && item.image_url) existing.image_url = item.image_url;
    }
  }

  return [...items.values()];
}

function getPageMeta(html) {
  const text = stripHtml(html);
  const match = text.match(/Page\s+(\d+)\s+of\s+(\d+)/i) || text.match(/Страница\s+(\d+)\s+из\s+(\d+)/i);
  const totalMatch = text.match(/Found\s*about\s*([\d,\s]+)\s*(?:transportation|clothing)/i) || text.match(/Найдено?\s*(?:около\s*)?([\d\s,]+)\s*(?:транспорт(?:а|ных средств)?|одежд(?:ы|а))/i);
  return {
    currentPage: match ? Number(match[1]) : null,
    pageCount: match ? Number(match[2]) : 1,
    total: totalMatch ? Number(totalMatch[1].replace(/[\s,]/g, '')) : null
  };
}

function getNextPageHref(html, currentUrl) {
  const anchorRegex = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = anchorRegex.exec(String(html || ''))) !== null) {
    const attrs = match[1] || '';
    const label = (getAttribute(attrs, 'aria-label') + ' ' + getAttribute(attrs, 'title') + ' ' + stripHtml(match[2])).toLowerCase();
    if (!/(next|forward|вперед|вперёд|следующ|вперед|›|»)/i.test(label)) continue;
    const href = getAttribute(attrs, 'href');
    if (href) {
      try { return new URL(href, currentUrl).href; } catch {}
    }
  }
  return '';
}

async function fetchHtml(url, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; WeazelNewsCatalog/1.0)',
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'ru-RU,ru;q=1,en;q=0.7',
        'Referer': new URL(url).origin + '/'
      }
    });
    const html = await response.text();
    if (!response.ok) throw new Error('Wiki HTTP ' + response.status + ' (' + url + ')');
    const preview = stripHtml(html).slice(0, 140);
    if (html.length < 800 || /cloudflare|captcha|checking your browser|access denied/i.test(preview)) {
      throw new Error('Wiki returned no usable catalog HTML (' + url + '): ' + preview);
    }
    return html;
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error('Wiki request timed out: ' + url);
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function pageCandidates(baseUrl, pageNumber, nextHref, strategy) {
  if (nextHref && pageNumber === 2) return [nextHref];
  const url = new URL(baseUrl);
  if (strategy) {
    if (strategy === 'page') url.searchParams.set('page', String(pageNumber));
    else if (strategy === 'pageNumber') url.searchParams.set('pageNumber', String(pageNumber));
    else if (strategy === 'pageIndex') url.searchParams.set('pageIndex', String(pageNumber - 1));
    else if (strategy === 'offset') url.searchParams.set('offset', String((pageNumber - 1) * 100));
    else if (strategy === 'skip') url.searchParams.set('skip', String((pageNumber - 1) * 100));
    return [url.href];
  }
  return ['page', 'pageNumber', 'pageIndex', 'offset', 'skip'].map(key => {
    const candidate = new URL(baseUrl);
    candidate.searchParams.set(key, key === 'pageIndex' ? String(pageNumber - 1) :
      key === 'offset' || key === 'skip' ? String((pageNumber - 1) * 100) : String(pageNumber));
    return candidate.href;
  });
}

async function fetchPageNumber(type, pageNumber, baseUrl, nextHref, firstIds, savedStrategy) {
  const strategies = savedStrategy ? [savedStrategy] : ['page', 'pageNumber', 'pageIndex', 'offset', 'skip'];
  const urls = pageCandidates(baseUrl, pageNumber, nextHref, savedStrategy || null);
  const attempts = nextHref && pageNumber === 2
    ? [...new Set([nextHref, ...pageCandidates(baseUrl, pageNumber, '', null)])]
    : urls;
  let lastError = '';

  for (let index = 0; index < attempts.length; index++) {
    const url = attempts[index];
    try {
      const html = await fetchHtml(url);
      const meta = getPageMeta(html);
      const items = parseCatalogItems(html, type);
      const newItems = items.filter(item => !firstIds.has(type === 'vehicles' ? item.unique_id + '|' + item.name.toLowerCase() : item.gender + '|' + item.item_id + '|' + item.name.toLowerCase()));
      const pageLooksRight = meta.currentPage === pageNumber || (meta.currentPage === null && newItems.length > 0);
      if (pageLooksRight && newItems.length > 0) {
        const strategy = savedStrategy || strategies[index] || 'page';
        let detectedStrategy = '';
        try {
          const parsed = new URL(url);
          for (const key of ['page', 'pageNumber', 'pageIndex', 'offset', 'skip']) {
            if (parsed.searchParams.has(key)) { detectedStrategy = key; break; }
          }
        } catch {}
        return { items, strategy: savedStrategy || detectedStrategy || strategies[index] || 'page', pageNumber, url, html };
      }
      lastError = 'Page ' + pageNumber + ' was not returned by ' + url;
    } catch (error) {
      lastError = error.message || String(error);
    }
  }
  throw new Error(lastError || 'Could not load Wiki page ' + pageNumber);
}

async function mapLimit(values, limit, task) {
  const results = new Array(values.length);
  let next = 0;
  async function worker() {
    while (next < values.length) {
      const index = next++;
      try { results[index] = await task(values[index], index); }
      catch (error) { results[index] = { error: error.message || String(error) }; }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, values.length) }, worker));
  return results;
}

export async function getMajesticCatalog(type, options = {}) {
  if (!['vehicles', 'clothing'].includes(type)) throw new Error('Unknown catalog type');
  const force = options.force === true;
  const cached = memoryCache.get(type);
  if (!force && cached && Date.now() - cached.savedAt < CACHE_TTL) return cached.value;

  const baseUrl = BASE_URLS[type];
  const firstHtml = await fetchHtml(baseUrl, 15000);
  const firstItems = parseCatalogItems(firstHtml, type);
  if (!firstItems.length) throw new Error('Could not parse items from Majestic Wiki ' + type + ' catalog');
  const meta = getPageMeta(firstHtml);
  const pageCount = Math.max(1, Math.min(40, meta.pageCount || 1));
  const nextHref = getNextPageHref(firstHtml, baseUrl);
  const ids = new Set(firstItems.map(item => type === 'vehicles' ? item.unique_id + '|' + item.name.toLowerCase() : item.gender + '|' + item.item_id + '|' + item.name.toLowerCase()));

  let strategy = '';
  const pageNumbers = Array.from({ length: Math.max(0, pageCount - 1) }, (_, i) => i + 2);
  const pageResults = [];

  // Probe page 2 first to discover the site's real pagination parameter.
  if (pageNumbers.length) {
    let firstPageResult, firstError;
    for (let attempt = 0; attempt < 3; attempt++) {
      try { firstPageResult = await fetchPageNumber(type, 2, baseUrl, nextHref, ids, ''); break; }
      catch (error) { firstError = error; await new Promise(resolve => setTimeout(resolve, 400 * (attempt + 1))); }
    }
    if (firstPageResult) { pageResults.push(firstPageResult); strategy = firstPageResult.strategy; }
    else pageResults.push({ error: firstError?.message || 'Page 2 failed' });
  }

  const remainingPages = pageNumbers.slice(1);
  // Wiki occasionally rate-limits bursts. Load the remaining pages in smaller batches,
  // retry failures, and never silently accept a half-filled catalog as a successful cache.
  const laterResults = await mapLimit(remainingPages, 4, async pageNumber => {
    let last;
    for (let attempt = 0; attempt < 3; attempt++) {
      try { return await fetchPageNumber(type, pageNumber, baseUrl, '', ids, strategy); }
      catch (error) {
        last = error;
        await new Promise(resolve => setTimeout(resolve, 350 * (attempt + 1)));
      }
    }
    throw last || new Error('Failed page ' + pageNumber);
  });
  pageResults.push(...laterResults);

  const allItems = new Map(firstItems.map(item => [
    type === 'vehicles' ? item.unique_id + '|' + item.name.toLowerCase() : item.gender + '|' + item.item_id + '|' + item.name.toLowerCase(), item
  ]));
  const failedPages = [];
  for (let i = 0; i < pageResults.length; i++) {
    const result = pageResults[i];
    if (!result || result.error) {
      failedPages.push({ page: pageNumbers[i], error: result?.error || 'No response' });
      continue;
    }
    for (const item of result.items) {
      const key = type === 'vehicles' ? item.unique_id + '|' + item.name.toLowerCase() : item.gender + '|' + item.item_id + '|' + item.name.toLowerCase();
      if (!allItems.has(key)) allItems.set(key, item);
    }
  }

  const items = [...allItems.values()];
  const value = {
    type,
    items,
    total: meta.total || items.length,
    loaded: items.length,
    pageCount,
    pagesLoaded: 1 + pageResults.filter(x => x && !x.error).length,
    partial: failedPages.length > 0 || items.length < (meta.total || items.length),
    failedPages,
    source: 'Majestic Wiki RU',
    sourceUrl: baseUrl,
    updatedAt: new Date().toISOString()
  };
  if (!value.partial) memoryCache.set(type, { savedAt: Date.now(), value });
  else memoryCache.delete(type);
  return value;
}

export function searchCatalogItems(items, query, limit = 10) {
  const normalize = value => String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zа-яё0-9]+/gi, ' ').trim();
  const q = normalize(query);
  if (!q) return [];
  const qTokens = q.split(/\s+/).filter(Boolean);
  const scoreText = text => {
    const normalized = normalize(text);
    const tokens = normalized.split(/\s+/).filter(Boolean);
    if (!normalized) return 0;
    if (normalized.includes(q)) return 1;
    const perToken = qTokens.map(token => {
      let best = 0;
      for (const candidate of tokens) {
        const max = Math.max(token.length, candidate.length);
        if (!max) continue;
        if (token === candidate) best = 1;
        else if (token.includes(candidate) || candidate.includes(token)) best = Math.max(best, Math.min(token.length, candidate.length) / max);
        else {
          const row = Array.from({ length: candidate.length + 1 }, (_, i) => i);
          for (let i = 1; i <= token.length; i++) {
            let previous = row[0]; row[0] = i;
            for (let j = 1; j <= candidate.length; j++) {
              const saved = row[j];
              row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (token[i - 1] === candidate[j - 1] ? 0 : 1));
              previous = saved;
            }
          }
          best = Math.max(best, 1 - row[candidate.length] / max);
        }
      }
      return best;
    });
    return perToken.reduce((sum, v) => sum + v, 0) / Math.max(1, perToken.length);
  };
  return items.map(item => ({
    ...item,
    score: Math.max(scoreText(item.name), scoreText(item.unique_id), scoreText(item.category))
  })).filter(item => item.score >= 0.25).sort((a, b) => b.score - a.score).slice(0, limit);
}
