import { externalise, keepFile, scriptTag } from '../../lib/app-files';
import keepPlace from '../../admin-ui/keep-place.js?raw';
import { readRow } from '../../lib/admin/access';
import { listActivity } from '../../lib/admin/activity';
import { listAccounts } from '../../lib/crew/accounts';
import { crewStatus, invited } from '../../lib/crew/staff';
import type { APIRoute } from 'astro';
import page from '../../admin-ui/admin.html?raw';
import screens from '../../admin-ui/pages.js?raw';
import cropper from '../../admin-ui/crop.js?raw';
import updater from '../../admin-ui/refresh.js?raw';
import notice from '../../admin-ui/notice.js?raw';
import extras from '../../admin-ui/chat-extras.js?raw';
import camera from '../../admin-ui/chat-camera.js?raw';
import overseer from '../../admin-ui/overseer.js?raw';
import calls from '../../admin-ui/calls.js?raw';
import bounce from '../../admin-ui/bounce.js?raw';
import password from '../../admin-ui/password.js?raw';
import about from '../../admin-ui/about.js?raw';
import { releaseScript } from '../../lib/version';
import empty from '../../admin-ui/empty.css?raw';
import composer from '../../admin-ui/composer.css?raw';
import direction from '../../styles/direction.css?raw';
import weakNetwork from '../../admin-ui/weak-network.js?raw';
import backCloses from '../../admin-ui/back-closes.js?raw';
import typedFormat from '../../admin-ui/typed-format.js?raw';
import chatPanel from '../../admin-ui/chat-panel.js?raw';
import emojiSearch from '../../admin-ui/emoji-search.js?raw';
import { sendIcons } from '../../lib/send-icon';
import watermark from '../../admin-ui/watermark.js?raw';
import { stickerMaker } from '../../lib/sticker-maker';
import { streamPage, withLoader } from '../../lib/stream-page';
import more from '../../admin-ui/more.js?raw';
import formatTools from '../../admin-ui/format-tools.js?raw';
import { historyView } from '../../lib/admin/history-view';
import { canManage, isAdmin } from '../../lib/admin/permissions';
import { site as siteDetails } from '../../lib/public/site';
import { getAdminSupabase } from '../../lib/supabase-admin';
import { adminAnswers } from '../../lib/public/content';
import { withJoin } from '../../lib/public/forms';
import { ADMIN_HOST, adminHref } from '../../lib/admin/routing';
import { uiData } from '../../lib/admin/ui-data';
import { ago } from '../../lib/admin/applications';
import { accessView, withDefaults } from '../../lib/admin/access';
import { CLASSROOM_KEYS, STORE_KEYS, goLive } from '../../lib/admin/store';
import { purgeDeleted } from '../../lib/admin/team';
import { feedbackFor } from '../../lib/admin/feedback';
import { adminOnline } from '../../lib/crew/chat-room';

export const prerender = false;

