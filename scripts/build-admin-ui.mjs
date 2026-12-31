import { chatHeader } from './chat-header.mjs';
import { wholeLetters } from './whole-letters.mjs';
// Makes src/admin-ui/admin.html from the designer's prototype, unchanged except
// where made-up data becomes real data and actions are saved.
//   node scripts/build-admin-ui.mjs path/to/24fps-admin.html
import fs from 'node:fs';
import { chatSwaps } from './chat-swaps.mjs';

let s = fs.readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
const swap = (from, to) => {
  if (!s.includes(from)) throw new Error('Not found in the prototype: ' + from.slice(0, 80));
  s = s.replace(from, () => to);
};
const between = (start, end, to) => {
  const a = s.indexOf(start), b = s.indexOf(end, a);
  if (a < 0 || b < 0) throw new Error('Not found: ' + start);
  s = s.slice(0, a) + to + s.slice(b);
};

// Real data in place of the made-up lists.
between('const APPS=[', 'function apDraw', 'const APPS=DATA.apps;\n' + s.slice(s.indexOf('const APPS=['), s.indexOf('function apDraw')).replace(/^const APPS=\[[\s\S]*?\n\];?\n/, ''));
between('const MEMBERS=[', '\n', 'const MEMBERS=DATA.members;');
between('const PENDING_RAW=[', 'const PENDING=', 'const PENDING_RAW=DATA.pending;\n');
// The design's sample link codes are guessable; keep the real one sent with each profile.
between('const PENDING=PENDING_RAW.map(', '\n', 'const PENDING=PENDING_RAW;\n');
between('const ME={', '\n', 'const ME=DATA.me;');

// Applications
swap('a.state=k;a.hist.push', 'API.app(a.uid,{action:"state",state:{new:"pending",reviewing:"reviewing",accepted:"approved",declined:"rejected"}[k]});a.state=k;a.hist.push');
swap('a.notes.push(["You",ta.value.trim(),"Today"]);', 'API.app(a.uid,{action:"note",note:ta.value.trim()});a.notes.push(["You",ta.value.trim(),"Today"]);');
swap('a.hist.push([`You emailed "${sub}"`,"Today"]);', 'const msg=box.querySelector("#ac-msg").innerText;API.app(a.uid,{action:"email",subject:sub,body:msg},true);return;');
s = s.replaceAll('"https://24fpsstudios.com/submit-profile?invite="+a.id+"x7k2"', '"https://24fpsstudios.com/member-form"');

