// Brings the open screens up to date after an action, without loading the page again.
// Runs in one script with the screens, so their lists and draw functions are in reach.
function replaceItems(list,next){
  if(list instanceof Set){list.clear();next.forEach(x=>list.add(x))}
  else list.splice(0,list.length,...next);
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

async function refresh(){
  while(busy)await new Promise(r=>setTimeout(r,100));
  busy=true;
  try{
    await syncAnswers();
    const res=await fetch(location.pathname+'?data',{cache:'no-store'});
    const fresh=await res.json();
    adopt(fresh.data,fresh.stored);
  }catch(_){alert('This screen could not update. Refresh the page to see the latest.')}
  busy=false;
}
