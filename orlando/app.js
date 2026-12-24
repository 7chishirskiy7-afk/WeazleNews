'use strict';
const workApp=document.getElementById('workApp')
const activeDoc=()=>workApp.ownerDocument, activeWin=()=>activeDoc().defaultView||window
const isMini=()=>workApp.classList.contains('compact')
const $=id=>activeDoc().getElementById(id), el=(name,cl='',content='')=>{const a=activeDoc().createElement(name);a.className=cl;a.textContent=content;return a}
const src=$('source'),draft=$('draft'),auto=$('auto'),aux=$('aux'),cat=$('catalog'),detail=$('detail'),auxBody=$('auxBody')
function button(cl,html,handler,title){
 const b=el('button',cl);b.innerHTML=html;b.onclick=handler
 if(title){b.setAttribute('aria-label',title);b.title=title}
 return b
}
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('orlando.'+key))??fallback}catch{return fallback}}
const save=(key,v)=>{try{localStorage.setItem('orlando.'+key,JSON.stringify(v))}catch{toast('Хранилище браузера недоступно. Изменения сохранятся до перезагрузки.')}}
let toastId
function toast(msg){
 const t=$('toast');(activeDoc().querySelector('dialog[open]')?(detail.open?detail:aux.open?aux:cat):workApp).append(t)
 t.hidden=false;t.textContent=msg;clearTimeout(toastId);toastId=setTimeout(()=>{t.hidden=true;workApp.append(t)},2500)
}
const storedLogs=read('history',[]),storedStars=read('stars',[])
const logs=Array.isArray(storedLogs)?storedLogs.filter(x=>typeof x?.input==='string'&&typeof x?.text==='string'):[],stars=new Set(Array.isArray(storedStars)?storedStars:[])
const verdicts={ok:'Можно публиковать по результатам проверки',reject:'Публикация отклонена',warn:'Нужна ручная проверка'}
activeDoc().querySelectorAll('dialog').forEach(d=>{
 d.onclick=e=>{if(e.target.closest('[data-close]'))d.close()
 else if(e.target===d){const b=d.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)d.close()}}
 d.onclose=()=>{const t=$('toast');if(t&&d.contains(t)){t.hidden=true;workApp.append(t)}}
})
async function copy(s){
 if(!s)return
 try{await activeWin().navigator.clipboard.writeText(s)}
 catch{
  const tmp=el('textarea');tmp.value=s;tmp.style='position:fixed;opacity:0;left:0;top:0'
  ;(detail.open?detail:aux.open?aux:workApp).append(tmp)
  tmp.select()
  let ok=false;try{ok=activeDoc().execCommand('copy')}catch{}tmp.remove()
  if(!ok){if(s===draft.value){draft.select();toast('Текст выделен. Нажмите Ctrl+C.')}else toast('Разрешите копирование в браузере.');return}
 }
 toast('Скопировано')
}
function counter(id,str){
 const n=WN.count(str),a=$(id);a.textContent=n+' / 300';a.classList.toggle('exceeded',n>300)
}
function reset(){
 draft.value='';counter('dcount','');$('copy').disabled=true
 $('decision').textContent='Ожидает проверки';$('issues').replaceChildren();delete $('verdict').dataset.kind
}
let selectedModels=[],upgradeAnswers=[]
function changed(){syncChannel();selectedModels=[];upgradeAnswers=[];counter('scount',src.value);reset()}
src.oninput=changed
$('clear').onclick=()=>{src.value='';auto.checked=false;changed();src.focus()}
$('home').onclick=()=>{src.focus({preventScroll:true});$('workspace').scrollIntoView({block:'nearest'})}
$('paste').onclick=async()=>{
 src.focus()
 try{
  const val=await activeWin().navigator.clipboard.readText()
  if(!val){toast('Буфер обмена пуст');return}
  src.setRangeText(val,src.selectionStart,src.selectionEnd,'end');changed()
 }catch{toast('Вставьте текст через Ctrl+V или меню поля.')}
}
$('copy').onclick=()=>copy(draft.value)
function showModelChoices(box,choices){
 choices.forEach(({name,options,selected},index)=>{
  const group=el('div','modelChoice')
  group.setAttribute('role','group')
  group.setAttribute('aria-label','Версия автомобиля '+name)
  group.append(el('div','choiceLabel',selected?'Выбранная версия':'Выберите версию · '+name))
  const list=el('div','choiceList')
  for(const x of options){
   if(selected&&selected!==x.id)continue
   const btn=button('pickModel','',()=>{
    selectedModels[index]=selected?'':x.id
    run(true,false)
    const next=box.querySelectorAll('.modelChoice')[index]?.querySelector('button')
    if(next)next.focus({preventScroll:true})
    if(activeWin().innerWidth<=730&&!isMini())$('output').scrollIntoView({block:'nearest'})
   },(selected?'Изменить версию · ':'Выбрать ')+x.n)
   const info=el('span','pickInfo')
   info.append(el('b','',x.n),el('small','',x.r||'Реальное название не указано'))
   const glyph=el('span','pickAction')
   glyph.innerHTML=icon(selected?'edit':'plus')
   btn.append(pic(x,0,true),info,glyph)
   if(selected)btn.classList.add('picked')
   list.append(btn)
  }
  group.append(list)
  box.append(group)
 })
}
function showUpgradeFields(box,questions){
 if(!questions?.length)return
 const form=el('form','upgradeForm')
 const fields=questions.map(({label,match,value})=>{
  const field=el('label','upgradeField'),title=el('span','',label)
  title.append(el('small','',match))
  const input=el('input')
  input.type='number';input.min='1';input.max='99';input.step='1';input.inputMode='numeric'
  input.value=value||''
  field.append(title,input);form.append(field)
  return input
 })
 const apply=el('button','secondary','Применить');apply.type='submit';form.append(apply)
 form.onsubmit=e=>{
  e.preventDefault()
  if(fields.every(f=>!f.value)&&!upgradeAnswers.length){fields[0].focus();return}
  upgradeAnswers=fields.map(f=>f.value||null)
  run(true,false)
  if(activeWin().innerWidth<=730&&!isMini())$('output').scrollIntoView({block:'nearest'})
 }
 box.append(form)
}
function run(store=true,scroll=true){
 const input=src.value
 if(!input.trim()){reset();src.focus();toast('Введите текст объявления');return}
 const r=WN.review(input,auto.checked,channel.value,selectedModels,upgradeAnswers)
 draft.value=r.text;counter('dcount',r.text);$('copy').disabled=false
 $('verdict').dataset.kind=r.kind
 $('decision').textContent=verdicts[r.kind]
 const box=$('issues');box.replaceChildren()
 for(const item of [...r.bad,...r.warns]){
  const p=el('div','issue')
  p.append(button('','ПРО '+item.rule,()=>openRules(item.rule)),activeDoc().createTextNode(item.msg));box.append(p)
 }
 showUpgradeFields(box,r.questions)
 showModelChoices(box,r.choices||[])
 box.append(el('div','explain',r.contactNote))
 if(r.notes.length)box.append(el('div','explain',[...new Set(r.notes)].join(' ')))
 const nextText=button('miniOnly nextText',icon('edit')+'К следующему объявлению',()=>{
  activeWin().scrollTo(0,0)
  src.focus({preventScroll:true});src.select()
 })
 nextText.title='Выделить исходный текст для замены'
 box.append(nextText)
 if(store){
  const item={input,channel:channel.value,phone:auto.checked,models:[...selectedModels],counts:[...upgradeAnswers],text:r.text,kind:r.kind,time:Date.now()}
  if(logs[0]?.input===input)logs[0]=item;else logs.unshift(item)
  logs.splice(30);save('history',logs)
 }
 const out=$('output')
 out.classList.remove('changed');void out.offsetHeight;out.classList.add('changed')
 if(isMini()&&scroll){
  const rect=out.getBoundingClientRect()
  if(rect.bottom>activeWin().innerHeight)out.scrollIntoView({block:rect.height>activeWin().innerHeight?'start':'nearest'})
 }
 if(scroll&&!isMini()&&activeWin().matchMedia('(max-width:730px)').matches){src.blur();out.scrollIntoView({block:'nearest'})}
}
$('check').onclick=()=>run()
src.onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();run()}}
auto.onchange=()=>{if(draft.value)run(true,false)}
function openAux(title){
 $('auxTitle').textContent=title;auxBody.replaceChildren()
 if(!aux.open)aux.showModal()
 auxBody.scrollTop=0
}
function openRules(id='',docType='ПРО'){
 openAux('Правила ПРО и ППО')
 const head=el('div','ruleSearch'),bar=el('div','search')
 bar.innerHTML=icon('search')+'<input aria-label="Поиск по правилам" type="search" placeholder="Номер пункта или ключевое слово">'
 const input=bar.querySelector('input'),list=el('div','ruleList'),tabs=el('div','ruleTabs')
 let section=id?docType:'Все'
 for(const label of ['Все','ПРО','ППО']){
  const b=button('',label,()=>{section=label;fill()})
  tabs.append(b)
 }
 const stats=el('small','unknown');head.append(bar,tabs);tabs.append(stats);auxBody.append(head,list)
 const canonical=v=>v.toLowerCase().replace(/ё/g,'е')
 function fill(){
  for(const b of tabs.querySelectorAll('button'))b.setAttribute('aria-pressed',b.textContent===section)
  let q=canonical(input.value.trim())
  const doc=q.match(/^(ппо|про)(?:\s+|$)/u)
  if(doc)q=q.slice(doc[0].length)
  const num=/^\d+(?:\.\d+)*\.?$/.test(q)?q.replace(/\.$/,''):''
  list.replaceChildren()
  let matches=0
  for(const line of globalThis.rules||[]){
   if((section!=='Все'&&section!==line.doc)||(doc&&doc[1]!==canonical(line.doc)))continue
   if(num?!(line.num===num||line.num?.startsWith(num+'.')):q&&!canonical(line.text).includes(q))continue
   if(line.heading){list.append(el('h3','',line.text));continue}
   const p=el('p')
   if(line.num){p.append(el('b','number',line.doc+' '+line.num+'  '));matches++}
   p.append(activeDoc().createTextNode(line.text));list.append(p)
  }
  stats.textContent=matches?'Пунктов · '+matches:''
  if(!list.children.length)list.append(el('p','empty','Ничего не найдено'))
  auxBody.scrollTop=0
 }
 input.oninput=fill;input.value=id;fill()
 if(!id&&(isMini()||activeWin().innerWidth>730))input.focus()
}
$('ruleBtn').onclick=()=>openRules()
$('historyBtn').onclick=()=>{
 openAux('История проверок')
 if(!logs.length){auxBody.append(el('p','empty','Пока нет проверок'));return}
 auxBody.append(el('p','explain','Последние 30 объявлений в этом браузере. Результаты показаны по текущим правилам.'))
 logs.forEach(saved=>{
  const item={...saved,...WN.review(saved.input,!!saved.phone,saved.channel||(/^\/adv\s/i.test(saved.input.trim())?'sms':'green'),saved.models,saved.counts)}
  const a=el('section','historyRow')
  a.append(el('p','',item.text),el('small','',verdicts[item.kind]))
  const row=el('div','row')
  row.append(el('small','unknown',new Date(item.time).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'})),button('bare','Копировать',()=>copy(item.text)),button('bare accent','Открыть в редакторе',()=>{
   src.value=item.input;auto.checked=item.phone;manualChannel=item.channel==='sms'?'sms':'green';if(manualChannel==='sms')workApp.classList.add('showPlan');changed();upgradeAnswers=Array.isArray(item.counts)?[...item.counts]:[];selectedModels=Array.isArray(item.models)?[...item.models]:[];aux.close();run(false)
  }))
  a.append(row);auxBody.append(a)
 })
 const clear=button('secondary','Очистить историю',()=>{if(clear.dataset.confirm){logs.length=0;save('history',logs);aux.close()}else{clear.dataset.confirm=1;clear.textContent='Подтвердить удаление'}})
 auxBody.append(clear)
}
const moscow=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZone:'Europe/Moscow'})
// ППО 2.1. Время по Москве, первая подходящая минута включается.
function nextTimes(team,green,h,m,n){
 const times=[]
 for(let i=0;i<180&&times.length<n;i++){
  const a=(h*60+m+i)%1440,hh=Math.floor(a/60),mm=a%60
  const oddHour=hh%2===1
  const isGreenHour=team==='HR'?!oddHour:oddHour
  const yes=team==='PR'
   ?(green?mm%10===0:mm%2===0&&mm%10!==0)
   :isGreenHour===green&&mm%10===(green?5:0)
  if(yes)times.push(String(hh).padStart(2,'0')+':'+String(mm).padStart(2,'0'))
 }
 return times
}
const desk=$('desk'),channel=$('channel')
let manualChannel='green'
desk.value=read('desk','')
if(desk.selectedIndex<0)desk.value=''
function syncChannel(){
 const cmd=src.value.trim().match(/^\/(adv|wnews)(?:\s|$)/i)
 channel.value=cmd?(cmd[1].toLowerCase()==='adv'?'sms':'green'):manualChannel
 channel.disabled=!!cmd
 channel.title=cmd?'Тип указан в тексте командой '+cmd[0].trim():'Тип объявления'
 if(workApp.classList.contains('showPlan'))tick()
}
function updateSlot(time){
 const now=time.slice(0,5)
 const clock=$('miniClock')
 if(clock.textContent!==now+' МСК')clock.textContent=now+' МСК'
 const team=desk.value,slot=$('nextSlot')
 $('agreement').hidden=team!=='ND'
 if(!team){if(slot.textContent!=='Выберите отдел')slot.textContent='Выберите отдел';slot.className='';return}
 const [h,m]=now.split(':').map(Number)
 const next=nextTimes(team,channel.value==='green',h,m,1)[0]
 const label=next===now?'Сейчас · '+now:'Далее · '+next
 if(slot.textContent!==label)slot.textContent=label
 slot.className=next===now?(team==='ND'?'pending':'yes'):''
}
desk.onchange=()=>{save('desk',desk.value);tick()}
channel.onchange=()=>{manualChannel=channel.value;tick();if(draft.value)run(true,false)}
$('ppo').onclick=()=>openRules('2','ППО')
$('miniSchedule').onclick=()=>$('clockBtn').click()

