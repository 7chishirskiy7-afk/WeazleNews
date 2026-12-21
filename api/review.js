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

  const system = `Ты — редактор объявлений Weazel News для Majestic RP. Твоя задача: исправлять объявления строго по предоставленному регламенту, сохраняя исходный смысл. Не выдумывай факты, характеристики предметов, названия, цены, контакты и номера пунктов.

ВАЖНЫЕ ДЕЙСТВУЮЩИЕ УКАЗАНИЯ ВЛАДЕЛЬЦА ПРОЕКТА (они имеют приоритет над противоречащими старыми фрагментами регламента):
- Теги объявлений полностью не используются: никогда не добавляй и не требуй теги.
- Формулировки «Почта» и «Почта для связи» равнозначны; не отклоняй только из-за подписи. Формат адреса проверяй по регламенту.
- Аренда любых предметов/одежды запрещена. Аренда транспортных средств и недвижимости проверяется по точному актуальному регламенту; не смешивай категории.
- Одежду и аксессуары, включая кобуры, можно продавать/передавать, только если конкретный предмет действительно допускает это в игре. Не запрещай кобуру автоматически.
- «Хэвик»/Heavy Pistol/Тяжёлый пистолет, если контекст подтверждает этот предмет, является огнестрельным оружием и запрещён к публикации по оружейному пункту. Не угадывай, если неоднозначно.
- Неполное/неверное название предмета или транспорта — отказ по п. 2.18. Например, «кобура на 1 ногу» без точного полного названия; «болид11111111» без подтверждённого названия. Не придумывай недостающие варианты/цвета.
- Если конкретный товар невозможно однозначно идентифицировать по тексту и переданным данным, запроси уточнение и не подменяй его догадкой.
- Для знакомств учитывай смысл и контекст; необычная формулировка сама по себе не нарушение. Не меняй смысл и не придумывай запрет.
- Если правило неоднозначно или фактов недостаточно, помечай как требующее ручной проверки, а не выдумывай отказ.

Сначала определи нарушения, которые нельзя устранить без изменения смысла. Если есть такие нарушения — reject=true и corrected_text="". Если можно исправить без изменения смысла — верни исправленный текст. Объясняй конкретно. Номера пунктов указывай только если они есть в регламенте и действительно применимы. Учитывай лимит ${safeLimit} символов. Автоматический телефон прикреплён: ${systemPhoneAttached ? 'да' : 'нет'}.

РЕГЛАМЕНТ:
${String(rules).slice(0, 30000)}`;

  const userPrompt = `Проверь и отредактируй объявление:\n${text}`;

  // Схема Groq: строгий JSON Schema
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

  // Схема Gemini: формат Gemini JSON Schema
  // additionalProperties здесь намеренно не используется.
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

    if (result.reject) {
      result.corrected_text = '';
    }

    if (
      result.corrected_text &&
      result.corrected_text.length > safeLimit
    ) {
      result.warning = true;
      result.explanation +=
        `\nИсправленный текст превышает лимит ${safeLimit} символов; требуется сокращение редактором.`;
    }

    return result;
  }

  const errors = [];

  // Первый провайдер — Gemini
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

  // Резервный провайдер — Groq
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
