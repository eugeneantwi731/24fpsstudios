// Chat header changes asked for after the design was made. Used by both builds (admin and Crew).
export function chatHeader(page) {
  const swap = (from, to) => {
    if (!page.includes(from)) throw new Error(`Chat header: not found: ${from.slice(0, 60)}`);
    page = page.replace(from, () => to);
  };
  // The group's name opens its people, so there is no second button for it.
  swap('<button type="button" class="ch-ib" data-ch-mem aria-label="People" title="People" aria-expanded="${!!c._open}" aria-pressed="${!!c._open}"><svg class="i"><use href="#team"/></svg></button>', '');
  // Tapping the group picture opens it. Changing and removing are offered there, to whoever runs the group.
  swap(':pic(c)}<div><h2 title=', ':`<button type="button" class="ch-gpick" data-ch-gview aria-label="Open the group photo">${pic(c)}</button>`}<div><h2 title=');
  swap('root.addEventListener("change",e=>{const gp=', `root.addEventListener("click",e=>{const t=e.target,old=root.querySelector(".ch-gov");
    if(old&&(t===old||t.closest("[data-gv-x],[data-ch-gphx]"))){old.remove();return}
    if(!t.closest("[data-ch-gview]"))return;const c=cur();if(!c)return;
    const o=document.createElement("div");o.className="pv-ov ch-gov";o.setAttribute("role","dialog");o.setAttribute("aria-modal","true");o.setAttribute("aria-label","Group photo");
    o.innerHTML='<div class="pv">'+(c.photo?'<img alt="Group photo">':'<p>No photo yet.</p>')+'<div class="pv-act">'+(isMgr(c)?'<label class="btn2 ghost">'+(c.photo?"Change photo":"Add a photo")+'<input type="file" accept="image/*" data-ch-gphoto hidden></label>'+(c.photo?'<button type="button" class="btn2 ghost" data-ch-gphx>Remove</button>':""):"")+'<button type="button" class="btn2 pink" data-gv-x>Close</button></div></div>';
    if(c.photo)o.querySelector("img").src=c.photo;root.append(o)});
  root.addEventListener("change",e=>{if(e.target.closest(".ch-gov"))setTimeout(()=>root.querySelector(".ch-gov")?.remove())});
  root.addEventListener("change",e=>{const gp=`);
  swap('${canEdit?`<div class="ch-gph">', '${isMgr(c)?`<div class="ch-gph">');
  // The card closes with a plain cross.
  swap('data-ch-cardx aria-label="Close"><svg class="i"><use href="#t-x"/></svg></button>', 'data-ch-cardx aria-label="Close" title="Close" style="font-size:16px;font-weight:800;line-height:1">✕</button>');
  swap('</style>', `.ch-gpick{flex:none;padding:0;border:0;background:none;cursor:pointer;display:grid;border-radius:50%}.ch-gov .pv>p{margin:0;padding:28px;border-radius:14px;background:#fff;font-weight:700}
</style>`);
  // The jump button stays put above the writing box, outside the messages, in pink.
  swap("jb.innerHTML=`<svg class=\"i\"><use href=\"#chev\"/></svg>`;ms.append(jb);", "jb.innerHTML=`<svg class=\"i\"><use href=\"#chev\"/></svg>`;const jw=document.createElement(\"div\");jw.className=\"ch-jwrap\";jw.append(jb);ms.after(jw);");
  swap("</style>", ".ch-jwrap{flex:none;position:relative;height:0;z-index:3}.ch-jwrap .ch-jump{position:absolute;right:4px;bottom:12px;margin:0;background:var(--pink);color:#fff;box-shadow:0 10px 24px -10px rgba(217,44,98,.6)}.ch-jwrap .ch-jump:hover{background:#c02254}\n</style>");
  // Deleting a message asks in a box in the middle, not a strip under the bubble.
  swap("const dl=on(\"[data-ch-del]\");if(dl){msgMenu=null;askDel=+dl.dataset.chDel;askRep=null;draw(\"keep\");return}", "const dl=on(\"[data-ch-del]\");if(dl){msgMenu=null;askDel=askRep=null;const did=+dl.dataset.chDel;draw(\"keep\");ask(\"Delete this message for everyone?\",\"Delete\").then(yes=>{const c2=cur(),m=yes&&c2&&c2.msgs.find(x=>x.id===did);if(!m)return;m.gone=true;m.text=\"\";m.img=[];m.files=[];m.reacts={};c2.pins=(c2.pins||[]).filter(x=>x!==m.id);draw(\"keep\")});return}");
  // Share also offers people you have not written to yet.
  swap(";let pickC=L[0]?L[0].id:null;", ";LIVE().filter(p=>p.k!==ME_K&&!blocked.has(p.k)&&!L.some(c=>c.kind===\"dm\"&&other(c)===p.k)).forEach((p,i)=>L.push({id:-1-i,kind:\"dm\",members:[ME_K,p.k],msgs:[],ts:0,fresh:true}));let pickC=L[0]?L[0].id:null;");
  swap("const cv=C.find(x=>x.id===pickC);if(!cv)return;", "let cv=L.find(x=>x.id===pickC);if(!cv)return;if(cv.fresh){cv={id:now(),kind:\"dm\",members:cv.members,msgs:[],ts:now()};C.push(cv)}");
  // The Everyone group is marked so it can wear the logo, and the viewer shows the picture it has.
  swap("<span class=\"ini c-purple ch-gi\"><svg", "<span class=\"ini c-purple ch-gi${c.all?\" ch-all\":\"\"}\"><svg");
  swap("(c.photo?'<img alt=\"Group photo\">':'<p>No photo yet.</p>')", "'<img alt=\"Group photo\" style=\"width:min(320px,80vw);border-radius:14px\">'");
  swap("if(c.photo)o.querySelector(\"img\").src=c.photo;", "o.querySelector(\"img\").src=c.photo||(c.all?\"/images/everyone-\"+(/Crew/.test(document.title)?\"crew\":\"admin\")+\".svg\":\"/images/profile-avatar.svg\");");
  return page;
}
