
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

Твоя задача — исправлять объявления, сохраняя исходный смысл, и определять возможность публикации.

ОБЯЗАТЕЛЬНЫЕ ПРАВИЛА:

1. ИСПРАВЛЕННЫЙ ТЕКСТ
- Всегда возвращай corrected_text.
- Даже при reject=true показывай исправленный текст.
- Не оставляй corrected_text пустым из-за нарушения.
- Не меняй смысл объявления.
- reject=true означает запрет публикации.
- warning=true означает предупреждение или ручную проверку.

2. ПОЧТА
- «Почта» и «Почта для связи» равнозначны.
- Не требуй строго подпись «Почта для связи».
- Короткое имя после слова «Почта» преобразуй в «Почта: имя.ds.gg».
- Используй формат имя.ds.gg, не имя@ds.gg.
- Не добавляй домен повторно.
- НИКОГДА не придумывай, не генерируй и не подставляй почту или телефон.
- Если в исходном объявлении нет контакта, оставь его отсутствие как есть и укажи пункт 1.4 в нарушениях. Не используй примеры, имя игрока или случайный адрес.
- Если контакт уже указан, сохрани его ровно один раз.
- Если регламент противоречит этому формату, сообщи о конфликте.
- Никогда не добавляй почту или телефон из примеров регламента, системных подсказок или догадок.
- Оценивай бюджет и контакты по итоговому corrected_text. Не оставляй нарушение 1.8 или 1.4, если итоговый текст уже соответствует правилу.

3. ПРЕДМЕТЫ И ТРАНСПОРТ
- Не придумывай названия автомобилей, предметов, цены и характеристики.
- Не переименовывай автомобили самостоятельно.
- В vehicle_mentions указывай точные названия автомобилей из исходного текста.
- Не добавляй в vehicle_mentions слова «авто», «машина», «транспорт».
- Если автомобилей нет, верни пустой массив.
- Окончательное название автомобиля определяется серверной проверкой Majestic Wiki.
- Если Wiki недоступна или совпадение неоднозначно, укажи ручную проверку.
- Не утверждай, что Wiki проверена, если проверка не состоялась.

4. ОСТАЛЬНЫЕ ПРАВИЛА
- Теги объявлений не добавляй и не требуй.
- Аренду предметов и одежды не разрешай.
- Аренду транспорта и недвижимости проверяй отдельно.
- Не запрещай кобуры автоматически.
- Heavy Pistol / Тяжёлый пистолет / Хэвик считай огнестрельным оружием, если контекст однозначен.
- Для знакомств учитывай смысл и контекст.
- Не выдумывай нарушения и номера пунктов.
- Если информации недостаточно, укажи необходимость ручной проверки.

5. РЕЗУЛЬТАТ
- reject=true — публикация запрещена.
- warning=true — есть предупреждения или требуется ручная проверка.
- reject=false и warning=false — нарушений не обнаружено.
- В violations указывай конкретные причины.
- При любом результате возвращай черновик.

Учитывай лимит ${safeLimit} символов.
Автоматический телефон прикреплён: ${systemPhoneAttached ? 'да' : 'нет'}.

РЕГЛАМЕНТ:
${String(rules).slice(0, 11000)}`;

  const userPrompt = `Проверь и отредактируй объявление.
