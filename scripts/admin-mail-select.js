// Ticking mail: one, several or all on the tab, then archive, spam or delete them together.
const msPicked=new Set();
function msBulk(){
  const boxes=[...msList.querySelectorAll("[data-pick]")],n=msPicked.size;
  let bar=msList.querySelector(".ms-bulk");if(!bar){bar=document.createElement("div");bar.className="ms-bulk";msList.prepend(bar)}
  const act=(k,t)=>`<button type="button" data-bulk="${k}">${t}</button>`;
  bar.innerHTML=`<label><input type="checkbox" data-pick-all${n&&n===boxes.length?" checked":""}> ${n?n+" selected":"Select all"}</label>`+(n?act("read","Mark as read")
    +(msTab==="spam"?act("notspam","Not spam"):(msTab==="archived"?act("back","Move back"):act("archive","Archive"))+act("spam","Spam"))+act("delete","Delete"):"");
  bar.querySelector("[data-pick-all]").indeterminate=n>0&&n<boxes.length}
function msPick(){
  const rows=[...msList.querySelectorAll(":scope > .ap-row")],ids=rows.map(r=>+r.dataset.id);
  [...msPicked].forEach(i=>{if(!ids.includes(i))msPicked.delete(i)});
  if(!rows.length)return;
  rows.forEach(r=>{const w=document.createElement("div"),c=document.createElement("input");w.className="ms-row";c.type="checkbox";c.dataset.pick=r.dataset.id;c.checked=msPicked.has(+r.dataset.id);c.setAttribute("aria-label","Select this mail");r.before(w);w.append(c,r)});
  msBulk()}
msList.addEventListener("change",e=>{const all=e.target.closest("[data-pick-all]"),one=e.target.closest("[data-pick]");
  if(all)msList.querySelectorAll("[data-pick]").forEach(c=>{c.checked=all.checked;all.checked?msPicked.add(+c.dataset.pick):msPicked.delete(+c.dataset.pick)});
  else if(one)one.checked?msPicked.add(+one.dataset.pick):msPicked.delete(+one.dataset.pick);else return;
  msBulk()});
msList.addEventListener("click",async e=>{const b=e.target.closest("[data-bulk]");if(!b)return;const k=b.dataset.bulk,list=MSGS.filter(m=>msPicked.has(m.id));
  if(k==="delete"&&!await ask(`Delete ${list.length} ${list.length===1?"mail":"mails"} for everyone? They stay in Trash for 30 days.`,"Delete"))return;
  list.forEach(m=>{if(k==="read")m.read=true;else if(k==="archive")m.state="archived";else if(k==="back")m.state=msHome(m);
    else if(k==="spam"){m.prev=m.state;m.state="spam";m.draft=null;BLOCKED.add(m.email)}else if(k==="notspam"){m.state=m.prev||msHome(m);BLOCKED.delete(m.email)}else if(k==="delete")trPut("message",m,MSGS)});
  msPicked.clear();msSel=null;msDraw()});
