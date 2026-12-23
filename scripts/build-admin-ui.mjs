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
swap('wkSel=WORKS[0].id,', 'wkSel=WORKS[0]?WORKS[0].id:null,');
swap('({sunset:WORKS[0].still,circuit:WORKS[1].still,kiko:WORKS[2].still,baobab:WORKS[3].still})[k]', '({sunset:WORKS[0]?.still,circuit:WORKS[1]?.still,kiko:WORKS[2]?.still,baobab:WORKS[3]?.still})[k]');
swap('if(on("[data-ac-send]")){p.asked="today";p.prev=null;tmDraw();return}', 'if(on("[data-ac-send]")){const b=document.getElementById("tm-compose");API.ask(p,b.querySelector("input").value,b.querySelector(".ac-body").innerText);return}');
swap('if(on("[data-ac-copy]")){', 'if(on("[data-ac-copy]")){API.ask(p);');
swap('m.replies.push([ME.name,body.innerHTML,"Today",true,files]);m.draft=null;if(m.state==="new")m.state="replied";', 'if(files.length){alert("Attachments cannot be sent yet. Remove them and add a link instead.");return}\n    API.mail(m.email,"Re: "+m.subject,body.innerText).then(ok=>{if(!ok)return;m.replies.push([ME.name,body.innerHTML,"Today",true,files]);m.draft=null;if(m.state==="new")m.state="replied";');
swap('setTimeout(()=>msDraw(),1400);return}', 'setTimeout(()=>msDraw(),1400)});return}');
swap('if(on("[data-tm-remove]")){const m=MEMBERS.find(x=>x.id===tmSel);', 'if(on("[data-tm-remove]")){const m=MEMBERS.find(x=>x.id===tmSel);API.team(m.uid,"remove");return;');
swap('if(on("[data-tm-restore]")){const m=MEMBERS.find(x=>x.id===tmSel);', 'if(on("[data-tm-restore]")){const m=MEMBERS.find(x=>x.id===tmSel);API.team(m.uid,"restore");return;');
swap('if(on("[data-tm-add]")){const d=tmRead();if(!showErrs(document.getElementById("tm-form"),tmErrs(d)))return;', 'if(on("[data-tm-add]")){const d=tmRead();if(!showErrs(document.getElementById("tm-form"),tmErrs(d)))return;API.team(null,"add",d);return;');
swap('if(tmTab==="pending"){const p=PENDING.find(x=>x.id===tmSel);Object.assign(p.draft,d)}else{const m=MEMBERS.find(x=>x.id===tmSel);Object.assign(m,d)}', 'if(tmTab==="pending"){const p=PENDING.find(x=>x.id===tmSel);Object.assign(p.draft,d);API.team(p.uid,"save-submission",p.draft)}else{const m=MEMBERS.find(x=>x.id===tmSel);Object.assign(m,d);API.team(m.uid,"save",m)}return;');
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

// Signing in happens before this page; signing out is real.
swap('try{sessionStorage.removeItem("fps-in")}catch(_){}document.getElementById("l-pass").value="";gate()', 'fetch("/api/admin/logout",{method:"POST"}).then(()=>location.reload())');
swap("<script>", "<script>/*DATA*/</script>\n<script>");

// The pages that already save for real.
swap('</body>', '<script>document.querySelectorAll(\'a[href="#settings"],a[href="#history"]\').forEach(a=>a.addEventListener("click",e=>{e.preventDefault();location.href=BASE+"/"+a.getAttribute("href").slice(1)}));</script>\n</body>');

// The repository is public: no personal addresses from the prototype.
s = s.replace(/[\w.+-]+@(gmail|eugeneantwi|yahoo|outlook|icloud)\.[a-z.]+/gi, 'someone@example.com');
const left = s.match(/[\w.+-]+@(gmail|eugeneantwi|yahoo|outlook|icloud)[\w.]*/gi);
if (left) throw new Error('Real addresses left in the page: ' + left.length);
fs.mkdirSync('src/admin-ui', { recursive: true });
fs.writeFileSync('src/admin-ui/admin.html', s);
console.log('written', s.length);
