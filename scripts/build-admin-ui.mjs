// Makes src/admin-ui/admin.html from the designer's prototype, unchanged except
// where made-up data becomes real data and actions are saved.
//   node scripts/build-admin-ui.mjs path/to/24fps-admin.html
import fs from 'node:fs';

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
swap('function fmAnsHtml(q,v){const s=fmVal(v),none=`<span style="color:#a19dab">No answer</span>`;if(!s)return none;', 'function fmAnsHtml(q,v){const s=fmVal(v),none=`<span style="color:#a19dab">No answer</span>`;if(!s)return none;if(q.type==="file"&&/^https:/.test(s))return `<a href="${esc(s)}" target="_blank" rel="noopener">${esc(s.split("/").pop())}</a>`;');
swap('const plToken=()=>Math.random().toString(36).slice(2,8);', 'const plToken=()=>[...crypto.getRandomValues(new Uint8Array(12))].map(n=>(n%36).toString(36)).join("");');
swap('fmPl=null;plSent(o,x);return}', 'if(on("[data-ac-send]"))API.mail(x.email,fmDet.querySelector("#ac-sub").value,msText(fmDet.querySelector(".fm-plc .ac-body").cloneNode(true)));\n    fmPl=null;plSent(o,x);return}');
// Trash: saved copies are restored by id, and Team profiles go through the server.
swap('answer:()=>e.form.responses})', 'answer:()=>(fmById(e.form.id)||e.form).responses})');
swap('if(e.kind==="member"){const m=e.item;m.deleting=null;', 'if(e.kind==="member"){API.team(e.item.uid,"restore");return;const m=e.item;m.deleting=null;');
swap('function trPurge(e){', 'function trPurge(e){if(e.kind==="member"){alert("Team profiles are removed for good on their own after 30 days.");return}');

// The preview shows the whole picture, whatever its shape.
swap('.tm-lb img{display:block;width:min(520px,80vw);aspect-ratio:1;object-fit:cover;', '.tm-lb img{display:block;max-width:min(720px,90vw);max-height:calc(100vh - 140px);object-fit:contain;');
// Sidebar: what is posted and filled in first, then what only feeds the About page.
{const link=r=>{const a=s.indexOf(`<a href="#${r}" data-route="${r}">`),b=s.indexOf('</a>',a)+4;return s.slice(a,b)};
  const [sp,bts,fm]=['supporters','bts','forms'].map(link),gap='\n    ';
  swap([sp,bts,fm].join(gap),[fm,bts,sp].join(gap))}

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
swap('<dt>YEAR / LEVEL</dt>', '<dt>GRADUATION</dt>');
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

// Classroom: the examples go, the work is saved, and a Coordinator is told apart on the server.
between('var CW=[', 'const CWST=', 'var CW=[];\nvar CW_GROUPS=[];\nSTORE("classwork",CW);\nSTORE("cw-groups",CW_GROUPS);\n');
swap('function cwCan(){if(ME.isAdmin)return true;try{return accRoleOf(ME.name)==="Coordinator"}catch(_){return false}}', 'function cwCan(){return !!ME.isAdmin||ME.role==="Coordinator"}');
swap('var CW_GROUPS=[{id:1,n:"Level 200",ids:[4,6,9,19]},{id:2,n:"3D team",ids:[5,8,12,17,24]}];\n', '');
// Files for members are uploaded, and open when clicked.
swap('[...e.target.files].forEach(x=>cwW.files.push(x.name));cwDraw()', 'const w=cwW;Promise.all([...e.target.files].map(async x=>{const url=await API.file(x);if(!url)return;w.files.push(x.name);(w.links||(w.links={}))[x.name]=url})).then(()=>{if(cwW===w)cwDraw()})');
swap('// ---- Classroom discussion:', 'document.addEventListener("click",e=>{const chip=e.target.closest("#cw-detail .ac-file");if(!chip||e.target.closest("button,a"))return;const c=cwEdit||cwNew?cwW:CW.find(x=>x.id===cwSel),url=c&&c.links&&c.links[chip.textContent.trim()];if(url)window.open(url,"_blank","noopener")});\n// ---- Classroom discussion:');
// Members see none of this until Crew is built, so nothing claims to reach them.
swap('<button type="button" class="btn2 ghost" data-cw-remind><svg class="i"><use href="#bell"/></svg>Remind them</button>', '<small>Reminders start once Crew is built.</small>');
swap('<input type="radio" name="fm-who" data-f="who" value="members"\x24{f.who==="members"?" checked":""}>', '<input type="radio" name="fm-who" data-f="who" value="members" disabled title="Needs Crew sign-in, which is not built yet">');
// The intro is cleaned without ever being run.
swap('const box=document.createElement("div");box.innerHTML=h||"";const KEEP=', 'const box=new DOMParser().parseFromString(h||"","text/html").body;const KEEP=');

// The repository is public: no personal addresses from the prototype.
s = s.replace(/[\w.+-]+@(gmail|eugeneantwi|yahoo|outlook|icloud)\.[a-z.]+/gi, 'someone@example.com');
const left = s.match(/[\w.+-]+@(gmail|eugeneantwi|yahoo|outlook|icloud)[\w.]*/gi);
if (left) throw new Error('Real addresses left in the page: ' + left.length);
fs.mkdirSync('src/admin-ui', { recursive: true });
fs.writeFileSync('src/admin-ui/admin.html', s);
console.log('written', s.length);
