(async()=>{
const start=document.querySelector('#startAlbum')
function message(s=''){
 const status=document.getElementById('albumState')
 if(!status){start.querySelector('p').textContent=s;return}
 status.textContent=s
 status.hidden=!s
 status.parentElement.hidden=!s
 status.parentElement.style.display=s?'':'none'
}
const database=await new Promise((resolve,reject)=>{let q=indexedDB.open('family-view-access-v1',1);q.onupgradeneeded=()=>q.result.createObjectStore('store');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)})
const db=(k,v)=>new Promise((resolve,reject)=>{const tx=database.transaction('store',v===undefined?'readonly':'readwrite'),st=tx.objectStore('store')
 const op=v===undefined?st.get(k):v===null?st.clear():st.put(v,k)
 tx.oncomplete=()=>resolve(op.result);tx.onabort=()=>reject(tx.error)})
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
 const r=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(ms),referrerPolicy:'no-referrer'})
 if(!r.ok)throw Error('fetch')
 return r.arrayBuffer()
}
async function latest(){
 const old=await db('index')
 try{
  const raw=await fetchFile('index.bin?fresh='+Math.floor(Date.now()/60000),7000)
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
 bytes=await fetchFile(name,120000)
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
    message('正在打开…')
    key=await derive(keyText,input.value);input.value=''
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
const {raw,parsed}=await unlock()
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
if(fromLink)history.replaceState(null,'',location.pathname)
const dec=new TextDecoder()
const clock=()=>{
 const now=Date.now(),days=Object.keys(bundle.days).map(Number).sort((a,b)=>a-b)
 const next=days.slice(1).find(d=>bundle.unlock[d]>now)
 return {now,last:next?days[days.indexOf(next)-1]:days.at(-1),next:next?bundle.unlock[next]:null}
}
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
 if(syncing||locked||finished)return
 syncing=true
 const n=Object.keys(loaded.parsed.films).length
 try{
  let done=0
  for(const [d,name] of Object.entries(loaded.parsed.films)){
   if(locked)return
   if(!await hasFile(name)){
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
window.albumWeather=d=>bundle.weather[d]
window.albumFilm=async(d,video)=>{try{const u=await movie(d);if(!u||video.dataset.day!==String(d))return false;video.src=u;return true}catch{if(video.dataset.day!==String(d))return false;finished=false;message('这部短片还没存好，联网后点这里重试。');return false}}
await run(bundle.notes)
await run(bundle.forecast)
await run('const days='+JSON.stringify(project(bundle.days))+';\nconst pictures='+JSON.stringify(bundle.pictures)+';')
await run('const meals='+JSON.stringify(project(bundle.meals))+';\n'+bundle.food)
const journal=bundle.journal.replace(/^const chapterShelf=(.*)$/m,(_,raw)=>{
 const allowed=Object.entries(JSON.parse(raw)).filter(([id])=>+id.slice(0,2)<=active)
 return 'const chapterShelf='+JSON.stringify(Object.fromEntries(allowed))
})
await run(journal)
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
})().catch(()=>{const p=document.querySelector('#startAlbum p');if(p){p.textContent='请检查网络，用家人发来的完整链接重试。';document.querySelector('#startAlbum a').hidden=false}})
