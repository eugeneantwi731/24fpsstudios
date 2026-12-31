import { cardTouches } from './card-touches.mjs';
import { chatHeader } from './chat-header.mjs';
// Turns the Crew design into the page the site serves: sample data out, real accounts in.
// Run again whenever the design changes: node scripts/build-crew-ui.mjs "<path to 24fps-crew.html>"
import { chatSwaps } from './chat-swaps.mjs';
import { wholeLetters } from './whole-letters.mjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'acorn';

const html = readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n');
const open = html.lastIndexOf('<script>\n') + '<script>\n'.length;
const close = html.indexOf('</script>', open);
let js = html.slice(open, close);

// What each sample list becomes.
const DATA = {
  MEMBERS: 'CREW.members', CW: 'CREW.CW', CW_GROUPS: 'CREW.CW_GROUPS', CW_DEL: 'CREW.CW_DEL', ANN: 'CREW.ANN', MB_NOTES: 'CREW.MB_NOTES', ST_SESS: 'CREW.sessions', ST_DEL: 'CREW.asked', CH_STAFF: 'CREW.staff', CH: '[]', CH_REPORTS: '[]', FB: '[]', PJ: 'CREW.PJ',
  DUES: 'CREW.DUES||{treasurer:null,pay:{net:"",num:"",name:"",bank:"",acct:"",acctName:""},payHist:[],limit:0,counts:[],log:[],payInfo:"",remind:{on:false,every:7,before:3},summary:false,periods:[],claims:[],rlog:[],pays:[],exp:[],hand:[]}',
  INV: 'CREW.invite', GOOGLE_PHOTO: '""', ME: 'CREW.me',
};
const edits = [];
const seen = new Set();
let login;
for (const node of parse(js, { ecmaVersion: 'latest' }).body) {
  if (node.type === 'VariableDeclaration') {
    for (const d of node.declarations) {
      if (d.init && Object.hasOwn(DATA, d.id.name)) { edits.push([d.init.start, d.init.end, DATA[d.id.name]]); seen.add(d.id.name); }
    }
  } else if (js.slice(node.start, node.end).includes('SK="fps-crew-in"')) login = node;
}
const lost = Object.keys(DATA).filter((n) => !seen.has(n));
if (lost.length || !login) throw new Error(`Not found in the design: ${lost.join(', ') || 'the sign-in script'}`);
edits.push([login.start, login.end, readFileSync('src/crew-ui/signin.js', 'utf8').replace(/\r\n/g, '\n')]);
for (const [a, b, text] of edits.sort((x, y) => y[0] - x[0])) js = js.slice(0, a) + text + js.slice(b);

const swap = (from, to) => {
  if (!js.includes(from)) throw new Error(`Not found in the design: ${from.slice(0, 80)}`);
  js = js.replace(from, () => to);
};
swap('new Set(["eugene","kofi","nanaakua","samuel"])', 'new Set()');
swap('"help","coordinator","eugene","kofi","nanaakua","samuel"]', '"help","coordinator"]');
swap('const INVITE=QS.get("invite"),RESET=QS.get("reset");', 'const INVITE=null,RESET=null;');
swap('ME.auth=ME.fresh?{google:false,pw:false}:ME.coord?{google:true,pw:true}:{google:false,pw:true};', 'ME.auth=CREW.auth;');
swap('ME.pm=ME.m||MEMBERS.find(x=>x.email&&x.email===ME.email)||null;', 'ME.pm=CREW.pm;');
swap('if(ME.fresh)ME.pm=', 'if(false)ME.pm=');
// My profile, Classroom and Showcase (coming soon) are built so far.
swap('let h=location.hash.slice(1)||"home";if(!views.some(v=>v.dataset.view===h))h="home";', 'const BUILT=["home","profile","classroom","showcase","settings","members","dues","productions","messages","brand"];let h=location.hash.slice(1).split("/")[0];if(!BUILT.includes(h)){h="home";history.replaceState(null,"",location.pathname+location.search+"#home")}');
// My profile saves to the server.
swap('const PF={pend:null,d:null,err:{}};', 'const PF={pend:CREW.pending,d:null,err:{}};');
swap('if(on("[data-pf-undo]")){PF.pend=null;PF.d=null;PF.sent=false;pfDraw();return}', 'if(on("[data-pf-undo]")){crewCall("profile-undo",{}).then(()=>location.reload()).catch(x=>alert(x.message));return}');
swap('PF.pend=JSON.parse(JSON.stringify(d));PF.d=null;PF.sent=true;pfDraw();window.scrollTo({top:0,behavior:"smooth"})',
  'const btn=box.querySelector("[data-pf-send]");btn.disabled=true;const had=(PF.pend||ME.pm).photo;'
  + 'crewCall("profile",{name:[d.first,d.other,d.last].filter(Boolean).join(" "),nickname:d.nick,program:d.program,role:d.role,bio:d.bio,email:d.email,portfolio:d.portfolio,grad:d.grad||"",expertise:d.tags,socials:d.socials,photo:d.photo&&d.photo.startsWith("data:")?d.photo:"",removePhoto:had&&!d.photo?"yes":""})'
  + '.then(()=>{PF.pend=JSON.parse(JSON.stringify(d));PF.d=null;PF.sent=true;pfDraw();window.scrollTo({top:0,behavior:"smooth"})}).catch(x=>{btn.disabled=false;fieldErr(f.querySelector("#pf-name"),x.message);f.querySelector("#pf-name").scrollIntoView({block:"center"})})');

