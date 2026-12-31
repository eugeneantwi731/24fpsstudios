// Projects page templates, ported from projects-page.html. Plain strings so the server
// can render them and the browser can redraw the list when a filter changes.
// Everything passed in must already be cleaned (see projects-data.ts).

const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
const I=(id,cls="i")=>`<svg class="${cls}"><use href="#pp-${id}"/></svg>`;

// every project type and the shape its card takes
const TYPES={"2D Short":["t-film","screen"],"3D Short":["t-cube","screen"],"Pilot":["t-tv","screen"],"Music Video":["t-music","screen"],"Commercial":["t-mega","screen"],
  "Motion Graphics":["t-shapes","screen"],"Comic":["t-book","comic"],"Illustration":["t-brush","print"],"Game":["t-game","game"]};
export const tIcon=t=>(TYPES[t]||["t-spark"])[0];
export const tKind=t=>(TYPES[t]||["t-spark","screen"])[1];
export const cover=p=>p.cover==="slides"&&p.slides&&p.slides.length?p.slides:[{src:p.still,cap:""}];
export const people=p=>{const all=[];p.credits.forEach(([,n])=>n.split(",").forEach(x=>{x=x.trim();if(x&&!all.includes(x))all.push(x)}));return all};
const ini=n=>n.split(" ").filter(Boolean).map(w=>[...w][0]).slice(0,2).join("").toUpperCase();
const av=(n,MEM)=>{const m=MEM[n];return m&&m.photo?`<span class="av av-${m.color}"><img src="${m.photo}" alt=""></span>`:`<span class="av av-${m?m.color:"purple"}">${ini(n)}</span>`};

function embed(url){let m;
  if(m=/youtu\.be\/([\w-]{6,})|youtube\.com\/(?:watch\?v=|embed\/|shorts\/)([\w-]{6,})/.exec(url))return {src:`https://www.youtube-nocookie.com/embed/${m[1]||m[2]}?autoplay=1&rel=0`,thumb:`https://i.ytimg.com/vi/${m[1]||m[2]}/hqdefault.jpg`};
  if(m=/vimeo\.com\/(\d+)/.exec(url))return {src:`https://player.vimeo.com/video/${m[1]}?autoplay=1`};
  if(/videodelivery\.net|cloudflarestream\.com/.test(url))return {src:url.replace("/watch","/iframe")};
  if(m=/drive\.google\.com\/file\/d\/([\w-]+)/.exec(url))return {src:`https://drive.google.com/file/d/${m[1]}/preview`};
  if(/sketchfab\.com/.test(url))return {src:url+"/embed?autostart=1"};
  return {src:url}}

// ── one project's card (same soft card as the Feed) ──
const ppLine=ppl=>ppl.length===1?`<b>${esc(ppl[0])}</b>`:ppl.length===2?`<b>${esc(ppl[0])}</b> and <b>${esc(ppl[1])}</b>`:`<b>${esc(ppl[0])}</b> and ${ppl.length-1} others`;
export function card(p,wide,MEM){const imgs=cover(p),k=tKind(p.type),ppl=people(p),mem=ppl.filter(n=>MEM[n]);
  const unit=k==="comic"&&imgs.length>1?`${imgs.length} pages`:imgs.length>1?`1/${imgs.length}`:"";
  return `<a class="item${wide?" item--wide":""} c-${p.color}" href="/projects/${p.slug}" data-n="${imgs.length}"><div class="soft">
    <div class="media">${imgs.map((s,i)=>`<img src="${s.src}" alt="${i?"":esc(p.title)}"${i?' class="off"':""} loading="lazy">`).join("")}
      <span class="kind">${I(tIcon(p.type))}${esc(p.type)}</span>${p.featured?`<span class="feat" title="Featured on the home page">${I("t-star")}Featured</span>`:""}${unit?`<span class="count"${k!=="comic"?" data-c":""}>${unit}</span>`:""}
      ${p.video?`<span class="play">${I("play","")}</span>`:""}</div>
    <div class="body">
      <div class="top-t"><p class="read">${p.year}</p>
      <h3 class="title">${esc(p.title)}</h3>
      <p class="excerpt">${esc(p.log)}</p></div>
      <div class="by"><span class="crew">${(mem.length?mem:ppl).slice(0,3).map(n=>av(n,MEM)).join("")}</span><span>${ppLine(ppl)}</span><span class="go">View${I("arrow")}</span></div>
    </div></div></a>`}

export const SORTS={featured:"Featured first",newest:"Newest",az:"A to Z"};
export function filtered(PROJECTS,F){const w=F.q.trim().toLowerCase();
  const L=PROJECTS.filter(p=>(F.type==="All"||p.type===F.type)&&(!F.tag||p.tags.includes(F.tag))&&
    (!w||[p.title,p.log,p.type,...p.tags,...p.tools,...people(p)].join(" ").toLowerCase().includes(w)));
  const by={featured:(a,b)=>(a.featured||999)-(b.featured||999)||b.year-a.year||a.title.localeCompare(b.title),newest:(a,b)=>b.year-a.year||a.title.localeCompare(b.title),az:(a,b)=>a.title.localeCompare(b.title)};
  return L.sort(by[F.sort])}
