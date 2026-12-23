import type { APIRoute } from 'astro';
import page from '../../admin-ui/admin.html?raw';
import { getAdminSupabase } from '../../lib/supabase-admin';
import { ADMIN_HOST, adminHref } from '../../lib/admin/routing';
import { uiData } from '../../lib/admin/ui-data';
import { ago } from '../../lib/admin/applications';
import { purgeDeleted } from '../../lib/admin/team';

export const prerender = false;

// The screens are the designer's own file (src/admin-ui); this fills in real data and saving.
const client = `
const LISTS={};
window.STORE=(key,list)=>{
  const saved=STORED[key];
  if(saved){if(list instanceof Set){list.clear();saved.data.forEach(x=>list.add(x))}else list.splice(0,list.length,...saved.data)}
  // The prototype's examples are made up and must never be published. Its supporters are real.
  else if(key!=='supporters'){if(list instanceof Set)list.clear();else list.splice(0)}
  LISTS[key]={list,version:saved?saved.version:0};
  return list;
};
addEventListener('load',()=>{
  const box=document.getElementById('totals');if(!box)return;
  const items=k=>[...(LISTS[k]?.list??[])];
  const drafts=k=>{const n=items(k).filter(x=>x.status!=='published').length;return n?'<div class="legend"><span><em>'+n+'</em>'+(n>1?'drafts':'draft')+'</span></div>':''};
  const cats=c=>DATA.members.filter(m=>m.cat===c).length;
  const tot=(label,n,extra='')=>'<div class="tot"><span>'+label+'</span><b>'+n+'</b>'+extra+'</div>';
  box.innerHTML=tot('Members',DATA.members.length,'<div class="legend"><span><em>'+cats('student')+'</em>Students</span><span><em>'+cats('alumni')+'</em>Alumni</span><span><em>'+cats('faculty')+'</em>Faculty</span></div>')
    +tot('Projects',items('projects').length,drafts('projects'))+tot('Feed posts',items('feed').length,drafts('feed'))+tot('Supporters',items('supporters').length);
});
// Whatever a screen changed is saved a moment later.
const snap=l=>JSON.stringify([...l]);
let busy=false;
const sync=async()=>{
  if(busy)return;busy=true;
  for(const [key,x] of Object.entries(LISTS)){
    const now=snap(x.list);
    if(x.last===undefined){x.last=now;continue}
    if(now===x.last)continue;
    const res=await fetch('/api/admin/store',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"key":'+JSON.stringify(key)+',"version":'+x.version+',"data":'+now+'}'}).catch(()=>null);
    const out=res?await res.json().catch(()=>({})):{};
    if(res&&res.ok){x.version=out.version;x.last=now}
    else if(res&&res.status===409){alert(out.error);location.reload()}
    else if(!x.warned){x.warned=true;alert(out.error||'That did not save. Keep this page open and check your connection.')}
  }
  busy=false;
};
addEventListener('load',()=>{sync();setInterval(sync,1500)});
addEventListener('beforeunload',e=>{if(Object.values(LISTS).some(x=>x.last!==undefined&&snap(x.list)!==x.last)){sync();e.preventDefault()}});
window.API=(()=>{
  const send=async(url,fields,quiet)=>{
    const body=new FormData();
    for(const [k,v] of Object.entries(fields)) [].concat(v).forEach(x=>body.append(k,x??''));
    const res=await fetch(url,{method:'POST',body}).catch(()=>null);
    const out=res?await res.json().catch(()=>({})):{};
    if(!res||!res.ok){alert(out.error||'That did not save. Please try again.');location.reload();return false}
    if(!quiet)return true;location.reload();return true;
  };
  // Phone photos are large: made smaller before they are sent.
  const shrink=src=>new Promise(done=>{const img=new Image();img.onload=()=>{const k=Math.min(1,900/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);done(c.toDataURL('image/jpeg',.86))};img.onerror=()=>done('');img.src=src});
  const mail=async(to,subject,body)=>{
    const res=await fetch('/api/admin/email',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({to,subject,body})}).catch(()=>null);
    if(!res||!res.ok){alert((res&&(await res.json().catch(()=>({}))).error)||'That did not send. Please try again.');return false}
    return true;
  };
  return {
    mail,
    ask:async(p,subject,body)=>{
      if(!(await send('/api/admin/team/'+p.uid,{action:'ask',token:p.token})))return;
      if(body&&!(await mail(p.draft?p.draft.email:p.data.email,subject,body)))alert('Their link is open. Use Copy message to send it another way.');
      if(body)location.reload();
    },
    app:(uid,fields,reload)=>send('/api/admin/applications/'+uid,fields,reload),
    team:async(uid,action,p,extra)=>{
      const f={action,...extra};
      if(p&&/^(data|blob):/.test(p.photo||''))f.photo=await shrink(p.photo);
      if(p)Object.assign(f,{name:((p.first||'')+' '+(p.last||'')).trim(),nickname:p.nick,category:p.cat,program:p.program,role:p.role,
        expertise:p.tags||[],bio:p.bio,email:p.email,portfolio:p.portfolio,socials:p.socials||[],removePhoto:p.photo===''?'yes':'',shown:p.shown===false?'':'on'});
      return send(uid?'/api/admin/team/'+uid:'/api/admin/team',f,true);
    },
  };
})();
sessionStorage.setItem('fps-in','1');
const hello=document.querySelector('.hello h1');
if(hello){const h=new Date().getHours();hello.firstChild.textContent='Good '+(h<12?'morning':h<17?'afternoon':'evening')+', '+DATA.me.first;}
const initials=DATA.me.name.split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase();
document.querySelector('.me .av').textContent=initials;
document.querySelector('.me b').textContent=DATA.me.name;
document.querySelector('.me div span').textContent=DATA.me.role;
document.querySelector('.mm-head b').textContent=DATA.me.name;
document.querySelector('.mm-head span').textContent=DATA.me.email;
document.addEventListener('click',e=>{const a=e.target.closest('a[href="#settings"],a[href="#history"]');if(!a)return;e.preventDefault();e.stopPropagation();location.href=BASE+a.getAttribute('href').slice(1)},true);
`;