// The bell starts from what the account has, not from this browser.
swap('const NTF=(()=>{try{return JSON.parse(localStorage.getItem(NTF_KEY))||{seen:{}}}catch(e){return {seen:{}}}})();', 'const NTF=CREW.NTF||{seen:{}};');
swap("const ntfSave=()=>", "let ntfSave=()=>");
// Start here: progress is kept with the account, so it follows people between devices.
swap('const obSeen=k=>{try{return localStorage.getItem("fps-ob-"+k)==="1"}catch(_){return false}};', 'const obSeen=k=>!!(CREW.prefs.ob||{})[k];');
swap('const obMark=k=>{try{localStorage.setItem("fps-ob-"+k,"1")}catch(_){}};', 'const obMark=k=>{if(obSeen(k)||!CREW.signedIn)return;CREW.prefs.ob={...CREW.prefs.ob,[k]:true};crewCall("prefs",{patch:JSON.stringify({ob:{[k]:true}})}).catch(()=>{})};');
swap('const obHidden=()=>{try{return localStorage.getItem("fps-crew-start-hide")==="1"}catch(_){return false}};', 'const obHidden=()=>!!CREW.prefs.startHidden;');
swap('try{localStorage.setItem("fps-crew-start-hide","1")}catch(_){}', 'CREW.prefs.startHidden=true;crewCall("prefs",{patch:JSON.stringify({startHidden:true})}).catch(()=>{});');
swap('try{localStorage.removeItem("fps-crew-start-hide")}catch(_){}', 'CREW.prefs.startHidden=false;crewCall("prefs",{patch:JSON.stringify({startHidden:false})}).catch(()=>{});');
// Push notifications: the browser is really subscribed, and says so.
swap('let r="granted";try{if("Notification" in window)r=await Notification.requestPermission()}catch(_){}\n    ST_PUSH.on=r==="granted";ST_PUSH.blocked=r==="denied";stAppDraw();stPushSync();return}', 'await crewPush(true);return}');
swap('if(on("[data-push-off]")){ST_PUSH.on=false;', 'if(on("[data-push-off]")){crewPush(false);ST_PUSH.on=false;');
// Brand kit: the card number is a short running number, not the database id.
swap('const bkCardNo=m=>"24FPS-"+String(m.id).padStart(4,"0");', 'const bkCardNo=m=>"24FPS-"+String(m.card||(MEMBERS.find(z=>z.id===m.id)||{}).card||0).padStart(4,"0");');
// The academic year month set in the admin.
swap('const YR_MONTH=8,YR_LEN=4;', 'const YR_MONTH=CREW.year??8,YR_LEN=4;');
// Put on the Feed makes a real draft for the admin.
swap('if(on("[data-cw-share]")){const m=cwMem(s.m);', 'if(on("[data-cw-share]")){crewSrv({op:"to-feed",id:c.id,sub:s.id});const m=cwMem(s.m);');
swap('sh=cwShare[sub.id];', 'sh=cwShare[sub.id]||sub.sh;');
// Before the first dues are set up there is no period: coordinators land on Settings to make one.
swap('if(duPid==null)duPid=DUES.periods[DUES.periods.length-1].id;\n  const can=duCan();H.hidden=!can;', 'const none=!DUES.periods.length;if(duPid==null&&!none)duPid=DUES.periods[DUES.periods.length-1].id;\n  const can=duCan();H.hidden=!can||none;\n  if(none){if(!can){T.innerHTML="";B.innerHTML=`<p class="ap-empty">No dues have been set up yet.</p>`;return}duTab="set"}');
swap('duPerNew={kind:"dues",name:"",amount:String(duPer().amount)', 'duPerNew={kind:"dues",name:"",amount:String((duPer()||{}).amount||"")');
// Chat: online and last seen from real sign-ins; files go up for real and can be downloaded.
swap('on:i===1,last:T-(i+1)*3*36e5', 'on:!!(CREW.presence["s:"+n]||{}).on,last:(CREW.presence["s:"+n]||{}).last||0');
swap('on:[9,12,19].includes(m.id),last:T-(m.id%7+1)*47*6e4', 'on:!!(CREW.presence["m"+m.id]||{}).on,last:(CREW.presence["m"+m.id]||{}).last||0');
swap('canGroup:coCan(),canModerate:coCan(),reports:CH_REPORTS,', 'canGroup:coCan(),canModerate:coCan(),reports:CH_REPORTS,rcptOff:new Set(CREW.noReceipts),');
chatSwaps(swap);
// Productions: files are uploaded for real and can be opened.
swap('const v={id:Date.now()+i,size:sz,by:CH_ME,ts:Date.now(),up:0};', 'const v={id:Date.now()+i,size:sz,by:CH_ME,ts:Date.now(),up:0,file:f};');
swap('const tick=()=>{v.up=Math.min(100,v.up+25);if(location.hash==="#productions"&&cur()===p&&dept()===d)pjDraw();if(v.up<100)setTimeout(tick,250)};setTimeout(tick,200)});', 'crewPjUpload(v,f,d,p)});');
swap('<div class="pj-tt"><b>${esc(f.n)}</b><small>${n>1?', '<div class="pj-tt"><b>${v.key?`<a href="${crewFile(v.key)}" target="_blank" rel="noopener">${esc(f.n)}</a>`:esc(f.n)}</b><small>${n>1?');
// Dues: receipt photos are uploaded; everything else is kept by sending what changed.
swap('const r=new FileReader();r.onload=()=>cb({n:file.name,url:r.result});r.readAsDataURL(file)', 'crewUpload(file,file.name).then(u=>cb({n:file.name,url:crewFile(u.key)})).catch(x=>alert(x.message))');
// Members: notes and the at-risk rule are kept on the server.
swap('var CW_RULE={row:3,pct:50,min:4};', 'var CW_RULE=CREW.rule||{row:3,pct:50,min:4};');
swap('CH_PEOPLE.some(p=>p.k==="m"+m.id)?["Joined Crew","#087073"]', 'm.joined?["Joined Crew","#087073"]');
swap('CW_RULE[r.dataset.mbRule]=+r.value;mbDraw()', 'CW_RULE[r.dataset.mbRule]=+r.value;crewSrv({op:"mb-rule",key:r.dataset.mbRule,value:+r.value},true);mbDraw()');
swap('(MB_NOTES[mbSel]=MB_NOTES[mbSel]||[]).push({id:Date.now(),by:ME.name,ts:Date.now(),text:v});mbDraw();return}', 'crewSrv({op:"mb-note",who:mbSel,text:v});return}');
swap('MB_NOTES[mbSel]=(MB_NOTES[mbSel]||[]).filter(n=>n.id!==+nd.dataset.mbNdel);mbNoteAsk=null;mbDraw();return}', 'mbNoteAsk=null;crewSrv({op:"mb-ndel",who:mbSel,id:+nd.dataset.mbNdel});return}');
swap('const nyGet=k=>{try{return localStorage.getItem(nyKey(k))==="1"}catch(_){return false}},nySet=k=>{try{localStorage.setItem(nyKey(k),"1")}catch(_){}};', 'const nyGet=k=>!!(CREW.prefs.ob||{})[`ny-${yrEnd()}-${k}`],nySet=k=>{const n=`ny-${yrEnd()}-${k}`;CREW.prefs.ob={...CREW.prefs.ob,[n]:true};crewCall("prefs",{patch:JSON.stringify({ob:{[n]:true}})}).catch(()=>{})};');
// Members list: say who has not joined Crew, without opening each person.
swap('s.risk?`<span class="late">At risk</span>`:""].filter(Boolean).join(" · ");', 's.risk?`<span class="late">At risk</span>`:""].filter(Boolean).join(" · ");\n    const crew=m.joined&&!(m.crew&&m.crew.off)?"":`<span style="color:${mbCrew(m)[1]}">${esc(mbCrew(m)[0])}</span> · `;');
swap('<small>${s.got?bits:"No challenges yet"}</small>', '<small>${crew}${s.got?bits:"No challenges yet"}</small>');
// Settings: every choice is kept with the account.
swap('<button type="button" class="btn2 st-gc" id="st-gc">${G}Connect Google</button>', '<button type="button" class="btn2 st-gc" id="st-gc" ${CREW.google?"":\'disabled title="Google sign-in is not set up yet"\'}>${G}Connect Google</button>${CREW.googleNote==="mismatch"?`<p class="ferr">Pick the Google account for ${esc(ME.email)}.</p>`:""}');
swap('if(e.target.closest("#st-gc")){ME.auth.google=true;stG()}else if(e.target.closest("#st-gx")){ME.auth.google=false;stG()}', 'if(e.target.closest("#st-gc")){location.href="/api/crew/google?mode=connect"}else if(e.target.closest("#st-gx")){crewCall("google-off",{}).then(()=>{ME.auth.google=false;stG()}).catch(x=>alert(x.message))}');
swap('box.addEventListener("change",e=>{const pk=e.target.closest("[data-pk]");if(pk)ST_PUSH.k[pk.dataset.pk]=pk.checked});', 'crewPrefs(box);');
swap('const i=ST_SESS.findIndex(s=>s.id===+o.dataset.sessOut);if(i>-1)ST_SESS.splice(i,1);ST_SESSOK="Signed out of that device.";ST_SESSQ=false;sessDraw();return}', 'crewCall("device-out",{id:o.dataset.sessOut}).then(d=>{ST_SESS=d.sessions;ST_SESSOK="Signed out of that device.";ST_SESSQ=false;sessDraw()}).catch(x=>alert(x.message));return}');
swap('if(on("[data-sess-all]")){ST_SESS=ST_SESS.filter(s=>s.me);ST_SESSQ=false;ST_SESSOK="You are now signed in on this device only.";sessDraw()}', 'if(on("[data-sess-all]")){crewCall("devices-out",{}).then(d=>{ST_SESS=d.sessions;ST_SESSQ=false;ST_SESSOK="You are now signed in on this device only.";sessDraw()}).catch(x=>alert(x.message))}');
swap('if(on("[data-my-data]")){myData();return}', 'if(on("[data-my-data]")){crewData();return}');
swap('if(on("[data-del-go]")){', 'if(on("[data-del-go]")){crewCall("delete-ask",{}).catch(x=>alert(x.message));');
swap('if(on("[data-del-undo]")){', 'if(on("[data-del-undo]")){crewCall("delete-undo",{}).catch(x=>alert(x.message));');
swap('if(next&&Date.now()<next){', 'crewCall("username",{username:v}).then(d=>{ME.pm.uname=d.username;un.value=d.username;sv.hidden=cx.hidden=true;ue("");const ok=$("st-un-ok");ok.textContent=`Saved. You are now @${d.username}.`;ok.hidden=false}).catch(x=>ue(x.message));return;if(next&&Date.now()<next){');
swap('const first=!ME.auth.pw;ME.auth.pw=true;', 'crewCall("password",{current:c,password:n}).then(()=>{const first=!ME.auth.pw;ME.auth.pw=true;');
swap('pw.hidden=true;$("st-pw-btn").hidden=false;$("st-ok").hidden=false})}', 'pw.hidden=true;$("st-pw-btn").hidden=false;$("st-ok").hidden=false;crewCall("devices-out",{}).then(d=>{ST_SESS=d.sessions;sessDraw()})}).catch(x=>err(x.message))})}');
// Announcements.
swap('const it={n:f.name,size:f.size};L.push(it);', 'const it={n:f.name,size:f.size,file:f};L.push(it);');
swap('.concat((a.files||[]).map(x=>({n:x.n,size:x.size})))', '.concat((a.files||[]).map(x=>({n:x.n,size:x.size,key:x.key})))');
swap('if(k==="n"){ANN.push(', 'anAudSent=anAud;anMailSent=anMail;crewAnnounce(k,body,F.slice());if(k==="n"){ANN.push(');
swap('a.com.push(Object.assign({id:Date.now(),text:t,when:"Just now"}', 'crewSrv({op:"ann-comment",id:a.id,text:t});a.com.push(Object.assign({id:Date.now(),text:t,when:"Just now"}');
swap('ANN.forEach(x=>x.pin=false);a.pin=!was;', 'ANN.forEach(x=>x.pin=false);a.pin=!was;crewSrv({op:"ann-pin",id:a.id},true);');
swap('a.off=!a.off;', 'a.off=!a.off;crewSrv({op:"ann-coff",id:a.id},true);');
swap('if(i>=0)ANN.splice(i,1);', 'if(i>=0){ANN.splice(i,1);crewSrv({op:"ann-del",id:+dl.dataset.anDel},true)}');
swap('if(a)a.com=a.com.filter(c=>c.id!==ci);', 'if(a){a.com=a.com.filter(c=>c.id!==ci);crewSrv({op:"ann-cdel",id:ai,comment:ci},true)}');
// Classroom: each change the screens make is sent to the server as well.
const after = (from, extra) => swap(from, from.replace(/(return\}|)$/, (end) => extra + end));
swap('if(cwNew){CW.unshift(cwW)', 'const isNew=cwNew;if(cwNew){CW.unshift(cwW)');
swap('cwEdit=false;cwDirty=false;cwDraw()};', 'const made=cwW;cwEdit=false;cwDirty=false;cwDraw();crewSave(made,isNew)};');
after('c.state="draft";delete c.sched;cwTab="draft";cwDraw();return}', 'crewSrv({op:"state",id:c.id,state:"draft"});');
swap('c.state="live";c.posted=new Date().toLocaleDateString("en-GB",{day:"numeric",month:"short"});cwTab="live";cwDraw()}', 'c.state="live";c.posted=new Date().toLocaleDateString("en-GB",{day:"numeric",month:"short"});cwTab="up";cwDraw();crewSrv({op:"state",id:c.id,state:"live"})}');
swap('c.state="closed";cwTab="closed";cwDraw();return}', 'c.state="closed";cwTab="past";cwDraw();crewSrv({op:"state",id:c.id,state:"closed"});return}');
swap('c.state="live";cwTab="live";cwDraw();return}', 'c.state="live";cwTab="up";cwDraw();crewSrv({op:"state",id:c.id,state:"live"});return}');
swap('trPut("classwork",c,CW);', 'trPut("classwork",c,CW);crewSrv({op:"delete",id:c.id});');
swap('CW.push(c);cwTab=c.state;cwSel=c.id;cwDraw()});', 'CW.push(c);cwTab=cwTabOf(c);cwSel=c.id;cwDraw();crewSrv({op:"restore",id:c.id})});');
swap('CW_GROUPS.push({id:Date.now(),n:n.value.trim(),ids:[...cwW.pick]});', 'CW_GROUPS.push({id:Date.now(),n:n.value.trim(),ids:[...cwW.pick]});crewSrv({op:"group",n:n.value.trim(),ids:[...cwW.pick]},true);');
swap('[...e.target.files].forEach(x=>cwW.files.push(x.name));cwDraw()}', 'crewAddFiles([...e.target.files]);e.target.value=""}');
swap('cwRead();const rd=new FileReader();rd.onload=()=>{cwW.top.ban=rd.result;cwDraw()};rd.readAsDataURL(fl)', 'crewBanner(fl)');
swap('c.reminded="today";cwNote=`Reminder sent to ${n} member${n===1?"":"s"} in Crew and by email.`;cwDraw();return}', 'crewSrv({op:"remind",id:c.id}).then(d=>{if(d){cwNote=`Reminder emailed to ${d.reminded||0} member${d.reminded===1?"":"s"}.`;cwDraw()}});return}');
swap('cwNote=`Downloading everyone\'s work for “${c.title}” as one zip file.`;cwDraw();return}', 'crewZip(c);return}');
after('delete c.exc[cwExtFor];cwExtFor=null;cwDraw();return}', '');
swap('if(on("[data-ext-rm]")){', 'if(on("[data-ext-rm]")){crewSrv({op:"extClear",id:c.id,who:cwExtFor},true);');
swap('if(c.exc)delete c.exc[id];cwExtFor=null;', 'if(c.exc)delete c.exc[id];crewSrv({op:"ext",id:c.id,who:id,due:c.ext[id].due,time:c.ext[id].time,why:c.ext[id].why});cwExtFor=null;');
swap('if(c.ext)delete c.ext[id];cwExtFor=null;', 'if(c.ext)delete c.ext[id];crewSrv({op:"exc",id:c.id,who:id,why:w.value.trim()});cwExtFor=null;');
swap('s.st=ss.dataset.subSet;cwSubTab=s.st;', 's.st=ss.dataset.subSet;cwSubTab=s.st;crewSrv({op:"feedback",id:c.id,sub:s.id,text:txt,st:s.st});');
swap('if(s.st==="new")s.st="done";', 'if(s.st==="new")s.st="done";crewSrv({op:"feedback",id:c.id,sub:s.id,text:txt});');
// Discussion.
swap('ed.innerHTML="";delete cwPend[k];delete cwDraft[k];cwDiscErr="";cwDraw();return}', 'ed.innerHTML="";delete cwPend[k];delete cwDraft[k];cwDiscErr="";cwDraw();crewPost(c,k,html,img);return}');
swap('i<0?a.push(cwMeKey()):a.splice(i,1);', 'i<0?a.push(cwMeKey()):a.splice(i,1);crewSrv({op:"react",id:c.id,msg:x.id,emoji:rc.dataset.e});');
swap('x.pin=!x.pin;cwDraw();return}', 'x.pin=!x.pin;cwDraw();crewSrv({op:"pin",id:c.id,msg:x.id});return}');
swap('c.disc=c.disc.filter(d=>d.id!==p.id);cwDelMsg=null;', 'c.disc=c.disc.filter(d=>d.id!==p.id);crewSrv({op:"unpost",id:c.id,msg:id});cwDelMsg=null;');
swap('cwDraw();if(c)setTimeout(()=>{', 'cwDraw();if(c)setTimeout(()=>{crewRead_(c);');
swap('setTimeout(()=>{(c.disc||[]).forEach(d=>{d.mNew=false;', 'setTimeout(()=>{crewRead_(c);(c.disc||[]).forEach(d=>{d.mNew=false;');
// What a member sends.
swap('const o={n:f.name,size:f.size,type:f.type};', 'const o={n:f.name,size:f.size,type:f.type,file:f};');
swap('{n:s.video.n,size:s.video.mb*1048576,type:"video/mp4",prev:true}', '{n:s.video.n,size:s.video.mb*1048576,type:"video/mp4",prev:true,key:s.fk[s.video.n]}');
swap('...s.files.map(n=>({n,size:0,prev:true}))', '...s.files.map(n=>({n,size:0,prev:true,key:s.fk[n]}))');
swap('c.subs.splice(c.subs.indexOf(s),1);cwTab=mwTabOf(c);mwDraw();', 'c.subs.splice(c.subs.indexOf(s),1);cwTab=mwTabOf(c);mwDraw();crewSrv({op:"takeback",id:c.id},true);');
swap('s.fb.push([ME.name,t,"Just now",true]);', 's.fb.push([ME.name,t,"Just now",true]);crewSrv({op:"reply",id:c.id,text:t},true);');
swap('if(w.files.length&&!f.dataset.up){f.dataset.up="1";', 'if(false){');
swap('delete f.dataset.up;mwFinish(c,w,s);cwDet.querySelector(".mw-sent")?.scrollIntoView({block:"center",behavior:"smooth"});return}', 'crewSendWork(c,w);return}');
swap('const cwLink=c=>`https://crew.24fpsstudios.com/c/${c.id}`;', 'const cwLink=c=>location.origin+CREW.home.replace(/\\/$/,"")+"/c/"+c.id;');
js += readFileSync('src/crew-ui/chat.js', 'utf8').replace(/\r\n/g, '\n');
js += readFileSync('src/crew-ui/classroom.js', 'utf8').replace(/\r\n/g, '\n');