export function listHTML(PROJECTS,MEM,F){
  const types=Object.keys(TYPES).concat(PROJECTS.map(p=>p.type)).filter((t,i,a)=>a.indexOf(t)===i&&PROJECTS.some(p=>p.type===t));
  const tags=[...new Set(PROJECTS.flatMap(p=>p.tags||[]))].sort();
  return `<section class="list wrap">
    <div class="list__head"><h1><img src="/images/headings/projects.svg" alt="Projects"></h1><p>Films, pilots, comics, illustrations and games made by the crew at <b>24FPS</b>.</p></div>
    ${PROJECTS.length?`<div class="find">
      <div class="search"><label>${I("search")}<input type="text" id="q" placeholder="Search projects or people" value="${esc(F.q)}" aria-label="Search projects" autocomplete="off"></label>
        <button type="button" class="search__x" aria-label="Clear search"${F.q?"":" hidden"}>${I("x")}</button><kbd${F.q?" hidden":""}>/</kbd></div>
      <div class="sort"><button type="button" class="sort__btn" aria-haspopup="listbox" aria-expanded="false">${I("sort")}<span>Sort</span><b>${SORTS[F.sort]}</b>${I("chev","i chev")}</button>
        <ul class="sort__menu" role="listbox" aria-label="Sort projects" hidden>${Object.entries(SORTS).map(([k,t])=>`<li role="option" tabindex="-1" data-sort="${k}" aria-selected="${k===F.sort}">${t}${I("check")}</li>`).join("")}</ul></div>
    </div>
    <div class="bar">
      <div class="tabs" role="group" aria-label="Show project types">${["All",...types].map(t=>`<button class="tab" type="button" data-type="${esc(t)}" aria-pressed="${t===F.type}">${I(t==="All"?"t-all":tIcon(t))}${esc(t)}<em>${t==="All"?PROJECTS.length:PROJECTS.filter(p=>p.type===t).length}</em></button>`).join("")}</div>
    </div>
    <div class="bar2">
      <div class="tagbar" role="group" aria-label="Tags">${tags.map(t=>`<button class="chip" type="button" data-tag="${esc(t)}" aria-pressed="${t===F.tag}">#${esc(t)}</button>`).join("")}</div>
    </div>
    <div id="results">${resultsHTML(PROJECTS,MEM,F)}</div>`:`<p class="empty">Coming soon.</p>`}
  </section>`}
export function resultsHTML(PROJECTS,MEM,F){const L=filtered(PROJECTS,F);
  const wideOk=F.type==="All"&&!F.tag&&!F.q&&F.sort==="featured";
  return L.length?`<div class="wall">${L.map((p,i)=>card(p,wideOk&&i===0,MEM)).join("")}</div>`:`<p class="empty">Nothing matches that yet.</p>`}
// ── one project's own page ──
export function screenHTML(imgs,video,p){
  const e=video?embed(video):null,many=imgs.length>1;
  return `<div class="screen"${e?` data-embed="${esc(e.src)}"`:""}>
    ${imgs.map((s,i)=>`<div class="slide${i?"":" on"}" data-cap="${esc(s.cap||"")}"><img src="${s.src}" alt="${esc(s.cap||p.title)}"></div>`).join("")}
    ${many?`<span class="scap">${esc(imgs[0].cap||"")}</span>`:""}
    ${e?`<button class="play" type="button" aria-label="Play">${I("play","")}</button>`:""}
    ${many?`<button class="arr prev" type="button" aria-label="Previous">${I("arrow")}</button><button class="arr next" type="button" aria-label="Next">${I("arrow")}</button>
      <div class="dots">${imgs.map((_,i)=>`<button type="button" aria-label="Image ${i+1}" aria-current="${!i}"></button>`).join("")}</div>`:""}</div>`}
function roomHTML(p){const imgs=cover(p),comic=tKind(p.type)==="comic";
  return `<div class="room${comic?"":" art"}"><span class="room__cap"></span>
    <div class="spread${comic?"":" art single"}"></div>
    ${imgs.length>1||comic?`<button class="arr prev" type="button" aria-label="Previous">${I("arrow")}</button><button class="arr next" type="button" aria-label="Next">${I("arrow")}</button>`:""}
    ${imgs.length>1?`<div class="room__bar">${imgs.map((s,i)=>`<button type="button" data-page="${i}" aria-label="${esc(s.cap||"Image "+(i+1))}"><img src="${s.src}" alt=""></button>`).join("")}<b data-pos></b></div>`:""}</div>`}
