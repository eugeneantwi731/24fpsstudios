// Projects pages: filtering on the list, player, slides, comic spread and lightbox.
// Behaviour ported from projects-page.html.
import { cover, tKind, resultsHTML, SORTS } from '../lib/public/projects-view.js';

const app=document.getElementById("app");
const {list:PROJECTS,mem:MEM}=JSON.parse(document.getElementById("pp-data").textContent);
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
const query=new URLSearchParams(location.search);
const F={type:query.get("type")||"All",tag:query.get("tag")||"",q:query.get("q")||"",sort:"featured"};
function refreshResults(){const r=document.getElementById("results");if(r)r.innerHTML=resultsHTML(PROJECTS,MEM,F);
  document.querySelectorAll("[data-type]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.type===F.type));
  document.querySelectorAll("[data-tag]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.tag===F.tag));
  const q=new URLSearchParams();if(F.type!=="All")q.set("type",F.type);if(F.tag)q.set("tag",F.tag);if(F.q)q.set("q",F.q);
  history.replaceState(null,"",location.pathname+(q.toString()?"?"+q:""))}

// comics open as a two-page spread (one page on phones); illustrations hang one at a time
const spreadMode=()=>innerWidth>640;
function roomHTML(p){const imgs=cover(p),comic=tKind(p.type)==="comic";
  return `<div class="room${comic?"":" art"}"><span class="room__cap"></span>
    <div class="spread${comic?"":" art single"}"></div>
    ${imgs.length>1||comic?`<button class="arr prev" type="button" aria-label="Previous">${I("arrow")}</button><button class="arr next" type="button" aria-label="Next">${I("arrow")}</button>`:""}
    ${imgs.length>1?`<div class="room__bar">${imgs.map((s,i)=>`<button type="button" data-page="${i}" aria-label="${esc(s.cap||"Image "+(i+1))}"><img src="${s.src}" alt=""></button>`).join("")}<b data-pos></b></div>`:""}</div>`}
// which pages a spread shows: the cover alone, then pairs (1-2, 3-4 …)
function spreadOf(n,len){if(!spreadMode()||n===0)return [n];const a=n%2?n:n-1;return a+1<len?[a,a+1]:[a]}
function show(n){const art=app.querySelector(".proj"),room=app.querySelector(".room");if(!room)return;
  const p=PROJECTS.find(x=>x.slug===art.dataset.slug),imgs=cover(p),comic=tKind(p.type)==="comic",len=imgs.length;
  n=Math.max(0,Math.min(len-1,n));const pages=comic?spreadOf(n,len):[n];
  const sp=room.querySelector(".spread");sp.classList.toggle("single",pages.length===1);
  sp.innerHTML=pages.map(i=>`<img src="${imgs[i].src}" alt="${esc(imgs[i].cap||(comic?"Page "+i:p.title))}" data-zoom>`).join("");
  room.querySelectorAll(".room__bar button").forEach((b,i)=>b.setAttribute("aria-current",pages.includes(i)));
  const pr=room.querySelector(".arr.prev"),nx=room.querySelector(".arr.next");if(pr)pr.disabled=pages[0]===0;if(nx)nx.disabled=pages[pages.length-1]>=len-1;
  room.querySelector(".room__cap").textContent=pages.map(i=>imgs[i].cap).filter(Boolean).join(" · ");
  const pos=room.querySelector("[data-pos]");if(pos)pos.textContent=comic?`${pages.length>1?"Pages "+pages.map(i=>i+1).join("–"):"Page "+(pages[0]+1)} of ${len}`:`${n+1} of ${len}`;
  room._pages=pages}
function step(d){const room=app.querySelector(".room");if(!room)return;const pg=room._pages||[0];show(d>0?pg[pg.length-1]+1:pg[0]-1)}
// slideshow covers play on hover
app.addEventListener("mouseover",e=>{const a=e.target.closest(".item");if(!a||+a.dataset.n<2||a._t)return;
  let n=0;const im=a.querySelectorAll(".media img"),c=a.querySelector("[data-c]");
  a._t=setInterval(()=>{im[n].classList.add("off");n=(n+1)%im.length;im[n].classList.remove("off");if(c)c.textContent=`${n+1}/${im.length}`},1100)});
app.addEventListener("mouseout",e=>{const a=e.target.closest(".item");if(!a||!a._t||a.contains(e.relatedTarget))return;
  clearInterval(a._t);a._t=null;const im=a.querySelectorAll(".media img");im.forEach((x,i)=>x.classList.toggle("off",i>0));const c=a.querySelector("[data-c]");if(c)c.textContent=`1/${im.length}`});

function play(scr){if(scr&&scr.dataset.embed)scr.innerHTML=`<iframe src="${scr.dataset.embed}" title="Video player" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`}
function slide(scr,n){const sl=[...scr.querySelectorAll(".slide")];if(!sl.length)return;n=(n+sl.length)%sl.length;
  sl.forEach((x,i)=>x.classList.toggle("on",i===n));scr.querySelectorAll(".dots button").forEach((b,i)=>b.setAttribute("aria-current",i===n));
  const c=scr.querySelector(".scap");if(c)c.textContent=sl[n].dataset.cap||""}
const cur=scr=>[...scr.querySelectorAll(".slide")].findIndex(x=>x.classList.contains("on"));
app.addEventListener("click",e=>{const on=q=>e.target.closest(q);
  if(on("[data-type]")){F.type=on("[data-type]").dataset.type;refreshResults();return}
  if(on("[data-tag]")){const t=on("[data-tag]").dataset.tag;F.tag=F.tag===t?"":t;refreshResults();return}
  if(on(".sort__btn")){sortOpen(on(".sort__btn").getAttribute("aria-expanded")!=="true");return}
  if(on("[data-sort]")){sortPick(on("[data-sort]").dataset.sort);return}
  if(on(".search__x")){F.q="";const q=document.getElementById("q");q.value="";q.focus();on(".search__x").hidden=true;app.querySelector(".search kbd").hidden=false;refreshResults();return}
  if(on("[data-clear]")){F.type="All";F.tag="";F.q="";const q=document.getElementById("q");if(q)q.value="";refreshResults();return}
  if(on(".screen .play")){play(on(".screen"));return}
  if(on(".screen .arr")){const s=on(".screen");slide(s,cur(s)+(on(".next")?1:-1));return}
  if(on(".dots button")){const s=on(".screen");slide(s,[...s.querySelectorAll(".dots button")].indexOf(on(".dots button")));return}
  if(on(".room .arr")){step(on(".next")?1:-1);return}
  if(on("[data-page]")){show(+on("[data-page]").dataset.page);return}
  const z=on("[data-zoom]");if(z){const Z=document.getElementById("zoom");Z.querySelector("img").src=z.src;Z.querySelector("p").textContent=z.alt;Z.classList.add("open");Z.querySelector(".x").focus()}});
app.addEventListener("input",e=>{if(e.target.id==="q"){F.q=e.target.value;refreshResults();
  const x=app.querySelector(".search__x"),k=app.querySelector(".search kbd");if(x)x.hidden=!F.q;if(k)k.hidden=!!F.q}});
addEventListener("keydown",e=>{if(e.key==="/"&&!/input|select|textarea/i.test(document.activeElement.tagName)){const q=document.getElementById("q");if(q){e.preventDefault();q.focus()}}});
// sort menu
function sortOpen(o){const b=app.querySelector(".sort__btn"),m=app.querySelector(".sort__menu");if(!b)return;b.setAttribute("aria-expanded",o);m.hidden=!o;if(o)m.querySelector('[aria-selected="true"]').focus()}
function sortPick(k){F.sort=k;app.querySelector(".sort__btn b").textContent=SORTS[k];app.querySelectorAll("[data-sort]").forEach(li=>li.setAttribute("aria-selected",li.dataset.sort===k));sortOpen(false);app.querySelector(".sort__btn").focus();refreshResults()}
document.addEventListener("click",e=>{if(!e.target.closest(".sort"))sortOpen(false)});
app.addEventListener("keydown",e=>{const m=e.target.closest(".sort__menu");if(!m)return;const it=[...m.querySelectorAll("li")],i=it.indexOf(document.activeElement);
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();it[(i+(e.key==="ArrowDown"?1:-1)+it.length)%it.length].focus()}
  else if(e.key==="Enter"||e.key===" "){e.preventDefault();sortPick(document.activeElement.dataset.sort)}
  else if(e.key==="Escape"){sortOpen(false);app.querySelector(".sort__btn").focus()}});
addEventListener("keydown",e=>{const Z=document.getElementById("zoom");if(e.key==="Escape")Z.classList.remove("open");
  if(app.querySelector(".room")&&!Z.classList.contains("open")&&(e.key==="ArrowRight"||e.key==="ArrowLeft"))step(e.key==="ArrowRight"?1:-1)});
addEventListener("resize",()=>{const r=app.querySelector(".room");if(r)show((r._pages||[0])[0])});
document.getElementById("zoom").addEventListener("click",e=>{if(e.target.id==="zoom"||e.target.closest(".x"))e.currentTarget.classList.remove("open")});
if(app.querySelector(".room"))show(0);