// Showcase is paused, so its sample sites stay out of the page.
{const a=js.indexOf("let PF=[\n"),b=js.indexOf("PF.forEach(p=>p.pub.name=p.name);");if(a<0||b<a)throw new Error("Showcase samples not found");js=js.slice(0,a)+"let PF=[];\n"+js.slice(b)}

const HIDE = 'aside nav a[data-route]:not([data-route="profile"]):not([data-route="showcase"]):not([data-route="classroom"]):not([data-route="home"]):not([data-route="members"]):not([data-route="dues"]):not([data-route="productions"]):not([data-route="messages"]):not([data-route="brand"]),[data-fb-open],{display:none!important}';
const head = `const CREW=JSON.parse(document.getElementById("crew-data").textContent);
async function crewCall(action,fields){const b=new FormData();for(const[k,v]of Object.entries(fields)){Array.isArray(v)?v.forEach(x=>b.append(k,x)):b.append(k,v)}
  const r=await fetch("/api/crew/"+action,{method:"POST",body:b});const d=await r.json().catch(()=>({}));if(!r.ok){const e=new Error(d.error||"That did not work. Try again.");e.data=d;throw e}return d}
`;
let page = html.slice(0, open) + head + js + html.slice(close);
page = page.replace('<script>\nconst CREW=', () => `<style>${HIDE}</style>\n<script type="application/json" id="crew-data">/*CREW*/</script>\n<script>\nconst CREW=`);
for (const private_ of ['@eugeneantwi.com', 'abena.kusi@', 'Amenyo']) {
  if (page.includes(private_)) console.log('STILL IN PAGE:', private_, page.slice(page.indexOf(private_) - 90, page.indexOf(private_) + 30).replace(/\n/g, ' '));
}
mkdirSync('src/crew-ui', { recursive: true });
// Installable as an app.
page = page.replace('<link rel="apple-touch-icon"', '<link rel="manifest" href="/crew.webmanifest"><link rel="apple-touch-icon"');
// The chat's small "shared" heading used the Share box's class name, which broke the box.
for (const [from, to] of [['.ch-sh{display:flex;gap:8px;', '.ch-sh:not(.ch-pc){display:flex;gap:8px;'], ['.ch-sh b{', '.ch-sh:not(.ch-pc) b{']]) {
  if (!page.includes(from)) throw new Error('Not found: ' + from);
  page = page.replace(from, to);
}
// Opening someone's chat does not add them to the list until a message is there.
for (const [from, to] of [['const list=()=>C.filter(mine).filter(c=>inTab(c,tab))', 'const used=c=>c.kind!=="dm"||c.msgs.length>0||c.id===sel;\n  const list=()=>C.filter(mine).filter(used).filter(c=>inTab(c,tab))'], ['cnt=k=>C.filter(mine).filter(c=>inTab(c,k))', 'cnt=k=>C.filter(mine).filter(used).filter(c=>inTab(c,k))']]) {
  if (!page.includes(from)) throw new Error('Not found: ' + from);
  page = page.replace(from, to);
}
// Plain wording, as companies write it.
page = page.replace('Report a problem or suggest something</a>', 'Send feedback</a>');
page = chatHeader(page);
// The hello changes from visit to visit (src/admin-ui/more.js).
page = page.replace('const hmGreet=()=>{const h=new Date().getHours();return h<12?"Good morning":h<17?"Good afternoon":"Good evening"};', 'const hmGreet=()=>window.greeting();');

page = cardTouches(page);
// The studio's name is written in capitals wherever people read it; addresses and file names stay as they are.
page = page.replace(/(?<![\w/.\-@#+=])24fps(?![\w/\-+=]|\.[a-z])/g, '24FPS')
  .replace(/("help","support","status"[^\]]*)"24FPS"/g, '$1"24fps"').replace(/(\["admin","crew",)"24FPS"/g, '$1"24fps"');
page = wholeLetters(page);
writeFileSync('src/crew-ui/crew.html', page);
console.log('written', page.length);
