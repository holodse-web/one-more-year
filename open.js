(async()=>{
'use strict';
const by=id=>document.getElementById(id);
const gate=by('opening'),message=by('message');
const needURL='Открой полную ссылку из сообщения, вместе с частью после #.';
const code=location.hash.substring(1);
window.addEventListener('hashchange',()=>location.reload());
if(!/^[A-Za-z0-9_-]{43}$/.test(code)){message.textContent=needURL;return}
if(!window.crypto?.subtle){message.textContent='Открой полную ссылку в Chrome или Safari через HTTPS.';return}
const raw=Uint8Array.from(atob(code.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));
const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
const types={woff2:'font/woff2',webp:'image/webp',png:'image/png',mp4:'video/mp4',mp3:'audio/mpeg'};
function objectURL(parts,type){return URL.createObjectURL(new Blob(parts,{type}))}
function unpack(buffers){
 const bytes=new Uint8Array(buffers.reduce((l,b)=>l+b.byteLength,0));
 let offset=0;
 for(const b of buffers){bytes.set(new Uint8Array(b),offset);offset+=b.byteLength}
 let p=new DataView(bytes.buffer).getUint32(0,true)+4;
 const meta=JSON.parse(new TextDecoder().decode(bytes.subarray(4,p))),urls={};
 for(const [name,size] of meta.entries){
  urls[name]=objectURL([bytes.subarray(p,p+size)],types[name.split('.').pop()]);p+=size;
 }
 return {meta,urls};
}
async function load(group,report){
 const total=group.reduce((n,p)=>n+p[1],0),loaded=group.map(()=>0),results=[];
 let index=0;
 const progress=()=>report(Math.min(99,Math.floor(loaded.reduce((a,b)=>a+b,0)*100/total)));
 async function part(i){
  const [name,size]=group[i], data=new Uint8Array(size);
  for(let n=0;n<3;n++){
   const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),50000);
   try{
    loaded[i]=0;
    const r=await fetch(name,{signal:abort.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:n?'reload':'default'});
    if(!r.ok)throw Error('HTTP '+r.status);
    if(!r.body?.getReader){data.set(new Uint8Array(await r.arrayBuffer()));loaded[i]=size}
    else{
     const stream=r.body.getReader();
     for(;;){
      const {done,value}=await stream.read();if(done)break;
      data.set(value,loaded[i]);loaded[i]+=value.byteLength;progress();
     }
    }
    if(loaded[i]!==size)throw Error('Incomplete file');
    break;
   }catch(e){if(n===2)throw e;await new Promise(resolve=>setTimeout(resolve,400*(n+1)))}
   finally{clearTimeout(timer)}
  }
  results[i]=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.subarray(0,12),additionalData:new TextEncoder().encode(name)},key,data.subarray(12));
 }
 async function thread(){while(index<group.length)await part(index++)}
 await Promise.all(Array.from({length:Math.min(4,group.length)},thread));
 return results;
}
function install(text){
 return new Promise((ok,fail)=>{
  const node=document.createElement('script'),url=objectURL([text],'text/javascript');
  node.src=url;
  node.onload=()=>{URL.revokeObjectURL(url);node.remove();ok()};
  node.onerror=fail;
  document.body.append(node);
 });
}
function failed(e){
 if(!gate.isConnected)document.body.append(gate);
 gate.classList.remove('rest');
 message.textContent=e.name==='OperationError'?needURL:'Не получилось загрузить открытку. Проверь интернет и попробуй ещё раз.';
 by('again').hidden=false;by('again').onclick=()=>location.reload();
}
try{
 const {meta,urls}=unpack(await load([["9f53997358bb5b399b714fc5.bin",1776073]],n=>message.textContent='Открываю открытку… '+n+'%'));
 const link=str=>str.replace(/assets\/([\w.-]+)/g,(_,file)=>urls[file]);
 const style=document.createElement('style');style.textContent=link(meta.css);document.head.append(style);
 document.title=meta.title;
 document.body.insertAdjacentHTML('beforeend',link(meta.body));
 const mobile=window.phoneMode=matchMedia('(max-aspect-ratio: 9/10), (max-width: 760px), (pointer:coarse) and (max-height:550px)').matches;
 document.documentElement.classList.toggle('phoneCover',mobile);
 const start=by('start'),phone=by('phone'),save=by('saveCover');
 const startLabel=start.innerHTML,phoneLabel=phone.innerHTML;
 const controls=document.querySelector('.controls');
 controls.inert=true;
 start.disabled=true;start.textContent='Загрузка…';phone.disabled=true;
 save.setAttribute('aria-disabled','true');
 let ready=false;
 const enter=()=>{gate.classList.add('rest');setTimeout(()=>{if(gate.classList.contains('rest'))gate.remove()},400)};
 Promise.race([Promise.all([document.fonts.ready,by('cover').querySelector('.coast img').decode().catch(()=>{})]),new Promise(ok=>setTimeout(ok,950))]).then(enter);
 async function movie(button){
  button.disabled=true;
  const data=await load(meta.film,n=>button.textContent='Загрузка… '+n+'%');
  window.portraitURL=objectURL(data,'video/mp4');
  await install(meta.watch);
  save.removeAttribute('aria-disabled');
  const film=by('portraitVideo');film.preload='auto';film.src=window.portraitURL;
  button.innerHTML=mobile?startLabel:phoneLabel;button.disabled=false;
 }
 if(mobile){await movie(start)}
 else{
  const {meta:deck,urls:files}=unpack(await load(meta.desk,n=>start.textContent='Загрузка… '+n+'%'));
  window.photoAlbum=files;
  await install(deck.story);
  controls.inert=false;
  start.innerHTML=startLabel;start.disabled=false;phone.disabled=false;
  phone.onclick=async()=>{
   start.disabled=true;
   try{
    await movie(phone);
    if(!by('cover').inert)phone.click();
   }catch{
    phone.textContent='Повторить загрузку';phone.disabled=false;
   }finally{start.disabled=!!by('cover').inert}
  };
 }
}catch(e){failed(e)}
})();