// The screens are the designer's own file (src/admin-ui); this fills in real data and saving.
const client = `
const LISTS={};
// Answers are saved one by one, so one arriving while the admin is open is never lost.
const KNOWN=new Map();
let FORM_LIST=[];
const answerRow=r=>({id:r.id,form:r.form,at:r.at,a:r.a,read:!!r.read,...(r.token?{token:r.token}:{})});
window.formsReady=forms=>{
  FORM_LIST=forms;
  forms.forEach(f=>{
    f.responses=DATA.answers.filter(r=>r.form===f.id);
    f.responses.forEach(r=>KNOWN.set(r.id,JSON.stringify(answerRow(r))));
    (f.sent||[]).forEach(x=>{const r=f.responses.find(r=>r.token===x.token);if(r)x.used=r.at.slice(0,10)});
  });
  // A built-in form saved earlier gets the locked questions the live page really has.
  forms.filter(f=>f.built).forEach(f=>{
    const seed=FM_SEED.find(x=>x.built===f.built);if(!seed)return;
    seed.fields.forEach((q,i)=>{if(!q.lock)return;const mine=f.fields.find(x=>x.id===q.id);
      if(mine){if(q.opts){mine.opts=[...q.opts];mine.other=q.other}return}
      const prev=seed.fields.slice(0,i).reverse().find(p=>f.fields.some(x=>x.id===p.id));
      f.fields.splice(prev?f.fields.findIndex(x=>x.id===prev.id)+1:0,0,JSON.parse(JSON.stringify(q)))});
  });
  // Until Forms is first saved, the Join switch shows what Settings had.
  const join=forms.find(f=>f.built==='join');
  if(join&&!STORED.forms){join.status=DATA.site.open?'open':'closed';join.closeOn=DATA.site.close;join.closedMsg=DATA.site.closed}
};
let answersBusy=false;
// Pictures move to R2 as WebP, 2400px at most; until storage is set up they stay in the list.
const moved=new Map();
const toWebp=src=>new Promise(done=>{const img=new Image();img.onload=()=>{const k=Math.min(1,2400/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);c.toBlob(done,'image/webp',.85)};img.onerror=()=>done(null);img.src=src});
const store=async src=>{
  const blob=await toWebp(src);if(!blob)return src;
  const body=new FormData();body.append('file',new File([blob],'image.webp',{type:'image/webp'}));
  const res=await fetch('/api/admin/upload',{method:'POST',body}).catch(()=>null);
  return res&&res.ok?(await res.json()).url:src;
};
// A picture kept somewhere else is opened by a download link, not saved, so it is fetched through here.
document.addEventListener('click',e=>{
  const a=e.target.closest&&e.target.closest('a[download][href^="http"]');if(!a)return;
  const u=new URL(a.href);if(u.origin===location.origin)return;
  if(u.hostname==='cdn.24fpsstudios.com'){e.preventDefault();location.href='/api/admin/download?u='+encodeURIComponent(a.href)}
  else if(u.pathname.includes('/storage/v1/object/public/')){e.preventDefault();u.searchParams.set('download','');location.href=u.href}
},true);
// SVGs (stickers, supporter logos) are kept as uploaded.
const moveFiles=async node=>{
  if(!node||typeof node!=='object')return;
  for(const [k,v] of Object.entries(node)){
    if(typeof v==='string'&&v.length>20000&&/^data:image\\/(jpeg|png|webp);/.test(v)){if(!moved.has(v))moved.set(v,await store(v));node[k]=moved.get(v)}
    else await moveFiles(v);
  }
};
const syncAnswers=async()=>{
  if(answersBusy)return;
  const now=new Map(FORM_LIST.flatMap(f=>f.responses||[]).map(r=>[r.id,JSON.stringify(answerRow(r))]));
  const put=[...now].filter(([id,v])=>KNOWN.get(id)!==v).map(([,v])=>JSON.parse(v));
  const remove=[...KNOWN.keys()].filter(id=>!now.has(id));
  if(!put.length&&!remove.length)return;
  answersBusy=true;
  const res=await fetch('/api/admin/answers',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({put,remove})}).catch(()=>null);
  if(res&&res.ok){remove.forEach(id=>KNOWN.delete(id));put.forEach(r=>KNOWN.set(r.id,JSON.stringify(r)))}
  else if(res&&res.status===403){alert((await res.json().catch(()=>({}))).error);KNOWN.clear();window.formsReady(FORM_LIST);fmDraw();fmBadge()}
  answersBusy=false;
};
window.STORE=(key,list)=>{
  const saved=STORED[key];
  if(saved){if(list instanceof Set){list.clear();saved.data.forEach(x=>list.add(x))}else list.splice(0,list.length,...saved.data)}
  // The prototype's examples are made up and must never be published. Its supporters are real.
  else if(key!=='supporters'&&key!=='settings'){if(list instanceof Set)list.clear();else list.splice(0)}
  LISTS[key]={list,version:saved?saved.version:0};
  return list;
};
const drawTotals=()=>{
  const box=document.getElementById('totals');if(!box)return;
  const items=k=>[...(LISTS[k]?.list??[])];
  const drafts=k=>{const n=items(k).filter(x=>x.status!=='published').length;return n?'<div class="legend"><span><em>'+n+'</em>'+(n>1?'drafts':'draft')+'</span></div>':''};
  const cats=c=>DATA.members.filter(m=>m.cat===c).length;
  const bar='<div class="bar">'+[['student','pink'],['alumni','purple'],['faculty','teal']].filter(([c])=>cats(c)).map(([c,tone])=>'<i style="flex:'+cats(c)+';background:var(--'+tone+')"></i>').join('')+'</div>';
  const live=k=>items(k).filter(x=>x.status!=='draft').length;
  const tot=(label,n,extra='')=>'<div class="tot"><span>'+label+'</span><b>'+n+'</b>'+extra+'</div>';
  box.innerHTML=tot('Members',DATA.members.length,bar+'<div class="legend"><span><em>'+cats('student')+'</em>Students</span><span><em>'+cats('alumni')+'</em>Alumni</span><span><em>'+cats('faculty')+'</em>Faculty</span></div>')
    +tot('Projects',live('projects'),drafts('projects'))+tot('Feed posts',live('feed'),drafts('feed'))+tot('Supporters',items('supporters').length);
};
addEventListener('load',drawTotals);
const drawRecent=()=>{
  const rows=[...document.querySelectorAll('.panel.log:not(.hs-grp) .row')];if(!rows.length||!DATA.history.entries.length)return;
  const [row,...rest]=rows;rest.forEach(r=>r.remove());
  const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  row.outerHTML=DATA.history.entries.slice(0,4).map(r=>'<div class="row"><div class="t"><p><span class="who">'+esc(r.p?DATA.history.people[r.p]:'You')+'</span> '+esc(r.what).replace(/\\*(.+?)\\*/g,'<em>$1</em>')+'</p></div><span class="when">'+(r.d===0?'Today':r.d===1?'Yesterday':r.d+' days ago')+'</span></div>').join('');
};
addEventListener('load',drawRecent);
// Whatever a screen changed is saved a moment later.
const snap=(l,key)=>{
  let all=[...l];
  // Profiles deleted from Team are listed from Team itself; old entries are cleared out.
  if(key==='trash')all=all.filter(e=>e.kind!=='member'&&Date.now()-Date.parse(e.on)<31*864e5);
  return JSON.stringify(all,key==='forms'?(k,v)=>k==='responses'?undefined:v:undefined);
};
let busy=false;
const sync=async()=>{
  if(busy)return;busy=true;
  let stale=false,again=false;
  for(const [key,x] of Object.entries(LISTS)){
    if(DATA.filesReady&&x.last!==undefined&&snap(x.list,key)!==x.last)await moveFiles([...x.list]);
    const now=snap(x.list,key);
    if(x.last===undefined){x.last=now;continue}
    if(now===x.last)continue;
    const res=await fetch('/api/admin/store',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"key":'+JSON.stringify(key)+',"version":'+x.version+',"data":'+now+'}'}).catch(()=>null);
    const out=res?await res.json().catch(()=>({})):{};
    if(res&&res.ok){x.version=out.version;x.last=now}
    else if(res&&res.status===409){
      // Someone else saved first: put both together and save again. Only a real clash is reported.
      const fresh=await fetch(location.pathname+'?data',{cache:'no-store'}).then(r=>r.json()).catch(()=>null);
      const theirs=fresh&&fresh.stored[key],merged=theirs&&mergeLists(JSON.parse(x.last),JSON.parse(now),theirs.data);
      if(merged){replaceItems(x.list,merged);x.version=theirs.version;x.last=JSON.stringify(theirs.data);again=true}
      else{alert(out.error);stale=true}
    }
    // Refused: what is saved is put back on screen.
    else if(res&&res.status===403){alert(out.error);x.version=-1;stale=true}
    else if(!x.warned){x.warned=true;alert(out.error||'That did not save. Keep this page open and check your connection.')}
  }
  await syncAnswers();
  busy=false;
  if(stale)await refresh();
  // The merged list goes up now, and the screens are redrawn from what was saved.
  if(again){await sync();for(const x of Object.values(LISTS))x.version=-1;await refresh()}
};
addEventListener('load',()=>{sync();setInterval(sync,1500);setInterval(watchMail,10000)});
addEventListener('beforeunload',e=>{if(Object.entries(LISTS).some(([key,x])=>x.last!==undefined&&snap(x.list,key)!==x.last)){sync();e.preventDefault()}});
window.API=(()=>{
  const send=async(url,fields,redraw)=>{
    const body=new FormData();
    for(const [k,v] of Object.entries(fields)) [].concat(v).forEach(x=>body.append(k,x??''));
    const res=await fetch(url,{method:'POST',body}).catch(()=>null);
    const out=res?await res.json().catch(()=>({})):{};
    if(!res||!res.ok){alert(out.error||'That did not save. Please try again.');await refresh();return false}
    if(redraw)await refresh();return true;
  };
  // Phone photos are large: made smaller before they are sent.
  const shrink=src=>new Promise(done=>{const img=new Image();img.onload=()=>{const k=Math.min(1,900/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);done(c.toDataURL('image/jpeg',.86))};img.onerror=()=>done('');img.src=src});
  const file=async x=>{
    const body=new FormData();body.append('file',x);
    const res=await fetch('/api/admin/upload',{method:'POST',body}).catch(()=>null);
    const out=res?await res.json().catch(()=>({})):{};
    if(!res||!res.ok){alert(out.error||'That file did not upload.');return ''}
    return out.url;
  };
  const mail=async(to,subject,body,messageId,thread)=>{
    const res=await fetch('/api/admin/email',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({to,subject,body,messageId,thread})}).catch(()=>null);
    if(!res||!res.ok){alert((res&&(await res.json().catch(()=>({}))).error)||'That did not send. Please try again.');return false}
    return true;
  };
  const feedback=async op=>{
    const res=await fetch('/api/admin/feedback',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(op)}).catch(()=>null);
    const out=res?await res.json().catch(()=>({})):{};
    if(!res||!res.ok){alert(out.error||'That did not send. Please try again.');return null}
    return out.item;
  };
  return {
    mail:(...a)=>window.sendingNote(mail(...a)),
    file,
    feedback,
    // Crew invites, resets and access.
    crew:op=>op.via==='email'?window.sendingNote(send('/api/admin/crew',op,true)):send('/api/admin/crew',op,true),
    // The screenshot is made smaller first; the report takes the number the server gave it.
    feedbackSend:async item=>{const saved=await feedback({op:'add',item:{...item,shot:item.shot?await shrink(item.shot):null}});if(saved)item.id=saved.id},
    // Requests, answers and switches: saved, then the screens show what the server kept.
    access:async op=>{
      const res=await fetch('/api/admin/access',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(op)}).catch(()=>null);
      if(!res||!res.ok)alert((res&&(await res.json().catch(()=>({}))).error)||'That did not save. Please try again.');
      await refresh();
    },
    undo:async(id,sure)=>{
      const go=async force=>{const body=new FormData();if(force)body.append('force','yes');return fetch('/api/admin/history/'+id+'/undo',{method:'POST',body}).catch(()=>null)};
      let res=await go(sure);
      let out=res?await res.json().catch(()=>({})):{};
      if(out.reason==='newer_change'){if(!await ask(out.error+' Undo anyway?','Undo'))return;res=await go(true);out=res?await res.json().catch(()=>({})):{}}
      if(!res||!res.ok)alert(out.error||'That could not be undone.');
      await refresh();
    },
    ask:async(p,subject,body)=>{
      if(!(await send('/api/admin/team/'+p.uid,{action:'ask',token:p.token})))return;
      if(body&&!(await mail(p.draft?p.draft.email:p.data.email,subject,body)))alert('Their link is open. Use Copy message to send it another way.');
      if(body){await refresh();window.saved()}
    },
    app:(uid,fields,reload)=>{const job=send('/api/admin/applications/'+uid,fields,reload);return fields.action==='email'?window.sendingNote(job):job},
    team:async(uid,action,p,extra)=>{
      const f={action,...extra};
      // Saving someone already listed changes nothing the screen does not show, so it stays put.
      const stay=uid&&action==='save';
      if(!stay){tmEditing=false;tmDirty=false;tmNew=false;tmConfirm=false;tmNote=''}
      if(p&&/^(data|blob):/.test(p.photo||''))f.photo=await shrink(p.photo);
      if(p)Object.assign(f,{name:((p.first||'')+' '+(p.last||'')).trim(),nickname:p.nick,category:p.cat,program:p.program,role:p.role,grad:p.grad||'',
        expertise:p.tags||[],bio:p.bio,email:p.email,portfolio:p.portfolio,socials:p.socials||[],removePhoto:p.photo===''?'yes':'',shown:p.shown===false?'':'on'});
      const done=await send(uid?'/api/admin/team/'+uid:'/api/admin/team',f,!stay);
      if(stay&&done){window.saved();if(DATA.forms[uid])Object.assign(DATA.forms[uid].row,{name:f.name,nickname:f.nickname,category:f.category,program:f.program,role:f.role,expertise:f.expertise,bio:f.bio,email:f.email,portfolio:f.portfolio,socials:f.socials})}
      else if(done){
        if(action==='add'){const m=MEMBERS.find(x=>tmName(x)===f.name);if(m){tmTab='all';tmSel=m.id;tmDraw()}}
        window.saved();
      }
      return done;
    },
  };
})();
// Coming back to the tab brings in what arrived meanwhile, unless something is half done.
document.addEventListener('visibilitychange',()=>{
  if(document.hidden||document.querySelector('.tm-savebar:not([hidden]),#savebar.show')||/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName))return;
  refresh();
});
sessionStorage.setItem('fps-in','1');
const hello=document.querySelector('.hello h1');
if(hello)hello.firstChild.textContent=window.greeting()+', '+DATA.me.first;
const initials=DATA.me.name.split(' ').map(w=>[...w][0]).slice(0,2).join('').toUpperCase();
document.querySelector('.me .av').textContent=initials;
document.querySelector('.me b').textContent=DATA.me.name;
document.querySelector('.me div span').textContent=DATA.me.role;
document.querySelector('.mm-head b').textContent=DATA.me.name;
document.querySelector('.mm-head span').textContent=DATA.me.email;
`;

