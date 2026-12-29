
// ---- Classroom, saved on the server. The design's screens change their own lists;
// these send the same change and then show what the server kept. ----
let crewQueue=Promise.resolve();
const crewFile=key=>"/api/crew/file/"+key.split("/").map(encodeURIComponent).join("/");
function crewShow(d){
  ANN.length=0;ANN.push(...d.ANN);CW.length=0;CW.push(...d.CW);CW_DEL.length=0;CW_DEL.push(...d.CW_DEL);CW_GROUPS.length=0;CW_GROUPS.push(...d.CW_GROUPS);
  for(const k of Object.keys(MB_NOTES))delete MB_NOTES[k];Object.assign(MB_NOTES,d.MB_NOTES);
  if(d.DUES&&JSON.stringify(DUES)===duesSaved)duesLoad(d.DUES);
  if(d.PJ&&JSON.stringify(pjClean(PJ))===pjSaved)pjLoad(d.PJ);
  if(location.hash.startsWith("#members"))mbDraw();
  const typing=document.activeElement&&document.activeElement.closest&&document.activeElement.closest("#cw-detail textarea,#cw-detail input,#cw-detail [contenteditable]");
  if(!cwEdit&&!cwNew&&!typing&&location.hash.startsWith("#classroom"))cwDraw();
  if(location.hash.startsWith("#home")&&anEdit==null&&!document.activeElement?.closest?.("[data-an-ed]"))hmDraw();
  try{ntfDraw()}catch(_){}
}
function crewSrv(op,quiet){
  const run=crewQueue.then(async()=>{
    const r=await fetch("/api/crew/classroom",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(op)});
    const d=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(d.error||"That did not save. Try again.");
    return d;
  }).then(d=>{if(!quiet)crewShow(d);return d},async e=>{
    if(op.op!=="read"&&op.op!=="ann-seen"){alert(e.message);await fetch("/api/crew/classroom",{method:"POST",headers:{"Content-Type":"application/json"},body:'{"op":"list"}'}).then(r=>r.json()).then(crewShow).catch(()=>{})}
    return null;
  });
  crewQueue=run.catch(()=>{});return run;
}
function crewUpload(file,name,progress){
  return new Promise((ok,no)=>{const x=new XMLHttpRequest();x.open("POST","/api/crew/upload?name="+encodeURIComponent(name));
    x.setRequestHeader("Content-Type","application/octet-stream");
    x.upload.onprogress=e=>progress&&progress(e.loaded,e.total);
    x.onload=()=>{let d={};try{d=JSON.parse(x.responseText)}catch(_){}x.status<300?ok(d):no(new Error(d.error||"The upload did not work."))};
    x.onerror=()=>no(new Error("The upload stopped. Check your connection and try again."));x.send(file)});
}
// names on screen, keys on the server
const crewNamed=(names,fk)=>(names||[]).map(n=>({n,key:(fk||{})[n]}));
function crewSave(c,isNew){
  return crewSrv({op:"save",id:isNew?undefined:c.id,c:{title:c.title,brief:c.brief,files:crewNamed(c.files,c.fk),due:c.due,dueTime:c.dueTime,late:c.late,who:c.who,pick:c.pick,alumni:c.alumni,discOff:c.discOff,state:c.state,sched:c.sched,top:{mode:(c.top||{}).mode,banKey:(c.top||{}).banKey}}})
    .then(d=>{if(d&&isNew){cwSel=d.id;cwDraw()}});
}
async function crewAddFiles(list){
  for(const f of list){try{const u=await crewUpload(f,f.name);cwRead();cwW.fk=cwW.fk||{};cwW.fk[u.n]=u.key;if(!cwW.files.includes(u.n))cwW.files.push(u.n);cwDirty=true;cwDraw()}catch(e){alert(e.message)}}
}
async function crewBanner(f){try{const u=await crewUpload(f,f.name);cwRead();cwW.top.ban=crewFile(u.key);cwW.top.banKey=u.key;cwDirty=true;cwDraw()}catch(e){alert(e.message)}}
// pictures in a message are uploaded as it is posted
async function crewImages(img){
  const out=[];for(const i of img){if(i.key){out.push({n:i.n,key:i.key});continue}
    const blob=await (await fetch(i.src)).blob();const u=await crewUpload(blob,i.n);out.push({n:i.n,key:u.key})}
  return out;
}
function crewPost(c,k,text,img){
  const kind=k[0],ref=+k.slice(1);
  crewImages(img).then(files=>crewSrv(kind==="e"?{op:"edit",id:c.id,msg:ref,text,img:files}:{op:"post",id:c.id,to:kind==="r"?ref:undefined,text,img:files})).catch(e=>alert(e.message));
}
function crewRead_(c){if((c.disc||[]).some(d=>d.unread||d.mNew||(d.replies||[]).some(r=>r.unread||r.mNew)))crewSrv({op:"read",id:c.id},true)}
async function crewSendWork(c,w){
  const box=cwDet.querySelector(".mw-send"),todo=w.files.filter(f=>f.file&&!f.key),link=(w.link||"").trim(),note=(w.note||"").trim();
  const bar=(i,pc)=>{const b=cwDet.querySelector(".mw-send");if(b)b.innerHTML=`<div class="mw-upl" role="progressbar" aria-label="Uploading" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pc}"><div class="mw-upt"><b>Uploading ${i+1} of ${todo.length}</b><span>${pc}%</span></div><div class="ch-up"><span style="width:${pc}%"></span></div></div>`};
  if(box)box.querySelectorAll("button").forEach(b=>b.disabled=true);
  try{
    for(let i=0;i<todo.length;i++){const f=todo[i];const u=await crewUpload(f.file,f.n,(a,t)=>bar(i,Math.round(a/t*100)));f.key=u.key}
  }catch(e){alert(e.message);mwDraw();return}
  const d=await crewSrv({op:"send",id:c.id,link,note,files:w.files.map(f=>({n:f.n,key:f.key,size:f.size}))},true);
  if(!d)return mwDraw();
  delete mwWork[c.id];mwRedo=false;
  // open the tab it has moved to, so it stays on screen
  const n=d.CW.find(x=>x.id===c.id);if(n&&cwSel===c.id)cwTab=mwTabOf(n);
  document.activeElement?.blur();crewShow(d);
}
async function crewZip(c){
  const table=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xEDB88320^(n>>>1):n>>>1;return n>>>0});
  const crc=b=>{let x=~0;for(let i=0;i<b.length;i++)x=table[(x^b[i])&255]^(x>>>8);return ~x>>>0};
  const le=(n,size)=>{const a=new Uint8Array(size);for(let i=0;i<size;i++)a[i]=(n>>>(8*i))&255;return a};
  const enc=new TextEncoder(),parts=[],dir=[];let at=0,count=0;
  const clean=s=>s.replace(/[\\/:*?"<>|]+/g,"-");
  try{for(const s of c.subs){const m=cwMem(s.m),who=clean(m?tmName(m):"Member");
    for(const[n,key]of Object.entries(s.fk||{})){const r=await fetch(crewFile(key));if(!r.ok)throw new Error("Could not fetch "+n);
      const data=new Uint8Array(await r.arrayBuffer()),name=enc.encode(who+"/"+clean(n)),sum=crc(data);
      const head=[le(20,2),le(0x800,2),le(0,2),le(0,4),le(sum,4),le(data.length,4),le(data.length,4),le(name.length,2),le(0,2)];
      parts.push(le(0x04034b50,4),...head,name,data);
      dir.push(le(0x02014b50,4),le(20,2),...head,le(0,2),le(0,2),le(0,2),le(0,4),le(at,4),name);
      at+=30+name.length+data.length;count++}}}
  catch(e){alert(e.message);return}
  if(!count){alert("There are no files to download yet.");return}
  const size=dir.reduce((t,p)=>t+p.length,0);
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([...parts,...dir,le(0x06054b50,4),le(0,4),le(count,2),le(count,2),le(size,4),le(at,4),le(0,2)],{type:"application/zip"}));
  a.download=clean(c.title)+".zip";document.body.appendChild(a);a.click();a.remove();
}
// files: a chip, its download button or the play button opens the stored file
function crewKeyFor(name){
  const c=CW.find(x=>x.id===cwSel);if(!c)return null;
  const s=cwCan()?c.subs.find(x=>x.id===cwSub):mwSub(c);
  return (s&&s.fk&&s.fk[name])||(c.fk&&c.fk[name])||null;
}
cwDet.addEventListener("click",e=>{
  if(e.target.closest("#cw-form,#mw-form"))return;
  const play=e.target.closest(".cw-play");
  if(play){const key=crewKeyFor(play.getAttribute("aria-label").replace(/^Play /,""));
    if(key){const v=document.createElement("video");v.src=crewFile(key);v.controls=true;v.autoplay=true;v.style.cssText="width:100%;border-radius:12px;background:#000";play.closest(".cw-vid").replaceWith(v)}return}
  const dl=e.target.closest('button[aria-label^="Download "]'),chip=e.target.closest(".ac-file");
  const name=dl?dl.getAttribute("aria-label").slice(9):chip?chip.textContent.trim():"";
  const key=name&&crewKeyFor(name);if(key)window.open(crewFile(key),"_blank","noopener");
});
// other people's changes show when Classroom is opened again
addEventListener("hashchange",()=>{if(/^#(classroom|home)/.test(location.hash)&&CREW.signedIn){crewSrv({op:"list"});crewSeen()}});
// a challenge's own link
{const m=location.hash.match(/^#classroom\/(\d+)/);const c=m&&CW.find(x=>x.id===+m[1]);
  if(c){cwSel=c.id;cwTab=cwCan()?cwTabOf(c):mwTabOf(c);cwWrap.classList.add("show-detail");history.replaceState(null,"",location.pathname+location.search+"#classroom");cwDraw()}
  else if(CREW.signedIn)cwDraw()}

// ---- Home, announcements and the bell ----
// Parts of Home for things not built yet stay out.
hmEv=()=>[];
function crewSeen(){if(CREW.signedIn&&!cwCan()&&location.hash.startsWith("#home")&&ANN.some(a=>!(a.seen||[]).includes(anMe())))crewSrv({op:"ann-seen"},true)}
const crewKey=src=>{const at=src.indexOf("/api/crew/file/");return at<0?"":src.slice(at+15).split("/").map(decodeURIComponent).join("/")};
// an announcement's pictures and files are uploaded as it is posted
async function crewAnnounce(k,text,items){
  try{
    const img=[],files=[];
    for(const f of items){
      let key=f.key||(f.src?crewKey(f.src):"");
      if(!key){const u=await crewUpload(f.file,f.n);key=u.key}
      (f.src?img:files).push({n:f.n,key,size:f.size});
    }
    const g=anAudSent!=="all"?grpBy(anAudSent):null;
    await crewSrv(k==="n"?{op:"ann-post",text,img,files,mail:anMailSent,aud:anAudSent,to:g?g.ids:undefined}:{op:"ann-edit",id:+k.slice(1),text,img,files});
  }catch(e){alert(e.message);crewSrv({op:"list"})}
}
let anAudSent="all",anMailSent=false;
document.querySelector('[data-view="home"]').addEventListener("click",e=>{
  const dl=e.target.closest("[data-an-dl]");if(!dl)return;
  const a=ANN.find(x=>x.id===+dl.closest("[data-an-card]").dataset.anCard);
  const f=a&&a.files.find(x=>dl.textContent.startsWith(x.n));if(f)window.open(crewFile(f.key),"_blank","noopener");
});
// the bell's list and what has been opened are kept with the account
{let t,last=JSON.stringify(NTF);
  ntfSave=()=>{t=t||setTimeout(()=>{t=0;const now=JSON.stringify(NTF);if(now!==last&&CREW.signedIn){last=now;crewSrv({op:"ntf",ntf:NTF},true)}},800)}}
// ---- Dues ----
// After any click or change, what differs from the last saved books goes to the server.
let duesSaved=JSON.stringify(DUES),duesT=0;
function duesLoad(books){const s=JSON.stringify(books);if(s===duesSaved)return;duesSaved=s;Object.assign(DUES,JSON.parse(s));if(location.hash.startsWith("#dues"))duDraw();duBadge()}
function duesPush(){clearTimeout(duesT);duesT=setTimeout(()=>{if(!CREW.signedIn||JSON.stringify(DUES)===duesSaved)return;
  const base=JSON.parse(duesSaved),next=JSON.parse(JSON.stringify(DUES));duesSaved=JSON.stringify(next);
  crewSrv({op:"dues",base,next},true).then(d=>{if(d){if(JSON.stringify(DUES)===duesSaved)duesLoad(d.DUES)}else crewSrv({op:"list"},true).then(x=>{if(x){duesSaved="";duesLoad(x.DUES)}})})},400)}
for(const ev of ["click","change"])document.addEventListener(ev,duesPush);
// ---- Productions ----
// The same idea as Dues. A file still uploading is left out until it has arrived.
const pjClean=list=>JSON.parse(JSON.stringify(list,(k,v)=>k==="conv"||k==="file"||k==="up"?undefined:Array.isArray(v)&&k==="vers"?v.filter(x=>!x.file||x.key):Array.isArray(v)&&k==="files"?v.filter(f=>!f.vers||f.vers.some(x=>!x.file||x.key)):v));
let pjSaved=JSON.stringify(pjClean(PJ)),pjT=0;
function pjLoad(list){const uploading=PJ.some(p=>p.depts.some(d=>d.files.some(f=>f.vers.some(v=>v.file&&!v.key))));const s=JSON.stringify(list);if(uploading||s===pjSaved)return;pjSaved=s;PJ.length=0;PJ.push(...JSON.parse(s));if(location.hash.startsWith("#productions")&&!document.activeElement?.closest?.('[data-view="productions"] input,[data-view="productions"] textarea,[data-view="productions"] [contenteditable]'))pjDraw()}
function pjPush(){clearTimeout(pjT);pjT=setTimeout(()=>{if(!CREW.signedIn)return;const next=pjClean(PJ),s=JSON.stringify(next);if(s===pjSaved)return;
  const base=JSON.parse(pjSaved);pjSaved=s;crewSrv({op:"pj",base,next},true).then(d=>{if(d)pjLoad(d.PJ);else crewSrv({op:"list"},true).then(x=>{if(x){pjSaved="";pjLoad(x.PJ)}})})},400)}
for(const ev of ["click","change"])document.addEventListener(ev,pjPush);
function crewPjUpload(v,f,d,p){
  const draw=()=>{if(location.hash==="#productions")pjDraw()};
  crewUpload(f,f.name,(a,b)=>{v.up=Math.min(99,Math.round(a/b*100));draw()}).then(u=>{v.key=u.key;delete v.up;delete v.file;draw();pjPush()})
    .catch(x=>{for(const file of d.files)file.vers=file.vers.filter(z=>z!==v);d.files=d.files.filter(z=>z.vers.length);draw();alert(x.message)});
}
// ---- Chat ----
if(CREW.signedIn)liveChat({chat:CHAT,C:CH,route:"#messages",
  send:op=>fetch("/api/crew/classroom",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({op:"chat",...op})}).then(async r=>{const d=await r.json().catch(()=>({}));return r.ok||d.error?d:{error:"That did not send."}}).catch(()=>({})),
  upload:(f,n,p)=>crewUpload(f,n,p),fileUrl:crewFile,hook:fn=>{CHAT.cfg.upload=fn},
  changed:()=>{if(location.hash.startsWith("#home")&&anEdit==null&&!document.activeElement?.closest?.("[data-an-ed]"))hmDraw();try{ntfDraw()}catch(_){}}});
// ---- Settings ----
async function crewPush(on){
  try{
    if(!CREW.vapid)throw new Error("Push notifications are not set up yet. Emails still reach you.");
    if(!("serviceWorker" in navigator)||!("PushManager" in window))throw new Error("This browser cannot take notifications.");
    const reg=await navigator.serviceWorker.register("/crew-sw.js");
    if(!on){const s=await reg.pushManager.getSubscription();if(s){await crewCall("push-off",{subscription:JSON.stringify(s)});await s.unsubscribe()}return}
    const r=await Notification.requestPermission();ST_PUSH.blocked=r==="denied";
    if(r==="granted"){await navigator.serviceWorker.ready;
      const key=Uint8Array.from(atob(CREW.vapid.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
      const s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
      await crewCall("push-on",{subscription:JSON.stringify(s)});ST_PUSH.on=true;
      // Every kind is on unless the person has switched it off, whether or not Settings has been opened.
      const all={};"challenges feedback replies deadlines announcements anncomments profile prod dues chat work questions mentions grad".split(" ").forEach(k=>all[k]=ST_PUSH.k[k]??(CREW.prefs.push||{})[k]??true);Object.assign(ST_PUSH.k,all);await crewCall("prefs",{patch:JSON.stringify({push:all})})}
  }catch(x){alert(/push service/i.test(x.message)?"This browser could not switch notifications on. In Brave, turn on \"Use Google services for push messaging\" in Privacy settings. Otherwise turn off any VPN, leave private browsing, or try Chrome or Edge. Emails still reach you.":x.message)}
  stAppDraw();stPushSync();
}
// Already on for this device from an earlier visit.
if(CREW.vapid&&"serviceWorker" in navigator)navigator.serviceWorker.getRegistration("/crew-sw.js").then(r=>r&&r.pushManager.getSubscription()).then(s=>{if(s){ST_PUSH.on=true;try{stAppDraw();stPushSync()}catch(_){}}});
function crewPrefs(box){
  const p=CREW.prefs||{},keep=patch=>crewCall("prefs",{patch:JSON.stringify(patch)}).catch(x=>alert(x.message));
  const often=box.querySelector('select[aria-label="How often to email me"]'),rcpt=box.querySelector("#st-rcpt"),pres=box.querySelector("#st-pres");
  box.querySelectorAll("#st-emails [data-k]").forEach(i=>{const v=(p.emails||{})[i.dataset.k];if(v!==undefined)i.checked=v});
  Object.assign(ST_PUSH.k,p.push||{});
  if(p.often==="daily"){often.selectedIndex=1;often.dispatchEvent(new Event("change"))}
  if(p.receipts===false)rcpt.checked=false;
  if(p.presence===false)pres.checked=false;
  box.addEventListener("change",e=>{const t=e.target;
    if(t.dataset.pk){ST_PUSH.k[t.dataset.pk]=t.checked;keep({push:{[t.dataset.pk]:t.checked}})}
    else if(t.dataset.k)keep({emails:{[t.dataset.k]:t.checked}});
    else if(t===often)keep({often:often.selectedIndex===1?"daily":"now"});
    else if(t===rcpt)keep({receipts:t.checked});
    else if(t===pres)keep({presence:t.checked})});
  // A switch turned off by the link in an email is saved too.
  const off=QS.get("off");setTimeout(()=>{if(off&&box.querySelector(`#st-emails input[data-k="${CSS.escape(off)}"]`))keep({emails:{[off]:false}})},0);
}
async function crewData(){
  try{const d=await crewCall("my-data",{}),a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)],{type:"application/json"}));a.download=`24fps-my-data-${d.account.username}.json`;document.body.appendChild(a);a.click();a.remove()}catch(x){alert(x.message)}
}
if(CREW.signedIn){if(location.hash.startsWith("#home"))hmDraw();if(location.hash.startsWith("#settings")){stDraw();stOff()}if(location.hash.startsWith("#members"))mbDraw();if(location.hash.startsWith("#dues"))duDraw();duBadge();if(location.hash.startsWith("#productions"))pjDraw();crewSeen();ntfDraw()}
