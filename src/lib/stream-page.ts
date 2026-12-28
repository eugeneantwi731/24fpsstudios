// The app pages need the database before they are complete. The top of the page
// is sent at once and the rest follows, so nobody looks at a blank screen while
// they wait. Opening the app shows its logo loading; refreshing shows a skeleton
// of the screen you are on.
import { RELEASE } from './version';

// Grey rows with a round picture and two lines, as the lists and chats are.
const bar = (at: number, to: number) => `linear-gradient(transparent ${at}px,#ECEAF0 ${at}px ${to}px,transparent ${to}px)`;
const rows = `background:radial-gradient(circle at 34px 34px,#ECEAF0 20px,transparent 21px) 0 0/100% 68px,${bar(20, 31)} 66px 0/42% 68px,${bar(42, 51)} 66px 0/66% 68px;background-repeat:repeat-y`;

const loader = (label: string, logo: string, sticker: string) => `<style>.sk-wait .ap-list .empty{display:none}.sk-wait .ap-list::before{content:"";display:block;height:408px;${rows};animation:skPulse 1.2s ease-in-out infinite}@keyframes skPulse{50%{opacity:.45}}</style><div id="boot" role="status"><style>
#boot{position:fixed;inset:0;z-index:2147483000;display:grid;grid-template-columns:248px minmax(0,1fr);background:#F7F6F9;font:800 15px/1.4 Raleway,system-ui,sans-serif;overflow:hidden}
#boot.min{grid-template-columns:84px minmax(0,1fr)}
#boot-say{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.sk-side{background:#1a1a1a;padding:26px 16px}.sk-side img{width:44px;height:44px;border-radius:12px;display:block;margin:0 0 28px 8px}
.sk-side i{display:block;height:14px;margin:0 8px 26px;border-radius:7px;background:#34313a}
.sk-main{padding:22px 36px;min-width:0;display:flex;flex-direction:column;gap:18px}
.sk-main i{display:block;background:#ECEAF0;border-radius:10px;animation:skPulse 1.2s ease-in-out infinite}
.sk-top{display:none}.sk-title{width:200px;height:30px}
.sk-panel{background:#fff;border-radius:18px;padding:8px;min-width:0}
.sk-rows{height:100%;min-height:476px;${rows};animation:skPulse 1.2s ease-in-out infinite}
.sk-split{flex:1;min-height:0;display:grid;grid-template-columns:340px minmax(0,1fr);gap:18px}
.sk-chat{display:flex;flex-direction:column;gap:14px;padding:18px}
.sk-chat .who{display:flex;align-items:center;gap:12px}.sk-chat .who i:first-child{width:40px;height:40px;border-radius:50%}.sk-chat .who i:last-child{width:140px;height:13px}
.sk-chat .msg{height:46px;width:58%;border-radius:18px}.sk-chat .msg.me{align-self:flex-end;width:44%}.sk-chat .msg.tall{height:92px}
.sk-chat .box{margin-top:auto;height:50px;border-radius:25px;flex:none}
.sk-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:18px}.sk-cards i{height:150px;border-radius:18px;background:linear-gradient(#ECEAF0 0 0) 20px 24px/42% 16px no-repeat,linear-gradient(#ECEAF0 0 0) 20px 62px/78% 11px no-repeat,linear-gradient(#ECEAF0 0 0) 20px 86px/62% 11px no-repeat,#fff!important}
#boot[data-kind=cards] .sk-split,#boot:not([data-kind=cards]) .sk-cards{display:none}
#boot[data-kind=list] .sk-chat{display:none}#boot[data-kind=list] .sk-split{grid-template-columns:minmax(0,1fr)}
#boot[data-kind=chat] .sk-title{display:none}
.sk-stuck{display:none;position:absolute;inset:0;background:#F7F6F9;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center;padding:24px;color:#1a1a1a}
.sk-stuck button{font:inherit;color:#fff;background:#D92C62;border:0;border-radius:999px;padding:11px 22px}
@media (max-width:700px){#boot,#boot.min{grid-template-columns:minmax(0,1fr)}.sk-side{display:none}.sk-main{padding:14px 16px}
.sk-top{display:flex;justify-content:space-between;align-items:center}.sk-top i{width:34px;height:34px}.sk-top i:nth-child(2){width:96px}
.sk-split{grid-template-columns:minmax(0,1fr)}#boot[data-kind=chat] .sk-list{display:none}.sk-chat{padding:12px}}
#boot .boot-open{display:none}
#boot[data-kind=open]{display:flex;background:#1a1a1a;color:#fff;text-align:center}
#boot[data-kind=open]>.sk-side,#boot[data-kind=open]>.sk-main{display:none}
#boot[data-kind=open] .boot-open{display:flex;flex:1;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px}
.boot-open b{position:relative;display:block;margin-bottom:30px;animation:bootHop 1.1s ease-in-out infinite}
.boot-open img{display:block;width:96px;height:96px;border-radius:24px;box-shadow:0 0 0 1px rgba(255,255,255,.16)}
.boot-open img.stk{position:absolute;left:50%;bottom:-38px;width:124px;height:auto;border-radius:0;box-shadow:none;transform:translateX(-50%) rotate(-6deg)}
.boot-open i{display:block;width:150px;height:5px;border-radius:3px;background:#34313a;overflow:hidden}
.boot-open i::after{content:"";display:block;width:45%;height:100%;border-radius:3px;background:#D92C62;animation:bootRun 1.1s ease-in-out infinite}
#boot .boot-open small{position:absolute;left:0;right:0;bottom:calc(20px + env(safe-area-inset-bottom));font-size:12.5px;font-weight:700;color:#8F8A99}
@keyframes bootHop{50%{transform:translateY(-10px)}}@keyframes bootRun{from{transform:translateX(-110%)}to{transform:translateX(330%)}}
@media (prefers-reduced-motion:reduce){#boot i,#boot i::after,.sk-rows,.boot-open b{animation:none!important}}
</style><span id="boot-say">${label}</span><div class="boot-open" aria-hidden="true"><b><img src="${logo}" alt="">${sticker ? `<img class="stk" src="${sticker}" alt="">` : ''}</b><span>${label}</span><i></i><small>Version ${RELEASE.version}</small></div><div class="sk-side" aria-hidden="true"><img src="${logo}" alt="">${'<i></i>'.repeat(7)}</div>
<div class="sk-main" aria-hidden="true"><div class="sk-top"><i></i><i></i><i></i></div><i class="sk-title"></i>
<div class="sk-split"><div class="sk-panel sk-list"><div class="sk-rows"></div></div><div class="sk-panel sk-chat"><div class="who"><i></i><i></i></div><i class="msg"></i><i class="msg me"></i><i class="msg tall"></i><i class="msg me"></i><i class="msg"></i><i class="box"></i></div></div>
<div class="sk-cards">${'<i></i>'.repeat(6)}</div></div><div class="sk-stuck"></div><script>
(function(){var box=document.getElementById('boot'),at=location.hash.slice(1).split('/')[0],was=null;
try{was=JSON.parse(sessionStorage.getItem('fps-place'))}catch(e){}
try{if(localStorage.getItem('fps-side-min')==='1')box.className='min'}catch(e){}
var chats=at==='messages'||at==='chat',nav=performance.getEntriesByType('navigation')[0];
box.dataset.kind=!nav||nav.type!=='reload'?'open':chats&&was&&was.detail?'chat':chats||/^(classroom|members|productions|applications|team|projects|feed|forms|supporters|bts|overseer)$/.test(at)?(innerWidth>700?'chat':'list'):'cards';
function stuck(say){if(!box.isConnected)return;document.getElementById('boot-say').textContent=say;var s=box.querySelector('.sk-stuck');
if(s.firstChild)return;s.style.display='flex';var t=document.createElement('span'),b=document.createElement('button');t.textContent=say;b.type='button';b.textContent='Try again';b.onclick=function(){location.reload()};s.append(t,b)}
var slow=setTimeout(function(){stuck('This is taking a long time. Check your connection.')},45000);
window.__bootFail=function(){window.__bootBroke=true;stuck('That did not load.')};
function done(){box.remove()}
addEventListener('DOMContentLoaded',function(){clearTimeout(slow);if(window.__bootBroke)return;
if(window.__bootHold){window.__bootDone=done;setTimeout(done,15000)}else done()})})();
</script></div>`;

/** Puts the loading screen first thing in the page's body. */
export const withLoader = (page: string, label: string, logo: string, sticker = ''): string =>
  page.replace(/<\/head>\s*<body[^>]*>/, (open) => open + loader(label, logo, sticker));

/** Sends everything before the marker at once, then what fills it, then the rest. */
export function streamPage(page: string, marker: string, fill: () => Promise<string>): Response {
  const at = page.indexOf(marker);
  const text = new TextEncoder();
  const body = new ReadableStream({
    async start(out) {
      out.enqueue(text.encode(page.slice(0, at)));
      try {
        const middle = await fill();
        out.enqueue(text.encode(middle + page.slice(at + marker.length)));
      } catch (err) {
        console.error('[page]', err);
        out.enqueue(text.encode('</script><script>window.__bootFail&&__bootFail()</script>'));
      }
      out.close();
    },
  });
  return new Response(body, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
