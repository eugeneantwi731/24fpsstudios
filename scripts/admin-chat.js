// ---- Admin chat, connected to the server ----
if(DATA.chat.me){
  const chatSend=op=>fetch("/api/admin/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(op)}).then(async r=>{const d=await r.json().catch(()=>({}));return r.ok||d.error?d:{error:"That did not send."}}).catch(()=>({}));
  liveChat({chat:TCHAT,C:TC,route:"#chat",send:chatSend,
    upload:(file,name,progress)=>new Promise((ok,no)=>{const x=new XMLHttpRequest();x.open("POST","/api/admin/chat/upload?name="+encodeURIComponent(name));x.setRequestHeader("Content-Type","application/octet-stream");
      x.upload.onprogress=e=>progress&&progress(e.loaded,e.total);x.onload=()=>{let d={};try{d=JSON.parse(x.responseText)}catch(_){}x.status<300?ok(d):no(new Error(d.error||"The upload did not work."))};x.onerror=()=>no(new Error("The upload stopped. Check your connection and try again."));x.send(file)}),
    fileUrl:key=>"/api/admin/chat/file/"+key.split("/").map(encodeURIComponent).join("/"),
    hook:fn=>{TCHAT.cfg.upload=fn},changed:()=>{try{ntfDraw()}catch(_){}}});
  const rcpt=document.getElementById("set-rcpt"),pres=document.getElementById("set-pres");
  if(rcpt)rcpt.checked=DATA.chat.prefs.receipts;
  if(pres)pres.checked=DATA.chat.prefs.presence;
  for(const el of [rcpt,pres])el&&el.addEventListener("change",()=>chatSend({act:"prefs",receipts:!rcpt||rcpt.checked,presence:!pres||pres.checked}));
}