// The page without anyone's data, and the screens' own code, made once.
let shell = '';
const codes: Record<string, string> = {};
export function adminShell(main = false) {
  shell ||= externalise(sendIcons(page).replace('</head>', () => `<style>${empty}${composer}${direction}</style><script>${weakNetwork}</script><script>${backCloses}</script><script>${typedFormat}</script><script>${notice}</script><script>${more}</script><script>${formatTools}</script><script>${extras}</script><script>${stickerMaker}</script><script>${camera}</script><script>${emojiSearch}</script><script>${chatPanel}</script><script>${calls}</script><script>${watermark}</script><script>${keepPlace}</script><script>${bounce}</script><script>${password}</script><script>${releaseScript}</script><script>${about}</script></head>`), '/api/admin/app/');
  return codes[String(main)] ??= keepFile('js', `${client}${updater}${cropper}${screens}${main ? overseer : ''}`);
}

export const GET: APIRoute = async ({ locals, url }) => {
  const user = locals.adminUser!;
  const db = getAdminSupabase((locals as any).runtime?.env);
  // The open page asks only whether new mail has arrived, so the rest is not loaded.
  if (url.searchParams.has('mail')) {
    const { data: box } = await db.from('admin_store').select('data, version').eq('key', 'messages').maybeSingle();
    const moved = box && box.version !== Number(url.searchParams.get('mail'));
    if (moved) box.data.forEach((m: any) => { if (m.at) m.when = ago(m.at); });
    return new Response(JSON.stringify(moved ? box : {}), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }
  // Gathered while the page is already on its way to the screen.
  const load = async () => {
  const results = await Promise.all([
    db.from('join_submissions').select('*').order('created_at', { ascending: false }),
    db.from('member_submissions').select('*').eq('status', 'pending').order('created_at', { ascending: true }),
    db.from('members').select('*').order('name', { ascending: true }),
    db.from('history').select('item_id, user_name, summary, created_at').eq('item_type', 'application').order('created_at', { ascending: true }),
    db.from('admin_users').select('*').eq('id', user.id).maybeSingle(),
    db.from('admin_store').select('key, data, version'),
    db.from('admin_users').select('id, name, username, email, role, last_sign_in, photo_url').order('created_at', { ascending: true }),
    db.from('history').select('*').order('created_at', { ascending: false }).limit(150),
  ]);
  const failed = results.find((r) => r.error);
  if (failed) throw new Error(failed.error!.message);
  const [applications, submissions, members, history, me, saved, accounts, changes] = results.map((r) => r.data as any);
  const data = uiData({ user: { name: user.name, role: user.role, email: me?.email }, applications, submissions, members: await purgeDeleted(db, members), history });
  const site = url.hostname === ADMIN_HOST ? 'https://24fpsstudios.com' : url.origin;
  const admin = isAdmin(user.role);
  const seen = (at: string | null) => at ? new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Never';
  const pick = (row: any, keys: string) => Object.fromEntries(keys.split(' ').map((k) => [k, row[k] ?? '']));
  const row = (key: string) => saved.find((r: any) => r.key === key)?.data;
  const access = withDefaults(row('access'));
  const staff = accounts.map((p: any) => ({ id: p.id, name: p.name || p.username, role: p.role }));
  if (access.coord.includes(user.id) && user.role === 'editor') data.me.role = 'Coordinator';
  const chatKeys = accounts.map((p: any) => `a:${p.id}`);
  const online = await adminOnline(db, chatKeys);
  // Each admin's own photo, or the one on their Team profile.
  const ends = (name: string) => { const w = name.toLowerCase().split(/\s+/).filter(Boolean); return `${w[0]} ${w.at(-1)}`; };
  const face = (p: any) => p.photo_url || data.members.find((m: any) => m.photo && (ends(`${m.first} ${m.last}`) === ends(p.name || p.username) || (p.email && m.email === p.email)))?.photo || '';
  (data as any).chat = {
    me: `a:${user.id}`,
    noReceipts: online.noReceipts,
    prefs: online.prefs[`a:${user.id}`] ?? { receipts: true, presence: true },
    people: accounts.map((p: any, i: number) => ({
      k: `a:${p.id}`, i, name: p.name || p.username, u: p.username, photo: face(p),
      role: p.role === 'admin' ? 'Admin' : access.coord.includes(p.id) ? 'Coordinator' : 'Editor',
      on: !!online.on[`a:${p.id}`]?.on, last: online.on[`a:${p.id}`]?.last ?? 0,
    })),
  };
  // Everyone sees what they reported; admins see all of it.
  const grad = row('grad') ?? {};
  data.members.forEach((m: any) => { m.grad = grad[m.uid] ?? m.grad; });
  data.pending.forEach((p: any) => { p.data.grad = grad[p.uid] ?? p.data.grad; });
  const crew = await listAccounts(db);
  data.members.forEach((m: any) => { m.crew = crewStatus(crew, m); });
  data.apps.forEach((a: any) => { a.crew = crewStatus(crew, a); });
  // Fresh links: one is only remembered once it is sent or copied.
  const hex = () => [...crypto.getRandomValues(new Uint8Array(20))].map((b) => b.toString(16).padStart(2, '0')).join('');
  (data as any).invited = (await invited(crew, [...data.members, ...data.apps].map((x: any) => x.email))).map((p) => ({ ...p, tok: hex(), crew: crewStatus(crew, { uid: p.id, email: p.email }) }));
  data.members.forEach((m: any) => { m.tok = hex(); });
  (data as any).year = (await readRow(db, 'year'))?.month ?? 8;
  const activity = user.role === 'main_admin' ? (await listActivity(db)).map((a) => {
    const who = a.kind === 'admin' ? accounts.find((p: any) => p.id === a.id) : crew.find((c) => c.id === a.id);
    const name = !who ? 'Removed person' : a.kind === 'admin' ? who.name || who.username : `${who.first} ${who.last}`.trim();
    return { ...a, name };
  }).sort((a, b) => (a.last < b.last ? 1 : -1)) : [];
  const extra = {
    activity, mainAdmin: user.role === 'main_admin',
    overseerOn: user.role === 'main_admin' && row('overseer')?.on === true,
    feedback: await feedbackFor(db, user.id, admin),
    access: accessView(access, user, staff),
    ntf: row(`ntf-${user.id}`) ?? { seen: {}, log: [] },
    prefs: access.prefs[user.id]?.mail ?? {},
    account: {
      isAdmin: admin, name: me?.name || me?.username || user.name, fullName: me?.name ?? '', username: me?.username ?? '', email: me?.email ?? '', roleLine: (me?.role_line !== 'Main admin' && me?.role_line) || (user.role === 'main_admin' ? 'Super admin' : admin ? 'Admin' : 'Editor'), photo: me?.photo_url ?? '',
      notifyWhen: me?.notify_when ?? 'now',
    },
    people: admin ? accounts.map((p: any) => ({
      id: p.id, name: p.name || p.username, username: p.username, email: p.email ?? '', role: access.coord.includes(p.id) && p.role === 'editor' ? 'coordinator' : p.role, seen: seen(p.last_sign_in), self: p.id === user.id,
      editable: p.id !== user.id && canManage(user, p), manage: p.id !== user.id && p.role !== 'main_admin' && canManage(user, p),
    })) : [],
    history: historyView(admin ? changes : [], data.me.name),
    site: withJoin(siteDetails(saved.find((r: any) => r.key === 'settings')?.data ?? null), saved.find((r: any) => r.key === 'forms')?.data ?? null),
    answers: await adminAnswers(db, saved.find((r: any) => r.key === 'form-answers')?.data ?? [], saved.find((r: any) => r.key === 'forms')?.data ?? []),
    // What each person sent, for showing it on the form they filled in.
    forms: Object.fromEntries([
      ...applications.map((a: any) => [a.id, { form: 'join', row: pick(a, 'full_name email phone status_type student_program student_year why_join heard_about skills experience portfolio consent') }]),
      ...[...submissions, ...members].map((m: any) => [m.id, { form: 'member-form', row: pick(m, 'name nickname initials category program role expertise bio email portfolio socials photo_url') }]),
    ]),
    filesReady: Boolean((locals as any).runtime?.env?.FILES),
    emailReady: Boolean((locals as any).runtime?.env?.BREVO_API_KEY || (locals as any).runtime?.env?.SMTP_PASSWORD),
    replyReady: Boolean((locals as any).runtime?.env?.REPLY_DOMAIN && (locals as any).runtime?.env?.INBOUND_SECRET),
  };
  const json = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c');
  saved.find((r: any) => r.key === 'messages')?.data.forEach((m: any) => { if (m.at) m.when = ago(m.at); });
  // Classroom is for admins and Coordinators: nobody else is sent any of it.
  const classroom = admin || access.coord.includes(user.id);
  for (const r of saved as any[]) {
    if (r.key === 'classwork') r.data = goLive(r.data);
    if (r.key === 'trash' && !classroom) r.data = r.data.filter((e: any) => e.kind !== 'classwork');
  }
  const stored = Object.fromEntries(saved.filter((r: any) => STORE_KEYS.includes(r.key) && r.key !== 'form-answers' && (classroom || !CLASSROOM_KEYS.includes(r.key))).map((r: any) => [r.key, { data: r.data, version: r.version }]));
  const script = `const DATA=${json({ ...data, ...extra, me: { ...data.me, isAdmin: admin } })};const STORED=${json(stored)};const SITE=${json(site)};const BASE=${json(adminHref(url.hostname, '/').replace(/\/?$/, '/'))};</script>${scriptTag(`/api/admin/app/${adminShell(user.role === 'main_admin')}`)}<script>`;
  return { data, extra, stored, script };
  };
  // The open screens ask for this to update themselves.
  if (url.searchParams.has('data')) {
    const { data, extra, stored } = await load();
    return new Response(JSON.stringify({ data: { ...data, ...extra }, stored }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }
  adminShell();
  const whole = withLoader(shell, 'Opening the admin', '/images/admin/apple-touch-icon.png', '/images/sticker-admin.svg');
  return streamPage(whole, '/*DATA*/', async () => (await load()).script);
};
