export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).end('Method not allowed');
  }

  const id = String(req.query?.id || '').trim().toLowerCase();
  const rawSource = String(req.query?.src || '').trim();
  let imageUrl = '';

  if (rawSource) {
    try {
      const parsed = new URL(rawSource);
      if (
        parsed.protocol !== 'https:' ||
        parsed.hostname !== 'cdn.majestic-files.net' ||
        !parsed.pathname.startsWith('/public/master/static/img/vehicles/') ||
        !/\\.(?:png|webp|jpe?g)$/i.test(parsed.pathname) ||
        parsed.username || parsed.password
      ) {
        return res.status(400).end('Invalid official vehicle image URL');
      }
      imageUrl = parsed.href;
    } catch {
      return res.status(400).end('Invalid official vehicle image URL');
    }
  } else {
    if (!/^[a-z0-9_-]{1,60}$/.test(id)) {
      return res.status(400).end('Invalid vehicle image ID');
    }
    imageUrl = 'https://cdn.majestic-files.net/public/master/static/img/vehicles/' + encodeURIComponent(id) + '.png';
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const upstream = await fetch(imageUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; WeazelNewsImageProxy/1.0)',
        'Accept': 'image/avif,image/webp,image/apng,image/png,image/*,*/*;q=0.8',
        'Referer': 'https://wiki.gta5majestic.com/en/vehicles'
      }
    });

    if (!upstream.ok) {
      return res.status(upstream.status === 404 ? 404 : 502).end('Official vehicle image is unavailable');
    }

    const bytes = Buffer.from(await upstream.arrayBuffer());
    if (!bytes.length) return res.status(502).end('Empty image response');

    // Detect actual image type rather than forwarding an HTML/error page from the CDN.
    let contentType = '';
    if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
      contentType = 'image/png';
    } else if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) {
      contentType = 'image/jpeg';
    } else if (bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') {
      contentType = 'image/webp';
    } else if (bytes.length >= 12 && bytes.toString('ascii', 4, 8) === 'ftyp') {
      contentType = 'image/avif';
    } else {
      return res.status(502).end('CDN did not return a supported image');
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', String(bytes.length));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000');
    return res.status(200).end(bytes);
  } catch (error) {
    console.error('Vehicle image proxy error:', error);
    return res.status(502).end(error?.name === 'AbortError' ? 'Image request timed out' : 'Could not load official vehicle image');
  } finally {
    clearTimeout(timer);
  }
}