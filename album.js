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
  days[d]={...day,schedule}
  if(airport){
   days[d].body='已抵达。三号航站楼零层取行李，52 号门外打车。'
   days[d].tip='行李转盘暂列 19 号，以机场屏幕为准。到酒店后如房间还没准备好，可以先寄存行李。'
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
await run('const meals='+JSON.stringify(project(bundle.meals))+';\n'+bundle.food)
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
