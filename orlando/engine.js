'use strict';
globalThis.WN=(()=>{
const words=s=>String(s||'').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
const norm=s=>words(s).replace(/ /g,'')
const aliases={'макларен':'mclaren','макларэн':'mclaren','мак ларен':'mclaren','порш':'porsche','порше':'porsche','бмв':'bmw','мерседес':'mercedes','ламборгини':'lamborghini','ламборджини':'lamborghini','урус':'urus','ауди':'audi','бугатти':'bugatti','бугати':'bugatti','широн':'chiron','ниссан':'nissan','тойота':'toyota','супра':'supra','молсхейм':'molsheim','молсхайм':'molsheim','лесли':'leslie','феррари':'ferrari','мазда':'mazda','лексус':'lexus','форд':'ford','хонда':'honda','бентли':'bentley','роллс ройс':'rolls royce','шевроле':'chevrolet','додж':'dodge','макларен в1':'mclaren w1'}
Object.assign(aliases,{
 'porche':'porsche','porshe':'porsche','porsh':'porsche','porsce':'porsche','porseh':'porsche','porcshe':'porsche',
 'поршэ':'porsche','порче':'porsche','вурттем':'wurttem','вуртем':'wurttem','wurtem':'wurttem',
 'кайен':'cayenne','кайенн':'cayenne','каен':'cayenne','панамера':'panamera','макан':'macan','тайкан':'taycan',
 'гт3':'gt3','гт':'gt','макларин':'mclaren',
 'ламба':'lamborghini','lamborgini':'lamborghini','lamborginni':'lamborghini','lamborginhi':'lamborghini',
 'мерс':'mercedes','mersedes':'mercedes','mercedez':'mercedes','mers':'mercedes','ferari':'ferrari',
 'bugati':'bugatti','bently':'bentley','роллс':'rolls','ройс':'royce'
})
function translit(q){
 const s=words(q)
 .replace(/^(?:бмв|бмw|bмw|bmw|б м в|b m w)(?=\s|[хxмmiі]\d|[хx][мm])/u,'bmw ')
 .replace(/^bmw\s+(.*)$/u,(_,v)=>'bmw '+v.replace(/[хx][мm](?=\s|$|[gг]\d)/gu,'xm').replace(/([хмегфиі])(?=\s*\d)/gu,c=>({х:'x',м:'m',е:'e',г:'g',ф:'f',и:'i',і:'i'})[c]).replace(/^икс\s*/u,'x').replace(/^(x|m|i)\s+(\d)/u,'$1$2').replace(/([gfe])\s+(\d)/gu,'$1$2').replace(/^(x\d|xm|m\d|i\d)([gfe]\d)/u,'$1 $2'))
 .replace(/\s+/g,' ').trim().replace(/^(porche|porshe|porsh|porsce|porsche|порш[еэ]?|порче|вурт?тем|wurtt?em)(?=\d)/u,'$1 ')
 .replace(/^мак ларен(?= |$)/u,'mclaren').replace(/(?:^| )(?:гт|gt) 3(?= |$)/u,' gt3').trim()
 return Object.hasOwn(aliases,s)?aliases[s]:s.split(' ').map(w=>Object.hasOwn(aliases,w)?aliases[w]:(/^[мфеавсх]\d+$/.test(w)?({м:'m',ф:'f',е:'e',а:'a',в:'w',с:'c',х:'x'})[w[0]]+w.slice(1):w)).join(' ')}
const count=s=>Array.from(s).length
const map=new Map(), carList=globalThis.cars||[]
let clothing=[],clothMap=new Map(),loaded=false
function put(m,key,v){
 if(!key)return
 if(!m.has(key))m.set(key,[])
 m.get(key).push(v)
}
for(const x of carList){
 x.keys=[x.n,x.r,x.id].map(norm)
 for(const k of new Set(x.keys.slice(0,2)))put(map,k,x)
}
// Compare complete model tokens, keeping numbers such as 911, 901 and 992 distinct.
const families=new Map()
for(const x of carList){
 for(const title of new Set([x.n,x.r].filter(Boolean))){
  const [brand,...tokens]=words(title).split(' ')
  if(tokens.length)put(families,brand,{x,tokens})
 }
}
function vehicleVariants(name){
 const [brand,...spec]=translit(name).split(' ')
 if(!spec.length||!families.has(brand))return []
 const hits=new Map()
 for(const {x,tokens} of families.get(brand)){
  if(spec[0]!==tokens[0])continue
  // The game and the real name can use different trim suffixes (Line / Series).
  for(const title of [x.n,x.r]){
   const tail=words(title).split(' ').slice(1)
   if(tail[0]!==spec[0])continue
   const rest=tail.slice(1)
   if(spec.slice(1).every(t=>{
    const pos=rest.indexOf(t)
    if(pos<0)return false
    rest.splice(pos,1)
    return true
   })){hits.set(x.id,x);break}
  }
 }
 return [...hits.values()]
}
function commonTitle(variants){
 const labels=variants.map(x=>x.n.split(' '))
 let i=0
 while(i<labels[0].length&&labels.every(row=>row[i]===labels[0][i]))i++
 return i>=2?labels[0].slice(0,i).join(' '):''
}
const vehiclePrefix=/^(?:автомобиль|машину|машина|мотоцикл|автомобиля|транспортное средство|транспорт|тачку|тачка|т\/с|тс)\s+(?:марки\s+)?/iu
const stripVehicle=s=>s.trim().replace(vehiclePrefix,'').replace(/^[«"“]|[»"”]$/gu,'').trim()
function knownVehicle(name){
 const v=stripVehicle(name)
 return map.has(norm(translit(v)))||vehicleVariants(v).length>0
}
function addClothes(a){
 if(loaded||!a)return
 clothing=a
 for(const x of a){
  x.keys=x.v.map(v=>norm(v[0]))
  x.missing=x.keys.findIndex(k=>!k)
  if(x.missing>=0)x.fallback='Комплект одежды #'+x.id.split('-').pop()
  x.keys.forEach((k,i)=>put(clothMap,k,[x,i]))
 }
 loaded=true
}
function search(isCar,q='',cat='',gender='',favs=null){
 const list=isCar?carList:clothing
 const phrase=isCar?translit(q):words(q), key=norm(phrase),tokens=phrase.split(' ')
 const related=isCar&&tokens.length>1?new Set(vehicleVariants(q)):null
 let out=[]
 for(const x of list){
  if((cat&&cat!==x.type)||(gender&&!isCar&&!x.id.startsWith(gender+'-'))||(favs&&!favs.has(x.id)))continue
  let score=99,idx=0
  if(!key)score=0
  else{
   for(let j=0;j<x.keys.length;j++){
    const k=x.keys[j]
    const v=k===key?0:k.startsWith(key)?1:k.includes(key)?2:tokens.length>1&&(!isCar||tokens.some(t=>t.length>2))&&tokens.every(t=>k.includes(t))?3:99
    if(v<score){score=v;idx=isCar?0:j}
    if(!score)break
   }
   if(score>3&&related?.has(x))score=3
   if(score>3&&!isCar&&x.fallback&&norm(x.fallback).includes(key)){score=4;idx=x.missing}
   if(score>3&&!isCar&&norm(x.id).includes(key))score=4
  }
  if(score<99)out.push({x,idx,score})
 }
 if(key)out.sort((a,b)=>a.score-b.score)
 return out
}
function plural(n,forms){n=Number(n)%100;return forms[n>10&&n<20?2:n%10===1?0:n%10>=2&&n%10<=4?1:2]}
// ПРО 1.14. Use only an explicit count, never an inferred conversion from a level.
const direct=['','один','два','три','четыре','пять','шесть','семь','восемь','девять','десять','одиннадцать','двенадцать','тринадцать','четырнадцать','пятнадцать','шестнадцать','семнадцать','восемнадцать','девятнадцать']
const instrumental=['','одной','двумя','тремя','четырьмя','пятью','шестью','семью','восемью','девятью','десятью','одиннадцатью','двенадцатью','тринадцатью','четырнадцатью','пятнадцатью','шестнадцатью','семнадцатью','восемнадцатью','девятнадцатью']
const tens=['','','двадцать','тридцать','сорок','пятьдесят','шестьдесят','семьдесят','восемьдесят','девяносто']
const tensWith=['','','двадцатью','тридцатью','сорока','пятьюдесятью','шестьюдесятью','семьюдесятью','восемьюдесятью','девяноста']
function spellCount(n,mode){
 const last=n<20?n:n%10,withCase=mode==='with'||mode==='withPlace'
 const one={with:'одной',withPlace:'одним',place:'одно',times:'один'}
 const units=last===1?one[mode]:(withCase?instrumental:direct)[last]
 return [(withCase?tensWith:tens)[Math.floor(n/10)],units].filter(Boolean).join(' ')
}
const countWords=new Map([['пятьму',5],['пятю',5],['пятьюю',5],['пятьмю',5],['пятюю',5],['четырмя',4],['двумья',2],['одну',1],['одна',1],['две',2],['восьмью',8]])
for(let i=1;i<=99;i++)for(const mode of ['with','withPlace','place','times'])countWords.set(spellCount(i,mode),i)
const countToken='(?:\\d{1,2}(?:-?(?:тью|ью|мя|я|ю|х|ми))?|'+[...countWords.keys()].sort((a,b)=>b.length-a.length).join('|')+')'
const quantityOf=v=>/^\d/.test(v)?parseInt(v,10):countWords.get(v.toLowerCase())
const unitToken=/(?:н?[кk][ао][нм]ф[ао]р(?:к(?:а|и|ой|у|е|ами|ах)?|ок)|пол(?:ок|к(?:а|и|ой|у|е|ами|ах)?)|рабоч(?:ее|ие|их|ем|им|ими)\s+мест(?:а|о|ами|ом|ах)?|гаражн(?:ое|ые|ых|ым|ыми)\s+мест(?:а|о|ами|ом|ах)?)/.source
const countPattern=new RegExp('(?<![\\p{L}\\d№#.,-])(?:(с|со|c|на)\\s*)?('+countToken+')\\s*('+unitToken+')(?!\\p{L})','giu')
const toolPattern=new RegExp('(?<!\\p{L})(топор|кирк[ау])(?:,?\\s+)(?:с\\s+)?(?:заточ(?:ен(?:ный|ная|ную|а|о)?|к[аи])\\s+(?:на\\s+)?)?('+countToken+')\\s+(?:раз(?:а|ов)?|заточ(?:ек|к(?:а|и|ой|у|ами)?))(?!\\p{L})','giu')
const propertyFeature=new RegExp('^(?:(?:с|на) )?(?:(?:кухней|кухня|складом|склад|кладовкой|кладовка|мастерской|мастерская) (?:с |на )?)?'+countToken+' '+unitToken+'[.]?$','iu')
function toolCount(name,n){
 const ending=/топор/iu.test(name)?'ый':/ку$/iu.test(name)?'ую':'ая'
 return name+', заточенн'+ending+' '+spellCount(n,'times')+' '+plural(n,['раз','раза','раз'])
}
function upgradeCounts(s,warn){
 let prevEnd=-1,wasWith=false
 const housing=/(?:дом|квартир|особняк|апартамент|кухн|склад|кладовк|мастерск|гараж|недвижимост)/iu.test(s)
 s=s.replace(toolPattern,(m,tool,v)=>quantityOf(v)?toolCount(tool,quantityOf(v)):m)
 return s.replace(countPattern,(m,prep,v,unit,offset,all)=>{
  const prefix=all.slice(0,offset).trimEnd()
  if(/(?:№|#|номер|цена|бюджет)\s*$/iu.test(prefix))return m
  const n=quantityOf(v)
  if(!n){warn('1.14','Уточните фактическое количество улучшений.');return m}
  const gap=all.slice(prevEnd,offset)
  const linked=wasWith&&/^\s*(?:,|и|плюс)\s*$/iu.test(gap)
  const withPrep=linked?'':'с '
  const wantsWith=!!(linked||prep&&/^[сc]/iu.test(prep))
  prevEnd=offset+m.length
  wasWith=false
  if(/^гаражн/iu.test(unit)){
   wasWith=wantsWith
   if(wantsWith)return withPrep+n+' '+plural(n,['гаражным местом','гаражными местами','гаражными местами'])
   return (prep?'на ':'')+n+' '+plural(n,['гаражное место','гаражных места','гаражных мест'])
  }
  if(!housing&&!prep&&!linked)return m
  if(/^рабоч/iu.test(unit)){
   if(!/мастерск\p{L}*$/iu.test(prefix)&&wantsWith){
    wasWith=true
    return withPrep+spellCount(n,'withPlace')+' '+plural(n,['рабочим местом','рабочими местами','рабочими местами'])
   }
   return 'на '+spellCount(n,'place')+' '+plural(n,['рабочее место','рабочих места','рабочих мест'])
  }
  wasWith=true
  const stem=/^пол/iu.test(unit)?'полк':'конфорк'
  return withPrep+spellCount(n,'with')+' '+stem+plural(n,['ой','ами','ами'])
 })
}
// Ask for the actual quantity if the text gives a level only.
const levels=/(?<!\p{L})(?:(кухн(?:я|ей|ю|и|е)|склад(?:ом|а|е)?|кладовк(?:а|у|и|ой|е)|мастерск(?:ая|ой|ую))\s+(?:\d+(?:[- ]?(?:го|й|ого))?\s*(?:уров(?:ень|ня)|ур\.?|лвл|lvl)|(?:уров(?:ень|ня)|ур\.?|лвл|lvl)\s*[:№]?\s*\d+)|(топор|кирк[ау]),?\s+(?:с\s+)?заточ(?:ен(?:ный|ная|ную|о|а)?|к(?:а|ой|и))\s+на\s+\d+(?!\s+(?:раз|заточ)))(?![\p{L}\d])/giu
function resolveLevels(s,answers,questions,warn){
 return s.replace(levels,(match,obj,tool)=>{
  const type=tool?'tool':/^кухн/iu.test(obj)?'kitchen':/^мастерск/iu.test(obj)?'work':'storage'
  const label={tool:'Сколько заточек?',kitchen:'Сколько конфорок?',work:'Сколько рабочих мест?',storage:'Сколько полок?'}[type]
  const i=questions.length
  const n=Number(answers?.[i])
  const value=Number.isInteger(n)&&n>0&&n<=99?n:null
  questions.push({label,match,value})
  if(!value){
   warn('1.14','Укажите фактическое количество вместо уровня улучшения.')
   return match
  }
  if(tool)return toolCount(tool,n)
  if(type==='work')return obj+' на '+n+' рабочих мест'
  return obj+' с '+n+(type==='kitchen'?' конфорками':' полками')
 })
}

function money(input){
 let s=input.toLowerCase().replace(/[\s$]/g,'').replace(/k/g,'к').replace(/лям(?:а|ов)?$/u,'млн')
 const scale=s.match(/(?:тыс(?:яч[аиу]?)?|млн|миллион(?:а|ов)?|млрд|к{1,3})$/u)?.[0]
 let mult=1
 if(scale){
  mult=/млрд|ккк/.test(scale)?1e9:/млн|миллион|кк/.test(scale)?1e6:1000
  s=s.slice(0,-scale.length)
 }
 if(/^\d{1,3}([.,]\d{3})+$/.test(s))s=s.replace(/[.,]/g,'')
 else if(scale)s=s.replace(',','.')
 if(!/^\d+(?:\.\d{1,2})?$/.test(s))return null
 const z=Number(s)*mult
 if(!Number.isSafeInteger(z)||z<=0)return null
 return String(z).replace(/\B(?=(\d{3})+(?!\d))/g,'.')+'$'
}
const amount=/(?:\$\s*)?\d+(?:[., ]\d+)*(?:\s*(?:[кk]{1,3}|млн|млрд|тыс(?:яч[аиу]?)?|(?:миллион|лям)(?:а|ов)?))?(?:\s*\$)?/.source
const rangePattern=new RegExp('(?<![\\p{L}\\d№#])((?:цена|стоимость|бюджет|за|от)\\s*[:=]?\\s*)?('+amount+')\\s*([-–—]|до)\\s*('+amount+')(?![\\p{L}\\d])','giu')
function hasPriceRange(s){
 for(const match of s.matchAll(rangePattern)){
  const [pair,label,low,sep,high]=match
  if(label||/[$\p{L}]/u.test(low))return true
  // Keep "Porsche 911 до 5кк" and "Countach LPI 800-4 5кк" intact.
  if(sep.toLowerCase()==='до'||!/[$\p{L}]/u.test(high))continue
  const code=pair.match(/^\d+-\d+(?=\s)/u)
  if(code&&knownVehicle(s.slice(0,match.index+code[0].length).replace(/^(?:Куплю|Продам|Сдам в аренду|Возьму в аренду)\s+/iu,'')))continue
  return true
 }
 return false
}
const flexible=/(?:своб(?:одн(?:ый|ая|ое|о)?)?|договорн(?:ая|ой|ый|ую)?|договоримся|по договор[её]нности|не\s*важ(?:ен|на|но)|люб(?:ой|ая)|вс[её]\s*р[ао]вно|без\s+(?:разницы|ограничений)|неограниченн?ый|нет лимита)/.source
const fixed=s=>s.trim().replace(/^[,.:;\s]+|[,.:;\s]+$/gu,'').replace(/\s{2,}/g,' ').replace(/\s+([,;!?])/gu,'$1')
// ПРО 2.27: a person can be identified by an earlier encounter even without a name.
// Keep invitations open to anyone (ПРО 3.9) separate from requests to find a person.
function personSearch(text){
 const lookup=/(?<!\p{L})(?:ищу|ищем|разыскать|отыскать|разыскива(?:ю|ем|ется|ются)|разыщи(?:те)?|найти|найдите|в поисках|хочу встретить снова|нуж(?:ен|на))\s+(.+)/iu.exec(text)
 if(!lookup)return null
 const q=lookup[1].toLowerCase().replace(/ё/g,'е')
 const person=/(?<!\p{L})(?:девушк[ауи]|девушек|парня|парень|парней|человек[ау]?|людей|граждан(?:ин[ау]?|ку|ка|ки)?|мужчин[уаы]|женщин[уаы]|молодого человека|знаком(?:ую|ого)|подруг[ауи]|друг[ау]|сестру|брата|девочк[ауи]|даму|леди|водител[ья]|таксист[а]?|механик[а]?|сотрудни(?:к[а]?|ц[уа])|адвокат[а]?|доктор[а]?|врач[а]?|продав(?:ца|ец)|покупател[ья]|владел(?:ьца|ец)|хозяин[а]?|того|ту|тех)(?!\p{L})/u.exec(q)
 const target=person?q.slice(person.index+person[0].length).replace(/^[\s,.:—-]+/,''):q
 const stop=msg=>({msg,reject:true})
 const identity='В объявлении ищут конкретного человека по имени или личным данным.'
 if(/(?:по (?:имени|фамилии|паспорту|номеру паспорта|номеру телефона|приметам|одежде|внешности)|по номеру\s*[:№#-]?\s*\d+|(?:паспорт(?:а|ом)?|паспортн(?:ый|ым) номер(?:ом)?|с номером телефона|(?:его|ее) (?:телефон|номер)|статик(?:ом)?|(?<!\p{L})id|айди)\s*[:№#-]?\s*\d+|с номером\s*[№#]?\s*\d+|чей (?:телефон|номер)|с почтой\s+\S+@)/u.test(q))return stop(identity)
 const latinName=/^(?:[a-z]{2,}(?:[-_][a-z]+)?[ _][a-z]{2,})(?=$|[\s,.!])/iu
 const familyQuery=!person&&/^[a-z_-]+(?: [a-z_-]+)? (?:семью|фаму|организацию|фракцию)(?!\p{L})/u.test(target)
 if(!familyQuery&&latinName.test(target)&&!knownVehicle(target.split(/[,;]/u,1)[0])&&!/^(?:weazel news|los santos|las venturas|san andreas|sandy shores|black market|los santos customs)(?![a-z])/iu.test(target))return stop(identity)
 if(!person&&!/^(?:кто|котор|с кем|кому )/u.test(q))return null
 if(/(?:ту самую|того самого|тех самых|конкретн(?:ую|ого)|именно ту |именно того |^(?:ту|того) (?:девушку|парня|человека)|потерял[аи]? (?:номер|контакт|связь))/u.test(q))return stop('В объявлении прямо указано, что разыскивается определённый человек.')
 const appearance=target.replace(/магазин[а-я]* (?:женской |мужской )?одежд[а-я]*/gu,'магазин')
 if(/(?:^| )(?:в|во|на|с) (?:[а-я-]+ ){0,3}(?:плать[ея]|куртк|костюм|маск|футболк|капюшон|шляп|кепк|толстовк|худи|джинс|брюк|рубашк|шорт|кроссовк|кофт|юбк|пальто|свитер|одежд|балаклав|татуировк)|одет(?:ую|ого|ая|ый|а)? в |(?:^| )в (?:красном|белом|черном|желтом|синем|зеленом|розовом)(?=$|[, .])/u.test(appearance))return stop('По описанию одежды или особым приметам ищут конкретного человека.')
 const past='Описание прошлой ситуации указывает на конкретного человека. Такой поиск запрещён, даже если имя не указано.'
 if(/(?:^|[\s,])(?:помогш|подвозивш|подвезш|обещавш|предложивш|потерявш|позвонивш|написавш|оставивш|спасш|продавш|встретивш|звонивш|подаривш|хотевш)(?:ую|его|их|ий|ая)(?!\p{L})/u.test(target))return stop(past)
 const relative=/(?:^|[\s,])(?:котор(?:ая|ый|ые|ую|ого|ой|ому|ым|ыми|ых|ом)|кто|что|кем|кому|кого|где|чь[яи])(?=$|[\s,])/u.test(target)
 const time=/(?:^|[\s,])(?:вчера|сегодня|позавчера|тогда|недавно|утром|вечером|ночью|ранее|на днях|на прошлой неделе|назад)(?!\p{L})/u.test(target)
 const personal=/(?:^|[\s,])(?:я|мы|меня|мне|мной|мною|нас|нам|нами|м[оа]ю|моей|мой)(?!\p{L})/u.test(target)
 const event=/(?:^|[\s,])(?:хотел|собирал|обещал|предлагал|предложил|помог|помогл|помогал|познакомил|знакомил|встретил|встречал|общал|разговаривал|говорил|поговорил|видел|увидел|пересек|пересекал|переписывал|обменял|написал|писал|звонил|позвонил|позвал|пригласил|сказал|отдал|дал|передал|подарил|оставил|потерял|забыл|наш[её]л|нашл|спас|спасл|спасал|лечил|вылечил|подвез|подвезл|подвозил|довез|довезл|вез|везл|привез|привезл|забрал|продал|купил|ехал|катал|танцевал|гулял|отдыхал|играл|сидел|стоял|вышел|вышл|шел|шл|заходил|приходил|пришел|пришл|уехал|увез|увезл|проводил|подошел|подошл|разошл|пропал|столкнул|тусил|поздоровал|попрощал|приехал|попросил|просил|попал)(?:а|о|и)?(?:сь|ся)?(?!\p{L})/u
 const conditional=/(?:^|[\s,])(?:бы|б)(?!\p{L})/u
 const hasPast=target.split(/[.!?;]|\s+(?:а|но)\s+|,\s*(?=котор)/u).some(part=>event.test(part)&&!conditional.test(part))
 if((time||personal||/с котор(?:ой|ым|ыми)|с кем/u.test(target))&&/(?:^|\s)был[аио]?(?!\p{L})/u.test(target)&&!conditional.test(target))return stop(past)
 if(hasPast&&(relative||time||personal||/^(?:помог|подвез|видел|познакомил|встретил)/u.test(target)))return stop(past)
 if(/(?:потерял[аи]? (?:связь|контакт|номер)|с (?:которой|которым|кем) (?:мы )?знакомы|после нашей встречи|из вчерашн|по (?:ее|его) (?:номеру|машине)|по номеру (?:машины|авто))/u.test(target))return stop(past)
 if(person&&(/^(?:у |из |около |на ).{0,36}(?:вчера|сегодня|которую видел|которого видел)/u.test(target)||/^из вчерашн/u.test(target)))return stop(past)
 if((relative||personal)&&time&&!conditional.test(target)&&!/(?:будет|будем|сможет|хочет|поможет|готов[аы]?|может|встретимся|планирует|согласится)(?!\p{L})/u.test(target))return {msg:'Уточните, относится ли описание к прошлой встрече с конкретным человеком.',reject:false}
 return null
}
function isPersonsNumber(prefix){
 return /(?:по номеру(?: телефона| паспорта)?|с номером(?: телефона| паспорта)?|паспорт[ау]?|по телефону|чей телефон|чей номер|его номер|е[её] номер|его телефон|е[её] телефон|с телефоном|номер(?:ом|у)? телефона|по ID)\s*[:№#-]?\s*$/iu.test(prefix)
}
function normalizeSearchText(s){
 if(!/(?:ищу|ищем|разыскива|найти|найдите|познакомлюсь|в поисках)/iu.test(s))return s
 return s.replace(/(?<!\p{L})семьей(?!\p{L})/giu,'семьёй')
 .replace(/(?<!\p{L})катор(ая|ый|ые|ую|ого|ой|ому|ым|ыми|ых)(?!\p{L})/giu,'котор$1')
 .replace(/(девушку|парня|человека|мужчину|женщину|знакомую|гражданина|гражданку|друга|подругу|водителя|таксиста|того|ту|тех)\s*,?\s*(?=(?:(?:с|у|для|от|о|со|к) )?(?:котор(?:ая|ый|ые|ую|ого|ой|ому|ым|ыми|ых|ом)|кто|кем|кому|кого)(?!\p{L}))/giu,'$1, ')
}

// Normalise contact labels before classifying the body, including searches for a person.
function mailLabels(input,notes){
 let longLabel=/(?<!\p{L})почта(?:\s+для\s+связи|\s*[:：]\s*(?!\S*@)[a-z\d_-])/iu.test(input)
 let s=input.replace(/(?<!\p{L})(для (?:общения|переписки)|общаться|пообщаться|переписываться|общение)\s+(?:в|через)\s+(?:дискорд[ае]?|discord|дс|дис|ds)(?![\p{L}\d_]|\s*[:：\s-]\s*@?[a-z\d_])/giu,'$1 по почте')
 const label=/(?<![\p{L}\d_@.-])(?:(?:(?:на)?пишите|писать|напиши|свяжитесь|связь|для связи|мой|моя)\s*[:—-]?\s*)?(?:(?:мне\s+)?(?:в|на|по|через)\s+)?(?:дискорд[ае]?|discord|дс|дис|ds|дискорт|дискордe)(?![\p{L}\d_])(?:\s*[:：=–—-]\s*|\s+)(@?[a-z\d_-]+(?:\.[a-z\d_-]+)*(?:@[a-z\d_-]+(?:\.[a-z\d_-]+)*)?)(?![\p{L}\d_@-]|\.[\p{L}\d_])/giu
 s=s.replace(label,(m,addr)=>{
  if(/^(?:ft|tel|ds|discord|https?|www|gg|discord\.gg|discord\.com)$/i.test(addr)||/^\d+$/.test(addr)&&/^ds /i.test(m))return m
  longLabel=true
  const tag=addr.replace(/^@/,'')
  return (/общения|пообщаться|общаться/iu.test(input)&&/^в\s+(?:дискорде|дс|discord)/iu.test(m)?'по почте. ':'')+'Почта: '+tag
 })
 let missing=false
 s=s.replace(/(?<![\p{L}\d_@.-])(?:(?:(?:на)?пишите|писать|напиши|свяжитесь|связь|для связи|мой)\s*[:—-]?\s*)?(?:мне\s+)?(?:в\s+)?(?:дискорд[ае]?|discord|дс|дис|ds|дискорт)(?:\s*[:：-])?(?=\s*$|[.!?,;](?:\s|$))/giu,()=>{missing=true;return ' '})
 if(s!==input&&!missing)notes.push('Упоминание Discord заменено на почту.')
 return {s,longLabel,missing}
}
function language(s){
 if(/(?:ищу|ищем|познакомлюсь|нужна|в поисках|хочу найти|знакомства с)/iu.test(s)){
  s=s.replace(/(?<!\p{L})мурчалк(ой|ою|ами|у|и|а|е)(?!\p{L})/giu,(_,ending)=>'девушк'+ending.toLowerCase())
   .replace(/^(ищу|ищем|хочу найти)\s+девушка(?!\p{L})/iu,'$1 девушку')
   .replace(/^(ищу|ищем)\s+человека,?\s+с которым можно (?:приятно |хорошо )?провести время и (?:приятно )?пообщаться(?=[.!?,]|$)/iu,'$1 человека для приятного времяпрепровождения')
 }
 return s
}
// Expand the abbreviation only when the following noun determines its form.
const stateForms=new Map()
for(const [ending,nouns] of Object.entries({
 ая:'семья организация структура фракция служба компания работа сфера кобура цена охрана больница',
 ую:'семью организацию структуру фракцию службу компанию работу должность направленность сферу кобуру цену охрану больницу',
 ой:'семье семьей семьёй организацией структуре структурой фракцией службе службой компанией работе работой должности направленности сфере сферой кобуре кобурой цене ценой охране охраной больнице больницей',
 ый:'номер состав сектор орган служащий сотрудник транспорт жетон бронежилет заказ бюджет контракт',
 ого:'состава сектора органа служащего сотрудника транспорта жетона бронежилета заказа бюджета контракта',
 ом:'номере составе секторе органе транспорте бюджете учреждении ведомстве',
 ое:'учреждение предприятие имущество ведомство снаряжение обеспечение',
 ые:'семьи организации структуры фракции службы компании органы учреждения предприятия номера жетоны бронежилеты кобуры сотрудники',
 ых:'семей организаций структур фракций служб компаний учреждений предприятий органов номеров жетонов бронежилетов кобур сотрудников семьях организациях структурах фракциях службах компаниях учреждениях предприятиях органах',
 ым:'номером составом сотрудником жетоном бронежилетом семьям организациям структурам фракциям службам компаниям сотрудникам',
 ыми:'семьями организациями структурами фракциями службами компаниями сотрудниками'
})){
 for(const noun of nouns.split(' '))stateForms.set(noun,ending)
}
const shortFamily={фама:'семья',фаму:'семью',фаме:'семье',фамы:'семьи',фамой:'семьёй'}
function expandState(s){
 return s.replace(/(?<![\p{L}\d])(?:г[оo][сc]|gos)\.?\s*[-–]?\s*([а-яё]+)(?![\p{L}\d])/giu,(match,word,at)=>{
  const noun=shortFamily[word.toLowerCase()]||word.toLowerCase()
  let ending=stateForms.get(noun)
  if(!ending)return match
  const prior=s.slice(0,at).trimEnd()
  const genitive=/(?:^|\s)(?:из|от|для|у|вне|нет|без|член|лидер|глава|руководство|директор|начальник|работник[аи]?|сотрудник[аи]?|представител[ья]|состав|набор в состав)$/iu.test(prior)
  if(genitive&&/^(?:семьи|организации|фракции|компании|структуры|службы|кобуры)$/u.test(noun))ending='ой'
  if(genitive&&/^(?:учреждения|предприятия|номера)$/u.test(noun))ending='ого'
  if(/^(?:организации|фракции|компании)$/u.test(noun)&&/(?:^|\s)(?:в|на|к|о|при)$/iu.test(prior)&&!/(?:набор|набираем|приглашаем|вступлю) в$/iu.test(prior))ending='ой'
  if(noun==='номера'&&/(?:^|\s)(?:без|для|нет|стоимость|цена|покупка|продажа)$/iu.test(prior))ending='ого'
  if(/^(?:должность|направленность)$/u.test(noun)&&!/(?:^|\s)(?:на|про|имеет|ищу|получу|предлагаю|занимаю)$/iu.test(prior))ending='ая'
  return 'государственн'+ending+' '+noun
 })
}

// ПРО 2.5. Only normalize a copy of the body, after extracting contacts.
// Use whole words and known compounds so that e.g. "бандана" is unaffected.
const crimeRu=[
 /^кр(?:[аоэе][йи]|и)м(?:[аеыу]|ом|ами|ов|ах|ер(?:а|ы|ов|ом)?|ов(?:ая|ую|ой|ый|ые|ых|ом|ым|ое|ого)|ить)?$/u,
 /^криминал(?:а|у|ом|е|итет(?:а|у|ом|е)?|ьн(?:ый|ая|ое|ые|ую|ой|ого|ом|ым|ых|ыми|ому))?$/u,
 /^банд(?:а|ы|у|е|ой|ою|ам|ами|ах|ит(?:а|ы|у|е|ом|ов|ам|ами|ах|ск(?:ий|ая|ую|ой|ие|их|ого|ом|им|ими))?)?$/u,
 /^мафи(?:я|ю|и|ей|ею|й|ям|ях|ями|ози|озн(?:ая|ую|ый|ой|ое|ые|ых|ого|ом))$/u,
 /^г[аэе]нг(?:и|а|у|ом|е|ов|ам|ами|ах|ста|стер(?:а|у|ы|ов|ом|ами|ах)?)?$/u,
 /^опг$/u
]
const crimeEn=/^(?:[ck]rim(?:e|es|inal|inals|inality|inalny[yi]?)?|[ck]r[ae][iy]me?|g[ae]ng(?:s|sta|stas|ster|sters)?|maf{1,2}(?:ia|iya|ya|ija|iosi|ioso|ias)|banda|bandits?|opg)$/u
const toLatin25={с:'c',к:'k',г:'r',р:'r',и:'i',і:'i',м:'m',е:'e',а:'a',н:'n',о:'o',п:'n',у:'y',й:'y',ф:'f',1:'i',3:'e',4:'a',0:'o'}
const toCyrillic25={k:'к',r:'р',p:'р',a:'а',m:'м',e:'е',u:'и',i:'и',n:'н',b:'б',d:'д',f:'ф',y:'у',g:'г',o:'о',c:'с',t:'т',0:'о',1:'и',4:'а'}
const compound25=/(?:fam(?:ily|ilies|q)?|team|clan|familyq|org(?:anization)?|фам[ауеы]?|семь[яюие]|клан|состав|орг(?:анизаци[юия])?|фракци[юия])$/iu
function crimeWord(raw){
 const base=raw.replace(/^\d+|\d+$/g,'').replace(compound25,'')
 if(base.length<3||base==='band')return false
 if(crimeEn.test(base.replace(/[а-яёі0134]/gu,c=>toLatin25[c]||c)))return true
 const ru=base.replace(/[a-z014]/gu,c=>toCyrillic25[c]||c)
 return crimeRu.some(pattern=>pattern.test(ru))
}
function forbiddenTerm(s){
 const clean=s.normalize('NFKC').replace(/[\p{Cf}\p{M}]/gu,'')
 const tokens=[...clean.replace(/@/g,'a').matchAll(/[\p{L}\d]+/gu)]
 for(let i=0;i<tokens.length;i++){
  const first=tokens[i][0]
  if(crimeWord(first.toLowerCase()))return clean.slice(tokens[i].index,tokens[i].index+first.length)
  // Recognize names like CrimeFamily and MajesticGang.
  if(/[a-zа-яё][A-ZА-ЯЁ]/u.test(first)){
   for(const part of first.split(/(?<=[a-zа-яё])(?=[A-ZА-ЯЁ])/u))if(crimeWord(part.toLowerCase()))return part
  }
  // Reassemble split spellings such as c.r.i.m.e, кр-айм and г а н г.
  if(first.length>7||!/^[ckgbmoсгкбмо0]/iu.test(first))continue
  let joined=first.toLowerCase(),last=0
  for(let j=i+1;j<tokens.length&&joined.length<14;j++){
   const between=clean.slice(tokens[j-1].index+tokens[j-1][0].length,tokens[j].index)
   if(!/^[\s._*~|/\\·•–—-]{1,4}$/u.test(between))break
   const next=tokens[j][0].toLowerCase()
   if(/^\s+$/u.test(between)&&joined.length>=3&&compound25.test(next))break
   joined+=next
   if(crimeWord(joined))last=tokens[j].index+next.length
  }
  if(last)return clean.slice(tokens[i].index,last)
 }
 return ''
}
function review(raw,auto=false,channel='green',selection=[],counts=[]){
 const choices=[],questions=[]
 const original=raw.trim(),bad=[],warns=[],notes=[]
 const add=(list,rule,msg)=>{if(!list.some(x=>x.rule===rule))list.push({rule,msg})}
 const reject=(r,m)=>add(bad,r,m),warn=(r,m)=>add(warns,r,m)
 let s=original.replace(/\s+/gu,' ').trim().replace(/^\/(?:adv|wnews)\s+/i,'').replace(/^\[(?:продажа|покупка|аренда|услуги|куплю|продам|транспорт|знакомства|набор|реклама)\]\s*/iu,'')
 s=s.replace(/\*\*([^*\n]+)\*\*/gu,'$1')
 const emoji=/[\p{Extended_Pictographic}\uFE0F\u200d\p{Emoji_Modifier}]|[:;=][-^]?[)(DP]|[)(]{2,}|<3(?!\d)|(?<![\p{L}\d]):3(?!\d|[.,]\d|[$кk])|\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3/gu
 if(emoji.test(s)){s=s.replace(emoji,' ');notes.push('Смайлы удалены по п. 2.24.')}
 const mail=[],phones=[],invalid=[]
 // A number before a comma in copied game text is the sender's contact.
 let prefixPhone=''
 s=s.replace(/^(\d{5,8}|\d{4}[-–]\d{1,4})\s*[,;|]\s*(?=(?:ищу|ищем|в поисках|разыск|найдите|помогите|познакомлюсь|куплю|продам|продаю|покупаю|сдам|сниму|обменяю|набор|приглаша|предлагаю|требуется|нужен|нужна))/iu,(_,v)=>{
  const digits=v.replace(/[-–]/g,'')
  prefixPhone=digits.slice(0,4)+'-'+digits.slice(4)
  if(!auto)phones.push(prefixPhone)
  return ''
 })
 const labels=mailLabels(s,notes)
 s=language(labels.s)
 s=normalizeSearchText(s).replace(/(?<=\p{L})\s+([.,!?])/gu,'$1')
 if(/(?<!\p{L})(?:прдмт|прдмет|прдм|кпл|кплю|прдю|прдмтм)(?!\p{L})/iu.test(s))reject('2.18','В объявлении использованы сокращения. Название предмета и условия сделки нужно писать полностью.')
 if(/^(?:crime[\s_-]*fam[\s_-]*q|crimefamq)(?:\s+[\p{L}\d_.-]+)?[.,!\s]*(?:почта|тел|$)/iu.test(s))reject('2.15','Смысл короткой записи нельзя восстановить без существенного расширения текста.')
 const disguisedCourier=/(?:курьер\p{L}*|закладчик\p{L}*)[\s,–-]+(?:по |для |на |с )?(?:грин(?:а|ом|у)?|green)(?!\p{L})/iu.test(s)&&!/(?:грин|green)[ -](?:парк|park|street|стрит)/iu.test(s)
 if(disguisedCourier)reject('2.3','В объявлении о курьерах есть завуалированное упоминание наркотических веществ.')
 const person=personSearch(s)
 if(person)(person.reject?reject:warn)('2.27',person.msg)
 function push(ar,str){if(!ar.some(x=>x.toLowerCase()===str.toLowerCase()))ar.push(str)}
 s=s.replace(/(?<![\p{L}\d_.-])(?:почта(?:\s+для\s+связи)?\s*[:：-]?\s*)?([a-z\d_-]+(?:\.[a-z\d_-]+)*?)(?:@ds\.gg|\.ds\.gg)+(?![\w-]|\.[\w-])/giu,(_,name)=>{push(mail,name+'@ds.gg');return ' '})
 s=s.replace(/(?<!\p{L})почта(?:\s+для\s+связи)?\s*[:：-]?\s*([a-z\d_@-]+(?:\.[a-z\d_@-]+)*)/giu,(_,name)=>{
  if(/^[a-z0-9_-]+(?:\.[a-z0-9_-]+)*$/i.test(name))push(mail,name+'@ds.gg')
  else invalid.push('Почта: '+name)
  return ' '
 })
 s=s.replace(/(?<![\p{L}\d])(?:телефон для связи|тел(?:ефон)?\.?|связь|для связи|номер(?:\s+телефона)?|телефонный номер|phone|tel)\s*[:：-]?\s*(\+?\d+(?:\s*[-–]\s*\d+)?)(?![\p{L}\d]|[.,]\d|\s*\$)/giu,(full,num,offset,all)=>{
  if(/(?<!\p{L})(?:по |с |чей |его |е[её] )$/iu.test(all.slice(0,offset))&&person?.reject)return full
  if(/^номер\s+\d/iu.test(full)&&/(?:дом|бизнес|банкомат|квартир|автомобильн|транспортн|машины|офис|особняк|гараж)\S*\s*$/iu.test(all.slice(0,offset)))return full
  let n=num.replace(/\s/g,'').replace('–','-')
  if(/^\d{1,4}-\d{1,4}$/.test(n)&&n.length>=6)n=n.replace('-','')
  if(/^\d{5,8}$/.test(n))n=n.slice(0,4)+'-'+n.slice(4)
  if(/^(?:\d{1,4}|\d{4}-\d{1,4})$/.test(n))push(phones,n)
  else invalid.push('Телефон: '+num)
  return ' '
 })
 s=s.replace(/(?<![\p{L}\d.-])(\d{4}-\d{1,4})(?![\p{L}\d-])/gu,(full,p,offset,all)=>{
  if(person?.reject&&isPersonsNumber(all.slice(0,offset)))return full
  push(phones,p);return ' '
 })
 if(auto&&prefixPhone){
  const duplicate=phones.indexOf(prefixPhone)
  if(duplicate!==-1)phones.splice(duplicate,1)
  notes.push('Номер в начале строки учтён как прикреплённый телефон.')
 }
 const forbidden=forbiddenTerm(s)
 if(forbidden)reject('2.5','В объявлении запрещено употреблять «'+forbidden+'».')
 if(invalid.some(x=>x.startsWith('Телефон:')))reject('1.7','Допустимы 1–4 цифры или 4 цифры и ещё 1–4 через дефис.')
 const mailCheck=forbidden.includes('@')?s.replace(forbidden,' '):s
 if(invalid.some(x=>x.startsWith('Почта:'))||/(?:\S+@\S+|(?<!\p{L})почта(?!\p{L}))/iu.test(mailCheck))reject('1.6','Почту указывают в формате username@ds.gg.')
 if(/телефон(?: для связи)?\s*[:：]/iu.test(s))reject('1.7','Проверьте написание телефона и количество цифр.')
 if(/(?:хуй|пизд|fuck|huy|pizd|ebal|suka|bitch|tupoy|tupoi|idiot|mudak)/iu.test(mail.join(' ')))reject('2.26','Проверьте оскорбительный подтекст почты.')
 if(/(?<![\p{L}\d_@.-])(?:дс|дис|ds|дискорт)(?![\p{L}\d_])/iu.test(s))reject('1.6','Не удалось распознать адрес почты. Уточните имя у автора.')
 if(labels.missing&&!mail.length&&!invalid.length)warn('1.6','Автор упомянул почту без имени. Уточните адрес, если он нужен для связи.')
 const contacts=mail.length+phones.length+Number(!!auto)
 const gunShop=/(?:оружейн\p{L}* магазин|магазин\p{L}* оружия|ammu[- ]?nation)/iu.test(s)&&!/^(?:куплю|продам|продаю|покупаю)/iu.test(s)
 const businessAd=/^(?:в\s+)?(?:тату[ -]?салон[еа]?|банкомат[еа]?|магазин[еа]?|автосалон[еа]?|бар[еа]?|бизнес[еа]?|парикмахерск(?:ая|ой)|автомастерск(?:ая|ой))\s*(?:№|#|номер)\s*\d+(?!\d)/iu.test(s)&&/(?:комисси|цен[аыу]|скидк|приход|приглаш|выгодн|акци|открыт|жд[её]м|ассортимент)/iu.test(s)
 const advert=businessAd||gunShop||/реклам[аыу]\s+(?:бизнес|банкомат|магазин|кафе|ресторана|бара|мероприятия)|(?:приглаша(?:ю|ем)|открытие|жд[её]м вас|акция)\s+(?:в |на )?(?:бизнес|магазин|бар|кафе|ресторан|открытие|банкомат|мероприятие)|(?:выгодн|низк|минимальн)\S*\s+комисси\S*\s+в банкомате|^банкомат\s*(?:№|#)?\s*\d+/iu.test(s)
 const event=/(?:приглаша(?:ем|ю)|анонс|состоится|приходите|пройд[её]т|реклама|жд[её]м вас).{0,35}(?:мероприяти|турнир|встреч[ауи]|гонк[ауи]|вечеринк[ауи]|праздник|фестивал|концерт|розыгрыш|соревновани)|^(?:мероприятие|турнир|концерт|вечеринка|фестиваль|розыгрыш|гонка)(?!\p{L})/iu.test(s)
 const election=/предвыборн|голосуйте за|кандидат\S* в губернаторы/iu.test(s)
 const wnService=/услуг[иа]\s+(?:weazel news|wn)(?![a-z])/iu.test(s)
 const except=advert||event||election||wnService
 if(!contacts&&!except)reject('1.4','Нужна почта или телефон. Если номер прикреплён в игре, включите переключатель.')
 if(contacts>2)reject('1.5','Больше двух контактов с учётом автоматически прикреплённого номера.')
 if(auto&&phones.length&&contacts<=2)warn('1.5','Убедитесь, что указанный номер отличается от прикреплённого.')
 const contactNote=contacts?'Контактов '+contacts+' из 2'+(auto?' · Телефон прикреплён':'')+(mail.length?' · Почта учтена':''):'Контакт не указан'+(except?' · Действует исключение 1.4':'')
 if(/^(?:продам|продаю|продажа|хочу продать)/iu.test(s)){
  const before=s
  s=s.replace(/(?:^|[ ,.!;])(?:уже\s+)?выстав(?:ил[аи]?|лен[аоы]?)\s+на\s+(?:маркет(?:плейс)?[еа]?|мп)(?!\p{L})/giu,' ')
  if(s!==before)notes.push('Убрано упоминание о размещении на маркетплейсе.')
 }
 s=fixed(s).replace(/^я\s+(?=куплю|покупаю|продам|продаю)/iu,'')
 .replace(/^(?:покупка|хочу купить|приобрету|покупаю|куплю|куплу|куплб|куплую)(?=$|[\s,.])/iu,'Куплю')
 .replace(/^(?:продажа|хочу продать|продаю|продам|прадам|продамм|продамь)(?=$|[\s,.])/iu,'Продам')
 .replace(/^(?:сдам|сдаю)(?:\s+в\s+аренду)?(?=\s)/iu,'Сдам в аренду')
 .replace(/^(?:арендую|сниму|возьму в аренду)(?=\s)/iu,'Возьму в аренду')
 .replace(/^(?:меняю|обменяю)(?=\s)/iu,'Обменяю')
 .replace(/^(Куплю) (дом|бизнес|банкомат) любой(?=$|[,. ])/iu,'Куплю любой $2')
 .replace(/(?<!\p{L})(?:авто|а\/м)(?!\p{L})/giu,'автомобиль')
 .replace(/(?<!\p{L})фам(а|у|ы|е)(?!\p{L})/giu,(_,v)=>({а:'семья',у:'семью',ы:'семьи',е:'семье'})[v.toLowerCase()])
 .replace(/(?<!\p{L})шмот(?:ки)?(?!\p{L})/giu,'одежду')
 .replace(/(?<!\p{L})(?:без тюнинга|не тюнингован(?:а|о|ный|ная)?)(?!\p{L})/giu,'')
 .replace(/(?<!\p{L})(?:частичн(?:ый тюнинг|ая комплектация)|частичный тюн)(?!\p{L})/giu,'в частичной комплектации')
 .replace(/(?<!\p{L})(?:базов(?:ый тюнинг|ая комплектация))(?!\p{L})/giu,'в базовой комплектации')
 .replace(/(?<!\p{L})(?:(?:полный|полное)\s+(?:тюнинг|тюнингование)|фулл?(?:\s*тюн(?:инг)?)?|фт|full\s*tuning|ft)(?!\p{L})/giu,'FT')

 .replace(/(?<!\p{L})бюд(?:жет|жэт|жетт|ж|жед|жэтт)(?!\p{L})/giu,'бюджет')
 .replace(/(?<!\p{L})торг\s+(?:уместен|есть|возможен)(?!\p{L})/giu,'Возможен торг')
 .replace(/(?<!\p{L})(\d+)\s*(кг\.?|шт\.?|г\.?\s*м\.?)(?!\p{L})/giu,(_,n,k)=>n+' '+plural(n,/кг/iu.test(k)?['килограмм','килограмма','килограммов']:/шт/iu.test(k)?['штука','штуки','штук']:['гаражное место','гаражных места','гаражных мест']))
 s=expandState(s)
 if(/(?<![\p{L}\d])г[оo][сc](?![\p{L}\d])/iu.test(s))warn('2.18','Уточните, к чему относится «гос», и раскройте сокращение.')
 const beforeUpgrades=s
 s=resolveLevels(s,counts,questions,warn)
 s=upgradeCounts(s,warn)
 if(s!==beforeUpgrades)notes.push('Характеристики исправлены по ПРО 1.14.')
 s=s
 .replace(/(?<!\p{L})(дом|бизнес|квартиру|квартира|особняк|банкомат|гараж|офис)\s*(?:(?:№|#|номер)\s*)?(\d{1,4})(?![\d$]|\s*\$|[.,]\d|\s*(?:гаражн|[кk]{1,3}(?!\p{L})|тыс|млн|млрд))/giu,(_,a,b)=>a.toLowerCase()+' №'+b)
 // Keep a house number separate from its list of improvements.
 s=s.replace(/((?:дом|особняк|квартиру)(?: №\d+)?)\s+(?:с (кухней|кладовкой|складом|мастерской)|(кухня|кладовка|склад|мастерская))\s+(?=с |на )/giu,
  (_,base,a,b)=>base+'. '+(/кухн/iu.test(a||b)?'Кухня':/кладовк/iu.test(a||b)?'Кладовка':/склад/iu.test(a||b)?'Склад':'Мастерская')+' ')
 .replace(/((?:конфорк|полк)(?:ой|ами)|рабоч(?:ее место|их места?))\s+(\d+ гаражн)/giu,'$1, $2')
 .replace(/(конфорк(?:ой|ами)|полк(?:ой|ами)|рабоч(?:ее место|их места?))\s+и\s+(складом|кладовкой|мастерской|кухней)\s+(?=с |на )/giu,
  (_,last,next)=>last+', '+(/кухн/iu.test(next)?'кухня':/кладовк/iu.test(next)?'кладовка':/склад/iu.test(next)?'склад':'мастерская')+' ')
 const sell=/^(?:Продам|Сдам в аренду)(?!\p{L})/iu.test(s),buy=/^(?:Куплю|Возьму в аренду)(?!\p{L})/iu.test(s)
 const trade=/^Обменяю(?!\p{L})/iu.test(s),rent=/^(?:Сдам в аренду|Возьму в аренду)/iu.test(s)
 const deal=sell||buy||trade,valueKey=buy?'Бюджет':'Цена'
 const fundedService=/бюджетн\S* ассигнован|за сч[её]т бюджета/iu.test(s)
 const serviceOffer=!deal&&!wnService&&!fundedService&&/^(?:(?:(?:предоставляю|предлагаю|оказываю|предоставляем|предлагаем|оказываем)\s+)?услуг[иу]\s+(?!цен[ау]|стоимость|бюджет)\p{L}|работаю (?:водителем|механиком))/iu.test(s)
 const priced=sell||buy||serviceOffer
 let values=[],bargain=false
 if(sell)s=s.replace(/(?<!\p{L})(?<!без )(?<!возможен )торг(?=[.,! ]*$)/iu,'Возможен торг')
 s=s.replace(/(?<!\p{L})возможен торг(?!\p{L})/giu,()=>{bargain=true;return ' '})
 function extract(m,label,v){
  const key=priced?valueKey:/бюджет/iu.test(label)?'Бюджет':'Цена'
  const value=/\d/.test(v)?money(v):key==='Цена'?'договорная':'свободный'
  if(!value)return m
  values.push(key+': '+value)
  return ' '
 }
 if(buy)s=s.replace(/(?<!\p{L})б\.?(?=\s+договорн)/iu,'бюджет')
 // A range is an explicit condition, not a missing price or a single amount.
 const range=priced&&hasPriceRange(s)
 if(buy)s=s.replace(/(?<!\p{L})бюджет\s*[:：]?\s*до\s+(?=\d)/iu,'бюджет ')
 if(!range)s=s.replace(new RegExp('(?<![\\p{L}\\d])(цена|цену|бюджет|стоимость|по цене'+(deal||serviceOffer?'|за':'')+')\\s*[:：=–—-]?\\s*('+amount+'|'+flexible+')(?=$|[ ,.;!?])','giu'),extract)
 if(priced)s=s.replace(/(?<!\p{L})(?:цена|цену|бюджет|стоимость)\s*[:：=–—-]?\s*(?:не указан[ао]?)?[.,;\s]*$/iu,'')
 if(!range&&!values.length&&priced){
  // Only treat a trailing amount as a price after the model designation.
  const tail=new RegExp('^(?:'+flexible+'|'+amount+')$','iu')
  const input=fixed(s)
  const dealName=input.replace(/^(?:Куплю|Продам|Сдам в аренду|Возьму в аренду)\s+/iu,'')
  if(!knownVehicle(dealName)&&!clothMap.has(norm(dealName))){
   for(const m of [...input.matchAll(/\s+(?=[\p{L}\d$])/gu)].reverse().slice(0,10)){
    const v=input.slice(m.index).trim()
    if(!tail.test(v))continue
    if(/\d/.test(v)){
     if(!/[$кk]|тыс|млн|млрд|миллион|лям/iu.test(v)&&!/^(?:\d{5,}|\d{1,3}(?:[. ,]\d{3})+)$/.test(v)){
      if(!/^\d{4}$/.test(v)||/^(?:19|20)\d\d$/.test(v))continue
      const stem=fixed(input.slice(0,m.index)).replace(/^(?:Куплю|Продам|Сдам в аренду|Возьму в аренду)\s+/iu,'')
      if(!knownVehicle(stem)&&!clothMap.has(norm(stem))&&!/^стальной мультитул$/iu.test(stem)&&!serviceOffer)continue
     }
     const digits=v.replace(/^\$\s*/,'').replace(/\s*(?:[кk]+|тыс\S*|млн|млрд|миллион\S*|лям\S*|\$)\s*$/iu,'').trim()
     if(digits.includes(' ')&&!/^\d{1,3}(?: \d{3})+$/.test(digits))continue
     const before=input.slice(0,m.index).trim()
     if(!money(v))continue
     if(/\d$/.test(before)&&/^\d{3}(?: |$)/.test(digits)&&!/№\d+$/.test(before)&&!knownVehicle(before.replace(/^(?:Куплю|Продам|Сдам в аренду|Возьму в аренду)\s+/iu,'')))continue
    }else if(/^(?:равно|важно)$/iu.test(v))continue
    if(extract(v,valueKey,v)===' '){
     s=input.slice(0,m.index)
     if(buy&&/\d/.test(v))s=s.replace(/\s+до$/iu,'')
    }
    break
   }
  }
 }
 s=fixed(s).replace(/\s*[,;]\s*[,;.]+/gu,'. ').replace(/\s+\./gu,'.').replace(/\.{2,}/g,'.').trim()
 if(priced&&!values.length){
  // ПРО 1.8, 4.1.2 and 4.3.1. Keep unresolved monetary terms for review.
  const unresolved=range
   ||/(?<!\p{L})(?:цен[ауые]|бюджет|стоимость|бесплатно|даром|тысяч[аиу]?|(?:миллион|миллиард|доллар|лям)(?:а|ов)?|млн|млрд|тыс|usd)(?!\p{L})/iu.test(s)
   ||/(?<!\p{L})\$|\$(?!\p{L})|(?<![\p{L}\d])\d+\s*(?:[кk]{1,3}|[мm])(?![\p{L}\d])|(?<!\p{L})(?:за|до|от)\s*\d+(?:[.,]\d+)*$/iu.test(s)
  if(unresolved)warn('1.8','Проверьте условия оплаты. Укажите одну сумму или согласуйте формулировку с автором.')
  else if(!/^(?:Куплю|Продам|Сдам в аренду|Возьму в аренду)$/iu.test(s)){
   const added=buy?'Бюджет: свободный':'Цена: договорная'
   values.push(added)
   notes.push('Автоматически добавлено «'+added+'».')
  }
 }
 if(values.length>1&&!advert)warn('1.8','Проверьте, какая из указанных сумм относится к товару.')
 if(trade&&(values.length||/\d\s*\$|доплат[аыуе]|(?:цена|бюджет)\s*:/iu.test(s)))reject('4.1.8','При обмене не указывают цену или бюджет.')

 if(election)warn('1.10','Агитация разрешена лишь за день до выборов губернатора. Проверьте дату.')
 if(event){
  if(/(?<!не)обязательн\S* (?:денежн\S* )?(?:взнос|плат[аёе]ж)|(?<!добровольный )взнос за участие|вход платный|платный вход|вступительный взнос/iu.test(s))reject('4.5.2','Нельзя требовать денежный взнос за участие.')
  warn('4.5.1','Сверьте название мероприятия, место и призовой фонд, если он есть.')
 }
 const familyLead=/^(?:государственная )?(?:семья|организация)\s+(?:[«"“][^»"”]+[»"”]|[\p{L}\d_-]+)\s+(?:(?:проводит|вед[её]т|открывает|объявляет|начинает)\s+набор|набирает)/iu.test(s)
 const recruit=familyLead||/(?:набор|набира[юе]|приглаша[юе]).{0,55}(?:семь[юяи]|организаци[юяи])|(?:ищу|ищем|требуются|требуется).{0,35} в (?:нашу |мою |свою )?(?:государственную )?(?:семью|организацию)(?!\p{L})/iu.test(s)
 const bans=[
 [/(?:из|с)\s+(?:друг\p{L}*|соседн\p{L}*|ин\p{L}*)\s+(?:штат\p{L}*|территори\p{L}*|стран\p{L}*)|(?:прив[её]з\p{L}*|достав\p{L}*)\s+издалека|почтов\p{L}+\s+переписк|из[- ]за границы|из зарубежья/iu,'2.30','Запрещены указания на внешние источники товаров, услуг или досуга.'],
 [/(?:секретн\p{L}*|нелегальн\p{L}*|запрещ[её]нн\p{L}*) (?:шифр|кодировк|код для)|зашифрованн\p{L}* сообщени/iu,'2.22','В тексте есть указание на скрытую передачу информации.'],
 [/(?:передаю|переда[её]м|передать)\s+.{0,30}привет|(?:^|\s)привет(?: всем| семье| [A-Z])|^с праздником/iu,'2.13','Не допускаются приветы или личные обращения.'],
 [/оружи[еяю]|пистолет|(?<!\p{L})автомат(?:а|ы|ов|ом)?(?!\p{L})|винтовк|боеприпас|патрон(?:ы|ов|а|ами)|дробовик|спец\.?\s*средств|электрошокер|heavy pistol|хэвик|ак[- ]?47|гранат[уы]|наручники/iu,'2.2','Упоминание оружия, спецсредств или боеприпасов.'],
 [/наркотик|наркотическ|кокаин|марихуан|гашиш|мефедрон|героин(?![яи])|амфетамин|каннабис|конопл|(?<!\p{L})наркот[ау](?!\p{L})/iu,'2.3','Упоминание наркотических веществ запрещено.'],
 [/интимн|проституц|криминальн.{0,15}услуг|услуги киллера/iu,'2.6','Нельзя рекламировать интимные или криминальные услуги.'],
 [/казино|азартн\S* игр|ставки на спорт|букмекер/iu,'2.8','Реклама азартных игр запрещена.'],
 [/от (?:имени|лица) (?:друга|знакомого|гражданина|подруги|знакомой|другого|[a-z]{2,} [a-z]{2,})|по просьбе (?:друга|подруги)|(?:ищу|познакомлю) (?:девушку |парня )?для (?:друга|подруги)/iu,'2.11.1','Объявление подано от имени другого гражданина.'],
 [/переда[юёмть]+ привет|^привет(?:[, !]|$)|поздравля[юе]|с дн[её]м рождения/iu,'2.13','Личные обращения и поздравления запрещены.'],
 [/выкуп(?:лю|аем|аю|а)? (?:вс[её]|любое имущество|под (?:0|ноль))|скуплю вс[её]|выкуп\p{L}*.{0,16}под (?:0|ноль)/iu,'2.16','Запрещён выкуп всего имущества.'],
 [/(?<!\p{L})(?:ху[йеёя]\p{L}*|ебать|пизд\p{L}*|бля(?:дь|ть)?|долбо[её]б\p{L}*|идиот(?:ы|ов)?|мудак\p{L}*)(?!\p{L})/iu,'2.17','В тексте есть брань или оскорбления.'],
 [/не (?:ходите|покупайте|посещайте)|худш(?:ий|ая|ее) (?:магазин|сервис|бизнес|место)/iu,'2.21','Антиреклама запрещена.'],
 [/дискорд|discord|телеграм|telegram|https?:\/\/|\bOOC\b|(?<!\p{L})оос(?!\p{L})|реальные деньги|за рубли|вне игры/iu,'1.3','В тексте есть информация вне игрового мира.']
 ]
 for(const [pattern,rule,msg] of bans){
  if(rule==='2.2'&&gunShop&&!/(?:продам|куплю|продаю|покупаю)/iu.test(s))continue
  if(pattern.test(s))reject(rule,msg)
 }
 if((sell&&!rent||/прода[её]тся|прода[юе]|продаж[аиу]|продам/iu.test(s))&&/(?:контрабанд|краден\p{L}*|украден\p{L}*|нелегальн\p{L}*|незаконн\p{L}*|для (?:взлома|ограблени|угона|кражи)|отмычк|связа\p{L}* с криминал)/iu.test(s))reject('2.29','Нельзя продавать предметы, связанные с нелегальной деятельностью.')
 if(!election&&/политическ\p{L}* (?:агитац|парт|пропаганд|митинг|дебат)|призываю (?:свергнуть|к беспорядкам)/iu.test(s))reject('2.17','Запрещены политические и провокационные темы.')
 if(!recruit&&!advert&&!election&&/(?:от семьи|для семьи|принадлежит семье|от организаци[ий]|по поручению семьи|гражданин[ау]? [a-z]{2,} [a-z]{2,})/iu.test(s))reject('2.11','В объявлении есть отсылка к третьему лицу, семье или организации.')
 if(/(?:автомобильн\p{L}* номер|номерн\p{L}* знак|госномер|государственн\p{L}* номер|номер на авто).{0,20}(?:fuck|suka|huy|idiot|pizd|mudak|ebal)/iu.test(s))reject('2.23','Проверьте автомобильный номер на оскорбительный подтекст.')
 if(/(?:продаю|продам|продажа)(?!\p{L})/iu.test(s)&&/(?:куплю|покупаю|покупка)(?!\p{L})/iu.test(s))reject('2.7','Нельзя объединять покупку и продажу.')
 if(deal&&/гос(?:ударственн\S*)?\.?\s*(?:кобур|жетон|бронежилет)|полицейск\S* жетон/iu.test(s))reject('2.10','Сделки с государственным снаряжением запрещены.')
 if(/от (?:имени|лица) семьи/iu.test(s)&&!recruit)reject('2.12','Текст подан от лица семьи вне набора.')
 if(/(?:кухн|склад|кладовк|мастерск)\S* \d+(?:-?(?:го|й))?\s*(?:ур|лвл)|заточен\S* на \d+|уров(?:ень|ня) (?:кухни|склада|кладовки|мастерской)|(?:кухн|склад|кладовк|мастерск)\S* (?:уровня|уровень) \d/iu.test(s))warn('1.14','Вместо уровня уточните количество конфорок, полок, рабочих мест или заточек.')
 if(recruit){
  s=s.replace(/(семья|организация|семью|организацию)\s*["«“]([^"»”]+)["»”]/iu,'$1 $2')
  s=s.replace(/(семь[юяи]|организаци[юяи])\s+([a-zа-яё][\p{L}\d_-]*)/giu,(_,kind,name)=>kind+' '+name[0].toUpperCase()+name.slice(1))
  if(!/(?:семь[юяи]|организаци[юяи])\s+(?!(?:возраст|от |с |по |для |вед[её]тся|без ))[\p{L}\d]/iu.test(s))reject('4.2.1','Укажите название семьи или организации.')
  else if(/организаци/iu.test(s)){
   if(/незарегистрированн\p{L}* криминальн|криминальн.{0,35}без регистрации/iu.test(s))reject('4.2.2','Набор в незарегистрированную криминальную организацию запрещён.')
   else if(/криминальн/iu.test(s))warn('4.2.2','Проверьте регистрацию криминальной организации.')
   warn('4.2.3','Сверьте название организации с реестром предприятий.')
  }
 }
 const job=/^(?:трудоустроюсь|устроюсь на работу|ищу работу)\s+[\p{L}-]{3,}/iu.test(s)
 const seeking=job||/^(?:ищу|ищем|нужен|требуется|нужны|требуются) (?:услуг|водител|механик|адвокат|юрист|таксист|охранник|перевоз)/iu.test(s)
 const service=/услуг[аиу]|предлагаю помощь|работаю (?:водителем|механиком)/iu.test(s)&&!seeking
 const dating=/познакомлюсь|ищу (?:отношени|пару|девушку|парня|вторую половин|мужчину|женщину|молодого человека)|ищу (?:человека|подругу|друга) для (?:знакомств|отношени|общени|приятного времяпрепровождения)|в поисках (?:девушки|парня|отношени)/iu.test(s)
 if(service&&!wnService){
  if(!values.length&&!fundedService)reject('4.3.1','Укажите цену услуги. Исключение действует при оплате из бюджета.')
  if(/^(?:предлагаю |оказываю |реклама )?услуг[аиу]$/iu.test(s))reject('4.3.1','Укажите вид услуги и цену.')
 }
 if(wnService)warn('3.10','Убедитесь, что услуга Weazel News задокументирована.')
 if(/(?:[А-ЯЁ][а-яё]+)\s+[А-ЯЁ][а-яё]+\s+(?:паспорт|телефон)/u.test(original)&&!recruit)warn('2.25','Проверьте написание имени латиницей.')
 if(/(?:по имени|меня зовут|мо[её] имя)\s+[а-яё]{2,}/iu.test(s)||/[Гг]ражданин[ау]?\s+[А-ЯЁ][а-яё]{2,}\s+[А-ЯЁ][а-яё]{2,}/u.test(s))reject('2.25','Личные имена указываются латиницей.')
 if(!deal&&!service&&!seeking&&!recruit&&!event&&!advert&&!election&&!dating&&!bad.length&&!person){
  if(/набор|открыт[ао]? ваканси|ищем сотрудник|реклам|предлагаю|сда[юём]|приобрет|купить|продать|аренд|прода[её]тся|поиск |ищу |требуется |приглаша|знакомств|продаж|обмен|принимаем|собеседовани|купл[яю]|сним[ау]|куп[ия]|куплю/iu.test(s))warn('2.1','Уточните цель объявления и проверьте допустимость по ПРО.')
  else reject('2.1','Укажите разрешённую цель объявления по ПРО.')
 }
 let action=s.match(/^(?:Куплю|Продам|Возьму в аренду|Сдам в аренду|Обменяю)(?!\p{L})/iu)?.[0]||''
 let subject=fixed(s.slice(action.length))
 let tuning=''
 if(deal||knownVehicle(subject.replace(/\s+FT$/iu,''))){
  const kit=subject.match(/[., ]+(?:в комплект также входит|в комплекте|дополнительно|дополнительные элементы)\s*[:–-]?\s*(.+)$/iu)
  if(kit){
   subject=fixed(subject.slice(0,kit.index))
   tuning='В комплект также входит: '+fixed(kit[1])
   const modules=kit[1].split(/[,;]|\s+и\s+/iu)
   if(!modules.every(v=>/^(?:тонировка|винил|автопилот|GPS[- ]трекер|сигнализация|шокер|откидная рамка|бесключевой доступ|неоновая подсветка|диски с элементами LED-подсветки)$/iu.test(fixed(v))))warn('4.1.4','Сверьте полные названия дополнительных элементов тюнинга.')
  }
  const noModel=/^(?:(?:автомобиль|машин[ау]|мотоцикл|тачк[ау]|транспорт(?:ное средство)?|болид)(?:\s+марки)?(?:\s*[\d№#-]+)?)(?:\s+(?:FT|в (?:стандартной|базовой|частичной) комплектации))?$/iu.test(subject)
  if(noModel)reject('2.19','У транспорта отсутствует полное название. Уточните марку и модель из каталога.')
  if(!noModel&&/(?:комплектаци|тюнинг|тюн(?:а|ом)?(?!\p{L}))/iu.test(subject.replace(/в (?:базовой|частичной) комплектации/giu,'')))warn('4.1.4','Допустимы «в базовой комплектации», «в частичной комплектации» или FT. Без тюнинга комплектацию опустите.')
  const property=/(?<!\p{L})(?:дом(?:а|ик)?|особняк|бизнес|банкомат|квартир[ауые]?|офис|гараж|недвижимость|склад|кладовк[ауи]?|мастерск(?:ая|ую)|кухн[яю]|апартаменты)(?!\p{L})/iu
  const cloth=/одежд|куртк|штан|шорт|рюкзак|кроссов|свитшот|худи|футболк|рубашк|головной убор|ботинк|шляп|шапк|юбк|шуб[ау]|маск[ау]|жакет|толстовк|жилет|пуховик|свитер|брюк|джинс|балаклав|кепк|перчатк/iu
  if(!subject||/^(?:любой|что-нибудь|.+товар)$/iu.test(subject))reject('4.1.1','Укажите предмет сделки.')
  if(!trade&&(/люб(?:ой|ого|ых) (?:цвет|модел|размер|фасон)|люб(?:ую|ые|ое|ой) (?:сумк|рюкзак|куртк|штан|одежд|обув|предмет|автомобил)|(?:разн\p{L}*|всех) цветов/iu.test(subject)||/цвет\s*[:–-]?\s*\p{L}+[ ,]+(?:и |или )?(?:бел|ч[её]рн|голуб|зел[её]н|красн|син|ж[её]лт|сер|розов|оранжев|коричнев|фиолетов)/iu.test(subject)))reject('2.4','Укажите один конкретный товар одного цвета.')
  if(rent&&(property.test(subject)||cloth.test(subject)||/топор|кирк[ауи]|предмет|сумк|инструмент|удочк|лопат[ау]|телефон|станок|оборудовани/iu.test(subject)))reject('2.28','В аренду разрешён только транспорт.')
  if(!rent&&sell&&property.test(subject)&&!/(?:№|номер|#)\s*\d+/iu.test(subject))reject('4.1.5','Для продажи нужен номер объекта.')
  let parts=trade?subject.split(/\s+на\s+/iu):subject.split(/\s+(?:и|или|плюс)\s+|\s*\+\s*|,\s+(?=(?:куплю|продам|дом|бизнес|квартир|банкомат|(?:авто|машин)|[a-z]))/iu)
  if(!trade&&parts.length>1&&property.test(parts[0])&&parts.slice(1).every(x=>propertyFeature.test(fixed(x))||questions.some(q=>fixed(q.match)===fixed(x))))parts=[subject]
  if(trade&&parts.length!==2)reject('4.1.8','Укажите, что отдаёте и что хотите взамен.')
  const kinds=[]
  function piece(src){
   let q=fixed(src)
   if(noModel)return q
   if(/(?<!\p{L})(?:прдмт|прдмет)(?!\p{L})/iu.test(q))return q.replace(/(?<!\p{L})(?:прдмт|прдмет)(?!\p{L})/giu,'предмет')
   if(/^комплект одежды\s*[#№]?\s*\d+$/iu.test(q)){
    warn('2.19','Это номер комплекта. Уточните полное название предмета на маркетплейсе.')
    kinds.push('одежда');return q
   }
   if(/^стальной мультитул$/iu.test(q)){kinds.push('предмет');return 'стальной мультитул'}
   const extra=q.match(/\s+(?:вместимость(?:ю)? \d+ килограмм(?:ов|а)?|FT|в базовой комплектации|в частичной комплектации|в базе|база|с пробегом(?:\s+.*)?|с номером\s+.+)$/iu)?.[0]||''
   const name=stripVehicle(fixed(q.slice(0,q.length-extra.length)))
   const key=norm(translit(name))
   let car=map.get(key),item=clothMap.get(norm(name))
   if(!car&&!item&&key.length>=3&&/^[a-z0-9]+$/.test(key)&&/[a-z]/.test(key)&&/\d/.test(key)){
    const matches=carList.filter(x=>x.keys[2]===key&&x.r&&x.keys[1].endsWith(key))
    if(matches.length===1){
     car=matches
     notes.push('Полное название модели восстановлено по каталогу (ПРО 2.19).')
    }
   }
   if(!item&&!car){
    const variants=vehicleVariants(name)
    if(variants.length)car=variants
   }
   if(!car&&!item&&key==='mclarens1'){
    warn('2.19','McLaren S1 не найден. В каталоге есть McLaren W1 (Leslie M1). Уточните модель у автора.')
   }
   if(item&&/^(?:худи|маска|майка|футболка|кроссовки|рюкзак|очки|перчатки)$/iu.test(name))warn('2.19','Уточните точное название и цвет одежды в каталоге.')
   if(car?.length){
    kinds.push('транспорт')
    if(car.some(a=>a.n!==car[0].n)){
     const index=choices.length,selected=car.find(a=>a.id===selection?.[index])
     const label=commonTitle(car)||name
     choices.push({name,label,options:car,selected:selected?.id||''})
     if(!selected){
      warn('2.19','Уточните версию автомобиля. Для публикации нужно полное название с маркетплейса.')
      return (/марки\s+/iu.test(q)?'автомобиль марки ':'')+label+extra.replace(/^ (?:база|в базе)$/iu,' в базовой комплектации')
     }
     car=[selected]
    }
    let official=car[0].n
    if(car.some(a=>a.sale===false))warn('1.12','Для этой модели продажа недоступна. Уточните возможность сделки.')
    else if(car.some(a=>!a.t))warn('1.12','Передача модели недоступна. Отдельно уточните условия сделки.')
    if(official!==name&&!choices.some(c=>c.selected===car[0].id))notes.push('Модель сверена с каталогом.')
    return (/марки\s+|^(?:автомобиль|машин[ау]) /iu.test(q)&&!choices.some(c=>c.selected===car[0].id)?'автомобиль марки ':'')+official+extra.replace(/^ (?:база|в базе)$/iu,' в базовой комплектации')
   }
   if(item?.length){
    kinds.push('одежда')
    if(rent)reject('2.28','В аренду разрешён только транспорт.')
    const names=new Set(item.map(([a,i])=>a.v[i][0]))
    if(names.size===1)return [...names][0]+extra
    warn('2.19','Уточните название и вариант одежды в каталоге.')
    return q
   }
   if(property.test(q)){
    if(/(?:автомобиль|машин[ау]|мотоцикл|рюкзак|куртк[уа])/iu.test(q))warn('2.4','Убедитесь, что в тексте один предмет сделки.')
    kinds.push(/банкомат/iu.test(q)?'банкомат':/бизнес/iu.test(q)?'бизнес':'недвижимость');return q.replace(/^(любой |любую )?(дом|бизнес|банкомат|особняк|квартиру|гараж)(?!\p{L})/iu,x=>x.toLowerCase())}
   if(q){
    if(/^(?:автомобиль |машину |машина )?(?:марки )?(?:[a-z]{1,3}\d{1,3}|\d+|bmw|mercedes|mclaren|leslie|lamborghini|blau & weiss|molsheim)$/iu.test(q))reject('2.19','Нужно полное название с маркетплейса. Выберите точную модель в каталоге.')
    else if(/^(?:автомобиль|машину|машина|транспорт|вещи|одежду|товар|рюкзак|футболку|куртку|обувь)$/iu.test(q))reject('2.4','Слишком общее название товара.')
    else if(!bad.some(x=>['2.18','2.2','2.3','2.10','2.29','2.30','2.4','2.28','2.23'].includes(x.rule)))warn('2.19','Полное название не подтверждено. Сверьте его с каталогом или маркетплейсом.')
    kinds.push(cloth.test(q)?'одежда':null)
   }
   return q
  }
  if(!trade&&(map.has(norm(translit(subject)))||clothMap.has(norm(subject))))subject=piece(subject)
  else if(!trade&&parts.length>1){
   parts.forEach(piece)
   if(kinds.length>1&&kinds.every(Boolean)||/(?:куплю|продам).*(?:куплю|продам)/iu.test(s)||/ (?:или|и) (?:ч[её]рн|бел|красн|син|зел[её]н)/iu.test(subject))reject('2.4','В объявлении допустим один товар одного цвета.')
   else warn('2.4','Проверьте, что указан один товар и один цвет.')
  }else subject=parts.map(piece).join(' на ')
  if(trade&&kinds[0]&&kinds[1]&&kinds[0]!==kinds[1])reject('2.20','Допустим обмен только в пределах одной категории.')
  if(rent&&!kinds.includes('транспорт')&&!bad.some(x=>x.rule==='2.28'))warn('3.5','Уточните модель транспорта для аренды.')
  if(tuning&&!kinds.includes('транспорт'))warn('4.1.4','Проверьте модель автомобиля и название каждого дополнения.')
  s=(action+' '+subject).trim()
 }
 if(!clothMap.has(norm(subject))){
  const family=recruit?s.match(/семь[юяи]\s+([^\s,.]+)/iu)?.[1]:''
  const prior=s
  s=s.replace(/[А-ЯЁа-яё]+/gu,(w,offset)=>{
   if(w===family||w==='ИП'||!/[А-ЯЁ]{2}/u.test(w))return w
   return offset===0||/[.!?]\s*$/.test(prior.slice(0,offset))?w[0].toUpperCase()+w.slice(1).toLowerCase():w.toLowerCase()
  })
  if(prior!==s)notes.push('Исправлен верхний регистр по ПРО 2.9.')
 }
 if(/(?<!\p{L})(?:шт|кг|г\.м\.|тс|т\/с|зп|договорн\.|мп)(?!\p{L})/iu.test(s))warn('2.18','Раскройте сокращения. Разрешены FT и ИП.')
 const pieces=[s,tuning,...values,bargain?'Возможен торг':'',...mail.map(x=>(labels.longLabel?'Почта для связи: ':'Почта: ')+x),...phones.map(x=>'Телефон: '+x),...invalid]
 let text=pieces.map(fixed).filter(Boolean).map(x=>x.replace(/^\p{L}/u,c=>c.toUpperCase())+(/[!?]$/.test(x)?'':'.')).join(' ')
 if(!text)text=original
 if(!fixed(s)||/^[\p{P}\s\d]+$/u.test(s))reject('2.1','Нет содержательной части объявления.')
 if(count(text)>300)reject(channel==='sms'?'1.9.1':'1.9','После редактирования превышен лимит на '+(count(text)-300)+' симв.')
 if(Math.abs(count(text)-count(original))>80&&Math.abs(count(text)-count(original))>count(original)*.5)warn('2.15','Сравните длину текстов. При существенной разнице откажите в публикации.')
 // Report a prohibited rental even when no phone was attached.
 const rental=bad.findIndex(x=>x.rule==='2.28')
 if(rental>0&&bad[0].rule==='1.4')bad.unshift(...bad.splice(rental,1))
 return {text,contacts,contactNote,notes,bad,warns,choices,questions,kind:bad.length?'reject':warns.length?'warn':'ok'}
}
return {search,review,addClothes,count,words,plural}
})();
