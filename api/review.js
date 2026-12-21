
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
- Если пользователь указывает короткое имя после слова «Почта», преобразуй его в формат:
  «Почта: chishir.ds.gg».
- Используй именно формат имя.ds.gg, не заменяй его на имя@ds.gg.
- Если предоставленный регламент содержит противоречащий этому старый формат, укажи конфликт в предупреждениях. Не утверждай, что новый формат соответствует старому регламенту.

3. ПРЕДМЕТЫ И ТРАНСПОРТ
- Не придумывай названия автомобилей, предметов, характеристики, цены и контакты.
- Используй только подтверждённые названия из предоставленных данных.
- Если название невозможно подтвердить, укажи необходимость ручной проверки.
- Не утверждай, что проверил Majestic Wiki, если такой проверки фактически не было.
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

  const userPrompt = `Проверь и отредактируй объявление. Верни исправленный текст даже при отказе в публикации.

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
      }
    },
    required: [
      'corrected_text',
      'reject',
      'warning',
      'explanation',
      'violations'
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
      }
    },
    required: [
      'corrected_text',
      'reject',
      'warning',
      'explanation',
      'violations'
    ]
  };

  function normalizeMail(value) {
    let result = value;

    // Почта chishir / Почта для связи: chishir
    result = result.replace(
      /\bпочта(?:\s+для\s+связи)?\s*[:\-]?\s*([a-z0-9._-]{2,})\b(?!\s*@|\s*\.ds\.gg)/gi,
      (_, username) => `Почта: ${username}.ds.gg`
    );

    // Уже готовый адрес с точкой не меняем.
    result = result.replace(
      /\bпочта\s+для\s+связи\s*:/gi,
      'Почта:'
    );

    return result;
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

    // Даже при отказе черновик должен быть виден.
    if (!result.corrected_text.trim()) {
      result.corrected_text = text.trim();
      result.warning = true;

      result.explanation +=
        '\nИИ не сформировал исправленный вариант. Показан исходный текст для ручной проверки.';
    }

    result.corrected_text = normalizeMail(result.corrected_text);

    if (result.corrected_text.length > safeLimit) {
      result.warning = true;

      result.explanation +=
        `\nИсправленный текст превышает лимит ${safeLimit} символов; требуется сокращение редактором.`;
    }

    return result;
  }

  const errors = [];

  if (process.env.GEMINI_API_KEY) {
    try {
      const result = validateResult(await callGemini());

      result.provider = 'Gemini';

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