// Team
swap('if(on("[data-tm-approve]")){let id;', 'if(on("[data-tm-approve]")){API.team(p.uid,"approve",Object.assign({},p.draft,d),p.kind==="update"?{mergeInto:MEMBERS.find(x=>x.id===p.member).uid}:{});return}\n  if(0){let id;');
swap('if(on("[data-tm-reject]")){', 'if(on("[data-tm-reject]")){API.team(p.uid,"turn-down");return;');
swap('link=`https://24fpsstudios.com/member-form?edit=${p.token}`;\n    box.innerHTML', 'link=`${SITE}/member-form?edit=${p.token}`;\n    box.innerHTML');
// The screens must cope with lists that start empty.
between('const LOG=[', '\n];', 'const LOG=[');
// Dashboard: no made-up changes or totals. The totals are counted when the page opens.
s = s.replace(/(<a href="#history" data-admin>Full history[^\n]*\n)(?:\s*<div class="row"><div class="t"><p><span class="who">[^\n]*\n)+/, '$1        <div class="row"><div class="t"><p>Open Full history to see what changed.</p></div></div>\n');
between('<div class="totals">', '</section>\n<section class="view" data-view="settings"', '<div class="totals" id="totals"></div>\n');
swap('WBH.querySelectorAll(".wb-cols")', 'WBH?.querySelectorAll(".wb-cols")');
// Settings: src/admin-ui/pages.js does the work, so the design's pretend actions come out.
between('// edit a person: name, username and email in place', '// ── sign in (front end only', '');
swap('document.getElementById("save").addEventListener("click",()=>{bar.querySelector("p").textContent="Saved.";setTimeout(()=>{bar.classList.remove("show");bar.querySelector("p").textContent="You have unsaved changes."},1200)});', '');
// History: the real list, and a real undo.
s = s.replace(/(<select id="hs-who"[^>]*><option value="">Everyone<\/option>).*?(<\/select>)/, '$1$2').replace(/(<select id="hs-sec"[^>]*><option value="">All sections<\/option>).*?(<\/select>)/, '$1$2');
s = s.replace(/const PEOPLE=\[[^\]\n]*\];/, 'const PEOPLE=DATA.history.people;');
between('const LOG=[', 'const hsWho=', 'const LOG=DATA.history.entries.map(r=>({...r,open:hsHash(r.go)}));\nPEOPLE.forEach((n,i)=>document.getElementById("hs-who").add(new Option(i?n:"You",i)));\n[...new Set(LOG.map(r=>r.sec))].forEach(n=>document.getElementById("hs-sec").add(new Option(n)));\n');
between('if(on("[data-hs-undo]")){', '\n});\n[hsWho,hsSec]', 'if(on("[data-hs-undo]")){API.undo(r.id,!!hsLater(r));return}');
s = s.replace('<p>Open Full history to see what changed.</p></div></div>', '<p>Nothing yet.</p></div></div>');
// Real photos must stay inside their circle wherever initials would go (the design's By list did not hold them).
swap('.cred-sug .ini{width:30px;', '.ini{position:relative;overflow:hidden}\n.prow .p-act{flex-wrap:wrap;row-gap:8px}\n.cred-sug .ini{width:30px;');
// Two people already on the team can be the same person: the design only checked profiles waiting.
swap('function tmDup(p){', 'function tmTwin(m){return m.deleting?null:MEMBERS.find(x=>x.id!==m.id&&!x.deleting&&((m.email&&x.email.toLowerCase()===m.email.toLowerCase())||normName(tmName(x))===normName(tmName(m))))}\nfunction tmDup(p){');
swap('\n  if(isRev){\n    const dup=tmDup(p);', '\n  const twin=mode==="member"&&tmTwin(m);\n  if(twin)notes+=`<div class="tm-note is-dup"><b>This may be a duplicate.</b> ${esc(tmName(twin))} (${esc(twin.role||CAT[twin.cat])}) is also on the team. Check both and delete one.<div class="tm-note-act"><button class="btn2 ghost" data-tm-goto="${twin.id}">Open the other one</button></div></div>`;\n  if(isRev){\n    const dup=tmDup(p);');
swap('<small>${st}${esc(m.role||CAT[m.cat])}</small>', '<small>${tmTwin(m)?`<span class="rt" style="color:#C41E4A">POSSIBLE DUPLICATE</span>`:""}${st}${esc(m.role||CAT[m.cat])}</small>');
// Supporters can be dragged into order; the arrows stay for phones.
swap('document.addEventListener("click",e=>{if(e.target.closest("[data-new-sup]")', `let spDrag=null;
const spRow=e=>e.target.closest?.(".ap-row");
spList.addEventListener("pointerdown",e=>{const r=spRow(e);if(r){r.draggable=true;r.style.cursor="grab"}});
spList.addEventListener("dragstart",e=>{const r=spRow(e);if(!r)return;spDrag=+r.dataset.id;e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",String(spDrag));r.style.opacity=".45"});
spList.addEventListener("dragover",e=>{if(spDrag!==null&&spRow(e))e.preventDefault()});
spList.addEventListener("drop",e=>{const r=spRow(e);if(spDrag===null||!r)return;e.preventDefault();const from=SUPS.findIndex(x=>x.id===spDrag),to=SUPS.findIndex(x=>x.id===+r.dataset.id);spDrag=null;if(from<0||to<0)return;SUPS.splice(to,0,SUPS.splice(from,1)[0]);spDraw()});
spList.addEventListener("dragend",e=>{spDrag=null;const r=spRow(e);if(r)r.style.opacity=""});
document.addEventListener("click",e=>{if(e.target.closest("[data-new-sup]")`);
// An empty Drafts panel says so, like Coming up does.
swap('dp.querySelectorAll(".wrow").forEach(r=>r.remove());dp._ds=ds;', 'dp.querySelectorAll(".wrow,.ap-empty").forEach(r=>r.remove());dp._ds=ds;\n    if(!ds.length)dp.insertAdjacentHTML("beforeend",\'<p class="ap-empty">No drafts.</p>\');');
// People have a first and a last name. They are kept together; the greeting uses the first.
swap('<label class="box"><input id="f-name" value="', '<div style="display:flex;flex-wrap:wrap;gap:10px"><label class="box" style="flex:1 1 160px"><input id="f-name" placeholder="First name" aria-label="First name" value="');
s = s.replace(/(<input id="f-name"[^>]*value="[^"]*"><\/label>)/, '$1<label class="box" style="flex:1 1 160px"><input id="f-last" placeholder="Last name" aria-label="Last name"></label></div>');
swap('<label class="box"><input id="ap-name" placeholder="Full name *"></label>', '<label class="box"><input id="ap-name" placeholder="First name *"></label>\n              <label class="box"><input id="ap-last" placeholder="Last name *"></label>');
swap('ME.name=document.getElementById("f-name").value||ME.name;', 'ME.name=[document.getElementById("f-name").value,document.getElementById("f-last").value].join(" ").trim()||ME.name;');
swap('["f-name","f-role","f-mail"].forEach', '["f-name","f-last","f-role","f-mail"].forEach');
swap('if(!v("f-name"))e.push(["#f-name","Add your name."]);', 'if(!v("f-name"))e.push(["#f-name","Add your first name."]);if(!v("f-last"))e.push(["#f-last","Add your last name."]);');
// Your own name and title only matter when you are changing your account: they must
// not stop the site details or anything else on this screen from being saved.
swap('if(!v("f-name"))e.push(["#f-name","Add your first name."]);if(!v("f-last"))e.push(["#f-last","Add your last name."]);if(!v("f-role"))e.push(["#f-role","Add your role at 24fps."]);', 'if(window.accountChanged?.()){if(!v("f-name"))e.push(["#f-name","Add your first name."]);if(!v("f-last"))e.push(["#f-last","Add your last name."]);if(!v("f-role"))e.push(["#f-role","Add your role at 24fps."]);}');
// Narrow detail cards: the top row wraps instead of pushing things out of the card.
s = s.replace('</style>', () => '.ad-top,.tm-top{flex-wrap:wrap}.ad-top>div,.tm-top>div{min-width:0;overflow-wrap:anywhere}.ad-contact button,.ad-contact a{max-width:100%;overflow-wrap:anywhere}\n</style>');
// The duplicate table stacks when its card is narrow, and its buttons wrap.
s = s.replace('</style>', () => '.tm-note .btn2{height:auto;min-height:40px;max-width:100%;white-space:normal}@container (max-width:460px){.dup-t,.dup-t thead,.dup-t tbody{display:block}.dup-t tr{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.dup-t thead th:first-child{display:none}.dup-t tbody th{grid-column:1/-1;width:auto;padding-bottom:0}.dup-t tbody td{border-top:0}}\n</style>');
// Signing in has its own page. The design's screen covered the admin until its script had run.
swap('<div class="login" id="login">', '<div class="login" id="login" hidden>');
swap('function gate(){L.hidden=signedIn()}', 'function gate(){L.hidden=true}');
// The Save bar checks for changes before the chosen photo is in place, so check again after.
swap('i.src=url;i.alt="";ph.append(i)});0});', 'i.src=url;i.alt="";ph.append(i)});tmMarkDirty()});');
// Carrying a conversation on in the info@ mailbox. The sender's address is copied on the way.
s = s.split('<button class="btn2 pink" data-ms-reply>Reply</button></div>')
  .join('<a class="btn2 ghost" href="https://mail.zoho.com/" target="_blank" rel="noopener" data-ms-zoho="${esc(m.email)}" style="text-decoration:none">Open Zoho Mail</a><button class="btn2 pink" data-ms-reply>Reply</button></div>');
swap('wkSel=WORKS[0].id,', 'wkSel=WORKS[0]?WORKS[0].id:null,');
swap('({sunset:WORKS[0].still,circuit:WORKS[1].still,kiko:WORKS[2].still,baobab:WORKS[3].still})[k]', '({sunset:WORKS[0]?.still,circuit:WORKS[1]?.still,kiko:WORKS[2]?.still,baobab:WORKS[3]?.still})[k]');
swap('if(on("[data-ac-send]")){p.asked="today";p.prev=null;try{fmSentAdd("member",{name:tmName(p.draft),email:p.draft.email,token:p.token,kind:"ask"})}catch(_){}tmDraw();return}', 'if(on("[data-ac-send]")){const b=document.getElementById("tm-compose");API.ask(p,b.querySelector("input").value,b.querySelector(".ac-body").innerText);return}');
swap('if(on("[data-ac-copy]")){', 'if(on("[data-ac-copy]")){API.ask(p);');
swap('m.replies.push([ME.name,body.innerHTML,"Today",true,files]);m.draft=null;if(m.state==="new")m.state="replied";', 'if(files.length){alert("Attachments cannot be sent yet. Remove them and add a link instead.");return}\n    API.mail(m.email,"Re: "+m.subject,body.innerText).then(ok=>{if(!ok)return;m.replies.push([ME.name,body.innerHTML,"Today",true,files]);m.draft=null;if(m.state==="new")m.state="replied";');
swap('setTimeout(()=>msDraw(),1400);return}', 'setTimeout(()=>msDraw(),1400)});return}');
swap('if(on("[data-tm-remove]")){const m=MEMBERS.find(x=>x.id===tmSel);', 'if(on("[data-tm-remove]")){const m=MEMBERS.find(x=>x.id===tmSel);API.team(m.uid,"remove");return;');
swap('if(on("[data-tm-restore]")){const m=MEMBERS.find(x=>x.id===tmSel);', 'if(on("[data-tm-restore]")){const m=MEMBERS.find(x=>x.id===tmSel);API.team(m.uid,"restore");return;');
swap('if(on("[data-tm-add]")){const d=tmRead();if(!showErrs(document.getElementById("tm-form"),tmErrs(d)))return;', 'if(on("[data-tm-add]")){const d=tmRead();if(!showErrs(document.getElementById("tm-form"),tmErrs(d)))return;API.team(null,"add",d);return;');
swap('if(tmTab==="pending"){const p=PENDING.find(x=>x.id===tmSel);Object.assign(p.draft,d)}else{const m=MEMBERS.find(x=>x.id===tmSel);Object.assign(m,d)}', 'if(tmTab==="pending"){const p=PENDING.find(x=>x.id===tmSel);Object.assign(p.draft,d);API.team(p.uid,"save-submission",p.draft);return}else{const m=MEMBERS.find(x=>x.id===tmSel);Object.assign(m,d);API.team(m.uid,"save",m)}');
swap('if(d.photo===undefined)delete d.photo;Object.assign(m,d);tmDraw()}', 'if(d.photo===undefined)delete d.photo;Object.assign(m,d);API.team(m.uid,"save",m)}');

// Saved lists take the place of the prototype's own, as soon as each is declared.
const keep = (start, end, key, name) => {
  const a = s.indexOf(start), b = s.indexOf(end, a + start.length);
  if (a < 0 || b < 0) throw new Error('Not found: ' + start);
  s = s.slice(0, b + end.length) + `\nSTORE("${key}",${name});\n` + s.slice(b + end.length);
};
keep('const MSGS=[', '\n];', 'messages', 'MSGS');
keep('const BLOCKED=new Set();', '', 'blocked', 'BLOCKED');
keep('const WORKS=[', '\n', 'projects', 'WORKS');
keep('const SUPS=[', '\n', 'supporters', 'SUPS');
keep('const FEED=[', '\n];', 'feed', 'FEED');
keep('const FEED_DRAFTS=[', '\n];', 'feed-drafts', 'FEED_DRAFTS');
swap('let BTS=null;const btData=()=>BTS||(BTS=[', 'let BTS=null;const btData=()=>BTS||(BTS=STORE("bts",[');
swap('sketching the world of Beyond the Baobab"}]);', 'sketching the world of Beyond the Baobab"}]));');

keep('let TRASH=[],', '\n', 'trash', 'TRASH');
// The two built-in forms are the design's own; everything else in its list is made up.
swap('let FORMS=[', 'let FORMS=FM_DEMO=[');
keep('let FORMS=FM_DEMO=[', '\n];', 'forms', 'FORMS');
swap('let FORMS=FM_DEMO=[', 'let FM_DEMO=null,FORMS=[');
between('const FEST_BANNER=', '\n', 'const FEST_BANNER="/images/festival-2027-banner.webp";\n');
swap('\nSTORE("forms",FORMS);\n', '\nconst FM_SEED=FORMS.filter(f=>f.built).map(f=>({...f,responses:[],sent:[],blocked:0}));\nconst FEST_SEED=FORMS.find(f=>f.slug==="festival-2027");\nSTORE("forms",FORMS);\nFM_SEED.forEach(f=>{if(!FORMS.some(x=>x.built===f.built))FORMS.push(f)});\n// The festival form from the handover waits as a draft until someone publishes it; deleted, it stays deleted.\n{const j=FORMS.find(f=>f.built==="join");if(FEST_SEED&&j&&!j.festSeeded){j.festSeeded=true;if(!FORMS.some(f=>f.slug===FEST_SEED.slug))FORMS.push({...FEST_SEED,id:Math.max(0,...FORMS.map(f=>f.id))+1,status:"draft",responses:[],sent:[],blocked:0})}}\nwindow.formsReady?.(FORMS);\n');

// Join and Member are built-in forms, with every tab. Their locked questions are
// the ones on the live pages, so what is changed here is what shows there.
swap('const FM_SEED=FORMS.filter(f=>f.built)', `
{const join=FORMS.find(f=>f.built==="join"),member=FORMS.find(f=>f.built==="member"),q=(f,id)=>f.fields.find(x=>x.id===id),after=(f,id,...add)=>f.fields.splice(f.fields.indexOf(q(f,id))+1,0,...add);
  q(join,"phone").help="We'll use this to reach you on WhatsApp about your application.";
  after(join,"status",{id:"program",type:"short",label:"Program",help:"",ph:"e.g. Communication Design",half:true,req:true,lock:true,when:{q:"status",is:"Student"}},{id:"year",type:"short",label:"Year / Level",help:"",ph:"e.g. Level 300 / Year 3",half:true,req:true,lock:true,when:{q:"status",is:"Student"}});
  Object.assign(q(join,"heard"),{opts:["Word of mouth","Poster or flyer","Social media","Friend referral","Other"],other:false});
  q(join,"level").opts=["Beginner","Some experience","Experienced"];
  after(member,"name",{id:"initials",type:"short",label:"Initials",help:"Auto-generated",ph:"Filled from your name",half:true,req:false,lock:true});}
const FM_SEED=FORMS.filter(f=>f.built)`);
// The type is chosen once, from the list; "Change" opens the same list again.
swap('const FQ_GROUPS=[', 'const FQ_SAY={name:"First, other and last name",short:"One line",long:"A few sentences or more",email:"An email address",phone:"A phone number",number:"Digits only",link:"A web address",dropdown:"Pick one from a list that opens",choice:"Pick one, all shown",check:"Tick as many as they like",yesno:"Yes or No",tags:"They type their own words",agree:"One box to tick",date:"A day on a calendar",file:"A picture or document"};\nconst fqMenuHtml=(k,attr,open)=>`<div class="fq-menu" role="menu"${open?"":" hidden"}>${FQ_GROUPS.map(([g,ks])=>`<span class="fq-mh">${g}</span>`+ks.map(t=>`<button type="button" role="menuitem" ${attr}="${t}"><span class="fq-ic"><svg class="i"><use href="#${FQT[t][1]}"/></svg></span><span>${FQT[t][0]}<small>${FQ_SAY[t]}</small></span></button>`).join("")).join("")}</div>`;\nconst FQ_GROUPS=[');
{const a=s.indexOf('  const menu=k=>`<div class="fq-menu"'),z=s.indexOf('\n',a);if(a<0)throw new Error('menu');s=s.slice(0,a)+'  const menu=k=>fqMenuHtml(k,"data-fq-add",fmMenu===k);'+s.slice(z);}
{const a=s.indexOf(':`<div class="field"><span class="lab">Type</span><label class="box"><select data-q="type"'),z=s.indexOf('</select></label></div>`;',a)+'</select></label></div>`;'.length;if(a<0)throw new Error('type');
s=s.slice(0,a)+':`<div class="field"><span class="lab">Type</span><div class="fq-new fq-retype"><span>${T[0]}</span><button type="button" class="fq-add" data-fq-menu="t${q.id}" aria-haspopup="menu">Change</button>${fqMenuHtml("t"+q.id,"data-fq-settype",false)}<input type="hidden" data-q="type" value="${q.type}"></div></div>`;'+s.slice(z);}
swap('if(!t.matches(\'select[data-q="type"]\'))return;', 'if(!t.matches(\'[data-q="type"]\'))return;');
swap('const add=on("[data-fq-add]");', 'const re=on("[data-fq-settype]");if(re){const inp=re.closest(".fq-retype").querySelector("input");fmMenu=false;inp.value=re.dataset.fqSettype;inp.dispatchEvent(new Event("change",{bubbles:true}));return}\n  const add=on("[data-fq-add]");');
swap('.fq-menu[hidden]{display:none}', '.fq-menu[hidden]{display:none}.fq-menu small{display:block;font-size:12px;font-weight:600;color:var(--muted)}.fq-retype{display:flex;align-items:center;gap:14px;font-weight:800}');
// Plainer names for the builder's settings.
swap('">Hint</label>', '">Help text</label>');
swap('">Placeholder</label>', '">Example inside the box</label>');
swap('">Line under it</label>', '">Section description</label>');

// Answers to questions added to Join or Member are listed under where the rest goes.
swap('href="${B.href}">Open ${o.built==="join"?"Applications":"Team"}</a></div>`}', 'href="${B.href}">Open ${o.built==="join"?"Applications":"Team"}</a></div>${o.responses.some(r=>Object.keys(r.a||{}).length)?`<div class="fm-alist" id="fm-alist">${fmARows(o)}</div>`:""}`}');
// An answer that is an uploaded file opens from its link.
swap('function fmAnsHtml(q,v){const s=fmVal(v),none=`<span style="color:#6B6773">No answer</span>`;if(!s)return none;', 'function fmAnsHtml(q,v){const s=fmVal(v),none=`<span style="color:#6B6773">No answer</span>`;if(!s)return none;if(q.type==="file"&&/^https:/.test(s))return `<a href="${esc(s)}" target="_blank" rel="noopener">${esc(s.split("/").pop())}</a>`;');
swap('const plToken=()=>Math.random().toString(36).slice(2,8);', 'const plToken=()=>[...crypto.getRandomValues(new Uint8Array(12))].map(n=>(n%36).toString(36)).join("");');
swap('fmPl=null;plSent(o,x);return}', 'if(on("[data-ac-send]"))API.mail(x.email,fmDet.querySelector("#ac-sub").value,msText(fmDet.querySelector(".fm-plc .ac-body").cloneNode(true)));\n    fmPl=null;plSent(o,x);return}');
// Trash: saved copies are restored by id, and Team profiles go through the server.
swap('answer:()=>e.form.responses})', 'answer:()=>(fmById(e.form.id)||e.form).responses})');
swap('if(e.kind==="member"){const m=e.item;m.deleting=null;', 'if(e.kind==="member"){API.team(e.item.uid,"restore");return;const m=e.item;m.deleting=null;');
swap('function trPurge(e){', 'function trPurge(e){if(e.kind==="member"){alert("Team profiles are removed for good on their own after 30 days.");return}');

// The preview shows the whole picture, whatever its shape.
swap('.tm-lb img{display:block;width:min(520px,80vw);aspect-ratio:1;object-fit:cover;', '.tm-lb img{display:block;max-width:min(720px,90vw);max-height:calc(100vh - 140px);object-fit:contain;');
// An event's time is picked, not typed. It is still kept as "6:00 PM".
swap('<input id="ff-time" name="evtime" value="${esc(ev.time||"")}" placeholder="e.g. 6:00 PM">', '<input type="hidden" name="evtime" value="${esc(ev.time||"")}"><input id="ff-time" type="time" value="${to24(ev.time)}" oninput="this.previousElementSibling.value=to12(this.value)">');
{const at=s.indexOf('<script>',s.indexOf('</aside>'));s=s.slice(0,at)+`<script>
const to24=t=>{const m=String(t||"").trim().match(/^(\\d{1,2})(?:[:.](\\d\\d))?\\s*([ap])?/i);if(!m)return "";let h=+m[1];if(m[3])h=h%12+(m[3].toLowerCase()==="p"?12:0);return h<24?String(h).padStart(2,"0")+":"+(m[2]||"00"):""};
const to12=v=>{if(!v)return "";const [h,m]=v.split(":").map(Number);return (h%12||12)+":"+String(m).padStart(2,"0")+" "+(h<12?"AM":"PM")};
</script>
`+s.slice(at);}

// Signing in happens before this page; signing out is real.
swap('try{sessionStorage.removeItem("fps-in")}catch(_){}document.getElementById("l-pass").value="";gate()', 'fetch("/api/admin/logout",{method:"POST"}).then(()=>location.reload())');
// Data goes in before the design's own script, which follows the sidebar it fills.
{const at=s.indexOf('<script>',s.indexOf('</aside>'));s=s.slice(0,at)+'<script>/*DATA*/</script>\n'+s.slice(at);}

// The pages that already save for real.
// The last </body>: earlier ones are inside the preview templates.
// A saved form stays on screen, under the list it has moved to.
swap('fmLoad(o);if(status==="open")fmTab="open";', 'fmLoad(o);if(fmTab!=="all")fmTab=o.status;');
// The founding year is not something to edit day to day.
{const a=s.indexOf('<div class="field"><label for="f-year">'),end='value="2025"></label></div>',b=s.indexOf(end,a);if(a<0||b<0)throw new Error('Not found: the Founded field');s=s.slice(0,a)+s.slice(b+end.length);}
swap('if(ME.isAdmin){if(!/^(19|20)\\d\\d$/.test(v("f-year")))e.push(["#f-year","Add the year, like 2025."]);', 'if(ME.isAdmin){');
{const at=s.lastIndexOf('</body>');s=s.slice(0,at)+'<script>addEventListener("hashchange",()=>{if(location.hash==="#history")refresh()});</scr'+'ipt>\n'+s.slice(at);}

// A copy that is not on the page loses its line breaks, so it is put there, unseen, to be read.
swap('API.mail(m.email,"Re: "+m.subject,body.innerText)', 'API.mail(m.email,"Re: "+m.subject,msText(body),m.id)');
// Replies are kept as drafts while they are typed, not only when moving to another message.
swap('if(typed)m.draft={sub:box.querySelector("#ms-sub").value,html:body.innerHTML}}', 'const sub=box.querySelector("#ms-sub").value;m.draft=typed||sub!=="Re: "+m.subject?{sub,html:body.innerHTML}:null}');
swap('function msOpen(id){', `function msText(node){const holder=document.createElement("div");holder.style.cssText="position:fixed;left:-9999px;top:0;width:600px";holder.append(node);document.body.append(holder);const text=node.innerText;holder.remove();return text}
msDet.addEventListener("input",e=>{const box=e.target.closest("#ms-compose"),m=MSGS.find(x=>x.id===msSel);if(!box||!m)return;msKeepDraft();
  let note=box.querySelector(".ms-saved");if(!note){note=document.createElement("p");note.className="ms-saved";note.setAttribute("role","status");note.style.cssText="margin:6px 0;font-size:12.5px;font-weight:700;color:var(--muted)";box.append(note)}
  note.textContent=m.draft?"Draft saved":"";
  const line=msList.querySelector('.ap-row[data-id="'+m.id+'"] small');if(line)line.innerHTML=msTag(m)+esc(m.subject)});
function msOpen(id){`);
// Join asks for the graduation year: a level goes out of date every year.
swap('label:"Year / Level",help:"",ph:"e.g. Level 300 / Year 3"', 'label:"Graduation Year",help:"",ph:"e.g. 2027"');
swap('window.formsReady?.(FORMS);', '{const y=FORMS.find(f=>f.built==="join")?.fields.find(q=>q.id==="year");if(y&&y.label==="Year / Level")Object.assign(y,{label:"Graduation Year",ph:"e.g. 2027"})}\nwindow.formsReady?.(FORMS);');
swap('esc(gradTxt(a.grad)||"Not given")', 'esc(gradTxt(a.grad)||a.level||"Not given")');
// A past event always shows as a past ticket, so "Show it as" cannot be changed for one.
swap('(p.ev&&p.ev.spot)||"auto")}</div>', '(p.ev&&p.ev.spot)||"auto")}<p class="fd-spotnote" style="margin:8px 0 0;font-size:12.5px;font-weight:700;color:var(--muted)" hidden>This date has passed, so it shows as a past ticket. Change the date to choose Poster or Ticket.</p></div>');
swap('const nf=f.elements.nform&&f.elements.nform.value,', 'const day=f.elements.evdate.value,gone=!!day&&fdPast({type:"event",ev:{date:day}});f.querySelectorAll(\'input[name="evspot"]\').forEach(x=>{x.disabled=gone;x.parentElement.style.opacity=gone?".45":""});f.querySelector(".fd-spotnote").hidden=!gone;\n  const nf=f.elements.nform&&f.elements.nform.value,');
swap('["ftype","source","eventry","evform","nform"]', '["ftype","source","eventry","evform","nform","evdate"]');
swap('({poster:"As the poster",ticket:"As a ticket"}[ev&&ev.spot]||"Yes, automatic")', '(fdPast(p)?"As a past ticket":{poster:"As the poster",ticket:"As a ticket"}[ev&&ev.spot]||"Yes, automatic")');
// The header above the editor follows what is being typed, as the preview does.
swap('if(c)c.innerHTML=fdPrev(', 'const top=fdDet.querySelector(".tm-top");if(top&&!fdNew){const k=top.querySelector(".kick");k.textContent=(base.status==="draft"?"DRAFT · ":"")+FT[d.type][1];k.style.color=FT[d.type][2];top.querySelector("h2").textContent=fdShort(fdName(Object.assign({},base,d)))}\n  if(c)c.innerHTML=fdPrev(');

// ── Ask for access: the design keeps it in the browser with made-up people; here the server keeps it. ──
between('let ACC=(()=>{', 'const accSave=', 'let ACC=DATA.access;\n');
between('const accSave=', 'const accAgo=', 'const accSave=()=>{};\n');
swap('const ME_ED=/[?&]as=editor\\b/.test(location.search);', 'const ME_ED=false;');
between('const accRoleOf=', 'const accHas=', 'const accRoleOf=n=>({editor:"Editor",coordinator:"Coordinator"})[(DATA.people.find(p=>p.name===n)||{}).role]||"Admin";\nconst accEditors=()=>DATA.people.filter(p=>p.role==="editor"||p.role==="coordinator").map(p=>p.name);\n');
between('document.addEventListener("change",e=>{if(!(e.target.closest&&e.target.closest("#people .prow")', 'function accNotes()', '');
swap('state:"wait"});accSave();', 'state:"wait"});API.access({op:"ask",act:c.act,area:c.area,item:c.item,key:c.key,why:ACC.reqs[0].why});');
swap('ACC.reqs=ACC.reqs.filter(r=>r!==w);accSave();', 'ACC.reqs=ACC.reqs.filter(r=>r!==w);if(w)API.access({op:"unask",act:w.act,key:w.key});');
swap('ACC.log=ACC.log.slice(0,200);accSave();', 'ACC.log=ACC.log.slice(0,200);API.access({op:"perm",who,act,on});');
swap('accSave();accDrawAll();return}', 'API.access({op:"decide",id:r.id,state:r.state,scope:p.scope,days:p.for,note:r.note||""});accDrawAll();return}');
swap('g.until=Date.now()-1;accSave();', 'g.until=Date.now()-1;API.access({op:"takeback",id:g.id});');
if (s.split('if(r)r.seen=true}accSave();').length !== 3) throw new Error('Expected two places that mark an answer seen');
s = s.replaceAll('if(r)r.seen=true}accSave();', 'if(r)r.seen=true}API.access({op:"seen",id});');
// What each person has opened follows them to any browser.
between('const NTF=(()=>{', 'const ntfSave=', 'const NTF=DATA.ntf;\n');
swap('const ntfSave=()=>{try{localStorage.setItem("fps-ntf",JSON.stringify(NTF))}catch(e){}};', 'let ntfWas=JSON.stringify(NTF),ntfT=0;const ntfSave=()=>{const now=JSON.stringify(NTF);if(now===ntfWas)return;ntfWas=now;clearTimeout(ntfT);ntfT=setTimeout(()=>fetch("/api/admin/access",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({op:"ntf",data:NTF})}).catch(()=>{}),800)};');
// Deleted applications go to Trash and really leave the list.
swap('trPut("application",a,APPS);', 'trPut("application",a,APPS);API.app(a.uid,{action:"delete"});');
swap('if(e.kind==="member"){API.team(e.item.uid,"restore");return;', 'if(e.kind==="application")API.app(e.item.uid,{action:"restore"});\n  if(e.kind==="member"){API.team(e.item.uid,"restore");return;');
swap('function trPurge(e){', 'function trPurge(e){if(e.kind==="application")API.app(e.item.uid,{action:"purge"});');

// The Trash list is the one that gets saved, so it is changed where it is, never replaced.
if (s.split('TRASH=TRASH.filter(x=>x!==e)').length !== 3) throw new Error('Expected two places that take an entry out of Trash');
s = s.replaceAll('TRASH=TRASH.filter(x=>x!==e)', 'TRASH.splice(TRASH.indexOf(e),1)');
swap('TRASH=TRASH.filter(e=>e.kind!=="member"||e.item.deleting)', 'for(let i=TRASH.length-1;i>=0;i--)if(TRASH[i].kind==="member"&&!TRASH[i].item.deleting)TRASH.splice(i,1)');

swap('.acc-lk .sw{opacity:.45}', '.acc-lk .sw{opacity:.45;filter:grayscale(1)}');

// Each permission switch sits right before its name, so it is clear which is which.
swap('.acc-pi{display:flex;align-items:center;justify-content:space-between;', '.acc-pi .sw{order:-1;flex:none}.acc-pi{display:flex;align-items:center;justify-content:flex-start;');

// Possible duplicates in Applications and in every form's answers: same email, phone or name.
swap('function apDraw(){', 'function dupKey(name,email,phone){return {name:String(name||"").toLowerCase().replace(/[^a-z]+/g," ").trim(),email:String(email||"").trim().toLowerCase(),phone:String(phone||"").replace(/\\D/g,"").slice(-9)}}\n'
  + 'function dupWhy(a,b){return ["email","phone number","name"].filter(k=>{const f=k==="phone number"?"phone":k;return a[f]&&a[f]===b[f]&&(f!=="phone"||a[f].length===9)})}\n'
  + 'function apTwin(a){const me=dupKey(a.name,a.email,a.phone);for(const o of APPS){if(o===a||o.id===a.id)continue;const why=dupWhy(me,dupKey(o.name,o.email,o.phone));if(why.length)return {app:o,why}}return null}\n'
  + 'function apMember(a){if(a.state==="accepted")return null;try{const me=dupKey(a.name,a.email);for(const m of MEMBERS){const why=dupWhy(me,dupKey([m.first,m.last].join(" "),m.email));if(why.length)return {member:m,why}}}catch(_){}return null}\n'
  + 'function apDupNote(a){const t=apTwin(a),m=apMember(a);let h="";if(t){const o=t.app;h+=\x60<div class="tm-note is-dup"><b>This may be a duplicate.</b> Same \x24{t.why.join(" and ")} as the application from \x24{esc(o.name)}, sent \x24{o.date} (\x24{ST[o.state].t}). Keep one and delete the other.<div class="tm-note-act"><button class="btn2 ghost" data-ap-goto="\x24{o.id}">Open the other one</button></div></div>\x60}if(m)h+=\x60<div class="tm-note is-dup"><b>They may already be on the team.</b> Same \x24{m.why.join(" and ")} as a team member. Check Team before accepting.</div>\x60;return h}\n'
  + 'function faTwin(o,r){const of=r=>{const f=t=>o.fields.find(q=>q.type===t),n=f("name")||o.fields.find(q=>q.type==="short"&&/name/i.test(q.label||"")),e=f("email"),p=f("phone");return dupKey(n?fmVal(r.a[n.id]):"",e?fmVal(r.a[e.id]):"",p?fmVal(r.a[p.id]):"")};const me=of(r);for(const x of o.responses){if(x===r||x.id===r.id)continue;const why=dupWhy(me,of(x));if(why.length)return {other:x,why}}return null}\n'
  + 'function apDraw(){');
swap('<small>\x24{apTab==="all"?', '<small>\x24{apTwin(a)||apMember(a)?\x60<span class="rt" style="color:#C41E4A">POSSIBLE DUPLICATE</span>\x60:""}\x24{apTab==="all"?');
swap('<div class="ad-compose" id="ad-compose" hidden></div>\n  <dl class="ad-facts">', '<div class="ad-compose" id="ad-compose" hidden></div>\n  \x24{apDupNote(a)}\n  <dl class="ad-facts">');
swap('if(e.target.closest("[data-ap-askdel]")){', 'const apGo=e.target.closest("[data-ap-goto]");if(apGo){apTab="all";apSel=+apGo.dataset.apGoto;apConfirm=false;apDraw();return}\n  if(e.target.closest("[data-ap-askdel]")){');
swap('\x24{r.read?"":\x60<span class="rt up">NEW</span>\x60}\x24{esc(name||"No name given")}', '\x24{r.read?"":\x60<span class="rt up">NEW</span>\x60}\x24{faTwin(o,r)?\x60<span class="rt" style="color:#C41E4A">POSSIBLE DUPLICATE</span> \x60:""}\x24{esc(name||"No name given")}');
swap('<span class="fa-sent">Sent \x24{esc(r.date)}</span></div>', '<span class="fa-sent">Sent \x24{esc(r.date)}</span></div>\n      \x24{(t=>t?\x60<div class="tm-note is-dup" style="margin:0 0 14px"><b>This may be a duplicate.</b> Same \x24{t.why.join(" and ")} as another answer, sent \x24{esc(t.other.date)}. Keep one and delete the other.<div class="tm-note-act"><button type="button" class="btn2 ghost" data-fa-goto="\x24{t.other.id}">Open the other one</button></div></div>\x60:"")(faTwin(o,r))}');
swap('const fa=on("[data-fa-toggle]");', 'const dupGo=on("[data-fa-goto]");if(dupGo){const id=+dupGo.dataset.faGoto,x=o.responses.find(y=>y.id===id);fmAQ="";fmAOpen=id;fmADel=null;if(x)x.read=true;fmDraw();fmBadge();return}\n  const fa=on("[data-fa-toggle]");');

// Discard never reloads the admin.
swap('document.getElementById("discard").addEventListener("click",()=>location.reload());', 'document.getElementById("discard").addEventListener("click",()=>window.discardSettings());');
swap('drop:()=>b.classList.remove("show")}', 'drop:()=>window.discardSettings()}');

// The intro is cleaned without ever being run.
swap('const box=document.createElement("div");box.innerHTML=h||"";const KEEP=', 'const box=new DOMParser().parseFromString(h||"","text/html").body;const KEEP=');

// On a short window the menu tightens and then scrolls, so the name card stays inside the sidebar.
swap('aside .logo img.logo-mark{display:none}', 'aside .logo img.logo-mark{display:none}\naside>*,aside nav>*{flex-shrink:0}\n@media (min-width:901px){body:not(.side-min) aside>nav{flex-shrink:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#3a3641 transparent}}\n@media (max-height:900px){aside>nav{margin-top:14px!important;gap:2px}aside>nav a,aside .nav-off{padding-top:8px!important;padding-bottom:8px!important}aside nav .sep{margin-top:6px!important;margin-bottom:6px!important}aside .crew-sw{margin-bottom:6px;padding-top:8px;padding-bottom:8px}}');

// Mail: Messages is renamed, and a new email can be written from it. BEGIN MAIL
swap('<div class="page-h"><h1>Mail</h1></div>\n  <div class="ap-tabs" id="ms-tabs"', '<div class="page-h page-h-row"><h1>Mail</h1><button class="addm" data-ms-new><span class="addm-i"><svg class="i"><use href="#plus"/></svg></span>New mail</button></div>\n  <div class="ap-tabs" id="ms-tabs"');
swap('const MST={new:', 'const MST={sent:{t:"Sent",col:"#C0215A",c:"c-pink"},new:');
swap('ms:{new:"inbox",', 'ms:{sent:"mail",new:"inbox",');
swap('["new","replied","archived","spam","all"].map', '["new","replied","sent","archived","spam","all"].map');
swap('if(!rows.some(m=>m.id===msSel))msSel=rows[0]?rows[0].id:null;', 'if(msNew)msSel=null;else if(!rows.some(m=>m.id===msSel))msSel=rows[0]?rows[0].id:null;');
swap('msDet.hidden=!m; if(m){msDet.innerHTML=msDetail(m);if(m.draft)openReply(m,false)}', 'msDet.hidden=!m&&!msNew; if(m){msDet.innerHTML=msDetail(m);if(m.draft)openReply(m,false)}else if(msNew)msDet.innerHTML=msNewForm();');
swap('<p class="ms-msg">\x24{esc(m.body)}</p>', '\x24{m.body?`<p class="ms-msg">\x24{esc(m.body)}</p>`:""}');
swap('data-ms-set="\x24{m.replies.length?"replied":"new"}"', 'data-ms-set="\x24{msHome(m)}"');
swap('m.state=m.prev||(m.replies.length?"replied":"new")', 'm.state=m.prev||msHome(m)');
swap('function msDraw(){', `let msNew=false,msSending=false;
const MS_DRAFT="fps-new-email";
const msDraft=()=>{try{return JSON.parse(localStorage.getItem(MS_DRAFT))||{}}catch(_){return {}}};
function msNewForm(){const d=msDraft();
  return \`<button class="ad-back" data-back><svg class="i"><use href="#arrow"/></svg>All mail</button>
  <div class="ad-compose" id="ms-new"><div class="ac-row"><span>FROM</span><b>\x24{esc(ME.name)} · info@24fpsstudios.com</b></div>
    <div class="ac-row"><span>TO</span><input id="ms-to" type="email" placeholder="name@example.com" value="\x24{esc(d.to||"")}"></div>
    <div class="ac-row"><span>SUBJECT</span><input id="ms-new-sub" value="\x24{esc(d.sub||"")}"></div>
    <div class="ac-body" id="ms-new-msg" contenteditable="true">\x24{d.html||\`<p><br></p><p>\x24{esc(ME.first)}</p>\`}</div>
    <div class="ac-sig">\x24{signature(ME)}</div>
    \x24{acFoot()}</div>\`}
function msDraw(){`);
swap('msDraw();\n\n// ── composer toolbar', `msDraw();
document.addEventListener("click",e=>{if(!e.target.closest("[data-ms-new]"))return;msKeepDraft();msConfirm=false;msNew=true;msSel=null;msWrap.classList.add("show-detail");msDraw();const to=document.getElementById("ms-to");if(to)to.focus()});
// Choosing something else leaves the new email as a draft.
[msTabs,msList].forEach(x=>x.addEventListener("click",e=>{if(e.target.closest(".ap-tab,.ap-row"))msNew=false},true));
msDet.addEventListener("input",()=>{const box=document.getElementById("ms-new");if(!box)return;try{localStorage.setItem(MS_DRAFT,JSON.stringify({to:box.querySelector("#ms-to").value,sub:box.querySelector("#ms-new-sub").value,html:box.querySelector("#ms-new-msg").innerHTML}))}catch(_){}});
msDet.addEventListener("click",e=>{const box=document.getElementById("ms-new");if(!box)return;const on=sel=>e.target.closest(sel);
  if(on("[data-back]")){msNew=false;msWrap.classList.remove("show-detail");msDraw();return}
  if(on("[data-ac-cancel]")){localStorage.removeItem(MS_DRAFT);msNew=false;msWrap.classList.remove("show-detail");msDraw();return}
  if(!on("[data-ac-send]")||msSending)return;
  const to=box.querySelector("#ms-to").value.trim(),sub=box.querySelector("#ms-new-sub").value.trim(),body=box.querySelector("#ms-new-msg").cloneNode(true);
  body.querySelectorAll("p").forEach(p=>{if(!p.textContent.trim()&&p.querySelector("br"))p.remove()});
  if(box.querySelector(".ac-file")){alert("Attachments cannot be sent yet. Remove them and add a link instead.");return}
  if(!/^[^\\s@,]+@[^\\s@,]+\\.[^\\s@,]+\x24/.test(to)){alert("Add one email address to send to.");return}
  const text=msText(body.cloneNode(true)).trim();
  if(!sub||!text){alert("Add a subject and a message.");return}
  const now=new Date(),thread={id:now.getTime(),at:now.toISOString()};msSending=true;
  API.mail(to,sub,text,null,thread).then(ok=>{msSending=false;if(!ok)return;
    const name=to.split("@")[0];
    MSGS.unshift({id:thread.id,at:thread.at,name,email:to,subject:sub,body:"",ini:name.slice(0,2).toUpperCase(),date:now.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}),when:"just now",state:"sent",sent:true,read:true,handler:null,notes:[],replies:[[ME.name,body.innerHTML,"Today",true,[]]]});
    localStorage.removeItem(MS_DRAFT);msNew=false;msTab="sent";msSel=thread.id;msDraw()})});

// ── composer toolbar`);
swap('function msDetail(m){', '// where a conversation belongs when it is put back\nconst msHome=m=>m.sent&&!m.replies.some(r=>r[5])?"sent":m.replies.length?"replied":"new";\nfunction msDetail(m){');
swap('m.replies.map(r=>r[5]?', 'm.replies.map((r,i)=>r[5]?');
swap('<header>\x24{esc(r[0])} replied<time>', '<header>\x24{esc(r[0])} \x24{m.sent&&!i?"wrote":"replied"}<time>');
// END MAIL

// ── Until Crew is built: nothing made up, and nothing that claims to reach members. BEGIN CREW-LATER
swap('MEMBERS.forEach(m=>{if(m.id===18&&m.crew===undefined)m.crew={st:"joined",how:"password",on:"12 Oct",delReq:"20 Dec"}});\n', '');
between('MEMBERS.forEach(m=>{if(m.crew!==undefined)return;', 'const tmName=', '');
between('var TM_INV=[', '\n', 'var TM_INV=DATA.invited;');
// Invites and resets: a strong link, remembered by the server the moment it is shared.
// Invite someone who has no profile yet, and take an unused invite back.
swap('const p={id:"i"+Date.now(),first:d.first,', 'const p={id:crypto.randomUUID(),first:d.first,');
swap('TM_INV.unshift(p);', 'TM_INV.unshift(p);API.crew({op:"add",uid:p.id,first:p.first,last:p.last,cat:p.cat,email:p.email,secret:p.tok});');
swap('TM_INV.splice(TM_INV.indexOf(p),1);tmInvAsk=false;', 'API.crew({op:"uninvite",uid:p.id});TM_INV.splice(TM_INV.indexOf(p),1);tmInvAsk=false;');
swap('const cp=on("[data-iv-copy]");if(cp){const link=ivLink("invite",p.tok);', 'const cp=on("[data-iv-copy]");if(cp){const link=ivLink("invite",p.tok);ivShare("invite",p.id,p.tok,cp.dataset.ivCopy==="link"?"a copied link":"a copied message");');
swap('if(on("[data-iv-wa]")){sent("WhatsApp");setTimeout(tmDraw,300);return}\n    if(on("[data-iv-mail]")){ivCompose(box,"invite",p.first', 'if(on("[data-iv-wa]")){ivShare("invite",p.id,p.tok,"WhatsApp");sent("WhatsApp");setTimeout(tmDraw,300);return}\n    if(on("[data-iv-mail]")){ivCompose(box,"invite",p.first');
swap('if(box&&box.dataset.iv&&on("[data-ac-send]")){delete box.dataset.iv;sent("email");', 'if(box&&box.dataset.iv&&on("[data-ac-send]")){ivShare("invite",p.id,p.tok,"email",ivMail());delete box.dataset.iv;sent("email");');
// Invite everyone without an account, one email at a time.
swap('L.forEach(m=>m.crew={st:"sent",via:"email",on:"today",until:ivDay(7)});', 'L.forEach(m=>m.crew={st:"sent",via:"email",on:"today",until:ivDay(7)});(async()=>{for(const m of L)await ivShare("invite",m.uid,m.tok,"email")})();');
// The academic year month, shared with Crew.
swap('document.getElementById("f-ay")?.addEventListener("change",e=>{YR_MONTH=+e.target.value});', 'YR_MONTH=DATA.year;{const ay=document.getElementById("f-ay");if(ay){ay.value=String(DATA.year);ay.addEventListener("change",e=>{YR_MONTH=+e.target.value;API.crew({op:"year",month:e.target.value})})}}');
// Opening a reply shows everyone else who is on it.
swap('if(on("[data-ms-reply]")){m.read=true;openReply(m);return}', 'if(on("[data-ms-reply]")){m.read=true;if(!m.handler){m.handler=ME.first;msDraw()}openReply(m);return}');
// Exports give what is on screen, and grey out when there is nothing to give.
swap('...o.responses.map(r=>[r.date,', '...o.responses.filter(r=>!fmAQ.trim()||Object.values(r.a).some(v=>fmVal(v).toLowerCase().includes(fmAQ.trim().toLowerCase()))).map(r=>[r.date,');
swap('const rows=APPS.filter(a=>apTab==="all"||a.state===apTab);', 'const rows=APPS.filter(a=>apTab==="all"||a.state===apTab);document.querySelectorAll(\'[data-export="apps"]\').forEach(b=>{b.disabled=!rows.length});');
swap('tmList.innerHTML=rows.length?', 'document.getElementById("tm-exp").disabled=!MEMBERS.some(m=>!m.deleting&&(!["student","alumni","faculty"].includes(tmTab)||m.cat===tmTab));tmList.innerHTML=rows.length?');
// A member asked for their account to be deleted.
swap('if(m&&m.crew&&on("[data-cr-delno]")){', 'if(m&&m.crew&&on("[data-cr-delno]")){API.crew({op:"delete-no",uid:m.uid});');
swap('if(m&&m.crew&&on("[data-cr-delgo]")){hsAdd("Team",`deleted *${tmName(m)}*\'s account at their request`,"tm-"+m.id,{open:hsHash("#trash"),no:"Their Crew account is gone. The profile can be restored from Trash for 30 days."});m.crew=null;const b=document.createElement("button");b.hidden=true;b.dataset.tmRemove="";tmDet.appendChild(b);b.click();try{ntfDraw()}catch(_){}return}', 'if(m&&m.crew&&on("[data-cr-delgo]")){API.crew({op:"delete-go",uid:m.uid}).then(ok=>{if(ok)location.reload()});return}');
swap('const ivTok=()=>Math.random().toString(36).slice(2,10);', 'const ivTok=()=>[...crypto.getRandomValues(new Uint8Array(20))].map(b=>b.toString(16).padStart(2,"0")).join("");');
swap('const ivWa=(phone,text)=>', 'const ivShare=(kind,uid,secret,via,extra)=>API.crew({op:kind,uid,secret,via,...extra});\nconst ivMail=()=>({subject:document.getElementById("ac-sub").value,text:document.getElementById("ac-msg").innerText});\nconst ivWa=(phone,text)=>');
// Applications
swap('const ivc=e.target.closest("[data-iv-copy]");if(ivc){const first=a.name.split(" ")[0],link=ivLink("invite",a.tok);', 'const ivc=e.target.closest("[data-iv-copy]");if(ivc){const first=a.name.split(" ")[0],link=ivLink("invite",a.tok);ivShare("invite",a.uid,a.tok,ivc.dataset.ivCopy==="link"?"a copied link":"a copied message");');
swap('if(e.target.closest("[data-iv-wa]")){a.crew=', 'if(e.target.closest("[data-iv-wa]")){ivShare("invite",a.uid,a.tok,"WhatsApp");a.crew=');
// Team
swap('const o=on("[data-iv-open]");if(o){', 'if(on("[data-iv-copy]"))ivShare(kind,m.uid,m.tok,on("[data-iv-copy]").dataset.ivCopy==="link"?"a copied link":"a copied message");\n      if(on("[data-iv-wa]"))ivShare(kind,m.uid,m.tok,"WhatsApp");\n      if(on("[data-ac-send]"))ivShare(kind,m.uid,m.tok,"email",ivMail());\n      const o=on("[data-iv-open]");if(o){');
swap('m.crew.off=ivDay(0);tmCrOff=false;', 'm.crew.off=ivDay(0);API.crew({op:"off",uid:m.uid});tmCrOff=false;');
swap('else{delete m.crew.off;', 'else{delete m.crew.off;API.crew({op:"on",uid:m.uid});');
between('var TC=[', 'const TCHAT=', 'var TC=[];\n');
chatSwaps(swap);
swap('const TC_PEOPLE=staffPeople();', 'const TC_PEOPLE=DATA.chat.people.map(chatPerson);\nfunction chatPerson(p){const c=["c-pink","c-teal","c-purple","c-yellow"][p.i%4],ini=p.name.split(" ").filter(Boolean).map(w=>w[0]).filter((_,i,a)=>i===0||i===a.length-1).join("").toUpperCase();return {k:p.k,name:p.name,u:p.u,sub:p.role,staff:true,on:p.on,last:p.last,info:{status:p.role,tags:[]},pic:`<span class="ini ${c}">${esc(ini)}${p.photo?`<img src="${esc(p.photo)}" alt="">`:""}</span>`}}');
swap('const tcSync=()=>{try{TCHAT.sync(staffPeople())}catch(_){}};', 'const tcSync=()=>{};');
swap('me:"s:"+ME.name,people:TC_PEOPLE,', 'me:DATA.chat.me,people:TC_PEOPLE,rcptOff:new Set(DATA.chat.noReceipts),');
// A shared card keeps the item's real id, so it still opens the right thing later.
swap('TCHAT.share(Object.assign({kind:k,id},it),b)});', 'TCHAT.share(Object.assign({kind:k},it,{id:shareId(k,id,"uid")}),b)});\nfunction shareId(k,id,want){const L={app:APPS,member:MEMBERS,pending:PENDING,project:WORKS,feed:FEED,msg:MSGS}[k]||[];const have=want==="uid"?"id":"uid",x=L.find(x=>String(x[have])===String(id));return x&&x[want]!=null?String(x[want]):String(id)}');
swap('function openShared(k,id){', 'function openShared(k,id){id=shareId(k,id,"id");');
s = s.slice(0, s.lastIndexOf('</body>')) + '<script>\n' + fs.readFileSync('src/crew-ui/chat.js', 'utf8').replace(/\r\n/g, '\n') + fs.readFileSync('scripts/admin-chat.js', 'utf8').replace(/\r\n/g, '\n') + '</script>\n' + s.slice(s.lastIndexOf('</body>'));
swap('aside .logo img.logo-mark{display:none}', 'aside .logo img.logo-mark{display:none}\n.tm-croffq~.none{display:none!important}\n.n[hidden],#me .n[hidden]{display:none!important}\n[data-export]:disabled{opacity:.4;cursor:default;pointer-events:none}');
// Feedback: the real reports, saved as they are sent and changed.
between('const FBA=[', 'const FBK=', 'const FBA=DATA.feedback;\n');
swap('onSend:()=>fbaDraw()})', 'onSend:()=>{fbaDraw();API.feedbackSend(FBA[FBA.length-1])}})');
swap('fbaTab=fbaSt;fbaSt=null;fbaDraw();return}', 'API.feedback({op:"status",id:x.id,st:fbaSt,note});fbaTab=fbaSt;fbaSt=null;fbaDraw();return}');
swap('<a href="#feedback" data-route="feedback">', '<a href="#feedback" data-route="feedback" data-admin>');
// END CREW-LATER

// The Crew account card carries the Crew sticker, and Invite to Crew emails the invite at once.
const crewHead = (word) => '<h3><span class="crc-stk" aria-hidden="true">${stkSvg({title:"CREW"}).replaceAll("#ec2a5a","#1dbfa9")}</span><span class="vh">CREW </span>' + word + '</h3>';
for (const word of ['ACCOUNT', 'INVITE']) {
  const from = '<h3>${secIc("identity")}CREW ' + word + '</h3>';
  if (!s.includes(from)) throw new Error('Not found: ' + from);
  s = s.replaceAll(from, () => crewHead(word));
}
swap('data-iv-open="invite">${c?', 'data-iv-send="invite">${c?');
swap('data-iv-open="reset">Send password reset', 'data-iv-send="reset">Send password reset');
swap('if(m&&m.crew&&on("[data-cr-delno]")){', 'const go=on("[data-iv-send]");if(m&&go){crSend(m,go);return}\n    if(m&&m.crew&&on("[data-cr-delno]")){');
swap('let tmIv=null,tmCrOff=false;', `let tmIv=null,tmCrOff=false;
async function crSend(m,btn){const kind=btn.dataset.ivSend;btn.disabled=true;btn.textContent="Sending…";
  if(!await API.crew({op:kind,uid:m.uid,secret:ivTok(),via:"email"})){tmDraw();return}
  const now=MEMBERS.find(x=>x.uid===m.uid)||m;
  hsAdd("Team",kind==="reset"?\`sent *\${tmName(now)}* a password reset by email\`:\`sent *\${tmName(now)}* a Crew invite by email\`,"tm-"+now.id,{open:hsOpenMember(now.first),no:kind==="reset"?"A sent reset link cannot be taken back. It works once and for 24 hours.":"A sent invite cannot be taken back. It stops working after 7 days."});
  tmDraw()}`);
// No WhatsApp on Crew invites.
s = s.replace(/<a class="btn2 ghost iv-wa" data-iv-wa [^\n]*?WhatsApp<\/a>/, '');
swap('</style>', '.tm-form .wk-sec>h3 .crc-stk{display:block;width:76px;line-height:0;transform:rotate(-4deg)}.crc-stk svg{display:block;width:100%;height:auto}\n</style>');

// The chat's small "shared" heading used the Share box's class name, which broke the box.
for (const [from, to] of [['.ch-sh{display:flex;gap:8px;', '.ch-sh:not(.ch-pc){display:flex;gap:8px;'], ['.ch-sh b{', '.ch-sh:not(.ch-pc) b{']]) {
  if (!s.includes(from)) throw new Error('Not found: ' + from);
  s = s.replace(from, to);
}
// Opening someone's chat does not add them to the list until a message is there.
for (const [from, to] of [['const list=()=>C.filter(mine).filter(c=>inTab(c,tab))', 'const used=c=>c.kind!=="dm"||c.msgs.length>0||c.id===sel;\n  const list=()=>C.filter(mine).filter(used).filter(c=>inTab(c,tab))'], ['cnt=k=>C.filter(mine).filter(c=>inTab(c,k))', 'cnt=k=>C.filter(mine).filter(used).filter(c=>inTab(c,k))']]) {
  if (!s.includes(from)) throw new Error('Not found: ' + from);
  s = s.replace(from, to);
}
// Mail reads and sends like email.
between('  <div class="ms-thread">', '\n  <div class="ad-compose" id="ms-compose"', '  <div class="ms-thread">${mmThread(m)}</div>');
between('function msText(node){', '\n', fs.readFileSync('scripts/admin-mail-text.js', 'utf8').replace(/\r\n/g, '\n').trim());
swap('function msDetail(m){', fs.readFileSync('scripts/admin-mail-thread.js', 'utf8').replace(/\r\n/g, '\n') + 'function msDetail(m){');
swap('</style>', `.ms-thread{margin-top:18px;padding-top:0}.mm{padding:20px 0;border-bottom:1px solid var(--line)}
.mm header{display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:12px;align-items:start}
.mm header .ini{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:900;background:#C4F1F1;color:#0A5658}.mm.is-us header .ini{background:#FFD6E2;color:#8C1238}
.mm header p{margin:0;font-size:14px;line-height:1.45;overflow-wrap:anywhere}.mm header p span,.mm .mm-to,.mm time{font-size:12.5px;font-weight:600;color:var(--muted)}.mm time{white-space:nowrap}
.mm-body{margin:14px 0 0 52px;max-width:68ch;font-size:15px;font-weight:500;line-height:1.65;color:#1f1d24;overflow-wrap:anywhere}
.mm-body p,.mm-body div,#ms-msg p,#ms-new-msg p{margin:0;min-height:1.65em}.mm-body ul,.mm-body ol{margin:8px 0;padding-left:22px}.mm-plain{white-space:pre-wrap}
.mm .ac-files{margin:12px 0 0 52px}@media (max-width:600px){.mm-body,.mm .ac-files{margin-left:0}}
</style>`);

// A mail row says how many new messages are waiting, as a chat row does.
swap('<small>${msTag(m)}${esc(m.subject)}</small></span></button>`).join', '<small>${msTag(m)}${esc(m.subject)}</small></span>${m.read?"":`<span class="n">${msUnread(m)}</span>`}</button>`).join');
swap('function msDraw(){', 'function msUnread(m){let n=0,i=m.replies.length;while(i&&m.replies[i-1][5]){i--;n++}return Math.max(1,n+(i===0&&m.body?1:0))}\nfunction msDraw(){');
// The buttons on a profile sit in one row under the name.
swap('</style>', `.ap-row>.n{flex:none;margin-left:auto;min-width:22px;height:22px;padding:0 7px;border-radius:11px;background:var(--pink);color:#fff;font-size:11.5px;font-weight:900;line-height:22px;text-align:center}
.tm-top>.tm-acts{flex:1 0 100%;flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:flex-start;margin:2px 0 0;gap:8px}
.tm-top>.tm-acts>*{order:2;margin:0;height:40px;align-self:center}.tm-top>.tm-acts>.tm-edit{order:1}
.tm-top>.tm-acts>.tm-view{padding:0 16px;border-radius:99px;box-shadow:inset 0 0 0 1.5px var(--line);color:var(--black)}.tm-top>.tm-acts>.tm-view:hover{background:#F4F2F6}
</style>`);

// The profile preview shows the card and the page only: no site menu, no "Back to Team".
swap('return svNav("Team")+`<main class="tp">', 'return `<main class="tp">');
swap('return svNav("Team")+`<main class="mp ${P.col}"><a class="mp-back" data-go="team">${svIc("back")}Back to Team</a>', 'return `<main class="mp ${P.col}">');
// The phone preview is a phone: one screen high, scrolled and tapped inside.
between('  const W=svDev==="phone"?390:1040;', '\ndocument.addEventListener("click",e=>{if(e.target.closest("[data-sp-close]")', `  const ph=svDev==="phone",W=ph?390:1040,small=innerWidth<700,doc=f.contentDocument.documentElement;f.style.width=W+"px";
  let sc=Math.min(1,(st.clientWidth-(small?16:48))/W),h;
  if(ph){const room=st.clientHeight-(small?16:48);if(!small)sc=Math.min(sc,room/844);h=small?room/sc:844;doc.style.scrollbarWidth="none"}
  else{f.style.height="10px";h=Math.max(doc.scrollHeight,500)}
  f.style.height=h+"px";f.style.transform=\`scale(\${sc})\`;fr.style.width=W*sc+"px";fr.style.height=h*sc+"px";fr.classList.toggle("is-ph",ph)}`);

// The Team page preview is that member's card and nothing else.
between('function tpTeamHtml(m,dev){', '\nfunction tpMemberHtml(m){', 'function tpTeamHtml(m){const P=tpPlace(m);return `<main class="tp" style="max-width:360px">${tpCard(m,P.col,P.sec,"")}</main>`}');

// Clicking the picture opens it, with Download there: no separate links under the name.
between('${!editing&&m.photo?`<span class="tm-phl">', '</div>\n', '');
swap('${tmPic(m)}<div><i class="kick"', '${!editing&&m.photo?`<button type="button" class="tm-phb" data-tm-preview="${esc((m.slug||"photo")+".jpg")}" aria-label="Open photo">${tmPic(m)}</button>`:tmPic(m)}<div><i class="kick"');
swap('const img=tmDet.querySelector(".ph-thumb img");', 'const img=tmDet.querySelector(".tm-phb img");');
swap('o.querySelector("a").href=img.src;', 'o.querySelector("a").href=img.src;o.querySelector("a").download=tmDet.querySelector(".tm-phb").dataset.tmPreview;');
swap('</style>', `.tm-phb{flex:none;padding:0;border:0;background:none;cursor:zoom-in;border-radius:18px}.tm-phb>*{display:grid}
</style>`);

// Plain wording, as companies write it.
swap('Report a problem or suggest something</a>', 'Send feedback</a>');

// Share has the usual share icon (three linked dots), not a speech bubble.
swap('<use href="#chat"/></svg>Share</button>`}', '<use href="#i-share"/></svg>Share</button>`}');
swap('<symbol id="eye-o"', '<symbol id="i-share" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></g></symbol>\n  <symbol id="eye-o"');

s = chatHeader(s);

// A member's photo is changed or removed from the view that opens when it is tapped.
swap('<button class="btn2 ghost" data-lb-close>Close</button>', '<button class="btn2 ghost" data-lb-change>Change photo</button><button class="btn2 ghost" data-lb-remove>Remove</button><button class="btn2 ghost" data-lb-close>Close</button>');

// Mail can be ticked, several at once or all of them.
swap('function msDraw(){', fs.readFileSync('scripts/admin-mail-select.js', 'utf8').replace(/\r\n/g, '\n') + 'function msDraw(){');
swap('const n=cnt("new");document.querySelectorAll(\'aside a[data-route="messages"] .n\')', 'msPick();const n=cnt("new");document.querySelectorAll(\'aside a[data-route="messages"] .n\')');
swap('</style>', `.ms-row{display:flex;align-items:center;gap:8px}.ms-row>.ap-row{flex:1;min-width:0}.ms-row>input,.ms-bulk input{flex:none;width:17px;height:17px;margin:0 0 0 6px;accent-color:var(--pink);cursor:pointer}
.ms-bulk{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:4px 6px 8px;font-size:13.5px;font-weight:800}.ms-bulk label{display:flex;align-items:center;gap:8px;cursor:pointer}.ms-bulk label input{margin:0}.ms-bulk button{font-size:13px;font-weight:800;color:var(--pink)}
</style>`);

// The repository is public: no personal addresses from the prototype.
s = s.replace(/[\w.+-]+@(gmail|eugeneantwi|yahoo|outlook|icloud)\.[a-z.]+/gi, 'someone@example.com');
const left = s.match(/[\w.+-]+@(gmail|eugeneantwi|yahoo|outlook|icloud)[\w.]*/gi);
if (left) throw new Error('Real addresses left in the page: ' + left.length);
fs.mkdirSync('src/admin-ui', { recursive: true });
// The studio's name is written in capitals wherever people read it; addresses and file names stay as they are.
s = s.replace(/(?<![\w/.\-@#+=])24fps(?![\w/\-+=]|\.[a-z])/g, '24FPS')
  .replace(/("help","support","status"[^\]]*)"24FPS"/g, '$1"24fps"').replace(/(\["admin","crew",)"24FPS"/g, '$1"24fps"');
// The role is called Super admin, whatever a design upload says.
s = s.replace(/[Mm]ain admin/g, 'Super admin');
s = wholeLetters(s);
fs.writeFileSync('src/admin-ui/admin.html', s);
console.log('written', s.length);