export const GET: APIRoute = async ({ locals, url }) => {
  const user = locals.adminUser!;
  const db = getAdminSupabase((locals as any).runtime?.env);
  const results = await Promise.all([
    db.from('join_submissions').select('*').order('created_at', { ascending: false }),
    db.from('member_submissions').select('*').eq('status', 'pending').order('created_at', { ascending: true }),
    db.from('members').select('*').order('name', { ascending: true }),
    db.from('history').select('item_id, user_name, summary, created_at').eq('item_type', 'application').order('created_at', { ascending: true }),
    db.from('admin_users').select('email').eq('id', user.id).maybeSingle(),
    db.from('admin_store').select('key, data, version'),
  ]);
  const failed = results.find((r) => r.error);
  if (failed) throw new Error(failed.error!.message);
  const [applications, submissions, members, history, me, saved] = results.map((r) => r.data as any);
  const data = uiData({ user: { name: user.name, role: user.role, email: me?.email }, applications, submissions, members: await purgeDeleted(db, members), history });
  const site = url.hostname === ADMIN_HOST ? 'https://24fpsstudios.com' : url.origin;
  const json = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c');
  saved.find((r: any) => r.key === 'messages')?.data.forEach((m: any) => { if (m.at) m.when = ago(m.at); });
  const stored = Object.fromEntries(saved.map((r: any) => [r.key, { data: r.data, version: r.version }]));
  const script = `const DATA=${json(data)};const STORED=${json(stored)};const SITE=${json(site)};const BASE=${json(adminHref(url.hostname, '/').replace(/\/?$/, '/'))};${client}`;
  return new Response(page.replace('/*DATA*/', () => script), {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
};
