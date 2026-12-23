import type { APIRoute } from 'astro';
import page from '../../admin-ui/admin.html?raw';
import { getAdminSupabase } from '../../lib/supabase-admin';
import { adminHref } from '../../lib/admin/routing';
import { uiData } from '../../lib/admin/ui-data';
import { purgeDeleted } from '../../lib/admin/team';

export const prerender = false;

// The screens are the designer's own file (src/admin-ui); this fills in real data and saving.
const client = `
window.API=(()=>{
  const send=async(url,fields,quiet)=>{
    const body=new FormData();
    for(const [k,v] of Object.entries(fields)) [].concat(v).forEach(x=>body.append(k,x??''));
    const res=await fetch(url,{method:'POST',body}).catch(()=>null);
    const out=res?await res.json().catch(()=>({})):{};
    if(!res||!res.ok){alert(out.error||'That did not save. Please try again.');location.reload();return false}
    if(!quiet)return true;location.reload();return true;
  };
  return {
    app:(uid,fields,reload)=>send('/api/admin/applications/'+uid,fields,reload),
    team:(uid,action,p,extra)=>{
      const f={action,...extra};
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
  ]);
  const failed = results.find((r) => r.error);
  if (failed) throw new Error(failed.error!.message);
  const [applications, submissions, members, history, me] = results.map((r) => r.data as any);
  const data = uiData({ user: { name: user.name, role: user.role, email: me?.email }, applications, submissions, members: await purgeDeleted(db, members), history });
  const json = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c');
  const script = `const DATA=${json(data)};const BASE=${json(adminHref(url.hostname, '/').replace(/\/?$/, '/'))};${client}`;
  return new Response(page.replace('/*DATA*/', () => script), {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
};
