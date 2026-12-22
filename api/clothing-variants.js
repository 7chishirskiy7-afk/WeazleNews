export default async function handler(req, res) {
  if (req.method !== 'GET') { res.setHeader('Allow','GET'); return res.status(405).json({error:'Method not allowed'}); }
  const id=String(req.query?.id||'');
  const category=String(req.query?.category||'top').toLowerCase();
  const allowed=new Set(['top','bottom','shoes','accessories','bag','mask','legs','hands','head','watches','jewelry','underwear','outerwear']);
  if(!/^\d{1,6}$/.test(id)||!allowed.has(category)) return res.status(400).json({error:'Invalid clothing item'});
  const url='https://wiki.gta5majestic.com/en/clothes/male/'+category+'/'+id;
  try {
    const response=await fetch(url,{headers:{'User-Agent':'Mozilla/5.0 (compatible; WeazelNews/1.0)','Accept':'text/html','Accept-Language':'en-US,en;q=0.9','Referer':'https://wiki.gta5majestic.com/'}});
    if(!response.ok) throw new Error('Wiki HTTP '+response.status);
    const html=await response.text();
    const variants=new Map();
    const add=(raw,name)=>{try{const u=new URL(raw,'https://wiki.gta5majestic.com');if(u.protocol==='https:'&&u.hostname.endsWith('.majestic-files.net')&&!variants.has(u.href))variants.set(u.href,{name:(name||'Вариант').replace(/^Image:\s*/i,'').trim(),image_url:u.href})}catch{}};
    const re=/<a\b([^>]*)>([\s\S]*?)<\/a>/gi;let m;
    while((m=re.exec(html))!==null){const href=(m[1].match(/href=["']([^"']+)["']/i)||[])[1]||'';const alt=(m[2].match(/alt=["']([^"']+)["']/i)||[])[1]||m[2].replace(/<[^>]*>/g,'').trim();add(href,alt)}
    const img=/<img\b([^>]*)>/gi;while((m=img.exec(html))!==null){const attrs=m[1];const src=(attrs.match(/(?:src|data-src|data-original)=["']([^"']+)["']/i)||[])[1]||'';const alt=(attrs.match(/alt=["']([^"']+)["']/i)||[])[1]||'Вариант';add(src,alt)}
    const list=[...variants.values()].filter(x=>x.name.length<140);
    res.setHeader('Cache-Control','public, s-maxage=86400, stale-while-revalidate=604800');
    return res.status(200).json({id,category,variants:list});
  } catch(error) { return res.status(502).json({error:'Не удалось получить варианты одежды из Wiki.',details:String(error.message||error)}); }
}