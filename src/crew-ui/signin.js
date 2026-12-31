// Signing in, the welcome page and new passwords, all checked on the server.
(()=>{const L=document.getElementById("login"),lf=document.getElementById("l-form"),rf=document.getElementById("r-form"),nc=document.getElementById("n-card");
  const wf=document.getElementById("w-form"),uf=document.getElementById("u-form"),xc=document.getElementById("x-card"),pf=document.getElementById("p-form"),C={l:lf,r:rf,n:nc,w:wf,x:xc,p:pf,u:uf};
  const card=k=>{Object.entries(C).forEach(([q,el])=>el.hidden=q!==k);const f=C[k].querySelector("input:not([readonly]),button");f?.focus()};
  const err=(id,t)=>{const e=document.getElementById(id);e.textContent=t;e.classList.toggle("show",!!t)};
  const PW=v=>v.trim().length<8?"Use at least 8 characters.":"";
  const val=id=>document.getElementById(id).value;
  const gone=(h,sub,back)=>{document.getElementById("x-h").textContent=h;document.getElementById("x-sub").textContent=sub;document.getElementById("x-back").textContent=back;card("x")};
  const press=(id,run)=>document.getElementById(id).addEventListener("click",async e=>{e.preventDefault();const b=e.currentTarget;b.disabled=true;try{await run()}finally{b.disabled=false}});
  function ideas(list,field="w-user"){const user=document.getElementById(field),row=document.createElement("div");row.style.cssText="display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 6px";
    list.forEach(u=>{const b=document.createElement("button");b.type="button";b.textContent="@"+u;b.style.cssText="border:0;border-radius:999px;padding:6px 12px;font:700 12.5px Raleway,sans-serif;background:#F1EFF4;color:#1A1A1A;cursor:pointer";b.addEventListener("click",()=>{user.value=u;user.dispatchEvent(new Event("input",{bubbles:true}))});row.append(b)});
    if(list.length)user.closest(".l-field").after(row)}
  L.hidden=!!CREW.signedIn&&!CREW.newEmail&&!CREW.emailGone&&!CREW.pickName;
  if(CREW.invite){card("w");{const fps=document.createElement("span");fps.textContent="24FPS";fps.style.color="#E9295D";document.getElementById("w-h").replaceChildren("Welcome to the ",fps,` Crew, ${CREW.invite.first}`)}document.getElementById("w-mail").value=CREW.invite.email;document.getElementById("w-user").value=CREW.invite.uname;ideas(CREW.invite.ideas||[])}
  else if(CREW.newEmail){gone("Use this email?",`Press the button to sign in with ${CREW.newEmail} from now on.`,"Use this email");xc.dataset.email="1"}
  else if(CREW.emailGone)gone("This link has run out","Ask for the change again in Settings.","Back to sign in");
  else if(CREW.inviteGone)gone("This invite has run out","Invites work for 7 days. Ask a coordinator to send you a new one.","Back to sign in");
  else if(CREW.reset)card("p");
  else if(CREW.resetGone){gone("This link has run out","Reset links work once and for 24 hours. You can ask for a new one.","Send me a new link");xc.dataset.reset="1"}
  // Continue with Google, once the site has its Google keys.
  const goGoogle=q=>{location.href="/api/crew/google?"+new URLSearchParams(q)};
  if(!CREW.google)document.querySelectorAll(".l-google,.l-or").forEach(e=>e.remove());
  else{document.getElementById("l-google").addEventListener("click",()=>goGoogle({mode:"signin",keep:document.getElementById("l-keep").checked?"on":"",back:new URLSearchParams(location.search).get("back")||""}));
    document.getElementById("w-google").addEventListener("click",()=>goGoogle({mode:"welcome",invite:CREW.token}))}
  const gn=CREW.googleNote;
  if(gn&&!CREW.signedIn){
    if(gn==="removed")card("n");
    else err(CREW.invite?"w-err":"l-err",gn==="none"?"That Google account is not on 24FPS yet. Use the email you gave 24FPS, or sign in with your password.":gn==="off"?"You disconnected Google. Sign in with your email and password, then connect it again in Settings.":gn==="mismatch"?`Use the Google account for ${CREW.invite?.email||"your invite"}.`:"Google sign-in did not work. Try again.")}
  if(CREW.pickName){card("u");document.getElementById("u-user").value=CREW.pickName.uname;ideas(CREW.pickName.ideas||[],"u-user")}
  [lf,rf,wf,pf,uf].forEach(f=>f.addEventListener("submit",e=>e.preventDefault()));
  press("u-btn",async()=>{const u=val("u-user").trim().toLowerCase().replace(/^@/,"");
    if(!UNAME_RE.test(u))return err("u-err","Usernames are 3 to 20 letters, numbers, dots or underscores.");err("u-err","");
    try{await crewCall("first-username",{username:u});location.replace(CREW.home)}catch(x){err("u-err",x.message)}});
  press("w-btn",async()=>{const u=val("w-user").trim().toLowerCase().replace(/^@/,""),a=val("w-pass"),b=val("w-pass2");
    if(!UNAME_RE.test(u))return err("w-err","Usernames are 3 to 20 letters, numbers, dots or underscores.");
    if(PW(a))return err("w-err",PW(a));if(a!==b)return err("w-err","The two passwords do not match.");err("w-err","");
    try{await crewCall("welcome",{token:CREW.token,username:u,password:a});location.replace(CREW.home)}catch(x){err("w-err",x.message)}});
  press("l-btn",async()=>{const m=val("l-mail").trim(),p=val("l-pass");
    if(!m)return err("l-err","Enter your email.");if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m))return err("l-err","This email does not look right.");if(!p)return err("l-err","Enter your password.");err("l-err","");
    try{await crewCall("signin",{email:m,password:p,keep:document.getElementById("l-keep").checked?"on":""});const back=new URLSearchParams(location.search).get("back")||"";if(/^https:\/\/(www\.)?24fpsstudios\.com(\/|$)/.test(back)||back.startsWith(location.origin+"/")){location.replace(back);return}location.replace(CREW.home+location.hash);location.reload()}catch(x){if(x.data&&x.data.removed)card("n");else err("l-err",x.message)}});
  press("r-btn",async()=>{const m=val("r-mail").trim();err("r-ok","");
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m))return err("r-err",m?"This email does not look right.":"Enter your email.");err("r-err","");
    try{await crewCall("forgot",{email:m});err("r-ok",`If ${m} is on a 24FPS account, a reset link is on its way. It works for 24 hours.`)}catch(x){err("r-err",x.message)}});
  press("p-btn",async()=>{const a=val("p-pass"),b=val("p-pass2");if(PW(a))return err("p-err",PW(a));if(a!==b)return err("p-err","The two passwords do not match.");err("p-err","");
    try{await crewCall("reset",{token:CREW.token,password:a});card("l");err("l-err","");const ok=document.createElement("p");ok.className="l-ok";ok.textContent="Password saved. Sign in with your new password.";lf.querySelector("h2").after(ok)}catch(x){err("p-err",x.message)}});
  document.getElementById("x-back").addEventListener("click",async()=>{if(xc.dataset.email){delete xc.dataset.email;try{await crewCall("email-confirm",{token:CREW.token});gone("Email changed",`Sign in with ${CREW.newEmail} from now on.`,"Continue")}catch(x){gone("That did not work",x.message,"Back to sign in")}return}if(CREW.newEmail||CREW.emailGone){location.replace(CREW.home);return}if(xc.dataset.reset){err("r-err","");err("r-ok","");card("r")}else card("l")});
  document.getElementById("l-peek").addEventListener("click",e=>{const p=document.getElementById("l-pass"),sh=p.type==="password";p.type=sh?"text":"password";e.target.textContent=sh?"Hide":"Show"});
  document.getElementById("l-forgot").addEventListener("click",e=>{e.preventDefault();err("r-err","");err("r-ok","");document.getElementById("r-mail").value=val("l-mail");card("r")});
  document.getElementById("r-back").addEventListener("click",()=>card("l"));
  document.getElementById("n-back").addEventListener("click",()=>card("l"));
  document.getElementById("signout").addEventListener("click",async e=>{e.preventDefault();await crewCall("signout",{}).catch(()=>{});location.replace(CREW.home)});
})();