function tick(){
 const time=moscow.format(new Date());$('clock').textContent=time
 if(workApp.classList.contains('showPlan'))updateSlot(time)
 if(!$('schedule')||!aux.open)return
 const [h,m]=time.split(':').map(Number)
 const schedule=$('schedule');schedule.replaceChildren(el('p','',time+' МСК · ближайшие минуты публикации'))
 for(const team of ['PR','ED','HR']){
  const section=el('section','slot');section.append(el('h3','',team))
  for(const green of [true,false]){
   const times=nextTimes(team,green,h,m,3)
   const row=el('div','row');row.append(el('span',green?'yes':'no',green?'Зелёный эфир':'SMS'),el('strong','',times.join(' · ')));section.append(row)
  }
  schedule.append(section)
 }
}
$('clockBtn').onclick=()=>{
 openAux('Расписание публикаций')
 const a=el('div');a.id='schedule';auxBody.append(a,el('p','explain','ППО 2.1 и 2.2. В экстренной ситуации ED может отправить SMS в любую свободную минуту. ND работает по графику ED при согласовании. Для публикации в минуту другого отдела заранее согласуйте время с ним.'));tick()
}
tick();setInterval(()=>{if(!isMini()||activeWin()===window)tick()},1000)
$('info').onclick=()=>{
 openAux('О данных и проверке')
 auxBody.innerHTML='<h3>Как работает редактор</h3><p>Редактор применяет локальные правила из проекта Weazel News Orlando. Он исправляет типовые формулировки и сверяет точные названия. Решение носит рекомендательный характер. Факты, контекст, регистрацию организаций и спорные случаи проверяет сотрудник.</p><p>Зелёные объявления и SMS ограничены 300 символами. Телефон, прикреплённый игрой, считается одним контактом и не добавляется в текст. «Почта» и «Почта для связи» равнозначны. Пометки ds, дс, дис и «пишите в дискорд» с именем переводятся в игровую почту. Без имени адрес не создаётся. Формат из ПРО — имя@ds.gg. Старый вариант с точкой автоматически исправляется.</p><h3>Каталог Orlando</h3><p>24 декабря 2026 года сверены количества моделей в 7 категориях транспорта и 13 категориях одежды для каждого пола. В снимке 1 103 модели транспорта, 1 749 мужских и 1 830 женских моделей одежды. У 451 транспортного средства указан реальный аналог. Для остальных доступно игровое название. Цвета сгруппированы в карточках. У 166 моделей одежды нет точного названия, их можно найти по номеру. Совпадение количества не гарантирует актуальности каждого варианта.</p><p>Названия, изображения и возможность передачи взяты из <a target="_blank" rel="noreferrer" href="https://wiki.majestic-rp.ru/ru/vehicles">Majestic Wiki</a>. У части моделей нет реального аналога в данных. Часть названий дополнительно сверена с <a target="_blank" rel="noreferrer" href="https://fletcher-wiki.com/majestic/vehicles">Fletcher Wiki</a>.</p><p>Подтверждённые продажи на общем рынке и в Orlando отмечаются отдельно. Наличие статистики, возможность купить предмет и возможность передать его не доказывают, что вы можете продать свой экземпляр. При отсутствии прямых данных статус остаётся неизвестным.</p><p>Изображения в карточках взяты из вики. Иллюстрации на обложках разделов декоративные. История и избранное хранятся на этом устройстве.</p>'
}

