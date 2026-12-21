export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const key = process.env.OPENAI_API_KEY;
  if (!key) return res.status(500).json({ error: 'На сервере не настроен OPENAI_API_KEY' });
  const { text, rules = '', limit = 300, systemPhoneAttached = false } = req.body || {};
  if (typeof text !== 'string' || !text.trim()) return res.status(400).json({ error: 'Пустое объявление' });
  if (text.length > 3000) return res.status(400).json({ error: 'Слишком длинный исходный текст' });
  const safeLimit = Math.max(1, Math.min(3000, Number(limit) || 300));
  const system = `Ты — редактор объявлений Weazel News для Majestic RP. Твоя задача: исправлять объявления строго по предоставленному регламенту, сохраняя исходный смысл. Не выдумывай факты, характеристики предметов, названия, цены, контакты и номера пунктов.\n\nВАЖНЫЕ ДЕЙСТВУЮЩИЕ УКАЗАНИЯ ВЛАДЕЛЬЦА ПРОЕКТА (они имеют приоритет над противоречащими старыми фрагментами регламента):\n- Теги объявлений полностью не используются: никогда не добавляй и не требуй теги.\n- Формулировки «Почта» и «Почта для связи» равнозначны; не отклоняй только из-за подписи. Формат адреса проверяй по регламенту.\n- Аренда любых предметов/одежды запрещена. Аренда транспортных средств и недвижимости проверяется по точному актуальному регламенту; не смешивай категории.\n- Одежду и аксессуары, включая кобуры, можно продавать/передавать, только если конкретный предмет действительно допускает это в игре. Не запрещай кобуру автоматически.\n- «Хэвик»/Heavy Pistol/Тяжёлый пистолет, если контекст подтверждает этот предмет, является огнестрельным оружием и запрещён к публикации по оружейному пункту. Не угадывай, если неоднозначно.\n- Неполное/неверное название предмета или транспорта — отказ по п. 2.18. Например, «кобура на 1 ногу» без точного полного названия; «болид11111111» без подтверждённого названия. Не придумывай недостающие варианты/цвета.\n- Если конкретный товар невозможно однозначно идентифицировать по тексту и переданным данным, запроси уточнение и не подменяй его догадкой.\n- Для знакомств учитывай смысл и контекст; необычная формулировка сама по себе не нарушение. Не меняй смысл и не придумывай запрет.\n- Если правило неоднозначно или фактов недостаточно, помечай как требующее ручной проверки, а не выдумывай отказ.\n\nСначала определи нарушения, которые нельзя устранить без изменения смысла. Если есть такие нарушения — reject=true и corrected_text="". Если можно исправить без изменения смысла — верни исправленный текст. Объясняй конкретно. Номера пунктов указывай только если они есть в регламенте и действительно применимы. Учитывай лимит ${safeLimit} символов. Автоматический телефон прикреплён: ${systemPhoneAttached ? 'да' : 'нет'}.\n\nРЕГЛАМЕНТ:\n${String(rules).slice(0, 30000)}`;
  const schema = {
    type: 'object', additionalProperties: false,
    properties: {
      corrected_text: { type: 'string' },
      reject: { type: 'boolean' },
      warning: { type: 'boolean' },
      explanation: { type: 'string' },
      violations: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { rule: { type: 'string' }, reason: { type: 'string' } }, required: ['rule','reason'] } }
    }, required: ['corrected_text','reject','warning','explanation','violations']
  };
  try {
    const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST', headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'gpt-4.1-mini', temperature: 0.1, response_format: { type: 'json_schema', json_schema: { name: 'weazel_review', strict: true, schema } }, messages: [{ role: 'system', content: system }, { role: 'user', content: `Проверь и отредактируй объявление:\n${text}` }] })
    });
    const payload = await upstream.json();
    if (!upstream.ok) return res.status(upstream.status).json({ error: payload.error?.message || 'Ошибка OpenAI API' });
    const content = payload.choices?.[0]?.message?.content;
    if (!content) return res.status(502).json({ error: 'Пустой ответ модели' });
    const result = JSON.parse(content);
    if (result.reject) result.corrected_text = '';
    if (result.corrected_text && result.corrected_text.length > safeLimit) {
      result.warning = true;
      result.explanation = (result.explanation ? result.explanation + '\n' : '') + `Исправленный текст превышает лимит ${safeLimit} символов; требуется сокращение редактором.`;
    }
    return res.status(200).json(result);
  } catch (error) {
    return res.status(500).json({ error: 'Не удалось выполнить ИИ-проверку' });
  }
}
