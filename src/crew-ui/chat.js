// ---- Chat, saved on the server. The chat keeps its own lists; this sends what
// changed and brings in what other people did. Shared by Crew and the admin. ----
function liveChat(o){
  const {chat,C,send,upload,fileUrl,route}=o,cfg=chat.cfg,SKIP=new Set(["up","typing","fail","file"]);
  const clean=x=>JSON.parse(JSON.stringify(x,(k,v)=>k.startsWith("_")||SKIP.has(k)?undefined:v));
  const ready=c=>clean({...c,msgs:c.msgs.filter(m=>m.up==null&&!m.fail)});
  const state=()=>({convs:C.filter(c=>c.kind!=="dm"||c.msgs.length).map(ready),blocked:[...cfg.blocked],reports:clean(cfg.reports),off:[...cfg.chatOff],arch:C.filter(c=>c._arch).map(c=>c.id),unr:C.filter(c=>c._unr).map(c=>c.id),hid:C.flatMap(c=>(c._hid||[]).map(i=>c.id+":"+i)),star:[...(cfg.star||[])]});
  let saved=state(),v=-1,busy=Promise.resolve(),t=0;
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function load(d){
    if(d.typing){let ch=false;for(const c of C){const who=(d.typing.find(x=>x.conv===c.id)||{}).k;if((c.typing||undefined)!==who){who?c.typing=who:delete c.typing;ch=true}}d.typingChanged=ch}
    if(d.got)cfg.got=d.got;
    if(!d.convs){if(d.typingChanged)redraw();return}
    v=d.v;
    cfg.dels=d.dels||[];cfg.star=new Set(d.star||[]);
    const next=d.convs.map(s=>{const c=C.find(x=>x.id===s.id),arch=d.arch.includes(s.id)?(c&&c._arch)||Date.now():undefined;
      s._unr=(d.unr||[]).includes(s.id);
      s._hid=(d.hid||[]).filter(x=>x.startsWith(s.id+":")).map(x=>+x.split(":")[1]);
      if(!c)return Object.assign(s,arch?{_arch:arch}:{});
      const waiting=c.msgs.filter(m=>(m.up!=null||m.fail)&&!s.msgs.some(x=>x.id===m.id));
      for(const k of Object.keys(c))if(!k.startsWith("_")&&k!=="typing"&&!(k in s))delete c[k];
      Object.assign(c,s,{msgs:s.msgs.concat(waiting),_arch:arch,_hid:s._hid});return c});
    // A chat just opened with someone, with nothing said yet, stays.
    for(const c of C)if(c.kind==="dm"&&!c.msgs.some(m=>m.up==null&&!m.fail)&&!next.includes(c))next.push(c);
    C.splice(0,C.length,...next);
    cfg.blocked.clear();d.blocked.forEach(k=>cfg.blocked.add(k));
    cfg.chatOff.clear();d.off.forEach(k=>cfg.chatOff.add(k));
    cfg.reports.splice(0,cfg.reports.length,...d.reports);
    const before=saved;saved=state();
    if(!same(before,saved)||d.typingChanged)redraw();
  }
  function redraw(){
    if(document.activeElement&&document.activeElement.closest&&document.activeElement.closest("#ch-root input,#ch-root textarea"))return chat.badge();
    const ed=document.activeElement&&document.activeElement.matches("[data-ch-ed]")?document.activeElement.dataset.chEd:null;
    chat.draw("keep");chat.badge();
    if(ed){const el=cfg.root.querySelector(`[data-ch-ed="${ed}"]`);if(el){el.focus({preventScroll:true});const r=document.createRange();r.selectNodeContents(el);r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r)}}
    if(o.changed)o.changed();
  }
  const run=job=>{busy=busy.then(job).catch(x=>console.error("[chat]",x))};
  async function call(op){const d=await send(op);if(d.error){alert(d.error);const fresh=await send({act:"all"});saved=state();if(!fresh.error){C.splice(0,C.length);load(fresh);redraw()}return}load(d)}
  function push(){clearTimeout(t);t=setTimeout(()=>run(async()=>{const now=state();if(same(now,saved))return;
    const op={act:"save",base:saved.convs,next:now.convs};
    for(const k of ["blocked","arch","unr","hid","star"])if(!same(now[k],saved[k]))op[k]=now[k];
    if(!same(now.reports,saved.reports))op.reports=now.reports;
    if(!same(now.off,saved.off))op.off=now.off;
    saved=now;await call(op)}),250)}
  const poll=()=>run(async()=>{if(!same(state(),saved))return push();await call({act:"poll",v})});
  for(const ev of ["click","change","keyup"])document.addEventListener(ev,push);
  cfg.refresh=poll;
  let n=0;setInterval(()=>{n++;if(document.hidden)return;if(location.hash.startsWith(route)||n%6===0)poll()},4000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)poll()});
  let typed=0;cfg.root.addEventListener("input",e=>{const ed=e.target.closest("[data-ch-ed]");if(!ed||Date.now()-typed<3000)return;typed=Date.now();send({act:"typing",conv:+ed.dataset.chEd.slice(1)})});
  // Photos and files go up for real, then the message is sent.
  o.hook(async m=>{
    const items=(m.img||[]).map(i=>({i,key:"src"})).concat((m.files||[]).map(f=>({i:f,key:"url"})));
    const total=items.reduce((s,x)=>s+((x.i.file&&x.i.file.size)||0),0)||1;let done=0;m.up=0;
    const bar=()=>{const el=cfg.root.querySelector("#chm-"+m.id+" .ch-up span");if(el)el.style.width=m.up+"%"};
    try{for(const x of items){const file=x.i.file||await (await fetch(x.i.src)).blob();
        const u=await upload(file,x.i.n,(a)=>{m.up=Math.min(99,Math.round((done+a)/total*100));bar()});done+=file.size;x.i[x.key]=fileUrl(u.key);delete x.i.file}
      delete m.up;redraw();push()}
    catch(x){delete m.up;m.fail=true;redraw();alert(x.message)}
  });
  run(async()=>{await call({act:"all"});redraw()});
  return {push,poll};
}