const types=[{car:'Легковые',truck:'Грузовые',moto:'Мотоциклы',heli:'Вертолёты',plane:'Самолёты',boat:'Водный транспорт',bicycle:'Велосипеды'},{top:'Верх',legs:'Низ',undershirt:'Майки',shoes:'Обувь',watch:'Часы',mask:'Маски',decal:'Нашивки',accessory:'Аксессуары',head:'Головные уборы',bag:'Рюкзаки',glasses:'Очки',ear:'Уши',gloves:'Перчатки'}]
const grid=$('grid'),query=$('query'),category=$('category'),gender=$('gender'),scrollarea=$('catScroll')
let carsMode=true,found=[],limit=0,onlyFav=false,loading=true,searchTimer,from=0,to=0
const fmt=n=>n.toLocaleString('ru-RU')
const base='https://cdn.majestic-files.net/public/master/static/'
// Each group is ordered by catalog position. Only visible groups are fetched.
const photoCache=new Map()
async function loadPhoto(img,[group,start,end]){
 let request=photoCache.get(group)
 if(!request){
  request=fetch('photos/'+group+'.bin').then(r=>{
   if(!r.ok)throw Error('Фотографии не загружены')
   return r.blob()
  })
  if(photoCache.size>=8)photoCache.delete(photoCache.keys().next().value)
  photoCache.set(group,request)
 }
 let blob
 try{blob=await request}catch(e){photoCache.delete(group);throw e}
 if(blob.size<end)throw Error('Неполный файл')
 const url=URL.createObjectURL(blob.slice(start,end,'image/webp'))
 const dispose=()=>URL.revokeObjectURL(url)
 img.addEventListener('load',dispose,{once:true})
 img.addEventListener('error',dispose,{once:true})
 img.src=url
}
function pic(x,i=0,full=false){
 const p=el('span','pic'),img=el('img')
 const file=x.v?x.v[i][1]:x.id+'.png'
 const fallback=()=>p.replaceChildren(el('span','','Нет фото'))
 if(!file){fallback();return p}
 const key=(x.v?'c-':'v-')+file.slice(0,file.lastIndexOf('.'))
 const remote=base+(x.v?'clothesImages/':'img/vehicles/')+encodeURIComponent(file)
 const local=globalThis.photos?.[key]
 img.alt='';img.referrerPolicy='no-referrer';if(!full)img.loading='lazy';img.decoding='async'
 const useRemote=()=>{img.onerror=fallback;img.src=remote}
 if(local){
  img.onerror=useRemote
  loadPhoto(img,local).catch(useRemote)
 }else useRemote()
 p.append(img);return p
}
const nameOf=(x,i)=>x.v?x.v[i][0]:x.n
function favBtn(x,cls){
 const b=button(cls,icon('star'),()=>{
  if(stars.has(x.id))stars.delete(x.id);else stars.add(x.id)
  save('stars',[...stars]);update();if(detail.open||onlyFav)refresh(true)
 })
 function update(){
  b.setAttribute('aria-pressed',stars.has(x.id))
  b.title=stars.has(x.id)?'Убрать из избранного':'Добавить в избранное';b.setAttribute('aria-label',b.title)
 }
 update();return b
}
function more(){
 const chunk=activeDoc().createDocumentFragment()
 for(const {x,idx} of found.slice(limit,limit+24)){
  const tile=el('div','tile'+(x.v?' garment':''))
  const btn=button('','',()=>openDetail(x,idx))
  const name=el('span','name',nameOf(x,idx)||x.fallback||'Название не указано')
  if(x.v&&!nameOf(x,idx))name.append(el('small','',types[1][x.type]+' · Нет точного названия'))
  if(!x.v)name.append(el('small','',x.r||'Нет данных об аналоге'))
  btn.append(pic(x,idx),name);tile.append(btn,favBtn(x,'star'));chunk.append(tile)
 }
 grid.append(chunk);limit+=24;$('more').hidden=limit>=found.length
}
function refresh(keep=false){
 clearTimeout(searchTimer)
 const top=scrollarea.scrollTop,prior=limit
 limit=0;grid.replaceChildren();$('more').hidden=true
 if((!carsMode&&!globalThis.garments)||(carsMode&&!globalThis.cars)){
  grid.append(el('div','empty',loading&&!carsMode?'Загружаем каталог…':'Данные недоступны. Обновите страницу.'));$('total').textContent='';return
 }
 found=WN.search(carsMode,query.value,category.value,gender.value,onlyFav?stars:null)
 $('total').textContent='Найдено '+fmt(found.length)
 if(found.length){
  more();while(keep&&limit<prior&&limit<found.length)more()
 }else{
  const empty=el('div','empty',onlyFav?'В избранном нет подходящих моделей':'Ничего не найдено. Попробуйте часть названия.')
  empty.append(button('secondary','Сбросить фильтры',()=>setCatalog(carsMode)));grid.append(empty)
 }
 scrollarea.scrollTop=keep?top:0
}
function setCatalog(mode){
 carsMode=mode;query.value='';gender.value='';onlyFav=false;$('favs').setAttribute('aria-pressed',false)
 $('carsTab').classList.toggle('selected',mode);$('itemsTab').classList.toggle('selected',!mode)
 $('catalogTitle').textContent=mode?'Каталог транспорта':'Каталог одежды'
 query.placeholder=mode?'Игровое или реальное название':'Название, цвет или номер комплекта'
 $('genderLabel').hidden=mode
 category.replaceChildren(new Option('Все категории',''))
 for(const [k,v] of Object.entries(types[mode?0:1]))category.add(new Option(v,k))
 if(!cat.open){
  from=src.selectionStart;to=src.selectionEnd;cat.showModal()
 }
 refresh()
 if(isMini()||activeWin().innerWidth>730)query.focus()
}
$('carsTab').onclick=$('transport').onclick=()=>setCatalog(true)
$('itemsTab').onclick=$('clothes').onclick=()=>setCatalog(false)
query.oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>refresh(),85)}
category.onchange=gender.onchange=()=>refresh()
$('more').onclick=more
$('favs').onclick=()=>{onlyFav=!onlyFav;$('favs').setAttribute('aria-pressed',onlyFav);refresh()}
function openDetail(x,i){
 const body=$('itemBody'),v=x.v?.[i],title=nameOf(x,i)
 const head=el('div','dialogtop'),titles=el('div'),h=el('h2','',title||x.fallback||'Название не указано')
 h.id='itemName';titles.append(h)
 const sub=x.v?(x.id.startsWith('male-')?'Мужская одежда':'Женская одежда')+' · '+types[1][x.type]:x.r||'Реальный аналог не указан'
 titles.append(el('p','itemreal',sub))
 const tools=el('div','detailtools');tools.append(favBtn(x,'square'),button('square',icon('close'),()=>detail.close(),'Закрыть карточку'))
 head.append(titles,tools);body.replaceChildren(head,pic(x,i,true))
 if(!title)body.append(el('p','explain','Точное название этого варианта не подтверждено. Номер комплекта подходит только для поиска.'))
 if(x.v&&x.v.length>1){
  body.append(el('p','explain','Варианты · '+(i+1)+' из '+x.v.length))
  const strip=el('div','variants')
  x.v.forEach((vv,j)=>{
   const b=button(j===i?'selected':'','',()=>openDetail(x,j),vv[0]||'Вариант '+(j+1))
   b.setAttribute('aria-pressed',j===i);b.append(pic(x,j));strip.append(b)
  })
  body.append(strip)
  activeWin().requestAnimationFrame(()=>{strip.scrollLeft=Math.max(0,strip.children[i].offsetLeft-strip.offsetLeft-strip.clientWidth/2+33)})
 }
 const facts=el('dl','facts')
 const fact=(label,data,cls)=>{const row=el('div');row.append(el('dt','',label),el('dd',cls,data));facts.append(row)}
 const sold=globalThis.deals?.[x.v?x.id+'-'+v[2]:x.id]||(x.sale===true?'world':x.sale===false?'no':'')
 fact('Продажа',sold==='world'?'Есть сделки в Majestic':sold==='local'?'Есть сделки в Orlando':sold==='no'?'Недоступна':'Не подтверждена',!sold?'unknown':sold==='no'?'no':'yes')
 fact('Передача игроку',x.t===true?'Можно':x.t===false?'Нельзя':'Нет данных',x.t===true?'yes':x.t===false?'no':'unknown')
 body.append(facts)
 const explain=sold==='world'?'Сделки зафиксированы на других серверах. Продажа в Orlando не подтверждена.':sold==='local'?'На маркетплейсе Orlando зафиксированы продажи этой модели. Ограничения конкретного экземпляра проверьте в игре.':sold==='no'?'Для этой версии транспорта действует ограничение на продажу.':(v?v[3]:x.market)?'Есть статистика маркетплейса. Возможность продажи именно в Orlando не подтверждена.':'Нет подтверждения продажи. Это не означает запрет.'
 body.append(el('p','explain',explain))
 const links=el('div','explain')
 function link(label,url){const a=el('a','',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';links.append(a)}
 const path=x.v?'clothes/'+x.id.split('-').join('/')+'?texture='+v[2]:'vehicles/'+x.type+'/'+x.id
 link('Majestic Wiki','https://wiki.majestic-rp.ru/ru/'+path)
 if(x.f){links.append(activeDoc().createTextNode(' · '));link('Fletcher Wiki','https://fletcher-wiki.com/majestic/vehicles/'+x.id)}
 body.append(links)
 const actions=el('div','dialogactions')
 const copyName=button('secondary',icon('copy')+'Название',()=>copy(title),'Скопировать название')
 const insert=button('primary',icon('plus')+'Вставить в объявление',()=>{
  detail.close();cat.close()
  const before=src.value.slice(0,from),after=src.value.slice(to)
  src.setRangeText((before&&!/\s$/.test(before)?' ':'')+title+(after&&!/^[\s,.!?]/.test(after)?' ':''),from,to,'end')
  changed();src.focus()
 })
 copyName.disabled=insert.disabled=!title;actions.append(copyName,insert);body.append(actions)
 if(!detail.open)detail.showModal()
}
$('cv').textContent=globalThis.cars?fmt(cars.length)+' '+WN.plural(cars.length,['модель','модели','моделей']):'Нет данных'
$('cc').textContent='Загрузка каталога…'
const script=el('script');script.src='garments.js'
script.onload=()=>{loading=false;WN.addClothes(globalThis.garments)
 $('cc').textContent=globalThis.garments?fmt(garments.length)+' '+WN.plural(garments.length,['модель','модели','моделей']):'Нет данных'
 if(cat.open&&!carsMode)refresh();if(draft.value)run(false,false)}
script.onerror=()=>{loading=false;$('cc').textContent='Нет данных';if(cat.open&&!carsMode)refresh()}
document.head.append(script)


// Move the one editor, keeping the draft, review choices, event handlers and selection.
const dock=document.getElementById('docked')
let pane=null,opening=false,paneTimer,wasCompact=false
workApp.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>$(b.dataset.action).click())
function setCompact(enabled,popup=false){
 workApp.classList.toggle('compact',enabled)
 $('miniTip').hidden=!popup
 if(enabled){
  workApp.classList.add('showPlan')
  syncChannel()
  src.focus({preventScroll:true})
 }
 else{
  if(new URLSearchParams(location.search).has('mini')){
   const url=new URL(location.href)
   url.searchParams.delete('mini')
   history.replaceState(history.state,'',url)
  }
  $('overlay').focus({preventScroll:true})
  $('workspace').scrollIntoView({block:'nearest'})
 }
}
function closeTools(){
 for(const dialog of [detail,cat,aux])if(dialog.open)dialog.close()
}
function bringBack(win,focus=false){
 if(!win||win!==pane)return
 pane=null
 clearInterval(paneTimer)
 closeTools()
 document.body.insertBefore(workApp,dock)
 dock.hidden=true
 setCompact(wasCompact)
 if(focus)window.focus()
}
function returnToTab(){
 if(!pane){setCompact(false);return}
 const win=pane
 bringBack(win,true)
 if(!win.closed)win.close()
}
function recoverEditor(){
 if(!pane)return
 try{if(pane.closed||pane.document!==activeDoc())bringBack(pane)}
 catch{bringBack(pane)}
}
function openPane(win,popup){
 if(!win||win.closed)throw Error('Окно недоступно')
 const doc=win.document
 doc.documentElement.lang='ru'
 doc.documentElement.style.background='#0c0c14'
 doc.title='Weazel News · Orlando'
 const baseTag=doc.createElement('base')
 baseTag.href=document.baseURI
 doc.head.prepend(baseTag)
 for(const sheet of document.styleSheets){
  try{
   const style=doc.createElement('style')
   style.textContent=Array.from(sheet.cssRules,r=>r.cssText).join('\n')
   doc.head.append(style)
  }catch{
   if(sheet.href){
    const link=doc.createElement('link')
    link.rel='stylesheet';link.href=sheet.href;doc.head.append(link)
   }
  }
 }
 closeTools()
 wasCompact=isMini()
 pane=win
 win.addEventListener('pagehide',()=>bringBack(win),{once:true})
 doc.body.append(workApp)
 dock.hidden=false
 document.getElementById('dockTitle').textContent=popup?'Редактор в отдельном окне':'Редактор открыт поверх игры'
 setCompact(true,popup)
 // A regular popup can be closed without a pagehide event.
 paneTimer=setInterval(recoverEditor,1000)
 win.addEventListener('focus',tick)
 win.setInterval(tick,1000)
 win.focus()
 src.focus({preventScroll:true})
}
function alternative(blocked=false){
 openAux('Окно поверх игры')
 auxBody.append(
  el('p','',blocked?'Браузер заблокировал новое окно. Разрешите всплывающие окна для этого сайта или выберите компактный режим.':'Браузер не открыл закреплённое окно. Попробуйте открыть сайт в отдельной вкладке Chrome или Edge на компьютере.'),
  el('p','','В Windows можно закрепить обычное мини-окно через PowerToys. Включите «Поверх остальных окон» и нажмите Win + Ctrl + T в мини-окне. Для GTA V выберите оконный режим без рамки.'))
 const actions=el('div','alternateActions')
 actions.append(button('primary',icon('pip')+'Открыть мини-окно',()=>{
  let win
  try{
   win=window.open('','_blank','popup,width=420,height=670,resizable=yes,scrollbars=yes')
   openPane(win,true)
  }catch{bringBack(win);win?.close();alternative(true)}
 }),button('secondary','Компактный режим в этой вкладке',()=>{aux.close();setCompact(true);window.scrollTo(0,0)}))
 auxBody.append(actions)
}
$('overlay').onclick=async()=>{
 if(opening||pane)return
 if(!window.documentPictureInPicture?.requestWindow||window.top!==window){alternative();return}
 opening=true
 let win
 try{
  win=await window.documentPictureInPicture.requestWindow({width:420,height:620})
  openPane(win,false)
 }catch{
  bringBack(win)
  win?.close()
  alternative()
 }finally{opening=false}
}
$('miniReturn').onclick=document.getElementById('dockBack').onclick=returnToTab
document.getElementById('dockFocus').onclick=()=>{recoverEditor();pane?.focus()}
window.addEventListener('focus',recoverEditor)
window.addEventListener('pagehide',()=>{if(pane){const win=pane;bringBack(win);win.close()}})
if(new URLSearchParams(location.search).get('mini')==='1')setCompact(true)

// The optional Windows launcher recognises its own window by a per-run title.
const sessionKey=new URLSearchParams(location.search).get('wn')
const companion=/^(?:Ctrl_)?(?:Alt_)?(?:Shift_)?(?:F(?:[1-9]|10|11)|[A-Z0-9])-[A-F0-9]{16}$/.test(sessionKey)
if(companion&&isMini()){
 const hotkey=sessionKey.split('-')[0].replaceAll('_','+')
 document.title='WN-'+sessionKey+' · Weazel News Orlando'
 const hint=$('miniTip')
 hint.hidden=false
 hint.textContent=hotkey+' · Показать или свернуть редактор. Закройте окно крестиком для выхода.'
 $('miniReturn').hidden=true
 window.addEventListener('focus',()=>{
  if(!activeDoc().querySelector('dialog[open]')&&!src.value.trim())src.focus({preventScroll:true})
 })
}