function blockHTML(b,p){
  const w=b.w&&b.w!=="full"?" w-"+b.w:"";
  if(b.t==="text")return `<div class="b-text${b.sz&&b.sz!==15?" s"+b.sz:""}"${b.c?` style="color:${b.c}"`:""}>${b.html}</div>`;
  if(b.t==="gallery"){const it=b.items||[];
    if(b.mode==="slides")return `<div class="b-vid${w}">${screenHTML(it,"",p)}</div>`;
    return `<div class="b-gal${w}${tKind(p.type)==="comic"?" tall":""}" style="--cols:${b.cols||Math.min(3,it.length)}">${it.map(x=>`<figure><img src="${x.src}" alt="${esc(x.cap||"")}" data-zoom>${x.cap?`<figcaption>${esc(x.cap)}</figcaption>`:""}</figure>`).join("")}</div>`}
  if(b.t==="media"){const e=embed(b.url);return `<figure class="b-vid${w}"><div class="screen" data-embed="${esc(e.src)}"><img src="${e.thumb||p.still}" alt=""><button class="play" type="button" aria-label="Play">${I("play","")}</button></div>${b.cap?`<figcaption>${esc(b.cap)}</figcaption>`:""}</figure>`}
  if(b.t==="file"){const ext=(b.name.split(".").pop()||"").toUpperCase().slice(0,4),mb=b.size?(b.size/1e6).toFixed(1)+" MB":"";
    return `<a class="b-file" href="${esc(b.url)}" download target="_blank" rel="noopener"><span class="fi">${ext}</span><span><b>${esc(b.name)}</b><small>${[ext,mb].filter(Boolean).join(" · ")}</small></span>${I("down")}</a>`}
  return ""}
const person=(n,MEM)=>MEM[n]?`<a class="person" href="/team/${MEM[n].slug}">${av(n,MEM)}${esc(n)}</a>`:`<span>${av(n,MEM)}${esc(n)}</span>`;
function related(p,PROJECTS){const score=x=>(x.tags||[]).filter(t=>(p.tags||[]).includes(t)).length*2+(x.type===p.type?1:0)+(people(x).some(n=>people(p).includes(n))?1:0);
  return PROJECTS.filter(x=>x!==p).sort((a,b)=>score(b)-score(a)||b.year-a.year).slice(0,3)}
export function projectHTML(p,PROJECTS,MEM){
  const k=tKind(p.type),body=p.body||[],ppl=people(p),mem=ppl.filter(n=>MEM[n]),tall=k==="comic"||k==="print";
  const credits=p.credits.length?`<aside class="side"><div class="soft"><h2>Credits</h2>
      <ul class="credits">${p.credits.map(([r,n])=>`<li><span>${esc(r)}</span><div class="who">${n.split(",").map(x=>person(x.trim(),MEM)).join("")}</div></li>`).join("")}</ul></div></aside>`:"";
  const facts=`<ul class="facts">
      <li><span>${I(tIcon(p.type))}Type</span><span>${esc(p.type)}</span></li>
      <li><span>${I("cal")}Year</span><span>${p.year}</span></li>
      ${ppl.length?`<li><span>${I("people")}Made by</span><span class="crew">${(mem.length?mem:ppl).slice(0,4).map(n=>av(n,MEM)).join("")}${ppl.length>4?`<small>+${ppl.length-4}</small>`:""}</span></li>`:""}
      ${p.tools&&p.tools.length?`<li><span>${I("tool")}Made with</span><span>${esc(p.tools.join(", "))}</span></li>`:""}
    </ul>`;
  return `<article class="proj wrap c-${p.color}" data-kind="${k}" data-slug="${p.slug}">
    <a class="back" href="/projects">${I("arrow")}All projects</a>
    <div class="stage">${tall?roomHTML(p):screenHTML(cover(p),p.video,p)}</div>
    <header class="head2">
      <div>
        ${p.featured?`<p class="featline">${I("t-star")}Featured on the home page</p>`:""}
        <h1>${esc(p.title)}</h1>
        <p class="logline">${esc(p.log)}</p>
        ${p.tags&&p.tags.length?`<ul class="tagl">${p.tags.map(t=>`<li><a href="/projects?tag=${encodeURIComponent(t)}">${esc(t)}</a></li>`).join("")}</ul>`:""}
      </div>
      ${facts}
    </header>
    ${body.length||credits?`<div class="detail${body.length?"":" solo"}">
      ${body.length?`<section><h2 class="sec-h">Behind the project</h2><div class="blocks">${body.map(b=>blockHTML(b,p)).join("")}</div></section>`:""}
      ${credits}
    </div>`:""}
    ${PROJECTS.length>1?`<section class="more"><h2 class="sec-h">More like this</h2><div class="wall">${related(p,PROJECTS).map(x=>card(x,false,MEM)).join("")}</div></section>`:""}
  </article>`}