Верни только один корректный JSON-объект с ключами corrected_text, reject, warning, explanation, violations и vehicle_mentions.
corrected_text — готовый отредактированный текст строкой.
reject и warning — логические true/false.
explanation — строка с кратким объяснением.
violations — массив объектов с полями rule и reason.
vehicle_mentions — массив объектов с полем text.
Не добавляй Markdown или текст вне JSON.
Верни исправленный текст даже при отказе.
Извлеки точные названия автомобилей в vehicle_mentions.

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

  function sourceMailUsername(sourceText) {
    const source = String(sourceText || '');
    const labeled = source.match(/(?:^|[^\p{L}\p{N}_])почта(?:\s+для\s+связи)?\s*[:：-]?\s*([a-z0-9][a-z0-9._-]*?)(?:@ds\.gg|\.ds\.gg)?(?=$|[\s,.;!?])/iu);
    if (labeled) return labeled[1].replace(/[._-]+$/g, '');
    const explicit = source.match(/\b([a-z0-9][a-z0-9._-]*)(?:@ds\.gg|\.ds\.gg)\b/i);
    return explicit ? explicit[1].replace(/[._-]+$/g, '') : '';
  }

  function enforceSourceMail(correctedText, sourceText) {
    let output = String(correctedText || '');
    const username = sourceMailUsername(sourceText);
    output = output
      .replace(/почта(?:\s+для\s+связи)?\s*[:：-]?\s*[a-z0-9][a-z0-9._-]*(?:@ds\.gg|\.ds\.gg)?/giu, '')
      .replace(/\b[a-z0-9][a-z0-9._-]*(?:@ds\.gg|\.ds\.gg)\b/giu, '')
      .replace(/\s+([,.!?])/g, '$1')
      .replace(/\s{2,}/g, ' ')
      .replace(/[.\s]+$/g, '')
      .trim();
    if (username) output = (output ? output + '. ' : '') + 'Почта: ' + username + '.ds.gg.';
    return output;
  }

  function normalizeAdText(value) {
    let output = String(value || '').replace(/\s+/g, ' ').trim();
    output = output.replace(/(^|[^\p{L}\p{N}_])бюджет\s*[:：-]?\s*свобод(?:ный)?(?=$|[^\p{L}])/giu, (_, prefix) => `${prefix}Бюджет: свободный`);
    output = output.replace(/(^|[^\p{L}\p{N}_])цена\s*[:：-]?\s*договорная(?=$|[^\p{L}])/giu, (_, prefix) => `${prefix}Цена: договорная`);
    output = output.replace(/\s+([,.!?;:])/g, '$1').replace(/([.!?])(?=[^\s])/g, '$1 ').replace(/\s{2,}/g, ' ').trim();
    output = output.replace(/^([а-яё])/i, letter => letter.toLocaleUpperCase('ru-RU'));
    if (output && !/[.!?]$/.test(output)) output += '.';
    return output;
  }

  function reconcileFinalViolations(result, sourceText) {
    const corrected = String(result.corrected_text || '');
    const goodBudget = /\bбюджет\s*:\s*(?:свободный|\d[\d.]*\$?)/i.test(corrected);
    const username = sourceMailUsername(sourceText);
    const goodMail = !!username && corrected.toLowerCase().includes((username + '.ds.gg').toLowerCase());
    const before = result.violations.length;
    result.violations = result.violations.filter(item => {
      const rule = String(item.rule || '').trim();
      if (/^1[.]8(?:\b|\s|\/)/.test(rule) && goodBudget) return false;
      if (/^1[.]4(?:\b|\s|\/)/.test(rule) && goodMail) return false;
      return true;
    });
    if (before !== result.violations.length) {
      result.warning = result.violations.length > 0;
      if (!result.violations.length) result.reject = false;
    }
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
      .replace(/&#x([0-9a-f]+);/gi, (_, code) =>
        String.fromCodePoint(parseInt(code, 16))
      );
  }

  function stripHtml(value) {
    return decodeHtml(
      String(value || '')
        .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
        .replace(/<img\b[^>]*alt=["']([^"']+)["'][^>]*>/gi, ' $1 ')
        .replace(/<[^>]*>/g, ' ')
    ).replace(/\s+/g, ' ').trim();
  }

  function normalizeForMatch(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  }

  function levenshtein(a, b) {
    const row = Array.from({ length: b.length + 1 }, (_, i) => i);

    for (let i = 1; i <= a.length; i++) {
      let previous = row[0];
      row[0] = i;

      for (let j = 1; j <= b.length; j++) {
        const saved = row[j];
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;

        row[j] = Math.min(
          row[j] + 1,
          row[j - 1] + 1,
          previous + cost
        );

        previous = saved;
      }
    }

    return row[b.length];
  }

  function similarity(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;

    return 1 - levenshtein(a, b) / Math.max(a.length, b.length);
  }

  // Извлечение названий непосредственно из исходного объявления.
  // Работает независимо от ответа ИИ.
  function fallbackVehicleMentions(sourceText) {
    const found = [];

    const pattern =
      /(?:^|[^\p{L}\p{N}_])(?:куплю|покупаю|продам|продаю|обменяю|арендую|сдам)\s+([a-zа-яё0-9][a-zа-яё0-9-]*(?:\s+[a-zа-яё0-9][a-zа-яё0-9-]*){0,2})/giu;

    const stopWords = new Set([
      'бюджет',
      'почта',
      'цена',
      'торг',
      'срочно',
      'недорого',
      'дорого',
      'куплю',
      'продам'
    ]);

    let match;

    while ((match = pattern.exec(sourceText)) !== null) {
      const words = match[1].trim().split(/\s+/);

      while (
        words.length &&
        stopWords.has(words[words.length - 1].toLowerCase())
      ) {
        words.pop();
      }

      const phrase = words.join(' ').trim();

      // Не считаем обычные русские слова названием автомобиля.
      if (
        phrase.length >= 2 &&
        (/[a-z]/i.test(phrase) || /\d/.test(phrase))
      ) {
        found.push(phrase);
      }
    }

    return [...new Set(found)];
  }

  // Читаем официальный каталог. Диагностика содержит HTTP-код, конечный URL и размер ответа.
  async function fetchWikiPage(url) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'ru-RU,ru;q=0.9,en;q=0.8',
          'Referer': 'https://wiki.majestic-rp.ru/ru/vehicles/'
        }
      });

      const html = await response.text();
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}; URL: ${response.url || url}; bytes: ${html.length}`);
      }

      const preview = stripHtml(html).slice(0, 180);
      if (
        !html ||
        html.length < 1000 ||
        /cloudflare|captcha|checking your browser|access denied/i.test(preview)
      ) {
        throw new Error(
          `Wiki вернула не каталог: HTTP ${response.status}; URL: ${response.url || url}; bytes: ${html.length}; ответ: "${preview || 'пусто'}"`
        );
      }

      return html;
    } catch (error) {
      if (error?.name === 'AbortError') {
        throw new Error(`Тайм-аут запроса Wiki: ${url}`);
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  // Получение карточек автомобилей из каталога.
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

      let url;

      try {
        url = new URL(decodeHtml(hrefMatch[1]), 'https://wiki.majestic-rp.ru');
      } catch {
        continue;
      }

      if (
        url.hostname !== 'wiki.majestic-rp.ru' ||
        !/^\/ru\/vehicles\/car\/[a-z0-9_-]+(?:\/\d+)?\/?$/i.test(url.pathname)
      ) {
        continue;
      }

      const pathParts = url.pathname.split('/').filter(Boolean);
      const slug = pathParts[3];

      const titleMatch = attributes.match(/\btitle\s*=\s*["']([^"']+)["']/i);
      const ariaMatch = attributes.match(/\baria-label\s*=\s*["']([^"']+)["']/i);

      let name =
        (titleMatch && stripHtml(titleMatch[1])) ||
        (ariaMatch && stripHtml(ariaMatch[1])) ||
        stripHtml(inner);

      name = name
        .replace(/^Image:\s*/i, '')
        .split(/Гос\.?\s*стоимость|Государственная стоимость|\$/i)[0]
        .trim();

      if (!name || name.length > 100) continue;

      const key = `${slug}|${name.toLowerCase()}`;

      if (seen.has(key)) continue;
      seen.add(key);

      cards.push({
        name,
        slug,
        url: `https://wiki.majestic-rp.ru/ru/vehicles/car/${slug}`
      });
    }

    return cards;
  }

  function scoreVehicle(mention, card) {
    const input = normalizeForMatch(mention);
    const name = normalizeForMatch(card.name);
    const slug = normalizeForMatch(card.slug);
    const compactInput = input.replace(/\s+/g, '');
    const textScore = Math.max(similarity(compactInput, name.replace(/\s+/g, '')), similarity(compactInput, slug.replace(/\s+/g, '')));
    // Real-world makes can differ from Majestic's fictional makes; compare model codes separately.
    const modelTokens = input.split(/\s+/).filter(token => /\d/.test(token));
    const cardModelTokens = name.split(/\s+/).filter(token => /\d/.test(token));
    if (!modelTokens.length) return textScore;
    const matched = modelTokens.filter(token => cardModelTokens.includes(token)).length;
    const coverage = matched / modelTokens.length;
    const extras = cardModelTokens.filter(token => !modelTokens.includes(token)).length;
    return Math.max(textScore, Math.max(0, coverage - extras * 0.14));
  }

  async function checkVehicleInWiki(mention) {
    // Используем встроенный поиск Majestic Wiki по полной фразе и отдельной марке.
    // Полный каталог остаётся резервным источником карточек.
    const parts = String(mention || '').trim().split(/\s+/).filter(Boolean);
    const numericParts = parts.filter(part => /\d/.test(part));
    const numericPhrase = numericParts.join(' ');
    const nonBrandPhrase = parts.filter(part => !/^(porsche|bmw|audi|mercedes|mercedes-benz|lamborghini|ferrari|toyota|nissan|ford|chevrolet|volkswagen)$/i.test(part)).join(' ');
    const searchTerms = [...new Set([
      String(mention || '').trim(), nonBrandPhrase, numericPhrase,
      ...numericParts,
      ...parts.filter(part => /^[a-z]{4,}$/i.test(part) && !/^porsche$/i.test(part))
    ])].filter(Boolean).slice(0, 6);

    const catalogUrls = [
      ...searchTerms.map(term =>
        'https://wiki.majestic-rp.ru/ru/vehicles/car?layout=list&search=' +
        encodeURIComponent(term)
      ),
      'https://wiki.majestic-rp.ru/ru/vehicles/car?layout=list'
    ];

    const settled = await Promise.allSettled(catalogUrls.map(fetchWikiPage));
    const cards = new Map();
    const errors = [];
    let successfulPages = 0;

    for (const item of settled) {
      if (item.status === 'fulfilled') {
        successfulPages++;
        const parsed = parseWikiCards(item.value);
        for (const card of parsed) {
          cards.set(`${card.slug}|${card.name.toLowerCase()}`, card);
        }
      } else {
        errors.push(item.reason?.message || 'Неизвестная ошибка Wiki');
      }
    }

    if (!cards.size) {
      return {
        mention,
        status: 'unavailable',
        message: 'Не удалось прочитать список автомобилей Majestic Wiki.',
        error: successfulPages
          ? 'Каталог загрузился, но парсер не обнаружил карточки. ' + errors.join('; ')
          : errors.join('; ')
      };
    }

    const candidates = [...cards.values()]
      .map(card => ({ ...card, score: scoreVehicle(mention, card) }))
      .sort((a, b) => b.score - a.score);

    const best = candidates[0];
    const second = candidates[1];
    const confident = best.score >= 0.82 && (!second || best.score - second.score >= 0.035);

    if (!confident) {
      return {
        mention,
        status: 'ambiguous',
        message: `В каталоге нет однозначного совпадения для «${mention}».`,
        candidates: candidates.slice(0, 5).map(item => ({
          name: item.name,
          url: item.url,
          unique_id: item.slug
        }))
      };
    }

    try {
      const detailHtml = await fetchWikiPage(best.url);
      const detailText = normalizeForMatch(stripHtml(detailHtml));
      const verifiedName = detailText.includes(normalizeForMatch(best.name));
      const verifiedId = detailText.includes(normalizeForMatch(best.slug));

      if (!verifiedName || !verifiedId) {
        throw new Error('В карточке не удалось подтвердить официальное название и уникальный ID');
      }
    } catch (error) {
      return {
        mention,
        status: 'unavailable',
        message: `Совпадение «${best.name}» найдено, но карточка не подтвердилась.`,
        error: error.message
      };
    }

    return {
      mention,
      status: 'matched',
      official_name: best.name,
      url: best.url,
      unique_id: best.slug,
      message: `Majestic Wiki: ${mention} → ${best.name}`
    };
  }

  function replaceVehicleName(value, from, to) {
    if (!value || !from || !to) return value;

    const escaped = String(from).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(escaped, 'gi');

    return value.replace(pattern, to);
  }

  function mergeMentions(aiMentions, sourceMentions) {
    const result = [];
    const seen = new Set();

    for (const item of [
      ...(Array.isArray(aiMentions) ? aiMentions : []),
      ...sourceMentions.map(text => ({ text }))
    ]) {
      const value =
        typeof item === 'string'
          ? item.trim()
          : typeof item?.text === 'string'
            ? item.text.trim()
            : '';

      if (!value) continue;

      const key = normalizeForMatch(value);

      if (!key || seen.has(key)) continue;

      seen.add(key);
      result.push({ text: value });
    }

    return result.slice(0, 5);
  }

  async function callGemini() {
    const key = process.env.GEMINI_API_KEY;

    if (!key) {
      throw new Error('GEMINI_API_KEY не настроен');
    }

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
          systemInstruction: {
            parts: [{ text: system }]
          },
          contents: [
            {
              role: 'user',
              parts: [{ text: userPrompt }]
            }
          ],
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
      throw new Error(
        payload.error?.message || `Gemini HTTP ${response.status}`
      );
    }

    const content = payload.candidates?.[0]?.content?.parts
      ?.map(part => part.text || '')
      .join('');

    if (!content) {
      throw new Error('Gemini вернул пустой ответ');
    }

    return JSON.parse(content);
  }

  async function callGroq() {
    const key = process.env.GROQ_API_KEY;

    if (!key) {
      throw new Error('GROQ_API_KEY не настроен');
    }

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
          response_format: { type: 'json_object' }
        })
      }
    );

    const payload = await response.json();

    if (!response.ok) {
      throw new Error(
        payload.error?.message || `Groq HTTP ${response.status}`
      );
    }

    const content = payload.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error('Groq вернул пустой ответ');
    }

    return JSON.parse(content);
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
      if (
        !item ||
        typeof item.rule !== 'string' ||
        typeof item.reason !== 'string'
      ) {
        throw new Error('Некорректный формат нарушений');
      }
    }

    if (!result.corrected_text.trim()) {
      result.corrected_text = text.trim();
      result.warning = true;
      result.explanation +=
        '\nИИ не сформировал исправленный вариант. Показан исходный текст.';
    }

    result.corrected_text = normalizeAdText(result.corrected_text);
    result.corrected_text = enforceSourceMail(result.corrected_text, text);
    reconcileFinalViolations(result, text);

    if (result.corrected_text.length > safeLimit) {
      result.warning = true;
      result.explanation +=
        `\nИсправленный текст превышает лимит ${safeLimit} символов.`;
    }

    return result;
  }

  async function applyWikiVehicleChecks(result, wikiPromise, sourceMentions) {
    const checks = await wikiPromise;

    result.vehicle_mentions = sourceMentions.map(text => ({ text }));
    result.wiki_vehicle_checks = checks;

    for (const check of checks) {
      if (check.status !== 'matched') continue;

      // Меняем название только там, где исходное упоминание действительно осталось в черновике.
      // Не дописываем официальное название в конец и не меняем смысл объявления.
      const before = result.corrected_text;
      const after = replaceVehicleName(before, check.mention, check.official_name);
      if (after !== before) result.corrected_text = after;
    }

    result.corrected_text = normalizeAdText(result.corrected_text);
    result.corrected_text = enforceSourceMail(result.corrected_text, text);

    if (result.corrected_text.length > safeLimit) {
      result.warning = true;
      result.explanation += `${result.explanation ? '\\n' : ''}После редактирования текст превышает лимит ${safeLimit} символов.`;
    }

    return result;
  }

  function buildServiceStatus(aiStatus, provider, providers, wikiChecks) {
    const wiki = !wikiChecks.length
      ? 'not_needed'
      : wikiChecks.every(item => item.status === 'matched')
        ? 'ok'
        : wikiChecks.some(item => item.status === 'unavailable')
          ? 'unavailable'
          : 'review';

    return {
      ai: { status: aiStatus, provider: provider || null },
      providers,
      wiki: { status: wiki, checks: wikiChecks }
    };
  }

  // Проверка Wiki запускается независимо от Gemini и Groq.
  const sourceMentions = fallbackVehicleMentions(text);

  const wikiPromise = Promise.all(
    sourceMentions.map(checkVehicleInWiki)
  );

  const providerStatuses = [];
  let finalResult = null;
  let providerUsed = null;
  let aiStatus = 'unavailable';

  if (process.env.GEMINI_API_KEY) {
    try {
      finalResult = validateResult(await callGemini());
      providerUsed = 'Gemini';
      aiStatus = 'ok';
      providerStatuses.push({ name: 'Gemini', status: 'ok', message: 'Основной ИИ-провайдер обработал объявление.' });
    } catch (error) {
      providerStatuses.push({ name: 'Gemini', status: 'error', message: error.message });
    }
  } else {
    providerStatuses.push({ name: 'Gemini', status: 'not_configured', message: 'Не задан GEMINI_API_KEY.' });
  }

  if (!finalResult && process.env.GROQ_API_KEY) {
    try {
      finalResult = validateResult(await callGroq());
      providerUsed = 'Groq';
      aiStatus = 'fallback';
      providerStatuses.push({ name: 'Groq', status: 'ok', message: 'Объявление обработано резервным ИИ-провайдером.' });
    } catch (error) {
      providerStatuses.push({ name: 'Groq', status: 'error', message: error.message });
    }
  } else if (!process.env.GROQ_API_KEY) {
    providerStatuses.push({ name: 'Groq', status: 'not_configured', message: 'Не задан GROQ_API_KEY.' });
  }

  const wikiChecks = await wikiPromise;
  const serviceStatus = buildServiceStatus(aiStatus, providerUsed, providerStatuses, wikiChecks);

  if (finalResult) {
    finalResult.provider = providerUsed;
    await applyWikiVehicleChecks(finalResult, Promise.resolve(wikiChecks), sourceMentions);
    finalResult.service_status = serviceStatus;
    return res.status(200).json(finalResult);
  }

  console.error('Weazel AI providers failed:', providerStatuses);

  // Если оба ИИ недоступны, возвращаем исходный/нормализованный текст и статусы сервисов.
  const fallbackResult = {
    corrected_text: normalizeAdText(text.trim()),
    reject: false,
    warning: true,
    explanation: '',
    violations: []
  };

  // Wiki canonicalization still runs when Gemini and Groq are unavailable.
  await applyWikiVehicleChecks(fallbackResult, Promise.resolve(wikiChecks), sourceMentions);

  return res.status(200).json({
    ai_unavailable: true,
    corrected_text: fallbackResult.corrected_text,
    reject: false,
    warning: true,
    explanation: fallbackResult.explanation,
    violations: [],
    vehicle_mentions: sourceMentions.map(text => ({ text })),
    wiki_vehicle_checks: wikiChecks,
    service_status: serviceStatus
  });
}
