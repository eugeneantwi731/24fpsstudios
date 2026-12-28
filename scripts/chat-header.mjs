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
  swap("if(c.photo)o.querySelector(\"img\").src=c.photo;", "o.querySelector(\"img\").src=c.photo||(c.all?\"/images/everyone-\"+(/Crew/.test(document.title)?\"crew\":\"admin\")+\".svg\":\"\");");
  // Muting a group sits behind the three dots, leaving room for bigger call buttons.
  const bell = "${c.kind===\"group\"?`<button type=\"button\" class=\"ch-ib\" data-ch-mute aria-label=\"${muted(c)?\"Unmute\":\"Mute\"}\" title=\"${muted(c)?\"Unmute\":\"Mute\"}\" aria-pressed=\"${muted(c)}\"><svg class=\"i\"><use href=\"#${muted(c)?\"bell-off\":\"bell\"}\"/></svg></button>`";
  const at = page.indexOf(bell), end = page.indexOf(':""}', at);
  if (at < 0 || end < 0) throw new Error('Chat header: the bell was not found');
  page = page.slice(0, at) + page.slice(end + 4);
  swap("<button type=\"button\" role=\"menuitem\" data-ch-find><svg class=\"i\"><use href=\"#search\"/></svg>Search this chat</button>", "<button type=\"button\" role=\"menuitem\" data-ch-find><svg class=\"i\"><use href=\"#search\"/></svg>Search this chat</button>\n            ${c.kind===\"group\"?`<button type=\"button\" role=\"menuitem\" data-ch-mute><svg class=\"i\"><use href=\"#${muted(c)?\"bell\":\"bell-off\"}\"/></svg>${muted(c)?\"Unmute notifications\":\"Mute notifications\"}</button>`:\"\"}");
  swap("if(on(\"[data-ch-mute]\")){c.muted", "if(on(\"[data-ch-mute]\")){moreOpen=false;c.muted");
  // How long to mute a group for.
  swap("const muted=c=>(c.muted||[]).includes(ME_K);", "const muted=c=>(c.muted||[]).includes(ME_K)&&!(c.mutedTill&&c.mutedTill[ME_K]<=Date.now());\n  const muteEnds=c=>{const t=c.mutedTill&&c.mutedTill[ME_K];return t?` (until ${new Date(t).toLocaleString(\"en-GB\",{weekday:\"short\",hour:\"numeric\",minute:\"2-digit\",hour12:true})})`:\"\"};");
  swap("${c.kind===\"group\"?`<button type=\"button\" role=\"menuitem\" data-ch-mute><svg class=\"i\"><use href=\"#${muted(c)?\"bell\":\"bell-off\"}\"/></svg>${muted(c)?\"Unmute notifications\":\"Mute notifications\"}</button>`:\"\"}", "${c.kind!==\"group\"?\"\":muted(c)?`<button type=\"button\" role=\"menuitem\" data-ch-mute=\"off\"><svg class=\"i\"><use href=\"#bell\"/></svg>Unmute notifications${muteEnds(c)}</button>`:`<button type=\"button\" role=\"menuitem\" data-ch-mute=\"8h\"><svg class=\"i\"><use href=\"#bell-off\"/></svg>Mute for 8 hours</button><button type=\"button\" role=\"menuitem\" data-ch-mute=\"1w\"><svg class=\"i\"><use href=\"#bell-off\"/></svg>Mute for 1 week</button><button type=\"button\" role=\"menuitem\" data-ch-mute=\"on\"><svg class=\"i\"><use href=\"#bell-off\"/></svg>Mute until I unmute</button>`}");
  swap("if(on(\"[data-ch-mute]\")){moreOpen=false;c.muted=c.muted||[];const i=c.muted.indexOf(ME_K);i<0?c.muted.push(ME_K):c.muted.splice(i,1);toast=i<0?\"Muted. You will not get notifications from this group.\":\"\";draw(\"keep\");return}", "const mu=on(\"[data-ch-mute]\");if(mu){moreOpen=false;const how=mu.dataset.chMute,hrs={\"8h\":8,\"1w\":168}[how];c.muted=(c.muted||[]).filter(x=>x!==ME_K);c.mutedTill={...c.mutedTill};delete c.mutedTill[ME_K];if(how!==\"off\"){c.muted.push(ME_K);if(hrs)c.mutedTill[ME_K]=Date.now()+hrs*36e5}toast=how===\"off\"?\"\":\"Muted\"+(how===\"8h\"?\" for 8 hours\":how===\"1w\"?\" for 1 week\":\"\")+\". You will not get notifications from this group.\";draw(\"keep\");return}");
  swap("<button type=\"button\" role=\"menuitem\" data-ch-mute=\"8h\"><svg class=\"i\"><use href=\"#bell-off\"/></svg>Mute for 8 hours</button><button type=\"button\" role=\"menuitem\" data-ch-mute=\"1w\"><svg class=\"i\"><use href=\"#bell-off\"/></svg>Mute for 1 week</button><button type=\"button\" role=\"menuitem\" data-ch-mute=\"on\"><svg class=\"i\"><use href=\"#bell-off\"/></svg>Mute until I unmute</button>", "<button type=\"button\" role=\"menuitem\" data-ch-mute=\"ask\"><svg class=\"i\"><use href=\"#bell-off\"/></svg>Mute notifications</button>");
  swap("${askBlock===\"immune\"&&isDm?", "${askBlock===\"mute\"?`<div class=\"ch-mutepop\"><div role=\"dialog\" aria-modal=\"true\" aria-label=\"Mute notifications\"><h3>Mute notifications</h3><button type=\"button\" data-ch-mute=\"8h\">8 hours</button><button type=\"button\" data-ch-mute=\"1w\">1 week</button><button type=\"button\" data-ch-mute=\"on\">Until I unmute</button><button type=\"button\" class=\"x\" data-ch-mute=\"cancel\">Cancel</button></div></div>`:\"\"}\n      ${askBlock===\"immune\"&&isDm?");
  swap("const how=mu.dataset.chMute,", "const how=mu.dataset.chMute;askBlock=how===\"ask\"?\"mute\":false;if(how===\"ask\"||how===\"cancel\"){draw(\"keep\");return}const ");
  swap(".ch-hact{display:flex;", ".ch-mutepop{position:fixed;inset:0;z-index:200;display:grid;place-items:center;padding:24px;background:rgba(26,26,26,.45)}.ch-mutepop>div{display:grid;gap:8px;width:min(320px,100%);padding:20px;border-radius:22px;background:#fff;box-shadow:0 20px 50px rgba(0,0,0,.2)}.ch-mutepop h3{margin:0 0 6px;font-size:18px;font-weight:800;text-align:center}.ch-mutepop button{min-height:46px;border:0;border-radius:99px;background:#FFF1F5;color:#A8173F;font:inherit;font-size:14.5px;font-weight:800;cursor:pointer}.ch-mutepop button:hover{background:#FFE3EC}.ch-mutepop button.x{background:none;color:#5F5B68}.ch-hact{display:flex;");
  swap("<button type=\"button\" class=\"btn2 pink\" data-ch-send=\"${k}\">${e?\"Save\":\"Send\"}</button>", "<button type=\"button\" class=\"btn2 pink\" data-ch-send=\"${k}\" aria-label=\"${e?\"Save\":\"Send\"}\" title=\"${e?\"Save\":\"Send\"}\">${e?\"Save\":`<svg viewBox=\"0 0 24 24\" width=\"20\" height=\"20\" aria-hidden=\"true\" style=\"display:block\"><path fill=\"currentColor\" d=\"M3.4 20.4 21.8 12 3.4 3.6 3.4 10.1 15 12 3.4 13.9z\"/></svg>`}</button>");
  return page;
}
