export default async function handler(req, res) {
  if (req.method !== 'GET') { res.setHeader('Allow','GET'); return res.status(405).json({error:'Method not allowed'}); }
  const id=String(req.query?.id||'');
  if(!/^\d{1,6}$/.test(id)) return res.status(400).json({error:'Invalid clothing item ID'});
  const url='https://wiki.gta5majestic.com/en/clothes/male/top/'+id;
  try {
    const response=await fetch(url,{headers:{'User-Agent':'Mozilla/5.0 (compatible; WeazelNews/1.0)','Accept':'text/html','Accept-Language':'en-US,en;q=0.9','Referer':'https://wiki.gta5majestic.com/'}});
    if(!response.ok) throw new Error('Wiki HTTP '+response.status);
    const html=await response.text();
    const variants=new Map();
    const re=/<a\b([^>]*)>([\s\S]*?)<\/a>/gi;let m;
    while((m=re.exec(html))!==null){
      const href=(m[1].match(/href=["']([^"']+)["']/i)||[])[1]||'';
      let u;try{u=new URL(href,'https://wiki.gta5majestic.com')}catch{continue}
      if(u.hostname!=='cdn.majestic-files.net'||!/^https:$/.test(u.protocol))continue;
      const alt=(m[2].match(/alt=["']([^"']+)["']/i)||[])[1]||m[2].replace(/<[^>]*>/g,'').trim();
      const name=alt.replace(/^Image:\s*/i,'').trim()||'Вариант цвета';
      if(!variants.has(u.href))variants.set(u.href,{name,image_url:u.href});
    }
    const list=[...variants.values()].filter(x=>x.name.length<140);
    res.setHeader('Cache-Control','public, s-maxage=86400, stale-while-revalidate=604800');
    return res.status(200).json({id,variants:list});
  } catch(error) { return res.status(502).json({error:'Не удалось получить варианты одежды из Wiki.',details:String(error.message||error)}); }
}