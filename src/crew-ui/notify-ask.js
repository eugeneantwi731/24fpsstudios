// Asks a signed-in member to turn notifications on. A browser only shows its own "Allow" box after
// a tap, so this card gives them the button: one tap, then Allow, and everything is switched on.
addEventListener("load",()=>{
  const LATER="crew-notify-later",OFF="crew-notify-off",DAYS=3*864e5;
  const get=k=>{try{return localStorage.getItem(k)}catch(_){return null}},set=(k,v)=>{try{localStorage.setItem(k,v)}catch(_){}};
  // Turned off on purpose in Settings: never ask again on this device. Turned back on: forget that.
  document.addEventListener("click",e=>{const at=s=>e.target.closest&&e.target.closest(s);
    if(at("[data-push-off]"))set(OFF,"1");else if(at("[data-push-on]"))set(OFF,"")},true);
  if(typeof CREW==="undefined"||!CREW.signedIn||!CREW.vapid)return;
  if(!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window))return;
  if(Notification.permission==="denied"||get(OFF)||Date.now()-Number(get(LATER)||0)<DAYS)return;

  const show=async()=>{
    // The tour and the sign-in screen come first.
    const login=document.getElementById("login");
    if(document.querySelector(".tour")||(login&&!login.hidden)){setTimeout(show,2000);return}
    const reg=await navigator.serviceWorker.getRegistration("/crew-sw.js").catch(()=>null);
    if(reg&&await reg.pushManager.getSubscription())return;
    const card=document.createElement("div");
    card.className="nask";card.setAttribute("role","dialog");card.setAttribute("aria-label","Turn on notifications");
    card.innerHTML=`<span class="nask-ic"><svg class="i"><use href="#bell"/></svg></span><div class="nask-t"><b>Turn on notifications</b><span>Hear about messages, calls and deadlines on this device. Tap Turn on, then Allow.</span></div><div class="nask-b"><button type="button" class="btn2 ghost" data-nask-no>Not now</button><button type="button" class="btn2 pink" data-nask-yes>Turn on</button></div>`;
    card.querySelector("[data-nask-no]").onclick=()=>{set(LATER,String(Date.now()));card.remove()};
    card.querySelector("[data-nask-yes]").onclick=async()=>{card.remove();await crewPush(true);
      if(Notification.permission!=="granted")set(LATER,String(Date.now()))};
    document.body.appendChild(card);
  };
  const style=document.createElement("style");
  style.textContent=".nask{position:fixed;z-index:60;left:50%;transform:translateX(-50%);top:calc(12px + env(safe-area-inset-top));width:min(520px,calc(100% - 24px));box-sizing:border-box;display:grid;grid-template-columns:auto 1fr;gap:12px 14px;padding:18px;border-radius:20px;background:#fff;box-shadow:0 0 0 1px rgba(26,26,26,.08),0 22px 50px -20px rgba(26,26,26,.45)}"
    +".nask-ic{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:#FFF1F5;color:#E9295D}.nask-ic .i{width:22px;height:22px}"
    +".nask-t b{display:block;font-size:16px;font-weight:900;color:#1A1A1A}.nask-t span{display:block;margin-top:3px;font-size:13.5px;line-height:1.45;font-weight:600;color:#5F5B68}"
    +".nask-b{grid-column:1/-1;display:flex;justify-content:flex-end;gap:10px}";
  document.head.appendChild(style);
  setTimeout(show,2500);
});
