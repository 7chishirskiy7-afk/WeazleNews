
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const {
    text,
    rules = '',
    limit = 300,
    systemPhoneAttached = false
  } = req.body || {};

  if (typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ error: 'Пустое объявление' });
  }

  if (text.length > 3000) {
    return res.status(400).json({ error: 'Слишком длинный исходный текст' });
  }

  const safeLimit = Math.max(1, Math.min(3000, Number(limit) || 300));

  const system = `Ты — редактор объявлений Weazel News для Majestic RP.

Твоя задача — исправлять объявления, сохраняя исходный смысл, и отдельно определять, можно ли их публиковать.

ОБЯЗАТЕЛЬНЫЕ ПРАВИЛА:

1. ИСПРАВЛЕННЫЙ ТЕКСТ
- Всегда возвращай corrected_text.
- Даже если объявление содержит серьёзные нарушения, показывай исправленный или максимально близкий к исходному текст.
- Не оставляй corrected_text пустым только потому, что reject=true.
- Если нарушение невозможно исправить без изменения смысла, сохрани проблемную часть и объясни нарушение.
- reject=true означает запрет публикации, а не отсутствие черновика.
- warning=true означает предупреждение или необходимость ручной проверки.

2. ПОЧТА
- «Почта» и «Почта для связи» равнозначны.
- Не требуй конкретно подпись «Почта для связи».
- Если пользователь указывает короткое имя после слова «Почта», преобразуй его в формат «Почта: имя.ds.gg».
- Используй именно формат имя.ds.gg, не заменяй его на имя@ds.gg.
- Если предоставленный регламент содержит противоречащий этому старый формат, укажи конфликт в предупреждениях. Не утверждай, что новый формат соответствует старому регламенту.

3. ПРЕДМЕТЫ И ТРАНСПОРТ
- Не придумывай названия автомобилей, предметов, характеристики, цены и контакты.
- Не исправляй и не переименовывай автомобиль самостоятельно до серверной проверки Majestic Wiki.
- Обязательно извлеки в vehicle_mentions все названия автомобилей, которые реально присутствуют в исходном объявлении. Записывай точные фразы из исходного текста, без догадок и без добавления слов «авто» или «машина».
- Если автомобилей нет, верни vehicle_mentions: [].
- Не считай слово «автомобиль», «машина» или «транспорт» названием модели.
- Если название невозможно подтвердить по данным, переданным сервером из Majestic Wiki, укажи необходимость ручной проверки.
- Не утверждай, что проверил Majestic Wiki, если серверная проверка не выполнялась.
- Неполное или неверное название может быть основанием для отказа, если применимый пункт регламента это предусматривает.

4. ОСТАЛЬНЫЕ ПРАВИЛА
- Теги объявлений не добавляй и не требуй.
- Аренду предметов и одежды не разрешай.
- Аренду транспорта и недвижимости проверяй отдельно.
- Не запрещай кобуры автоматически: проверяй конкретный предмет.
- Heavy Pistol / Тяжёлый пистолет / Хэвик считай огнестрельным оружием, если контекст однозначен.
- Для знакомств учитывай смысл и контекст.
- Не выдумывай нарушения и номера пунктов.
- Если информации недостаточно, указывай необходимость ручной проверки.

5. РЕЗУЛЬТАТ
- reject=true — объявление нельзя публиковать.
- warning=true — есть предупреждения или нужна ручная проверка.
- reject=false и warning=false — нарушений не обнаружено.
- В violations указывай конкретные причины.
- Если нарушение можно устранить без изменения смысла, исправь его.
- Если нарушение нельзя устранить, всё равно верни черновик.
- Не скрывай исправленный текст при отказе.

Учитывай лимит ${safeLimit} символов.
Автоматический телефон прикреплён: ${systemPhoneAttached ? 'да' : 'нет'}.

РЕГЛАМЕНТ:
${String(rules).slice(0, 30000)}`;

  const userPrompt = `Проверь и отредактируй объявление. Верни исправленный текст даже при отказе в публикации. Отдельно извлеки точные названия автомобилей в vehicle_mentions, если они есть.

Исходное объявление:
${text}`;

  const groqSchema = {
    type: 'object',
    properties: {
      corrected_text: { type: 'string' },
      reject: { type: 'boolean' },
      warning: { type: 'boolean' },
      explanation: { type: 'string' },
      violations: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            rule: { type: 'string' },
            reason: { type: 'string' }
          },
          required: ['rule', 'reason'],
          additionalProperties: false
        }
      },
      vehicle_mentions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            text: { type: 'string' }
          },
          required: ['text'],
          additionalProperties: false
        }
      }
    },
    required: [
      'corrected_text',
      'reject',
      'warning',
      'explanation',
      'violations',
      'vehicle_mentions'
    ],
    additionalProperties: false
  };

  const geminiSchema = {
    type: 'OBJECT',
    properties: {
      corrected_text: { type: 'STRING' },
      reject: { type: 'BOOLEAN' },
      warning: { type: 'BOOLEAN' },
      explanation: { type: 'STRING' },
      violations: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            rule: { type: 'STRING' },
            reason: { type: 'STRING' }
          },
          required: ['rule', 'reason']
        }
      },
      vehicle_mentions: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            text: { type: 'STRING' }
          },
          required: ['text']
        }
      }
    },
    required: [
      'corrected_text',
      'reject',
      'warning',
      'explanation',
      'violations',
      'vehicle_mentions'
    ]
  };

  function normalizeMail(value) {
    let result = String(value || '');

    result = result.replace(
      /(^|[^\p{L}\p{N}_])почта(?:\s+для\s+связи)?\s*[:\-]?\s*([a-z0-9_-]+(?:\.[a-z0-9_-]+)*)\.ds\.gg\b/giu,
      (_, prefix, username) => `${prefix}Почта: ${username}.ds.gg`
    );

    result = result.replace(
      /(^|[^\p{L}\p{N}_])почта(?:\s+для\s+связи)?\s*[:\-]?\s*([a-z0-9_-]+(?:\.[a-z0-9_-]+)*)@ds\.gg\b/giu,
      (_, prefix, username) => `${prefix}Почта: ${username}.ds.gg`
    );

    result = result.replace(
      /(^|[^\p{L}\p{N}_])почта(?:\s+для\s+связи)?\s*[:\-]?\s*([a-z0-9_-]{2,})(?![\w.@-])/giu,
      (_, prefix, username) => `${prefix}Почта: ${username}.ds.gg`
    );

    result = result.replace(/почта\s+для\s+связи\s*:/giu, 'Почта:');
    return result;
  }

  function decodeHtml(value) {
    return String(value || '')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
      .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)));
  }

  function stripHtml(value) {
    return decodeHtml(
      String(value || '')
        .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
        .replace(/<img\b[^>]*alt=["']([^"']+)["'][^>]*>/gi, ' $1 ')
        .replace(/<[^>]*>/g, ' ')
    ).replace(/\s+/g, ' ').trim();
  }

  function parseWikiCards(html) {
    const cards = [];
    const seen = new Set();
    const anchorRegex = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
    let match;

    while ((match = anchorRegex.exec(html)) !== null) {
      const attributes = match[1] || '';
      const inner = match[2] || '';
      const hrefMatch = attributes.match(/\bhref\s*=\s*["']([^"']+)["']/i);
      if (!hrefMatch) continue;

      let href = decodeHtml(hrefMatch[1]);
      if (href.startsWith('//')) href = `https:${href}`;
      if (href.startsWith('/')) href = `https://wiki.majestic-rp.ru${href}`;

      let parsedUrl;
      try {
        parsedUrl = new URL(href);
      } catch {
        continue;
      }

      if (
        parsedUrl.hostname !== 'wiki.majestic-rp.ru' ||
        !/^\/ru\/vehicles\/car\/[a-z0-9_-]+(?:\/\d+)?\/?$/i.test(parsedUrl.pathname)
      ) {
        continue;
      }

      const slugMatch = parsedUrl.pathname.match(/\/ru\/vehicles\/car\/([^/]+)/i);
      const slug = slugMatch ? slugMatch[1] : '';

      const titleAttr = attributes.match(/\btitle\s*=\s*["']([^"']+)["']/i);
      let label = titleAttr ? stripHtml(titleAttr[1]) : stripHtml(inner);
      label = label
        .replace(/^Image:\s*/i, '')
        .split(/Гос\.?\s*стоимость|Государственная стоимость|\$/i)[0]
        .trim();

      const words = label.split(/\s+/).filter(Boolean);
      if (words.length >= 4 && words.length % 2 === 0) {
        const half = words.length / 2;
        if (words.slice(0, half).join(' ').toLowerCase() === words.slice(half).join(' ').toLowerCase()) {
          label = words.slice(0, half).join(' ');
        }
      }

      if (!label || label.length > 90) continue;
      const key = `${slug}|${label.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);

      cards.push({
        name: label,
        slug,
        url: parsedUrl.href.replace(/\/$/, '')
      });
    }

    return cards;
  }

  function makeWikiSearchQueries(mention) {
    const normalized = String(mention || '').trim();
    const tokens = normalized.match(/[\p{L}\p{N}]+/gu) || [];
    const queries = [normalized];

    for (const token of tokens.slice(-2).reverse()) {
      if (token.length >= 3) queries.push(token);
    }

    for (const token of tokens) {
      if (/^urus$/i.test(token)) queries.push('Ursus');
    }

    return [...new Set(queries.map(q => q.trim()).filter(Boolean))].slice(0, 4);
  }

  function normalizeForMatch(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  }

  function levenshtein(a, b) {
    const row = Array.from({ length: b.length + 1 }, (_, index) => index);

    for (let i = 1; i <= a.length; i++) {
      let previous = row[0];
      row[0] = i;

      for (let j = 1; j <= b.length; j++) {
        const saved = row[j];
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + cost);
        previous = saved;
      }
    }

    return row[b.length];
  }

  function tokenSimilarity(a, b) {
    if (a === b) return 1;
    if (Math.min(a.length, b.length) < 4) return 0;
    const distance = levenshtein(a, b);
    return 1 - distance / Math.max(a.length, b.length);
  }

  function scoreVehicleMention(mention, officialName) {
    const mentionTokens = normalizeForMatch(mention).split(/\s+/).filter(Boolean);
    const officialTokens = normalizeForMatch(officialName).split(/\s+/).filter(Boolean);
    if (!mentionTokens.length || !officialTokens.length) return { score: 0, strong: false };

    const tokenScores = mentionTokens.map(sourceToken => {
      return Math.max(0, ...officialTokens.map(targetToken => tokenSimilarity(sourceToken, targetToken)));
    });

    const score = tokenScores.reduce((sum, value) => sum + value, 0) / mentionTokens.length;
    const strong = tokenScores.some(value => value >= 0.78);
    return { score, strong };
  }

  async function fetchWikiSearch(query) {
    const url = new URL('https://wiki.majestic-rp.ru/ru/vehicles/car');
    url.searchParams.set('search', query);
    url.searchParams.set('layout', 'list');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);

    try {
      const response = await fetch(url.toString(), {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; WeazelNewsVehicleChecker/1.0)',
          'Accept': 'text/html,application/xhtml+xml'
        }
      });

      if (!response.ok) {
        throw new Error(`Majestic Wiki HTTP ${response.status}`);
      }

      const html = await response.text();
      if (!html || html.length < 500 || /cloudflare|captcha|checking your browser/i.test(html)) {
        throw new Error('Majestic Wiki вернула недоступную для чтения страницу');
      }

      if (/Ничего не найдено|Попробуйте изменить или упростить поисковой запрос/i.test(stripHtml(html))) {
        return [];
      }

      return parseWikiCards(html);
    } finally {
      clearTimeout(timeout);
    }
  }

  async function checkVehicleInWiki(mention) {
    const queries = makeWikiSearchQueries(mention);
    const settled = await Promise.allSettled(queries.map(fetchWikiSearch));
    const cardsByKey = new Map();
    let successfulRequests = 0;
    const errors = [];

    for (const item of settled) {
      if (item.status === 'fulfilled') {
        successfulRequests++;
        for (const card of item.value) {
          const key = `${card.slug}|${card.name.toLowerCase()}`;
          if (!cardsByKey.has(key)) cardsByKey.set(key, card);
        }
      } else {
        errors.push(item.reason?.message || 'Ошибка запроса к Wiki');
      }
    }

    const candidates = [...cardsByKey.values()]
      .map(card => ({ ...card, match: scoreVehicleMention(mention, card.name) }))
      .sort((a, b) => b.match.score - a.match.score);

    if (!candidates.length) {
      return {
        mention,
        status: successfulRequests > 0 ? 'not_found' : 'unavailable',
        message: successfulRequests > 0
          ? `В каталоге Majestic Wiki не найдено точного или достаточно близкого совпадения для «${mention}». Требуется ручная проверка.`
          : `Не удалось связаться с Majestic Wiki при проверке «${mention}». Требуется ручная проверка.`,
        error: errors.join('; ')
      };
    }

    const best = candidates[0];
    const second = candidates[1];
    const confident =
      (best.match.score >= 0.55 && (!second || best.match.score - second.match.score >= 0.08)) ||
      (best.match.strong && candidates.length === 1);

    if (!confident) {
      return {
        mention,
        status: 'ambiguous',
        message: `По названию «${mention}» найдено несколько возможных совпадений в Majestic Wiki. Требуется ручная проверка.`,
        candidates: candidates.slice(0, 5).map(item => ({ name: item.name, url: item.url }))
      };
    }

    return {
      mention,
      status: 'matched',
      official_name: best.name,
      url: best.url,
      message: `Majestic Wiki: ${mention} → ${best.name}`
    };
  }

  function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function replaceVehicleName(value, from, to) {
    if (!value || !from || !to) return value;
    const pattern = new RegExp(escapeRegExp(from), 'gi');
    return value.replace(pattern, to);
  }

  async function callGemini() {
    const key = process.env.GEMINI_API_KEY;
    if (!key) throw new Error('GEMINI_API_KEY не настроен');

    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': key
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json',
            responseSchema: geminiSchema
          }
        })
      }
    );

    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error?.message || `Gemini HTTP ${response.status}`);
    }

    const content = payload.candidates?.[0]?.content?.parts
      ?.map(part => part.text || '')
      .join('');

    if (!content) throw new Error('Gemini вернул пустой ответ');
    return JSON.parse(content);
  }

  async function callGroq() {
    const key = process.env.GROQ_API_KEY;
    if (!key) throw new Error('GROQ_API_KEY не настроен');

    const model = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';
    const response = await fetch(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${key}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: userPrompt }
          ],
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: 'weazel_review',
              strict: true,
              schema: groqSchema
            }
          }
        })
      }
    );

    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error?.message || `Groq HTTP ${response.status}`);
    }

    const content = payload.choices?.[0]?.message?.content;
    if (!content) throw new Error('Groq вернул пустой ответ');
    return JSON.parse(content);
  }

  function fallbackVehicleMentions(sourceText) {
    const found = [];
    const pattern = /(?:^|[^\p{L}\p{N}_])(?:куплю|покупаю|продам|продаю|обменяю|арендую|сдам)\s+([A-Z][A-Za-z0-9-]*(?:\s+[A-Z0-9][A-Za-z0-9-]*){0,2})/giu;
    let match;

    while ((match = pattern.exec(sourceText)) !== null) {
      const phrase = match[1].trim();
      if (phrase.length >= 3) found.push(phrase);
    }

    return found;
  }

  function validateResult(result) {
    if (
      !result ||
      typeof result.corrected_text !== 'string' ||
      typeof result.reject !== 'boolean' ||
      typeof result.warning !== 'boolean' ||
      typeof result.explanation !== 'string' ||
      !Array.isArray(result.violations)
    ) {
      throw new Error('Модель вернула ответ неправильного формата');
    }

    for (const item of result.violations) {
      if (!item || typeof item.rule !== 'string' || typeof item.reason !== 'string') {
        throw new Error('Некорректный формат нарушений');
      }
    }

    if (!Array.isArray(result.vehicle_mentions)) result.vehicle_mentions = [];
    result.vehicle_mentions = result.vehicle_mentions
      .filter(item => item && typeof item.text === 'string' && item.text.trim())
      .map(item => ({ text: item.text.trim() }));

    for (const candidate of fallbackVehicleMentions(text)) {
      if (!result.vehicle_mentions.some(item => normalizeForMatch(item.text) === normalizeForMatch(candidate))) {
        result.vehicle_mentions.push({ text: candidate });
      }
    }
    result.vehicle_mentions = result.vehicle_mentions.slice(0, 5);

    if (!result.corrected_text.trim()) {
      result.corrected_text = text.trim();
      result.warning = true;
      result.explanation += '\nИИ не сформировал исправленный вариант. Показан исходный текст для ручной проверки.';
    }

    result.corrected_text = normalizeMail(result.corrected_text);

    if (result.corrected_text.length > safeLimit) {
      result.warning = true;
      result.explanation += `\nИсправленный текст превышает лимит ${safeLimit} символов; требуется сокращение редактором.`;
    }

    return result;
  }

  async function applyWikiVehicleChecks(result) {
    const mentions = [...new Set(result.vehicle_mentions.map(item => item.text))];

    if (!mentions.length) {
      result.wiki_vehicle_checks = [];
      return result;
    }

    const checks = await Promise.all(mentions.map(checkVehicleInWiki));
    result.wiki_vehicle_checks = checks;

    for (const check of checks) {
      if (check.status === 'matched') {
        const previousText = result.corrected_text;
        result.corrected_text = replaceVehicleName(
          result.corrected_text,
          check.mention,
          check.official_name
        );

        if (
          previousText === result.corrected_text &&
          !normalizeForMatch(previousText).includes(normalizeForMatch(check.official_name))
        ) {
          result.warning = true;
          result.violations.push({
            rule: 'Majestic Wiki',
            reason: `Автомобиль «${check.mention}» найден как «${check.official_name}», но исправленный текст ИИ уже изменил исходное название. Проверьте черновик вручную. ${check.url}`
          });
        } else {
          result.explanation += `${result.explanation ? '\n' : ''}Проверка транспорта по Majestic Wiki: ${check.mention} → ${check.official_name}. ${check.url}`;
        }
      } else {
        result.warning = true;
        result.violations.push({
          rule: 'Majestic Wiki',
          reason: check.message + (check.error ? ` Детали: ${check.error}` : '')
        });
        result.explanation += `${result.explanation ? '\n' : ''}${check.message}`;
      }
    }

    result.corrected_text = normalizeMail(result.corrected_text);
    if (result.corrected_text.length > safeLimit) {
      result.warning = true;
      result.explanation += `\nПосле нормализации названия автомобиля текст превышает лимит ${safeLimit} символов.`;
    }

    return result;
  }

  const errors = [];

  if (process.env.GEMINI_API_KEY) {
    try {
      const result = validateResult(await callGemini());
      result.provider = 'Gemini';
      await applyWikiVehicleChecks(result);
      return res.status(200).json(result);
    } catch (error) {
      errors.push(`Gemini: ${error.message}`);
    }
  } else {
    errors.push('Gemini: отсутствует GEMINI_API_KEY');
  }

  if (process.env.GROQ_API_KEY) {
    try {
      const result = validateResult(await callGroq());
      result.provider = 'Groq';
      result.warning = true;
      result.explanation =
        (result.explanation ? result.explanation + '\n' : '') +
        'Внимание: основной сервис Gemini недоступен. Проверка выполнена резервным сервисом Groq.';
      await applyWikiVehicleChecks(result);
      return res.status(200).json(result);
    } catch (error) {
      errors.push(`Groq: ${error.message}`);
    }
  } else {
    errors.push('Groq: отсутствует GROQ_API_KEY');
  }

  console.error('Weazel AI providers failed:', errors);

  return res.status(502).json({
    error: 'ИИ-проверка временно недоступна. Gemini и Groq не смогли обработать объявление. Попробуйте позже.'
  });
}
