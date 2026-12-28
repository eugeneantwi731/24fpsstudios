// The app pages are large and need the database before they are complete. The
// top of the page is sent at once, with a loading screen, and the rest follows,
// so nobody looks at a blank screen while they wait.

const loader = (label: string, logo: string) => `<div id="boot" role="status"><style>
#boot{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:#1a1a1a;color:#fff;font:800 15px/1.4 Raleway,system-ui,sans-serif;text-align:center;padding:24px}
#boot img{width:96px;height:96px;border-radius:24px;animation:bootHop 1.1s ease-in-out infinite}
#boot i{display:block;width:150px;height:5px;border-radius:3px;background:#34313a;overflow:hidden}
#boot i::after{content:"";display:block;width:45%;height:100%;border-radius:3px;background:#D92C62;animation:bootRun 1.1s ease-in-out infinite}
#boot button{font:inherit;color:#fff;background:#D92C62;border:0;border-radius:999px;padding:11px 22px}
@keyframes bootHop{50%{transform:translateY(-10px)}}@keyframes bootRun{from{transform:translateX(-110%)}to{transform:translateX(330%)}}
@media (prefers-reduced-motion:reduce){#boot img,#boot i::after{animation:none}}
</style><img src="${logo}" alt=""><span id="boot-say">${label}</span><i id="boot-bar"></i><script>
(function(){var box=document.getElementById('boot');
function stuck(say){if(!box.isConnected)return;document.getElementById('boot-say').textContent=say;document.getElementById('boot-bar').remove();
if(box.querySelector('button'))return;var b=document.createElement('button');b.type='button';b.textContent='Try again';b.onclick=function(){location.reload()};box.append(b)}
var slow=setTimeout(function(){stuck('This is taking a long time. Check your connection.')},45000);
window.__bootFail=function(){window.__bootBroke=true;stuck('That did not load.')};
document.addEventListener('DOMContentLoaded',function(){clearTimeout(slow);if(!window.__bootBroke)box.remove()})})();
</script></div>`;

/** Puts the loading screen first thing in the page's body. */
export const withLoader = (page: string, label: string, logo: string): string =>
  page.replace(/<\/head>\s*<body[^>]*>/, (open) => open + loader(label, logo));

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
