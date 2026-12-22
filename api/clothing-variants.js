export default async function handler(req, res) {
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Method not allowed'})}
 const id=String(req.query?.id||''),category=String(req.query?.category||'top').toLowerCase(),gender=String(req.query?.gender||'male').toLowerCase();
 const allowed=new Set(['top','bottom','shoes','accessories','bag','mask','legs','hands','head','watches','jewelry','underwear','outerwear','undershirt','patches','glasses','ears','gloves']);
 if(!/^\d{1,6}$/.test(id)||!allowed.has(category)||!['male','female'].includes(gender))return res.status(400).json({error:'Invalid clothing item'});
 const url='https://wiki.gta5majestic.com/ru/clothes/'+gender+'/'+category+'/'+id;
 try{
  const response=await fetch(url,{headers:{'User-Agent':'Mozilla/5.0 (compatible; WeazelNews/1.0)','Accept':'text/html','Accept-Language':'ru-RU,ru;q=1,en;q=0.7','Referer':'https://wiki.gta5majestic.com/ru/clothes/'+gender}});
  if(!response.ok)throw new Error('Wiki HTTP '+response.status);
  const html=await response.text(),text=html.replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ');
  const variants=new Map();
  const add=(raw,name)=>{try{const u=new URL(raw,'https://wiki.gta5majestic.com');if(u.protocol==='https:'&&u.hostname.endsWith('.majestic-files.net')&&!variants.has(u.href))variants.set(u.href,{name:(name||'Вариант').replace(/^Image:\s*/i,'').trim(),image_url:u.href})}catch{}};
  const img=/<img\b([^>]*)>/gi;let m;
  while((m=img.exec(html))!==null){const a=m[1],src=(a.match(/(?:src|data-src|data-lazy-src|data-original)=["']([^"']+)["']/i)||[])[1]||'',alt=(a.match(/alt=["']([^"']+)["']/i)||[])[1]||'';add(src,alt)}
  const anchors=/<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  while((m=anchors.exec(html))!==null){const href=(m[1].match(/href=["']([^"']+)["']/i)||[])[1]||'',alt=(m[2].match(/alt=["']([^"']+)["']/i)||[])[1]||m[2].replace(/<[^>]+>/g,'').trim();add(href,alt)}
  const flag=(labels)=>{for(const label of labels){const re=new RegExp(label+'\\s*:?\\s*(Да|Нет|Можно|Нельзя|Есть|Отсутствует|Yes|No)','i'),v=text.match(re);if(v)return /^(да|можно|есть|yes)$/i.test(v[1])}return null};
  const transferable=flag(['Возможность передачи','Можно передать']),buyable=flag(['Можно купить']),sellable=flag(['Можно продать','Возможность продажи']);
  const list=[...variants.values()].filter(v=>v.name&&v.name.length<160);
  res.setHeader('Cache-Control','public, s-maxage=86400, stale-while-revalidate=604800');
  return res.status(200).json({id,category,variants:list,transferable,buyable,sellable,source:url});
 }catch(error){return res.status(502).json({error:'Не удалось получить информацию об одежде из русской Wiki.',details:String(error.message||error)})}
}