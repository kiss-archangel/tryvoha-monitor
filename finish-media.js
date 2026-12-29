// Картинка або коротке відео на весь екран після «Завершити тренування».
// Файл зберігається на цьому пристрої (IndexedDB): на телефоні свій, на ПК свій.
(()=>{
'use strict'
const MAX=60*1024*1024,IMAGE_TIME=6000,VIDEO_CAP=30000
const slot=()=>matchMedia('(max-width: 767px)').matches?'phone':'pc'
let media=null,panel=null,box=null

const enabled=()=>{try{return localStorage.getItem('fm.on')!=='0'}catch{return true}}
const store=mode=>new Promise((ok,fail)=>{const r=indexedDB.open('workout-finish',1)
  r.onupgradeneeded=()=>r.result.createObjectStore('s');r.onerror=()=>fail(r.error)
  r.onsuccess=()=>ok(r.result.transaction('s',mode).objectStore('s'))})
const req=r=>new Promise((ok,fail)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)})
function use(saved){
  if(media)URL.revokeObjectURL(media.url)
  media=saved?{name:saved.name,video:saved.type.startsWith('video/'),url:URL.createObjectURL(new Blob([saved.bytes],{type:saved.type}))}:null
  draw()
}
const load=()=>store('readonly').then(s=>req(s.get(slot()))).then(use).catch(()=>{})
load();matchMedia('(max-width: 767px)').addEventListener?.('change',load)

const style=document.createElement('style')
style.textContent='#finish{position:fixed;inset:0;width:100%;height:100dvh;z-index:2147483000;background:#000;cursor:pointer;touch-action:none;animation:finishin .3s ease both}'
  +'#finish>img,#finish>video{width:100%;height:100%;object-fit:cover;display:block}'
  +'#finish>button{position:absolute;right:14px;top:calc(14px + env(safe-area-inset-top,0px));width:44px;height:44px;border-radius:99px;border:1px solid #fff6;background:#0007;color:#fff;font-size:20px}'
  +'@keyframes finishin{from{opacity:0}}'
document.head.append(style)

function close(){if(!box)return;clearTimeout(box.timer);box.querySelector('video')?.pause();box.remove();box=null}
// Викликати прямо з натискання, інакше iPhone не дозволить відео зі звуком.
function show(force){
  if(!media||!force&&!enabled())return false
  close()
  box=document.createElement('div');box.id='finish';box.setAttribute('role','dialog');box.setAttribute('aria-label','Тренування завершено')
  const el=document.createElement(media.video?'video':'img'),x=document.createElement('button')
  x.type='button';x.textContent='✕';x.setAttribute('aria-label','Закрити')
  box.append(el,x);box.onclick=close;document.body.append(box)
  box.timer=setTimeout(close,media.video?VIDEO_CAP:IMAGE_TIME)
  el.src=media.url
  if(media.video){
    el.setAttribute('playsinline','');el.playsInline=true;el.onended=close;el.onerror=close
    el.play().catch(()=>{el.muted=true;el.play().catch(close)})
  }else{el.alt='';el.onerror=close}
  return true
}

const readable=(url,video)=>new Promise(ok=>{
  const el=document.createElement(video?'video':'img')
  el[video?'onloadedmetadata':'onload']=()=>ok(true);el.onerror=()=>ok(false)
  setTimeout(ok,8000,false);if(video)el.preload='metadata';el.src=url})
async function choose(file,note){
  if(!file)return
  const video=file.type.startsWith('video/')
  if(!video&&!file.type.startsWith('image/')){note.textContent='Оберіть картинку або відео.';return}
  if(file.size>MAX){note.textContent='Файл завеликий: до 60 МБ.';return}
  note.textContent='Обробляю…'
  const url=URL.createObjectURL(file),ok=await readable(url,video);URL.revokeObjectURL(url)
  if(!ok){note.textContent='Не вдалося відкрити файл. Спробуйте JPG, PNG або MP4.';return}
  try{
    const saved={name:file.name,type:file.type,bytes:await file.arrayBuffer()};use(saved)
    try{await req((await store('readwrite')).put(saved,slot()))}
    catch{note.textContent='Не вдалося зберегти: замало місця на пристрої.'}
  }catch{note.textContent='Не вдалося прочитати файл.'}
}
async function remove(){use(null);try{await req((await store('readwrite')).delete(slot()))}catch{}}

function draw(){
  if(!panel)return
  panel.querySelector('[data-name]').textContent=(slot()==='phone'?'Для телефона: ':'Для ПК: ')+(media?media.name:'файл ще не завантажено')
  for(const b of panel.querySelectorAll('[data-test],[data-remove]'))b.hidden=!media
}
function mount(el){
  if(!el||el===panel&&el.firstChild)return
  panel=el
  el.innerHTML='<label class="ts-bg"><span class="flex-1"><b class="block">Екран завершення тренування</b><span class="text-sm mute">Картинка або коротке відео на весь екран. Дотик закриває.</span></span><input type="checkbox" aria-label="Екран завершення тренування"></label>'
    +'<span class="text-sm mute" data-name aria-live="polite" style="width:100%;overflow-wrap:anywhere"></span>'
    +'<button type="button" class="btn" data-pick>Завантажити фото чи відео</button><button type="button" class="btn" data-test>Переглянути</button><button type="button" class="btn" data-remove>Видалити</button>'
    +'<input type="file" accept="image/*,video/mp4,video/quicktime,video/webm" hidden>'
  const file=el.querySelector('input[type=file]'),on=el.querySelector('.ts-bg input'),note=el.querySelector('[data-name]')
  el.querySelector('[data-pick]').onclick=()=>file.click()
  el.querySelector('[data-test]').onclick=e=>{e.stopPropagation();show(true)}
  el.querySelector('[data-remove]').onclick=remove
  file.onchange=()=>{choose(file.files[0],note);file.value=''}
  on.checked=enabled();on.onchange=()=>{try{localStorage.setItem('fm.on',on.checked?'1':'0')}catch{}}
  draw()
}
window.finishMedia={show,mount,close}
})()
