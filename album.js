(async()=>{
const start=document.querySelector('#startAlbum')
const retry=start.querySelector('a')
retry.onclick=e=>{e.preventDefault();location.reload()}
function limit(p,ms,abort){
 return new Promise((ok,no)=>{
  const timer=setTimeout(()=>{no(Error('timeout'));if(abort)abort()},ms)
  Promise.resolve(p).then(v=>{clearTimeout(timer);ok(v)},e=>{clearTimeout(timer);no(e)})
 })
}
// The preceding evening at 18:00 in California is 02:00 UTC in December.
const opens=d=>Date.UTC(2026,11,Number(d),2)
function releaseClock(data,now=Date.now()){
 const dates=Object.keys(data.days).map(Number).filter(d=>Number.isInteger(d)&&d>=17&&d<=26).sort((a,b)=>a-b)
 const last=dates.filter(d=>d===17||opens(d)<=now).at(-1)||17
 const upcoming=dates.find(d=>d>last)
 return {now,last,next:upcoming?opens(upcoming):null,upcoming}
}
function renderClock(container,data,quick=false){
 const state=releaseClock(data)
 if(!state.next||!container)return
 const box=document.createElement('aside'),caption=document.createElement('span'),value=document.createElement('strong'),hint=document.createElement('small')
 box.className='eveningClock'
 box.setAttribute('lang','zh-CN')
 value.setAttribute('role','timer')
 value.setAttribute('aria-live','off')
 caption.textContent='距离 12 月 '+state.upcoming+' 日行程揭晓'
 hint.textContent='美西时间 · 前一晚 6 点'
 box.append(caption,value,hint)
 container.append(box)
 if(!quick)document.body.classList.add('hasEveningClock')
 let timer,done=false
 function stop(){
  clearInterval(timer)
  document.removeEventListener('visibilitychange',update)
  window.removeEventListener('pageshow',update)
  window.removeEventListener('focus',update)
 }
 function update(){
  if(done||!box.isConnected){stop();return}
  const now=Date.now(),s=Math.max(0,Math.ceil((state.next-now)/1000))
  value.textContent=[Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(' : ')
  if(releaseClock(data,now).last===state.last)return
  value.textContent='正在更新…'
  const dialog=document.querySelector('dialog[open]')
  if(dialog)return
  done=true;stop()
  if(!quick&&location.hash==='#'+state.last)history.replaceState(null,'','#'+releaseClock(data,now).last)
  location.reload()
 }
 timer=setInterval(update,1000)
 document.addEventListener('visibilitychange',update)
 window.addEventListener('pageshow',update)
 window.addEventListener('focus',update)
 update()
}
const clockStyle=document.createElement('style')
clockStyle.textContent=`
.hasEveningClock #unlock{display:none!important}
.eveningClock{position:static;box-sizing:border-box;display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:8px;align-items:center;margin:20px auto calc(20px + env(safe-area-inset-bottom,0px));width:min(94%,940px);padding:12px 14px;background:#143f34;color:#fff9ed;border-radius:14px;font:600 clamp(15px,3.7vw,18px)/1.45 system-ui}
.eveningClock strong{grid-column:2;grid-row:1 / 3;white-space:nowrap;color:#ffe2a1;font-size:clamp(18px,4.7vw,26px);font-variant-numeric:tabular-nums}
.eveningClock small{color:#d1e6de;font-size:14px;font-weight:400}
@media(max-width:365px){.eveningClock{display:flex;flex-direction:column;text-align:center;gap:3px}}
`
document.head.append(clockStyle)
// Match named map destinations after day filtering. Keep booking data out of labels.
function venueLabel(pin='',label=''){
 const at=(name,cn)=>cn+' · '+name
 if(/UA611/.test(label))return '旧金山 → 拉斯维加斯 · SFO → LAS'
 if(/UA1603/.test(label))return '拉斯维加斯 → 旧金山 · LAS → SFO'
 if(/爸妈打车回百乐宫/.test(label))return '卢克索 → 百乐宫 · Luxor → Bellagio'
 if(/连廊到大球/.test(label))return '威尼斯人 → 大球 · The Venetian → Sphere'
 if(/连廊回帕拉佐/.test(label))return '大球 → 帕拉佐 · Sphere → The Palazzo'
 if(/MGM Grand|K[ÀA] Theatre/i.test(pin)){
  if(/打车回百乐宫|回百乐宫吃/.test(label))return '米高梅 → 百乐宫 · MGM Grand → Bellagio'
  if(/打车到米高梅|打车去米高梅/.test(label))return at('MGM Grand · Main Lobby','米高梅正门')
  if(/K[ÀA] Theatre/i.test(pin)||/剧场前厅|太阳马戏团《卡》/.test(label))return at('MGM Grand · KÀ Theatre','米高梅')
  return at('MGM Grand','米高梅')
 }
 if(/Bellagio/i.test(pin)){
  if(/旅游团大厅|地下旅游|地下接车/.test(label))return at('Bellagio · Underground Tour Lobby','百乐宫地下旅游团大厅')
  if(/旅游巴士|粉色吉普/.test(label))return at('Bellagio · Lower Tour Bus Area','百乐宫下层旅游巴士区')
  if(/O Theatre/i.test(pin))return at('Bellagio · O Theatre','百乐宫')
  if(/湖边|巴黎铁塔/.test(label))return at('Bellagio · Lakeside','百乐宫湖边')
  if(/正门|门口|等出租/.test(label))return at('Bellagio · Main Entrance','百乐宫正门')
  return at('Bellagio','百乐宫')
 }
 if(/Mandalay Place|Hussong|Slice of Vegas/i.test(pin))return at('Mandalay Place','卢克索与曼德勒海湾之间的商场')
 if(/Blue Man/i.test(pin))return at('Luxor · Blue Man Theater','卢克索金字塔酒店')
 if(/Luxor/i.test(pin))return at('Luxor','卢克索金字塔酒店')
 if(/Grand Canal|St Marks Square/i.test(pin))return at('The Venetian · Level 2','威尼斯人二楼')
 if(/Palazzo/i.test(pin))return at('The Palazzo','帕拉佐')
 if(/Venetian/i.test(pin))return at('The Venetian','威尼斯人')
 if(/Sphere/i.test(pin))return at('Sphere','大球场馆')
 if(/Forum Shops|3500 (S )?Las Vegas Blvd/i.test(pin))return at('The Forum Shops at Caesars','凯撒宫购物中心')
 if(/Caesars Palace|Peter Luger/i.test(pin))return at('Caesars Palace','凯撒宫')
 if(/Flyover/i.test(pin))return at('Flyover · 3771 S Las Vegas Blvd','飞越体验馆，硬石餐厅旁')
 if(/Shang Artisan Noodle/i.test(pin))return at('W Flamingo Rd','酒店外，火烈鸟路西段')
 if(/Grand Canyon West/i.test(pin))return at('Grand Canyon West','大峡谷西缘')
 if(/Hoover Dam/i.test(pin))return at('Hoover Dam','胡佛大坝')
 if(/South City Parkway/i.test(pin))return at('Downtown Las Vegas','拉斯维加斯市中心')
 if(/Temple of Sinawava/i.test(pin))return at('Zion · Temple of Sinawava','锡安河畔步道入口')
 if(/Zion National Park/i.test(pin))return at('Zion National Park','锡安国家公园')
 if(/Springdale/i.test(pin))return at('Springdale, UT','犹他州斯普林代尔')
 if(/Mesquite/i.test(pin))return at('Mesquite, NV','内华达州梅斯基特')
 if(/St[.]? George/i.test(pin))return at('St. George, UT','犹他州圣乔治')
 if(/North Las Vegas/i.test(pin))return at('North Las Vegas','北拉斯维加斯')
 if(/Fremont St|7th & Carson|E Carson Ave/i.test(pin))return at('Downtown Las Vegas','拉斯维加斯市中心')
 if(/S Main St/i.test(pin))return at('Arts District','艺术区')
 if(/Harry Reid|D Gates.*LAS/i.test(pin))return at('LAS · Harry Reid','拉斯维加斯机场')
 if(/San Francisco International Airport|\bSFO\b/i.test(pin))return at('SFO','旧金山机场')
 if(/^Las Vegas, NV$/.test(pin))return at('Las Vegas','拉斯维加斯')
 return ''
}
function labelMeals(meals){
 return meals.map(group=>!Array.isArray(group)?group:group.map((entry,i)=>{
  if(i<3||!Array.isArray(entry)||typeof entry[1]!=='string')return entry
  const [name,description,site,pin,...rest]=entry
  const place=venueLabel(pin)
  return place&&!description.startsWith(place)?[name,place+' ｜ '+description,site,pin,...rest]:entry
 }))
}
function attachPlaces(schedule){
 return schedule.map(row=>{
  const [t,label,,pin]=row
  const place=venueLabel(pin,label)
  if(!place||label.startsWith(place))return row
  const copy=row.slice()
  copy[1]=place+' ｜ '+label
  return copy
 })
}
function releasedMeals(meals){
 return Object.fromEntries(Object.entries(meals).map(([d,groups])=>[d,+d>=21&&Array.isArray(groups)?labelMeals(groups):groups]))
}
// Add alternatives only to released, uncommitted rows. Derive cutoffs from the itinerary.
function withOptions(data,limit=releaseClock(data).last){
 const days={}
 for(const [d,day] of Object.entries(data.days)){
  if(+d>limit)continue
  const airport=(day.schedule||[]).some(row=>row[1]==='取行李，去出租车站'&&/Harry Reid/.test(row[3]||''))
  const schedule=(day.schedule||[]).map((row,i,rows)=>{
   if(airport&&row[1]==='取行李，去出租车站'){
    const arrival=row.slice()
    arrival[1]='已抵达，坐红线小火车去三号航站楼。请看屏幕确认 19 号转盘，取完行李去零层 52 号门外打车。'
    return arrival
   }
   const [start,label,,pin]=row,end=rows[i+1]?.[0]
   // Add walking options only after a matching entry has been released.
   const walk=(text,place)=>{
    const opt=row.slice()
    opt[1]=text
    if(place){opt[3]=place+', Las Vegas, NV';opt[4]=true}
    return opt
   }
   if(/Bellagio/i.test(pin||'')&&/下层旅游巴士区/.test(label))return walk(label+' 乘预订的旅游车，不用自己开车。')
   if(/South City Parkway/i.test(pin||'')){
    if(start==='0525'||/去取车/.test(label))return walk('带上早餐和护照。从百乐宫大堂走到礼宾行李台，沿 Uber / Rideshare 标志下扶梯，到 South Tour Lobby 一起上车。')
    if(start==='0600'||/检查车况/.test(label))return walk('对照车主发的照片在旁边街道找车。在人行道一侧等候。按车门把手宽的一端，再拉起另一端。下车按车内把手上方的按钮，向外推门。')
    if(start==='1930'||(/还车/.test(label)&&/取车点/.test(label)))return walk('在车主确认的合法车位还车。下车拿齐手机、护照和随身物品，一起到人行道等候。')
   }
   if(/Temple of Sinawava/i.test(pin||'')&&/开车|沿峡谷/.test(label))return walk('只停在划线车位。峡谷公路关闭或车位已满就返回游客中心，路面结冰不走步道。')
   if(airport&&start==='2020')return walk('吃过晚饭，想散步就从巧克力喷泉走到圣诞花园和玻璃花顶，室内逛十分钟就回房。','Bellagio Patisserie')
   if(airport&&start==='1930'&&!end)return walk('散场后打车回酒店吃点清淡的。还有精神就去室内花园和玻璃花顶看看。')
   if(/Titanic/i.test(pin||'')&&/文物展|泰坦/.test(label))return walk('任选一项。逛金字塔中庭，走室内连廊去石中剑酒店，16:30 原路返回。也可以看文物展，最晚 16:15 入场。')
   if(/Bellagio/i.test(pin||'')&&start==='1320'&&end==='1515')return walk('13:35 从大堂沿 Via Bellagio 到湖边，留在酒店这侧拍巴黎铁塔，不穿马路。14:15 原路返回，15:00 大堂集合。风大就逛室内花园。','Fountains of Bellagio')
   if(/Bellagio/i.test(pin||'')&&start==='2000'&&/步行回房/.test(label))return walk('可以直接回房。风小再到酒店这侧湖边看 20:30 喷泉。停演就不等，20:35 往回走。','Fountains of Bellagio')
   if(/Grand Canal/i.test(pin||'')&&/运河/.test(label))return walk('沿室内运河去圣马可广场看彩绘天空。10:30 没上船就不等，11:35 走室内连廊。','St Marks Square Grand Canal Shoppes')
   if(/Palazzo/i.test(pin||'')&&/晚饭取餐/.test(label))return walk('先问晚餐取餐时间，再去室内瀑布拍照、坐下休息。15:45 去剧场。','Waterfall Atrium at The Palazzo')
   if(/人行天桥|步行回百乐宫/.test(label)&&start==='1335')return walk('走人行天桥回酒店，不在桥上停留。风大或通道关闭就打车。')
   if(!/^(下午)?自由安排$/.test(label)||!end||!/Bellagio/i.test(pin||''))return row
   const mins=t=>60*Number(t.slice(0,2))+Number(t.slice(2))
   const until=mins(end)-15
   const leave=String(Math.floor(until/60)).padStart(2,'0')+':'+String(until%60).padStart(2,'0')
   const text=until-mins(start)>60
    ?'任选一项：室内花园和巧克力喷泉（约 30 分钟），或去湖边看景拍照（约 35 分钟）。累了就回房休息。'
    :'任选一项：大堂彩色玻璃花顶（5 分钟），或旁边的室内花园（15 分钟）。入住排队久就休息。'
   const copy=row.slice()
   copy[1]=text+leave+' 前回到大堂，准备出发。'
   copy[3]='Bellagio Conservatory & Botanical Gardens, Las Vegas, NV'
   copy[4]=true
   return copy
  })
  days[d]={...day,schedule:+d>=21?attachPlaces(schedule):schedule}
  const hasPin=pattern=>schedule.some(row=>pattern.test(row[3]||''))
  if(hasPin(/Titanic/i))days[d].tip='大风预警持续到晚上七点，穿防风外套，带好三个人的护照原件。7:50 到地下旅游团大厅，按直升机公司的通知出发。下午在室内逛。'
  if(hasPin(/Temple of Sinawava/i))days[d].tip='山里清晨可能低于零度。先查路况，路面结冰就留在市里。穿防滑鞋，步道有冰就回头。'+(day.tip||'')
  if(schedule.some(row=>row[0]==='2000'&&/20:30 喷泉/.test(row[1]))){
   days[d].finish=['20:15–20:50','预计回到房间','看完演出直接回房，或去看一场喷泉。']
   days[d].tip='午后约 9°C，穿暖和些。14:15 往回走，15:00 大堂集合。'+(day.tip||'')
  }
  if(airport){
   days[d].body='已抵达拉斯维加斯。今晚看完演出，一起打车回酒店。'
   days[d].tip='晚间约 9°C，阵风强，今晚在室内逛。累了就直接回房休息。'
  }
 }
 return days
}
function preview(data){
 if(!data)return
 const {now,last}=releaseClock(data),days=Object.keys(data.days).filter(d=>+d<=last)
 if(!days.length)return
 const zone=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',day:'numeric'})
 const current=String(Number(zone.format(new Date(now))))
 const pane=document.createElement('section'),pick=document.createElement('select'),rows=document.createElement('article')
 pane.id='quickPlan';pick.setAttribute('aria-label','选择日期')
 for(const d of days){
  const opt=document.createElement('option')
  opt.value=d;opt.textContent='12 月 '+d+' 日';pick.append(opt)
 }
 pick.value=days.includes(current)?current:days[days.length-1]
 function show(){
  const day=withOptions(data)[pick.value],title=document.createElement('h2');title.textContent=day.title;rows.replaceChildren(title)
  for(const [time,name] of day.schedule){
   const row=document.createElement('div'),when=document.createElement('time'),label=document.createElement('span')
   when.textContent=time.slice(0,2)+':'+time.slice(2);label.textContent=name;row.append(when,label);rows.append(row)
  }
 }
 pick.onchange=show;show();pane.append(pick,rows);start.append(pane);start.classList.add('quick');renderClock(pane,data,true)
 start.querySelector('h1').textContent='我们的行程'
 message('可以先看行程，照片正在加载。')
}
function message(s=''){
 const status=document.getElementById('albumState')
 if(!status){start.querySelector('p').textContent=s;return}
 status.textContent=s
 status.hidden=!s
 status.parentElement.hidden=!s
 status.parentElement.style.display=s?'':'none'
}
let database=await limit(new Promise((resolve,reject)=>{let q=indexedDB.open('family-view-access-v1',1);q.onupgradeneeded=()=>q.result.createObjectStore('store');q.onsuccess=()=>resolve(q.result);q.onblocked=q.onerror=()=>reject(q.error)}),2500).catch(()=>null)
const db=(k,v)=>!database?Promise.resolve():limit(new Promise((resolve,reject)=>{const tx=database.transaction('store',v===undefined?'readonly':'readwrite'),st=tx.objectStore('store')
 const op=v===undefined?st.get(k):v===null?st.clear():st.put(v,k)
 tx.oncomplete=()=>resolve(op.result);tx.onabort=()=>reject(tx.error)}),3500).catch(()=>{database=null;return undefined})
const hasFile=name=>new Promise((ok,no)=>{
 const tx=database.transaction('store','readonly'),op=tx.objectStore('store').getKey(name)
 tx.oncomplete=()=>ok(op.result===name);tx.onabort=()=>no(tx.error)
})
const keyText=location.hash.slice(1)
const fromLink=/^[0-9a-f]{64}$/i.test(keyText)
const salt='3802b96d304226881c8b0664ae14c1ba'
const enc=new TextEncoder()
const decodeHex=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16))
async function derive(fragment,pass){
 const raw=await crypto.subtle.importKey('raw',enc.encode(fragment.toLowerCase()+':'+pass.trim()),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',iterations:900000,hash:'SHA-256',salt:decodeHex(salt)},raw,{name:'AES-GCM',length:256},false,['decrypt'])
}
let key=await db('key')
if(!key&&!fromLink){message('请从家人发来的完整链接打开相册。');return}
const sw='serviceWorker'in navigator?navigator.serviceWorker.register('sw.js',{scope:'./'}).then(()=>navigator.serviceWorker.ready).catch(()=>null):Promise.resolve(null)
const parse=async b=>{const a=new Uint8Array(b);return crypto.subtle.decrypt({name:'AES-GCM',iv:a.slice(0,12)},key,a.slice(12))}
async function fetchFile(path,ms){
 const ctrl=new AbortController()
 return limit((async()=>{
 const r=await fetch(path,{cache:'no-store',signal:ctrl.signal,referrerPolicy:'no-referrer'})
 if(!r.ok)throw Error('fetch')
 return r.arrayBuffer()
 })(),ms,()=>ctrl.abort())
}
async function latest(){
 const old=await db('index')
 try{
  const raw=await fetchFile('index.bin?fresh='+Math.floor(Date.now()/60000),old?2700:11000)
  const parsed=JSON.parse(new TextDecoder().decode(await parse(raw)))
  if(parsed.v!==1)throw Error('version')
  return {raw,parsed}
 }catch(err){if(!old)throw err;return {raw:old,offline:true,parsed:JSON.parse(new TextDecoder().decode(await parse(old)))}}
}
const pendingFiles=new Map()
function getFile(name){
 if(!pendingFiles.has(name))pendingFiles.set(name,loadFile(name).finally(()=>pendingFiles.delete(name)))
 return pendingFiles.get(name)
}
async function loadFile(name){
 if(!/^[a-f0-9]{64}\.bin$/.test(name))throw Error('invalid')
 let bytes=await db(name)
 if(bytes){try{return await parse(bytes)}catch{}}
 bytes=await fetchFile(name,name===parsed.album?26000:120000)
 const data=await parse(bytes)
 await db(name,bytes)
 return data
}
async function unlock(){
 if(key){
  try{return await latest()}catch(err){if(!fromLink)throw err}
 }
 const form=start.querySelector('form'),input=form.querySelector('input'),button=form.querySelector('button')
 form.hidden=false;message('第一次打开，请输入家人给的密码。')
 return new Promise(resolve=>{
  form.onsubmit=async e=>{
   e.preventDefault()
   if(button.disabled)return
   button.disabled=true
   try{
    message('正在验证密码…')
    key=await limit(derive(keyText,input.value),12000);input.value=''
    message('正在读取行程…')
    const data=await latest()
    form.hidden=true;resolve(data)
   }catch(err){
    key=null;button.disabled=false
    message(err.name==='OperationError'?'密码或链接不对，请再试一次。':'暂时连不上，请检查网络后重试。')
    input.focus()
   }
  }
 })
}
message('正在读取行程…')
const {raw,parsed}=await unlock()
preview(parsed.quick)
if(!parsed.quick)message('正在加载照片和行程…')
const warn=setTimeout(()=>{message('网络有点慢。可以先看行程，或点这里重试。');retry.hidden=false},8500)
const saved=await db('index')
let old
if(saved){
 try{old=JSON.parse(new TextDecoder().decode(await parse(saved)))}catch{}
}
let loaded
try{loaded={raw,parsed,bundle:JSON.parse(new TextDecoder().decode(await getFile(parsed.album)))}}catch(err){
 const fallback=await db('index')
 if(!fallback)throw err
 const prev=JSON.parse(new TextDecoder().decode(await parse(fallback)))
 loaded={raw:fallback,parsed:prev,bundle:JSON.parse(new TextDecoder().decode(await getFile(prev.album)))}
}
clearTimeout(warn)
const bundle=loaded.bundle
await db('key',key)
if(!old)await db('index',loaded.raw)
// Keep the last complete edition until all replacement files are available.
async function activate(){
 const keep=new Set([loaded.parsed.album,...Object.values(loaded.parsed.films)])
 await new Promise((ok,no)=>{
  const tx=database.transaction('store','readwrite'),store=tx.objectStore('store')
  tx.oncomplete=ok;tx.onabort=()=>no(tx.error)
  const current=store.get('index')
  current.onsuccess=()=>{
   if(locked||!current.result)return
   if(old){
    const before=new Uint8Array(saved),currentBytes=new Uint8Array(current.result)
    if(!before.every((v,i)=>v===currentBytes[i])||before.length!==currentBytes.length)return
   }
   store.put(loaded.raw,'index')
   if(old)for(const item of [old.album,...Object.values(old.films)])if(!keep.has(item))store.delete(item)
  }
 })
}
if(fromLink&&database)try{history.replaceState(null,'',location.pathname)}catch{}
const dec=new TextDecoder()
const clock=()=>releaseClock(bundle)
const active=clock().last,project=o=>Object.fromEntries(Object.entries(o).filter(([k])=>+k<=active))
const style=document.createElement('style');style.textContent=bundle.css;document.head.append(style)
document.body.innerHTML=bundle.body;message();document.title='我们一家 · 冬日旅行'
const run=async script=>new Promise((ok,no)=>{const s=document.createElement('script'),url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}));s.src=url;s.onload=()=>{URL.revokeObjectURL(url);ok()};s.onerror=no;document.body.appendChild(s)})
const urls=new Map()
async function movie(d){
 const id=String(d)
 if(!/^\d{2}[a-g]?$/.test(id)||+id.slice(0,2)>clock().last||!Object.hasOwn(loaded.parsed.films,id))return
 if(!urls.has(id)){
  let b
  try{b=await getFile(loaded.parsed.films[d])}
  catch(e){
   const prev=old?.films?.[d]&&await db(old.films[d])
   if(!prev)throw e
   b=await parse(prev)
   message('正在播放上次保存的短片。联网后点这里重试。')
   return URL.createObjectURL(new Blob([b],{type:'video/mp4'}))
  }
  if(!urls.has(id))urls.set(id,URL.createObjectURL(new Blob([b],{type:'video/mp4'})))
 }
 const url=urls.get(id)
 urls.delete(id);urls.set(id,url)
 // Preserve currently playing media while limiting decrypted clips in memory.
 for(const [name,src] of urls){
  if(urls.size<=3)break
  if(name===id||Array.from(document.querySelectorAll('video')).some(v=>v.src===src))continue
  URL.revokeObjectURL(src);urls.delete(name)
 }
 return url
}
let syncing=false,locked=false,finished=false
async function sync(){
 if(!database){message('本次只能在线看。下次请从家人发来的完整链接进入。');return}
 if(syncing||locked||finished)return
 syncing=true
 const n=Object.keys(loaded.parsed.films).length
 try{
  let done=0
  for(const [d,name] of Object.entries(loaded.parsed.films)){
   if(locked||!database)return
   if(!await limit(hasFile(name),5000)){
    message('正在保存短片 · '+done+' / '+n+'　请稍候')
    await getFile(name)
   }
   if(locked){await db('*',null);return}
   done++
  }
  await activate()
  finished=true
  const worker=await sw
  message(worker?'':'请用 Safari 打开，保存离线行程')
 }catch{message('部分短片还没存好，联网后点这里重试。')}finally{syncing=false}
}
window.albumSource=file=>file.startsWith('data:image/')?file:bundle.images[file]
window.albumClock=clock
window.albumWeather=d=>+d<=active?bundle.weather[d]:undefined
window.albumFilm=async(d,video)=>{try{const u=await movie(d);if(!u||video.dataset.day!==String(d))return false;video.src=u;return true}catch{if(video.dataset.day!==String(d))return false;finished=false;message('这部短片还没存好，联网后点这里重试。');return false}}
await run(bundle.notes)
await run(bundle.forecast)
await run('const days='+JSON.stringify(withOptions(bundle,active))+';\nconst pictures='+JSON.stringify(bundle.pictures)+';')
await run('const meals='+JSON.stringify(releasedMeals(project(bundle.meals)))+';\n'+bundle.food)
const journal=bundle.journal.replace(/^const (chapterShelf|filmShelf)=(\{.*\});?$/gm,(_,name,raw)=>{
 const allowed=Object.entries(JSON.parse(raw.replace(/;\s*$/,''))).filter(([id])=>+id.slice(0,2)<=active)
 return 'const '+name+'='+JSON.stringify(Object.fromEntries(allowed))+';'
})
await run(journal)
renderClock(document.body,bundle)
document.querySelector('#albumState').onclick=sync
document.querySelector('#forgetAlbum').onclick=async()=>{locked=true;await db('*',null);location.replace('./')}
async function reconnect(){
 if(locked)return
 try{const fresh=await latest();if(fresh.raw!==undefined&&((fresh.parsed.album!==loaded.parsed.album||JSON.stringify(fresh.parsed.films)!==JSON.stringify(loaded.parsed.films))&&!(fresh.offline&&old))){location.reload();return}}catch{}
 await sync()
}
window.addEventListener('online',reconnect)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)reconnect()})
await sync()
})().catch(()=>{const p=document.querySelector('#startAlbum p');if(p){p.textContent=document.querySelector('#quickPlan')?'照片暂时没加载好，行程仍可查看。':'请检查网络，用家人发来的完整链接重试。';document.querySelector('#startAlbum a').hidden=false}})
