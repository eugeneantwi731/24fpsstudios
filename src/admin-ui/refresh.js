// Brings the open screens up to date after an action, without loading the page again.
// Runs in one script with the screens, so their lists and draw functions are in reach.
function replaceItems(list,next){
  if(list instanceof Set){list.clear();next.forEach(x=>list.add(x))}
  else list.splice(0,list.length,...next);
}
// Two people (or a new website message) changed one saved list: keep both sets of changes.
// base is what this screen last saved. Returns null when the same item was changed twice.
function mergeLists(base,mine,theirs){
  const all=[...base,...mine,...theirs];
  if(all.some(x=>x&&typeof x==='object'&&x.id==null))return null;
  const key=x=>x&&typeof x==='object'?'id:'+x.id:'is:'+JSON.stringify(x);
  const map=list=>new Map(list.map(x=>[key(x),x])),same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
  const was=map(base),now=map(mine),out=map(theirs),added=[];
  for(const [k,x] of was){
    const m=now.get(k),t=out.get(k);
    if(m!==undefined&&same(m,x))continue;
    if(t===undefined){if(m===undefined)continue;return null}
    if(!same(t,x)&&!same(t,m))return null;
    if(m===undefined)out.delete(k);else out.set(k,m);
  }
  for(const [k,m] of now)if(!was.has(k)){if(out.has(k)&&!same(out.get(k),m))return null;if(!out.has(k))added.push(m)}
  // Newest-first lists add at the top, the others at the bottom.
  const top=mine.length&&added.includes(mine[0]);
  return top?[...added,...out.values()]:[...out.values(),...added];
}
// Screens number their rows by position, so a selection is carried across by its database id.
const uidOf=(list,id)=>list.find(x=>x.id===id)?.uid;
const idOf=(list,uid)=>list.find(x=>uid&&x.uid===uid)?.id??null;

function adopt(data,stored){
  const inPending=tmTab==='pending';
  const app=uidOf(APPS,apSel),person=uidOf(inPending?PENDING:MEMBERS,tmSel);
  replaceItems(APPS,data.apps);replaceItems(MEMBERS,data.members);replaceItems(PENDING,data.pending);
  apSel=idOf(APPS,app);tmSel=idOf(inPending?PENDING:MEMBERS,person);
  replaceItems(PEOPLE,data.history.people);
  replaceItems(LOG,data.history.entries.map(r=>({...r,open:hsHash(r.go)})));
  DATA.history.entries=data.history.entries;
  Object.keys(DATA.forms).forEach(k=>delete DATA.forms[k]);Object.assign(DATA.forms,data.forms);
  const answered=JSON.stringify(DATA.answers)!==JSON.stringify(data.answers);
  replaceItems(DATA.answers,data.answers);
  // Saved lists are only replaced when someone else's save (or an undo) moved them on.
  const changed=new Set();
  for(const [key,x] of Object.entries(LISTS)){
    const s=stored[key];if(!s||s.version===x.version)continue;
    replaceItems(x.list,s.data);x.version=s.version;x.last=snap(x.list,key);changed.add(key);
  }
  if(answered||changed.has('forms')){KNOWN.clear();window.formsReady(FORM_LIST)}
  // Profiles in Trash are listed again from the new Team list.
  for(let i=TRASH.length-1;i>=0;i--)if(TRASH[i].kind==='member')TRASH.splice(i,1);
  Object.assign(ACC,data.access);
  const draw=(...all)=>all.forEach(f=>{try{f()}catch(_){}});
  draw(accDrawAll);
  DATA.activity.splice(0,DATA.activity.length,...data.activity);draw(window.acDraw);
  draw(apDraw,hsDraw,trDraw,waitDraw,drawTotals,drawRecent);
  if(!tmDirty)draw(tmDraw);
  if(changed.has('projects'))draw(wkDraw,drDraw);
  if(changed.has('feed')||changed.has('feed-drafts'))draw(fdDraw,drDraw,dashUpdate);
  if(changed.has('supporters'))draw(spDraw);
  if(changed.has('bts'))draw(btDraw);
  if(changed.has('messages'))draw(msDraw);
  if(answered||changed.has('forms'))draw(fmDraw,fmBadge);
}

// New mail appears by itself: nothing reloads and nothing pops up. It waits while mail is being written here.
async function watchMail(){
  const x=LISTS.messages;
  const waiting=()=>busy||document.hidden||x.last===undefined||snap(x.list,'messages')!==x.last||document.querySelector('#ms-new,#ms-compose:not([hidden])');
  if(!x||waiting())return;
  const news=await fetch(location.pathname+'?mail='+x.version,{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);
  if(!news||!news.data||waiting())return;
  replaceItems(x.list,news.data);x.version=news.version;x.last=snap(x.list,'messages');
  [msDraw,waitDraw,drawTotals].forEach(f=>{try{f()}catch(_){}});
}
async function refresh(){
  while(busy)await new Promise(r=>setTimeout(r,100));
  busy=true;
  try{
    await syncAnswers();
    const res=await fetch(location.pathname+'?data',{cache:'no-store'});
    const fresh=await res.json();
    adopt(fresh.data,fresh.stored);
  }catch(_){}
  busy=false;
}
