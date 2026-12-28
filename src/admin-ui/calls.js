// Voice and video calls for Crew chat and Admin chat, the way WhatsApp and Google Meet do them:
// one-to-one and group calls, meeting links, screen sharing, raised hands and reactions.
// Each browser sends its sound and picture straight to the others (WebRTC); the server only
// rings, says who is in the call and passes the messages browsers need to find each other.
(function () {
  // A meeting link is noted before the page's own routing can change the address, or sign-in reloads it.
  var note = function () {
    var m = /#call=([\w-]{8,64})/.exec(location.hash);
    if (!m) return false;
    try { sessionStorage.setItem('call-link', m[1]); history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    return true;
  };
  note();

  document.addEventListener('DOMContentLoaded', function () {
    var chat = typeof CHAT !== 'undefined' ? CHAT : typeof TCHAT !== 'undefined' ? TCHAT : null;
    if (!chat || !chat.cfg || !window.RTCPeerConnection || !navigator.mediaDevices) return;
    var cfg = chat.cfg, root = cfg.root, ME = cfg.me;
    var admin = typeof DATA !== 'undefined' && DATA.chat && DATA.chat.me;
    if (!admin && !(typeof DATA !== 'undefined' ? DATA : typeof CREW !== 'undefined' ? CREW : {}).signedIn) return;
    var API_URL = admin ? '/api/admin/call' : '/api/crew/call';
    // One name for this screen, so a call answered here is not also live on their other devices.
    var DEV = Math.random().toString(36).slice(2) + Date.now().toString(36);
    var canShare = !!navigator.mediaDevices.getDisplayMedia;

    // Outline icons as Google Meet draws them (Material, Apache 2.0); the hand and camera switch are Lucide (ISC).
    var ICON = {
      phone: 'M6.54 5c.06.89.21 1.76.45 2.59l-1.2 1.2c-.41-1.2-.67-2.47-.76-3.79h1.51m9.86 12.02c.85.24 1.72.39 2.6.45v1.49c-1.32-.09-2.59-.35-3.8-.75l1.2-1.19M7.5 3H4c-.55 0-1 .45-1 1 0 9.39 7.61 17 17 17 .55 0 1-.45 1-1v-3.49c0-.55-.45-1-1-1-1.24 0-2.45-.2-3.57-.57-.1-.04-.21-.05-.31-.05-.26 0-.51.1-.71.29l-2.2 2.2c-2.83-1.45-5.15-3.76-6.59-6.59l2.2-2.2c.28-.28.36-.67.25-1.02C8.700 6.450 8.500 5.250 8.500 4c0-.55-.45-1-1-1z',
      video: 'M15 8v8H5V8h10m1-2H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4V7c0-.55-.45-1-1-1z',
      camoff: 'M9.56 8l-2-2-4.15-4.14L2 3.27 4.73 6H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.21 0 .39-.08.55-.18L19.73 21l1.41-1.41-8.86-8.86L9.56 8zM5 16V8h1.73l8 8H5zm10-8v2.61l6 6V6.5l-4 4V7c0-.55-.45-1-1-1h-5.61l2 2H15z',
      mic: 'M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm-1-9c0-.55.45-1 1-1s1 .45 1 1v6c0 .55-.45 1-1 1s-1-.45-1-1V5zm6 6c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z',
      micoff: 'M10.8 4.9c0-.66.54-1.2 1.2-1.2s1.2.54 1.2 1.2l-.01 3.91L15 10.6V5c0-1.66-1.34-3-3-3-1.54 0-2.79 1.16-2.96 2.65l1.76 1.76V4.9zM19 11h-1.7c0 .58-.1 1.13-.27 1.64l1.27 1.27c.44-.88.7-1.87.7-2.91zM4.41 2.86L3 4.27l6 6V11c0 1.66 1.34 3 3 3 .23 0 .44-.03.65-.08l1.66 1.66c-.71.33-1.5.52-2.31.52-2.76 0-5.3-2.1-5.3-5.1H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c.91-.13 1.77-.45 2.55-.9l4.2 4.2 1.41-1.41L4.41 2.86z',
      end: 'M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08c-.18-.17-.29-.42-.29-.7 0-.28.11-.53.29-.71C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28-.79-.74-1.69-1.36-2.67-1.85-.33-.16-.56-.5-.56-.9v-3.1C15.15 9.25 13.6 9 12 9z',
      down: 'M16.59 8.59L12 13.17 7.41 8.59 6 10l6 6 6-6z',
      more: 'M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
      smile: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm3.5-9c.83 0 1.5-.67 1.5-1.5S16.33 8 15.5 8 14 8.67 14 9.5s.67 1.5 1.5 1.5zm-7 0c.83 0 1.5-.67 1.5-1.5S9.33 8 8.5 8 7 8.67 7 9.5 7.67 11 8.5 11zm3.5 6.5c2.33 0 4.31-1.46 5.11-3.5H6.89c.8 2.04 2.78 3.5 5.11 3.5z',
      screen: 'M21 3H3c-1.11 0-2 .89-2 2v14c0 1.11.89 2 2 2h18c1.11 0 2-.89 2-2V5c0-1.11-.89-2-2-2zm0 16.02H3V4.98h18v14.04zM10 12H8l4-4 4 4h-2v4h-4v-4z',
      info: 'M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z',
      people: 'M9 13.75c-2.34 0-7 1.17-7 3.5V19h14v-1.75c0-2.33-4.66-3.5-7-3.5zM4.34 17c.84-.58 2.87-1.25 4.66-1.25s3.82.67 4.66 1.25H4.34zM9 12c1.93 0 3.5-1.57 3.5-3.5S10.93 5 9 5 5.5 6.57 5.5 8.5 7.07 12 9 12zm0-5c.83 0 1.5.67 1.5 1.5S9.83 10 9 10s-1.5-.67-1.5-1.5S8.17 7 9 7zm7.04 6.81c1.16.84 1.96 1.96 1.96 3.44V19h4v-1.75c0-2.02-3.5-3.17-5.96-3.44zM15 12c1.93 0 3.5-1.57 3.5-3.5S16.93 5 15 5c-.54 0-1.04.13-1.5.35.63.89 1 1.98 1 3.15s-.37 2.26-1 3.15c.46.22.96.35 1.5.35z',
      chat: 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12zM7 6h10v2H7zm0 3h10v2H7zm0 3h7v2H7z',
      add: 'M15 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0-6c1.1 0 2 .9 2 2s-.9 2-2 2-2-.9-2-2 .9-2 2-2zm0 8c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4zm-6 4c.22-.72 3.31-2 6-2 2.7 0 5.8 1.29 6 2H9zm-3-3v-3h3v-2H6V7H4v3H1v2h3v3z',
      link: 'M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z'
    };
    var LINE = {
      hand: 'M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15',
      flip: 'M11 19H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5M13 5h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-5M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M18 22l-3-3 3-3M6 2l3 3-3 3'
    };
    var svg = function (n) {
      return '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" ' +
        (LINE[n] ? 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + LINE[n] : 'fill="currentColor"><path d="' + ICON[n]) + '"/></svg>';
    };
    var el = function (tag, cls, html) { var n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
    var esc = function (s) { var d = document.createElement('i'); d.textContent = s == null ? '' : s; return d.innerHTML; };

    var style = document.createElement('style');
    style.textContent =
      '.ch-hact .ch-call{width:44px;height:44px}.ch-hact .ch-call svg{width:26px;height:26px}' +
      '.call-live{display:flex;align-items:center;gap:10px;margin-top:10px;padding:8px 8px 8px 14px;border-radius:14px;background:#FFF1F5;color:#A8173F;font-size:13.5px;font-weight:800}.call-live span{flex:1;min-width:0}.call-live button{border:0;border-radius:99px;padding:8px 18px;background:var(--pink,#E9295D);color:#fff;font:800 13px inherit;font-family:inherit;cursor:pointer}' +
      '.call-meet{display:inline-grid;place-items:center;width:40px;height:40px;border-radius:50%;border:0;background:rgba(127,127,127,.14);color:inherit;cursor:pointer;margin-left:auto;margin-right:8px}' +
      '.call{position:fixed;inset:0;z-index:2147483000;background:#1A1A1A;color:#e3e3e3;font-family:inherit;overflow:hidden}' +
      '.call [hidden]{display:none!important}.call button{font-family:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}.call button:focus-visible{outline:2px solid #3FD3D5;outline-offset:2px}' +
      '.call-stage{position:absolute;inset:0}' +
      '.tile{position:absolute;overflow:hidden;background:#2e2d31;display:grid;place-items:center}' +
      '.tile video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.tile.sharing video{object-fit:contain;background:#000}.tile.mirror video{transform:scaleX(-1)}.tile.nocam video{opacity:0}' +
      // the big round initial or photo when a camera is off
      '.tile.tile-rest{border:0;color:#e3e3e3;font:700 16px inherit;font-family:inherit}.lay-spot .tile-rest{font-size:13px}' +
      '.tile-pic{display:none}.tile.nocam .tile-pic{display:grid}.tile-pic>*{display:grid;place-items:center;position:relative;overflow:hidden;width:104px!important;height:104px!important;border-radius:50%;font-size:40px!important;font-weight:600}.tile-pic img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.tile-pic .ch-dot{display:none}' +
      '.tile-name{position:absolute;left:12px;bottom:10px;max-width:calc(100% - 24px);font-size:13px;font-weight:700;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,.8);white-space:nowrap}.tile-name b{display:block;overflow:hidden;text-overflow:ellipsis}' +
      '.tile-mute,.tile-talk{position:absolute;right:10px;top:10px;width:28px;height:28px;border-radius:50%;display:grid;place-items:center}.tile-mute{background:rgba(32,33,36,.7);color:#fff}.tile-mute svg{width:17px;height:17px}' +
      '.tile-talk{display:none;background:#3FD3D5;grid-auto-flow:column;gap:2px;align-content:center;justify-content:center}.tile-talk i{width:3px;height:8px;border-radius:2px;background:#1A1A1A;animation:call-talk .6s ease-in-out infinite alternate}.tile-talk i:nth-child(2){height:14px;animation-delay:.2s}@keyframes call-talk{to{transform:scaleY(.45)}}' +
      '.tile.talking .tile-talk{display:grid}.tile.talking::after{content:"";position:absolute;inset:0;border:3px solid #3FD3D5;border-radius:inherit;pointer-events:none}' +
      '.tile-hand{position:absolute;left:10px;top:10px;display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:#FEC843;color:#1A1A1A}.tile-hand svg{width:20px;height:20px}' +
      '.tile-note{position:absolute;left:0;right:0;top:12%;text-align:center;font-size:12.5px;font-weight:700}' +
      // one other person: they fill the screen and you float
      '.lay-solo .tile.me,.lay-duo .tile.big{inset:0;width:100%;height:100%}.lay-solo .tile-name,.lay-duo .tile.big .tile-name,.lay-duo .tile.float .tile-name,.lay-solo .tile-mute{display:none}' +
      '.lay-duo .tile.float{right:12px;bottom:118px;width:min(28vw,112px);aspect-ratio:3/4;border-radius:14px;z-index:2;box-shadow:0 4px 18px rgba(0,0,0,.45);touch-action:none;cursor:grab}.lay-duo .tile.float .tile-pic>*{width:48px!important;height:48px!important;font-size:19px!important}.lay-duo .tile.float .tile-mute{width:22px;height:22px;right:6px;top:6px}.lay-duo.lonely .tile.me{display:none}.lay-solo .tile.me.nocam,.lay-duo.lonely .tile.big{background:#1A1A1A}' +
      // several people: a grid
      '.lay-grid{display:grid;gap:8px;padding:72px 8px 112px;box-sizing:border-box;grid-auto-rows:1fr}.lay-grid .tile{position:relative;border-radius:14px;min-height:0;cursor:pointer}' +
      '.lay-spot{display:flex;flex-wrap:wrap;align-content:flex-end;justify-content:center;gap:8px;padding:72px 8px 112px;box-sizing:border-box}.lay-spot .tile{position:relative;width:110px;height:92px;border-radius:12px;cursor:pointer}.lay-spot .tile.spot{position:absolute;left:8px;right:8px;top:72px;bottom:212px;width:auto;height:auto;border-radius:14px}.lay-spot .tile:not(.spot) .tile-pic>*{width:40px!important;height:40px!important;font-size:16px!important}' +
      // phone: name and time at the top, a tray of round buttons at the bottom
      '.call-top{position:absolute;left:0;right:0;top:0;z-index:4;display:flex;align-items:flex-start;gap:6px;padding:max(12px,env(safe-area-inset-top)) 8px 26px;background:linear-gradient(rgba(0,0,0,.6),transparent);transition:opacity .25s}' +
      '.call-title{flex:1;text-align:center;display:grid;gap:2px;min-width:0;padding-top:3px}.call-title b{font-size:16px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.call-title span{font-size:13px;font-weight:500;color:#c4c7c5;font-variant-numeric:tabular-nums}' +
      '.call-round{flex:none;width:42px;height:42px;border-radius:50%;border:0;background:none;color:#fff;display:grid;place-items:center;padding:0}.call-round:hover{background:rgba(255,255,255,.12)}.call-gap{flex:none;width:42px}' +
      '.call-bar{position:absolute;left:0;right:0;bottom:0;z-index:4;display:flex;justify-content:center;align-items:center;gap:14px;padding:18px 12px max(18px,env(safe-area-inset-bottom));background:#252428;border-radius:26px 26px 0 0;transition:transform .25s}' +
      '.call-bar::before{content:"";position:absolute;top:7px;left:50%;width:36px;height:4px;margin-left:-18px;border-radius:2px;background:#5f6368}' +
      '.call-bar button{display:grid;justify-items:center;gap:6px;color:#e3e3e3;background:none;border:0;padding:0;font-size:12px;font-weight:600}' +
      '.call-bar i{display:grid;place-items:center;width:54px;height:54px;border-radius:27px;background:#35343a;transition:border-radius .15s,background .15s}.call-bar button:hover i{background:#45444b}' +
      '.call:not(.lobby) .call-bar span{display:none}' +
      // Meet's states: a squarer pink button for off, a blue one for on
      '.call-bar button.off i{background:#FFCCD9;color:#A8173F;border-radius:16px}.call-bar button.lit i{background:#C4F2F2;color:#087073;border-radius:16px}' +
      '.call-bar .red i{background:#E9295D;color:#fff}.call-bar .red svg{width:28px;height:28px}.call-bar i svg{width:26px;height:26px}.call-bar .green i{background:#3FD3D5;color:#1A1A1A}' +
      '.call.quiet .call-top{opacity:0;pointer-events:none}.call.quiet .call-bar{transform:translateY(100%);pointer-events:none}.call.quiet .lay-duo .tile.float{bottom:16px}' +
      // laptop: Meet's toolbar, with the meeting on the left and people and chat on the right
      '.call.wide .call-stage{bottom:80px}.call.wide .lay-grid{padding:16px;gap:12px}.call.wide .lay-spot{padding:16px;justify-content:flex-end;flex-direction:column;align-items:flex-end;flex-wrap:nowrap}.call.wide .lay-spot .tile{width:208px;height:auto;aspect-ratio:16/10;flex:0 1 auto}.call.wide .lay-spot .tile.spot{left:16px;top:16px;bottom:16px;right:240px;width:auto;aspect-ratio:auto}' +
      '.call.wide .lay-duo .tile.big,.call.wide .lay-solo .tile.me{inset:16px;width:auto;height:auto;border-radius:14px}.call.wide .lay-duo .tile.float{right:30px;bottom:30px;width:220px;aspect-ratio:16/10}' +
      '.call.wide .call-top{top:auto;bottom:0;right:auto;height:80px;width:240px;align-items:center;padding:0 0 0 22px;background:none}.call.wide .call-top .call-round,.call.wide .call-top .call-gap{display:none}.call.wide .call-title{text-align:left;padding:0}' +
      '.call.wide .call-bar{height:80px;box-sizing:border-box;padding:0;gap:10px;background:none;border-radius:0}.call.wide .call-bar::before{display:none}.call.wide .call-bar i{width:48px;height:48px;border-radius:24px}.call.wide .call-bar button.off i,.call.wide .call-bar button.lit i{border-radius:14px}.call.wide .call-bar .red i{width:72px}' +
      '.call-side{display:none}.call.wide .call-side{display:flex;gap:4px;position:absolute;right:16px;top:19px}.call-side .call-round{position:relative}.call-side .call-round em{position:absolute;right:0;top:0;min-width:16px;height:16px;border-radius:8px;background:#5f6368;font:700 10px/16px inherit;font-style:normal;text-align:center;padding:0 3px}' +
      '.call.wide.quiet .call-top,.call.wide.quiet .call-bar{opacity:1;transform:none;pointer-events:auto}' +
      // phone: WhatsApp's two rows of labelled buttons
      '.call:not(.lobby):not(.wide):not(.mini) .call-bar{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px 8px;left:8px;right:8px;bottom:max(8px,env(safe-area-inset-bottom));max-width:430px;margin:0 auto;padding:22px 12px 14px;border-radius:30px;background:rgba(37,36,40,.96)}' +
      '.call:not(.lobby):not(.wide):not(.mini) .call-bar span{display:block;color:#c4c7c5;font-weight:500;white-space:nowrap}.call:not(.lobby):not(.wide):not(.mini) .call-bar i{width:58px;height:58px;border-radius:50%;background:#0f0f10}.call:not(.lobby):not(.wide):not(.mini) .call-bar button.off i,.call:not(.lobby):not(.wide):not(.mini) .call-bar button.lit i{background:#fff;color:#111}.call:not(.lobby):not(.wide):not(.mini) .call-bar .red i{background:#E9295D}' +
      '.call:not(.wide) .lay-duo .tile.float{bottom:232px}.call:not(.wide) .lay-grid{padding-bottom:228px}.call:not(.wide) .lay-spot{padding-bottom:228px}.call:not(.wide) .lay-spot .tile.spot{bottom:328px}.call:not(.wide).quiet .call-bar{transform:translateY(120%)}.call:not(.wide).quiet .lay-duo .tile.float{bottom:16px}.call:not(.wide).quiet .lay-grid{padding-bottom:8px}' +
      // Beside a shared screen the small tiles share one row on a phone, and one column on a laptop.
      '.call:not(.wide) .lay-spot{flex-wrap:nowrap;align-items:flex-end}.call:not(.wide) .lay-spot .tile:not(.spot){flex:1 1 0;width:auto;min-width:0}.call.wide .lay-spot .tile:not(.spot){min-height:0}' +
      // On the small tiles the circle sits above the name, never under it.
      '.lay-spot .tile:not(.spot) .tile-pic{padding-bottom:20px}.lay-spot .tile:not(.spot) .tile-pic>*{width:34px!important;height:34px!important;font-size:14px!important}.lay-spot .tile:not(.spot) .tile-name{left:8px;right:8px;bottom:7px;max-width:none;font-size:11.5px;text-align:center}.lay-spot .tile:not(.spot) .tile-name span{display:none}' +
      // somebody is calling
      '.call.lobby.ringing{justify-content:flex-start;gap:0;display:flex;flex-direction:column;align-items:center;padding:max(48px,env(safe-area-inset-top)) 20px max(34px,env(safe-area-inset-bottom));box-sizing:border-box;overflow:hidden;background:#1A1A1A}.ring-bg{position:absolute;inset:-60px;background-size:cover;background-position:center;filter:blur(48px) brightness(.45)}.call.ringing>:not(.ring-bg){position:relative}' +
      '.ring-face>*{display:grid;place-items:center;position:relative;overflow:hidden;width:112px!important;height:112px!important;border-radius:50%;font-size:40px!important;font-weight:600}.ring-face img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.ring-face .ch-dot{display:none}.ringing h2{margin:18px 0 6px;font-size:28px;font-weight:700;color:#fff;text-align:center}.ringing>p{margin:0;font-size:15px;font-weight:500;color:#c4c7c5}' +
      '.ring-who{width:min(360px,100%);margin-top:18px;overflow:auto;min-height:0}.ring-who div{display:flex;align-items:center;gap:14px;padding:9px 6px;font-size:15px;font-weight:600}.ring-who .ini{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;position:relative;overflow:hidden;font-size:13px;flex:none}.ring-who img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.ring-who b{flex:1;min-width:0;font-weight:600}.ring-who u{width:9px;height:9px;border-radius:50%;background:#3FD3D5}' +
      '.ring-foot{margin-top:auto;width:min(340px,100%);display:grid;gap:26px}.ring-msg{justify-self:center;display:grid;justify-items:center;gap:6px;border:0;background:none;color:#e3e3e3;font-size:12.5px;font-weight:600}.ring-acts{display:flex;justify-content:space-between;padding:0 18px}.ring-acts button{display:grid;justify-items:center;gap:10px;border:0;background:none;color:#fff;font-size:13px;font-weight:600}.ring-acts i{display:grid;place-items:center;width:70px;height:70px;border-radius:50%}.ring-acts svg{width:30px;height:30px}.ring-acts .red i{background:#E9295D}.ring-acts .green i{background:#3FD3D5;color:#1A1A1A}' +
      // calling out: the face pulses until they answer, and the way out sits where a thumb is
      '.call.waiting .ring-kind{font-size:13px;font-weight:700;color:#c4c7c5;margin-bottom:34px}.call.waiting .ring-face{border-radius:50%;animation:call-pulse 1.8s ease-out infinite}.call.waiting .ring-face>*{width:132px!important;height:132px!important;font-size:46px!important}.call.waiting h2{margin-top:30px}.call.waiting .ring-foot{display:flex;justify-content:center}.call.waiting .ring-cancel{min-width:180px;height:48px;padding:0 32px;border:1.5px solid rgba(255,255,255,.35);border-radius:999px;background:rgba(255,255,255,.08);color:#fff;font:800 15px Raleway,sans-serif;cursor:pointer}.call.waiting .ring-cancel:hover{background:rgba(255,255,255,.18)}@keyframes call-pulse{from{box-shadow:0 0 0 0 rgba(233,41,93,.55)}to{box-shadow:0 0 0 30px rgba(233,41,93,0)}}@media (prefers-reduced-motion:reduce){.call.waiting .ring-face{animation:none}}' +
      // the Calls list
      '.calls-panel{position:fixed;inset:0;z-index:2147482000;background:rgba(0,0,0,.45);display:flex;justify-content:flex-end}.calls-box{width:min(420px,100%);height:100%;overflow:auto;background:#fff;color:#111;font-family:inherit;padding:max(14px,env(safe-area-inset-top)) 8px 20px;box-sizing:border-box}.calls-box header{display:flex;align-items:center;justify-content:space-between;padding:4px 12px 10px}.calls-box h2{margin:0;font-size:22px;font-weight:800}.calls-box button{font-family:inherit;cursor:pointer;border:0;background:none;color:inherit}' +
      // Calls list: a round close button, New meeting as a card, and a proper empty state.
      '.calls-box header{padding:6px 8px 14px 12px}.calls-box h2{font-size:26px}.calls-box header button{display:grid;place-items:center;width:40px;height:40px;border-radius:50%;background:#F4F2F6;font-size:16px;font-weight:800;line-height:1}' +
      '.calls-box .calls-new{margin-bottom:6px;padding:14px;border-radius:18px;background:#FFF1F5}.calls-box .calls-new:hover{background:#FFE3EC}.calls-new .t b{color:#1A1A1A}.calls-h{text-align:left;margin:16px 12px 4px;font-size:13px;font-weight:800;color:#667781}' +
      '.calls-box.calls-inline{width:auto;height:auto;overflow:visible;padding:0;background:none}.calls-none{display:grid;justify-items:center;gap:6px;padding:56px 24px;text-align:center}.calls-none i{display:grid;place-items:center;width:72px;height:72px;margin-bottom:8px;border-radius:50%;background:#FFF1F5;color:var(--pink,#E9295D)}.calls-none svg{width:32px;height:32px}.calls-none b{font-size:17px;font-weight:800}.calls-none span{font-size:13.5px;font-weight:600;color:#667781;max-width:240px}' +
      '.meet-pick{position:fixed;inset:0;z-index:2000;display:grid;place-items:center;padding:16px;background:rgba(26,26,26,.55)}.meet-pick>div{display:flex;flex-direction:column;gap:12px;width:min(400px,100%);max-height:min(600px,100%);padding:20px;border-radius:20px;background:#fff;color:#1A1A1A}.meet-pick h3{margin:0;font-size:18px}.meet-pick input{height:42px;flex:none;padding:0 16px;border:0;border-radius:999px;box-shadow:0 0 0 1px #DDD9E3;font:600 14px Raleway,sans-serif;outline:0}.meet-list{display:flex;flex-direction:column;gap:2px;overflow-y:auto;min-height:120px}.meet-list button{display:flex;align-items:center;gap:12px;flex:none;padding:8px 10px;border:0;border-radius:12px;background:none;font:800 14px Raleway,sans-serif;text-align:left;cursor:pointer;color:inherit}.meet-list button[aria-pressed="true"]{background:#FFF1F5}.meet-list .ini{width:36px;height:36px;flex:none;border-radius:50%;display:grid;place-items:center;overflow:hidden}.meet-list .ini img{width:100%;height:100%;object-fit:cover}.meet-list span:not(.ini){flex:1;min-width:0}.meet-list i{position:relative;width:22px;height:22px;flex:none;border-radius:50%;box-shadow:inset 0 0 0 2px #C9C5D1}.meet-list [aria-pressed="true"] i{background:#E9295D;box-shadow:none}.meet-list [aria-pressed="true"] i::after{content:"";position:absolute;left:8px;top:4px;width:5px;height:10px;border:solid #fff;border-width:0 2.5px 2.5px 0;transform:rotate(45deg)}.meet-acts{display:flex;justify-content:flex-end;gap:8px}.meet-acts button{height:42px;padding:0 20px;border:0;border-radius:999px;font:800 14px Raleway,sans-serif;cursor:pointer}.meet-no{background:#F1EFF4;color:#1A1A1A}.meet-go{background:#E9295D;color:#fff}.calls-row[data-meet-again],.calls-row[data-log],.calls-row[data-join]{cursor:pointer}.calls-row{box-sizing:border-box;display:flex;align-items:center;gap:14px;width:100%;padding:10px 12px;border-radius:14px;text-align:left}.calls-row.on{background:#FFF1F5}.calls-row .ini{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;position:relative;overflow:hidden;font-size:14px;font-weight:800;flex:none}.calls-row .ini img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.calls-row .ch-dot{display:none}.calls-row .t{flex:1;min-width:0;display:grid;gap:2px}.calls-row .t b{font-size:15px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.calls-row .t small{font-size:12.5px;font-weight:600;color:#667781}.calls-row .t small.missed{color:#C41E4A}.calls-row.on .t b,.calls-row.on .t small{color:#A8173F}.calls-go{display:grid;place-items:center;width:40px;height:40px;border-radius:50%;color:var(--pink,#E9295D)!important;flex:none}.calls-row.on .calls-go{background:var(--pink,#E9295D)!important;color:#fff!important}' +
      // menus and panels
      '.call-sheet{position:absolute;left:0;right:0;bottom:0;margin:0 auto;z-index:6;max-width:440px;max-height:70%;overflow:auto;padding:10px 10px max(14px,env(safe-area-inset-bottom));border-radius:24px 24px 0 0;background:#2b2a2f;box-shadow:0 -10px 40px rgba(0,0,0,.5)}.call.wide .call-sheet{bottom:88px;border-radius:18px}.call.wide .call-sheet.side{left:auto;right:16px;top:16px;bottom:88px;max-height:none;width:340px;margin:0}' +
      '.call-sheet>button,.call-who-row{display:flex;align-items:center;gap:16px;width:100%;padding:12px;border:0;border-radius:12px;background:none;color:#e3e3e3;font-size:14.5px;font-weight:600;text-align:left}.call-sheet>button:hover,button.call-who-row:hover{background:rgba(255,255,255,.08)}' +
      '.call-sheet h3{margin:8px 12px 6px;font-size:13px;font-weight:700;color:#c4c7c5}.call-sheet p{margin:6px 12px 10px;font-size:14px;font-weight:600;overflow-wrap:anywhere}' +
      '.call-emo{display:flex;justify-content:space-around;padding:6px 0}.call-emo button{border:0;background:none;width:46px;height:46px;border-radius:50%;font-size:24px}.call-emo button:hover{background:rgba(255,255,255,.1)}' +
      '.call-sheet,.call-sheet *{box-sizing:border-box}.call-sheet{overflow-x:hidden}' +
      '.call-sheet input{width:100%;box-sizing:border-box;margin:4px 0 6px;padding:12px 14px;border:0;border-radius:12px;background:#252428;color:#fff;font:600 15px inherit;font-family:inherit}.call-who-row .ini{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;position:relative;overflow:hidden;font-size:13px;flex:none}.call-who-row img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}' +
      '.call-fly{position:absolute;bottom:110px;z-index:5;display:grid;justify-items:center;font-size:40px;animation:call-fly 3s ease-out forwards;pointer-events:none}.call-fly small{font-size:11px;font-weight:700;padding:2px 8px;border-radius:99px;background:rgba(0,0,0,.6)}@keyframes call-fly{to{transform:translateY(-55vh);opacity:0}}@media (prefers-reduced-motion:reduce){.call-fly{animation-timing-function:steps(1)}.tile-talk i{animation:none}}' +
      '.call-toast{position:absolute;left:50%;transform:translateX(-50%);top:80px;z-index:5;width:max-content;max-width:88%;padding:10px 16px;border-radius:12px;background:#2b2a2f;font-size:13px;font-weight:600;text-align:center}' +
      // before joining, and ringing
      '.call.lobby{display:flex;flex-direction:column;align-items:center;justify-content:center;justify-content:safe center;gap:14px;padding:max(16px,env(safe-area-inset-top)) 20px max(16px,env(safe-area-inset-bottom));box-sizing:border-box;overflow:auto}.lobby>*{flex:none}' +
      // The camera preview gives up height first, so the buttons under it are always in reach.
      '.lobby .tile{position:relative;width:min(560px,100%);height:min(420px,52vh);flex:0 1 auto;min-height:110px;border-radius:16px}.lobby .tile .tile-pic>*{width:72px!important;height:72px!important;font-size:28px!important}.lobby .call-bar{position:static;background:none;padding:0;gap:28px}.lobby .call-bar::before{display:none}.lobby h2{margin:0;font-size:24px;font-weight:700;text-align:center;color:#fff}.lobby p{margin:0;font-size:14px;font-weight:500;color:#c4c7c5;text-align:center}' +
      '.lobby .meet-set{display:flex;flex-direction:column;gap:10px;width:min(360px,100%)}.meet-set input{height:44px;padding:0 18px;border:0;border-radius:999px;background:#2b2a2e;color:#fff;font:600 14px Raleway,sans-serif;text-align:center;outline:0}.meet-set input:focus{box-shadow:0 0 0 2px #3FD3D5}.meet-add{display:flex;align-items:center;justify-content:center;gap:8px;height:44px;padding:0 18px;border:1px solid #4a484f;border-radius:999px;background:none;color:#fff;font:800 14px Raleway,sans-serif;cursor:pointer}.meet-add svg{width:18px;height:18px}' +
      '.call-go{border:0;border-radius:99px;padding:13px 32px;background:#E9295D;color:#fff;font-size:15px;font-weight:700}.call-text{border:0;background:none;color:#3FD3D5;font-size:14px;font-weight:700;padding:8px}' +
      // shrunk, to carry on chatting
      '.call.mini{inset:auto 12px max(12px,env(safe-area-inset-bottom)) auto;display:flex;align-items:center;gap:12px;padding:8px 10px 8px 18px;border-radius:99px;box-shadow:0 8px 30px rgba(0,0,0,.35);cursor:pointer}' +
      '.call.mini .call-stage{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden}.call.mini .call-top{position:static;background:none;padding:0;opacity:1;pointer-events:auto;width:auto;height:auto}.call.mini .call-bar{position:static;background:none;padding:0;height:auto;transform:none;pointer-events:auto;gap:8px}.call.mini .call-bar::before,.call.mini .call-round,.call.mini .call-gap,.call.mini .call-side,.call.mini .call-bar button:not(.keep),.call.mini .call-sheet,.call.mini .call-fly,.call.mini .call-toast{display:none}.call.mini .call-title{text-align:left;padding:0}.call.mini .call-title b{font-size:14px;max-width:150px}.call.mini .call-title span{font-size:12px}.call.mini .call-bar i{width:42px;height:42px}' +
      // Minimised, it is a bar above the chat header: microphone, who the call is with, then end.
      '.call.mini{inset:calc(var(--tb,62px) + 8px) 10px auto 10px;height:62px;padding:0 10px;gap:12px;z-index:95}' +
      '.call.mini .call-bar{display:contents}.call.mini .call-bar button[data-act="mute"]{order:-1}.call.mini .call-bar button.keep{flex:none}.call.mini .call-top{flex:1;min-width:0}.call.mini .call-title{min-width:0;width:100%}.call.mini .call-title b,.call.mini .call-title span{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      'body.call-docked #ch-root .ch-wrap.show-detail .ap-detail{padding-top:80px}';
    document.head.appendChild(style);

    // The minimised bar sits at the top of the open chat, wherever that is; with no chat open, under the top bar.
    var dock = function () {
      var bar = document.querySelector('.call.mini'), panel = bar && root.querySelector('.ch-wrap.show-detail .ap-detail');
      var r = panel && panel.getBoundingClientRect(), open = !!(r && r.width);
      document.body.classList.toggle('call-docked', open);
      if (!bar) return;
      bar.style.left = open ? r.left + 8 + 'px' : ''; bar.style.right = open ? 'auto' : '';
      bar.style.width = open ? r.width - 16 + 'px' : '';
      var tb = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tb')) || 62;
      // While typing the chat covers the top bar, so the call moves up with it.
      var floor = document.documentElement.classList.contains('ch-kbd') ? 6 : tb + 6;
      bar.style.top = open ? Math.max(floor, r.top + 8) + 'px' : '';
    };
    setInterval(dock, 250);
    addEventListener('scroll', dock, true);

    var signedOut = false;
    var post = function (op) {
      op.dev = DEV;
      return fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(op) })
        .then(function (r) { if (r.status === 401) signedOut = true; return r.json().catch(function () { return { offline: true }; }); })
        .catch(function () { return { offline: true }; });
    };
    var person = function (k, name) { return cfg.people.find(function (p) { return p.k === k; }) || { k: k, name: name || 'Someone', pic: '<span class="ini c-purple">' + esc((name || '?')[0]) + '</span>' }; };
    var convOf = function (id) { return cfg.convs.find(function (c) { return c.id === id; }); };

    // ── the call on this screen ──
    var now = null, live = [];
    var callName = function (info) {
      if (info.dm) return person(info.by === ME ? otherIn(info.conv) : info.by).name;
      var conv = info.conv && convOf(info.conv);
      return (conv && conv.name) || info.title || 'Meeting';
    };
    var otherIn = function (id) { var c = convOf(id); return c && c.members.find(function (k) { return k !== ME; }); };

    function ringer(incoming) {
      var ctx = null, timer = 0;
      var beep = function () {
        try {
          ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
          ctx.resume();
          (incoming ? [0, 0.35] : [0]).forEach(function (at) {
            var o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
            o.frequency.value = incoming ? 620 : 440;
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(incoming ? 0.16 : 0.05, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + (incoming ? 0.25 : 0.9));
            o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 1);
          });
          if (incoming && navigator.vibrate) navigator.vibrate([300, 150, 300]);
        } catch (e) { /* A browser may stay silent until the page has been touched. */ }
      };
      beep(); timer = setInterval(beep, incoming ? 1800 : 3000);
      return function () { clearInterval(timer); if (ctx) ctx.close(); if (navigator.vibrate) navigator.vibrate(0); };
    }

    var btn = function (act, icon, label, cls, pressed) {
      return '<button type="button" data-act="' + act + '" aria-label="' + label + '" title="' + label + '"' + (cls ? ' class="' + cls + '"' : '') + (pressed == null ? '' : ' aria-pressed="' + pressed + '"') + '><i>' + svg(icon) + '</i><span>' + label + '</span></button>';
    };
    var round = function (act, icon, label) { return '<button type="button" class="call-round" data-act="' + act + '" aria-label="' + label + '" title="' + label + '">' + svg(icon) + '</button>'; };

    // The microphone and camera start off, and afterwards stay the way this person last left them.
    var choices = function () { try { return JSON.parse(localStorage.getItem('call-choices')) || {}; } catch (e) { return {}; } };
    function remember(name, on) {
      var all = choices(); all[name] = on;
      try { localStorage.setItem('call-choices', JSON.stringify(all)); } catch (e) {}
    }

    function newCall(info) {
      var left = choices();
      var c = now = { info: info, video: !!info.video, mic: !!left.mic, camOn: !!info.video && !!left.cam, hand: false, after: 0, seen: 0, peers: {}, facing: 'user' };
      c.box = el('div', 'call'); c.box.setAttribute('role', 'dialog'); c.box.setAttribute('aria-label', 'Call');
      c.box.addEventListener('click', clicked);
      document.body.appendChild(c.box);
      return c;
    }

    function media(video) {
      var audio = { echoCancellation: true, noiseSuppression: true };
      var cam = { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } };
      return navigator.mediaDevices.getUserMedia({ audio: audio, video: video ? cam : false }).catch(function (e) {
        // No camera, or it was refused: the call still works with sound.
        if (!video) throw e;
        return navigator.mediaDevices.getUserMedia({ audio: audio });
      });
    }

    /** Takes the microphone (and camera) and then carries on. */
    function withMedia(c, then) {
      return media(c.camOn).then(function (s) {
        if (now !== c) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
        c.audio = s.getAudioTracks()[0]; c.cam = s.getVideoTracks()[0] || null;
        c.camOn = !!c.cam; if (c.audio) c.audio.enabled = c.mic;
        navigator.mediaDevices.enumerateDevices().then(function (list) {
          c.cameras = list.filter(function (d) { return d.kind === 'videoinput'; }).length;
          if (now === c && c.joined) bar();
        }).catch(function () {});
        then();
      }, function () {
        if (c.info.id) post({ do: 'end', id: c.info.id });
        stop(); alert('Allow the microphone and camera for this site to make a call, then try again.');
      });
    }

    function stop(message) {
      var c = now;
      if (!c) return;
      now = null;
      if (c.ring) c.ring();
      clearInterval(c.clock); clearInterval(c.levels); clearTimeout(c.hide);
      Object.keys(c.peers).forEach(function (k) { drop(c, k); });
      clearInterval(c.paint);
      if (c.up) c.up.close();
      if (c.down) c.down.close();
      if (c.black) c.black.stop();
      [c.audio, c.cam, c.screen].forEach(function (t) { if (t) t.stop(); });
      if (c.lock) c.lock.release().catch(function () {});
      if (!message) { c.box.remove(); return; }
      waiting(c, message);
      setTimeout(function () { c.box.remove(); }, 1800);
    }

    function leave() {
      if (!now) return;
      if (now.info.id) post({ do: 'end', id: now.info.id }).then(refresh);
      stop();
    }

    // A call that ends writes its line in the chat: fetch it now, not at the chat's next look.
    function refresh() { if (cfg.refresh) cfg.refresh(); }

    // ── ringing in, as on WhatsApp ──
    function incoming(info) {
      var c = newCall(info), from = person(info.by), kind = info.video ? 'video call' : 'voice call';
      c.incoming = true;
      c.box.className = 'call lobby ringing';
      var photo = /<img[^>]+src="([^"]+)"/.exec(from.pic || '');
      c.box.innerHTML = '<div class="ring-bg"></div><div class="ring-face">' + (from.pic || '') + '</div><h2></h2><p role="status"></p><div class="ring-who"></div>' +
        '<div class="ring-foot">' + (info.conv ? '<button type="button" class="ring-msg" data-act="message">' + svg('chat') + 'Message</button>' : '') +
        '<div class="ring-acts">' + btn('decline', 'end', info.dm ? 'Decline' : 'Ignore', 'red') + btn('accept', info.video ? 'video' : 'phone', info.dm ? 'Accept' : 'Join', 'green') + '</div></div>';
      if (photo) c.box.querySelector('.ring-bg').style.backgroundImage = 'url("' + photo[1].replace(/&amp;/g, '&') + '")';
      c.box.querySelector('h2').textContent = info.dm ? from.name : callName(info);
      c.box.querySelector('p').textContent = info.dm ? '24FPS ' + kind : from.name + ' · group ' + kind;
      c.ring = ringer(true);
      // A group shows who is already there.
      if (!info.dm) post({ do: 'peek', id: info.id }).then(function (res) {
        if (now !== c || !res.ok || !c.incoming) return;
        c.box.querySelector('.ring-who').innerHTML = res.names.map(function (n) {
          var p = cfg.people.find(function (x) { return x.name === n; }) || person('', n);
          return '<div>' + (p.pic || '') + '<b>' + esc(n) + '</b><u aria-label="In the call"></u></div>';
        }).join('');
      });
    }

    // ── before joining, as on Meet ──
    function lobby(info, names) {
      var c = newCall(info);
      c.box.className = 'call lobby';
      c.box.innerHTML = '<div class="tile me nocam mirror"><video autoplay playsinline muted></video><div class="tile-pic">' + (person(ME).pic || '') + '</div></div>' +
        '<h2></h2><p role="status"></p><div class="call-bar"></div><button type="button" class="call-go" data-act="go">' + (info.id ? 'Join now' : 'Start call') + '</button><button type="button" class="call-text" data-act="cancel">Cancel</button>';
      c.box.querySelector('h2').textContent = callName(info);
      c.box.querySelector('p').textContent = !info.id ? (info.conv ? 'Everyone in this chat can join.' : 'Start, then share the link.') : names && names.length ? names.join(', ') + (names.length > 1 ? ' are in the call' : ' is in the call') : 'Nobody else is here yet';
      c.lobby = true;
      withMedia(c, function () { preview(c); });
    }
    function preview(c) {
      var t = c.box.querySelector('.tile');
      t.querySelector('video').srcObject = c.cam ? new MediaStream([c.cam]) : null;
      t.classList.toggle('nocam', !c.camOn);
      c.box.querySelector('.call-bar').innerHTML = btn('mute', c.mic ? 'mic' : 'micoff', c.mic ? 'Mute' : 'Unmute', c.mic ? '' : 'off', !c.mic) + btn('camera', c.camOn ? 'video' : 'camoff', c.camOn ? 'Camera off' : 'Camera on', c.camOn ? '' : 'off', !c.camOn);
    }

    // ── the call itself ──
    function enter(c, ice, sfu) {
      c.joined = true; c.lobby = false; c.incoming = false; c.ice = ice; c.sfu = !!sfu;
      c.box.className = 'call';
      c.box.innerHTML = '<div class="call-stage"></div>' +
        '<div class="call-top">' + round('shrink', 'down', 'Back to the chat') + '<span class="call-gap"></span><div class="call-title"><b></b><span role="status"></span></div><span class="call-flip call-gap"></span>' + round('people', 'add', 'Add people') + '</div>' +
        '<div class="call-bar"></div>';
      c.box.classList.toggle('wide', innerWidth >= 900);
      c.box.querySelector('.call-title b').textContent = callName(c.info);
      c.self = tile(c, ME, 'You');
      c.self.classList.add('me');
      showSelf(c); bar(); arrange(); status();
      c.clock = setInterval(status, 1000);
      c.levels = setInterval(function () { speaking(c); }, 700);
      c.box.addEventListener('pointermove', stir); c.box.addEventListener('pointerdown', stir);
      stir();
      if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { if (now === c) c.lock = l; else l.release(); }).catch(function () {});
      tellState(c);
      if (!c.mic) toast('Your mic is off. Tap Mute to talk.');
      if (c.sfu) publish(c);
      soon(300);
    }

    function join(c) {
      post({ do: 'join', id: c.info.id }).then(function (res) {
        if (now !== c) { post({ do: 'end', id: c.info.id }); return; }
        if (!res.ok) { stop(res.error || 'No connection. Try again.'); return; }
        enter(c, res.ice, res.sfu);
      });
    }

    function begin(c) {
      var tries = 0;
      var go = function () {
        post({ do: 'start', conv: c.info.conv, video: c.video, to: c.info.to, title: c.info.title }).then(function (res) {
          if (now !== c) { if (res.id && !res.join) post({ do: 'end', id: res.id }); return; }
          if (!res.ok) {
            // A chat opened a moment ago may not have reached the server yet.
            if (/message first/.test(res.error || '') && tries++ < 3) { setTimeout(go, 1200); return; }
            stop(res.error || 'No connection. Try again.'); return;
          }
          c.info.id = res.id;
          if (res.join) { join(c); return; }
          enter(c, res.ice, res.sfu);
          if (c.info.dm) c.ring = ringer(false);
          // A meeting nobody was rung for needs its link straight away.
          if (c.info.to && !c.info.to.length) details(c);
        });
      };
      go();
    }

    /** A call from the buttons at the top of a chat. One-to-one rings at once; a group looks first. */
    function ring(conv, video) {
      if (now) return;
      var info = { conv: conv.id, video: video, dm: conv.kind === 'dm', by: ME, title: conv.name };
      var going = live.find(function (l) { return l.conv === conv.id; });
      if (going) return open(going.id, true);
      start(info);
    }

    /** The screen before a call begins: who it is, what is happening, and one way out. */
    function waiting(c, words, cancel) {
      var info = c.info, other = info.dm ? person(otherIn(info.conv) || info.by) : null, name = callName(info);
      var face = other ? other.pic || '' : '<span class="ini c-purple">' + esc((name || '?')[0]) + '</span>';
      c.box.className = 'call lobby ringing waiting';
      c.box.innerHTML = '<div class="ring-bg"></div><small class="ring-kind">24FPS ' + (info.video ? 'video call' : 'voice call') + '</small><div class="ring-face">' + face + '</div><h2></h2><p role="status"></p>' +
        (cancel ? '<div class="ring-foot"><button type="button" class="ring-cancel" data-act="cancel">Cancel</button></div>' : '');
      var photo = /<img[^>]+src="([^"]+)"/.exec(face);
      if (photo) c.box.querySelector('.ring-bg').style.backgroundImage = 'url("' + photo[1].replace(/&amp;/g, '&') + '")';
      c.box.querySelector('h2').textContent = name;
      c.box.querySelector('p').textContent = words;
    }

    function start(info) {
      var c = newCall(info);
      waiting(c, 'Calling…', true);
      withMedia(c, function () { begin(c); });
    }

    /** A "Join" button joins at once. A link shows who is there first, so nobody is put on air by opening one. */
    function open(id, straight) {
      if (now) { toast('Leave this call first.'); return; }
      post({ do: 'peek', id: id }).then(function (res) {
        if (now) return;
        if (!res.ok) { alert(res.error || 'No connection. Try again.'); return; }
        var info = { id: id, conv: res.conv, video: res.video, dm: res.dm, by: res.by, title: res.title };
        if (!straight) return lobby(info, res.names);
        var c = newCall(info);
        waiting(c, 'Joining…', true);
        withMedia(c, function () { join(c); });
      });
    }

    // ── tiles ──
    function tile(c, k, name) {
      var p = person(k, name), t = el('div', 'tile nocam');
      t.dataset.k = k;
      t.innerHTML = '<video autoplay playsinline' + (k === ME ? ' muted' : '') + '></video><div class="tile-pic">' + (p.pic || '') + '</div><div class="tile-name"><b></b></div><div class="tile-mute" hidden>' + svg('micoff') + '</div><div class="tile-talk" aria-hidden="true"><i></i><i></i><i></i></div><div class="tile-hand" hidden>' + svg('hand') + '</div><div class="tile-note" hidden></div>';
      var full = k === ME ? 'You' : p.name, cut = full.indexOf(' ');
      t.querySelector('.tile-name b').innerHTML = cut < 0 ? esc(full) : esc(full.slice(0, cut)) + '<span>' + esc(full.slice(cut)) + '</span>';
      c.box.querySelector('.call-stage').appendChild(t);
      return t;
    }
    function dress_tile(t, s) {
      t.classList.toggle('nocam', !s.cam && !s.screen);
      t.classList.toggle('sharing', !!s.screen);
      t.querySelector('.tile-hand').hidden = !s.hand;
      t.querySelector('.tile-mute').hidden = !!s.mic;
    }
    function showSelf(c) {
      var t = c.self, v = t.querySelector('video'), track = c.screen || (c.camOn ? c.cam : null);
      v.srcObject = track ? new MediaStream([track]) : null;
      t.classList.toggle('mirror', !c.screen && c.facing === 'user');
      dress_tile(t, { mic: c.mic, cam: c.camOn, screen: !!c.screen, hand: c.hand });
    }

    /** One other person fills the screen; several make a grid; a shared screen or a tapped tile takes the middle. */
    function arrange() {
      var c = now;
      if (!c || !c.joined) return;
      var stage = c.box.querySelector('.call-stage'), everyone = Object.keys(c.peers), others = choose(c);
      var sharer = others.find(function (k) { return c.peers[k].state.screen; });
      everyone.forEach(function (k) { c.peers[k].tile.hidden = !c.peers[k].shown; });
      var rest = everyone.length - others.length, extra = stage.querySelector('.tile-rest');
      if (extra && !rest) { extra.remove(); extra = null; }
      if (rest && !extra) {
        extra = el('button', 'tile tile-rest'); extra.type = 'button'; extra.dataset.act = 'people';
        stage.appendChild(extra);
      }
      if (extra) { extra.textContent = '+' + rest + ' others'; stage.appendChild(extra); }
      var spot = c.pinned && c.peers[c.pinned] ? c.pinned : sharer;
      // While a one-to-one voice call rings, the face on screen is the person being called.
      var face = !others.length && c.info.dm && !c.camOn ? (c.info.by === ME ? otherIn(c.info.conv) : c.info.by) : ME;
      if (c.face !== face) { c.face = face; c.self.querySelector('.tile-pic').innerHTML = person(face).pic || ''; }
      var lay = !others.length ? 'solo' : others.length === 1 ? 'duo' : spot ? 'spot' : 'grid';
      stage.className = 'call-stage lay-' + lay;
      var all = [c.self].concat(others.map(function (k) { return c.peers[k].tile; }));
      all.forEach(function (t) { t.classList.remove('big', 'float', 'spot'); if (lay !== 'duo') t.removeAttribute('style'); });
      stage.style.gridTemplateColumns = '';
      if (lay === 'duo') {
        var them = c.peers[others[0]].tile, big = c.swapped ? c.self : them, small = big === them ? c.self : them;
        big.removeAttribute('style'); big.classList.add('big'); small.classList.add('float');
        stage.classList.toggle('lonely', !c.camOn && !c.screen && !c.swapped);
      }
      if (lay === 'grid') {
        var wide = innerWidth > innerHeight, n = all.length + (rest ? 1 : 0);
        stage.style.gridTemplateColumns = 'repeat(' + (wide ? Math.ceil(Math.sqrt(n)) : n > 2 ? 2 : 1) + ',minmax(0,1fr))';
      }
      if (lay === 'spot') c.peers[spot].tile.classList.add('spot');
      sync(c);
    }
    addEventListener('resize', function () { bar(); arrange(); });

    function status() {
      var c = now;
      if (!c || !c.joined) return;
      var others = Object.keys(c.peers), up = c.sfu
        ? (c.up && c.up.connectionState === 'connected' ? others : [])
        : others.filter(function (k) { return c.peers[k].pc.connectionState === 'connected'; });
      if (up.length && !c.since) c.since = Date.now();
      var s = c.since ? Math.round((Date.now() - c.since) / 1000) : 0;
      var time = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      var text = !others.length ? (c.since ? 'Waiting for others…' : c.ringing && c.ringing.length ? 'Ringing…' : c.info.dm ? 'Ringing…' : 'Waiting for others to join…')
        : !up.length ? 'Connecting…' : c.info.dm ? time : time + ' · ' + (others.length + 1) + ' people';
      c.box.querySelector('[role="status"]').textContent = text;
    }

    function speaking(c) {
      if (c.sfu) {
        if (!c.down) return;
        c.down.getStats().then(function (stats) {
          var loud = {}, changed = false;
          stats.forEach(function (r) { if (r.type === 'inbound-rtp' && r.kind === 'audio' && r.audioLevel > 0.02) loud[r.trackIdentifier] = true; });
          Object.keys(c.peers).forEach(function (k) {
            var p = c.peers[k], t = p.stream.getAudioTracks()[0], talks = !!(t && loud[t.id]);
            p.tile.classList.toggle('talking', talks);
            if (talks) { p.spoke = Date.now(); if (!p.shown) changed = true; }
          });
          if (changed && now === c) arrange();
        }).catch(function () {});
        return;
      }
      Object.keys(c.peers).forEach(function (k) {
        var p = c.peers[k];
        p.pc.getStats().then(function (stats) {
          var level = 0;
          stats.forEach(function (r) { if (r.type === 'inbound-rtp' && r.kind === 'audio') level = r.audioLevel || 0; });
          p.tile.classList.toggle('talking', level > 0.02 && Object.keys(c.peers).length > 1);
        }).catch(function () {});
      });
    }

    /** Is anybody's camera on: that is what makes it a video call rather than a voice call. */
    function videoOn(c) { return c.camOn || Object.keys(c.peers).some(function (k) { return c.peers[k].state.cam; }); }

    function toVoice(c, told) {
      closeSheet();
      if (c.camOn) camera(c);
      // Between two people, switching to voice turns both cameras off, as on WhatsApp.
      if (!told && c.info.dm) Object.keys(c.peers).forEach(function (k) { send(c, k, { voice: true }); });
    }

    /** They turned their camera on in a voice call: offer to do the same. */
    function askVideo(c, name) {
      var s = sheet('<p style="margin:6px 12px 10px;font-size:15px;font-weight:800">' + esc(name) + ' switched to video</p>' +
        '<button type="button" data-act="camera">' + svg('video') + 'Turn on my camera</button><button type="button" data-act="dismiss">' + svg('phone') + 'Keep mine off</button>');
      s.classList.add('call-ask');
    }

    function bar() {
      var c = now;
      if (!c || !c.joined) return;
      var wide = innerWidth >= 900, canFlip = c.camOn && c.cameras > 1 && !c.screen;
      c.box.classList.toggle('wide', wide);
      var mic = btn('mute', c.mic ? 'mic' : 'micoff', c.mic ? 'Mute' : 'Unmute', 'keep' + (c.mic ? '' : ' off'), !c.mic);
      var cam = btn('camera', c.camOn ? 'video' : 'camoff', c.camOn ? 'Turn camera off' : 'Turn camera on', c.camOn ? '' : 'off', !c.camOn);
      var hand = btn('hand', 'hand', c.hand ? 'Lower your hand' : 'Raise your hand', c.hand ? 'lit' : '', c.hand);
      var more = btn('more', 'more', 'More options');
      var end = btn('hang', 'end', c.info.dm ? 'End call' : 'Leave call', 'red keep');
      var count = Object.keys(c.peers).length + 1;
      var side = '<div class="call-side">' + round('info', 'info', 'Call details') + '<button type="button" class="call-round" data-act="people" aria-label="People" title="People">' + svg('people') + '<em>' + count + '</em></button>' +
        (c.info.conv ? round('chat', 'chat', 'Chat') : '') + round('shrink', 'down', 'Shrink the call') + '</div>';
      c.box.querySelector('.call-bar').innerHTML = wide
        ? mic + cam + btn('react', 'smile', 'Send a reaction') + (canShare ? btn('share', 'screen', c.screen ? 'Stop presenting' : 'Present now', c.screen ? 'lit' : '', !!c.screen) : '') + hand + more + end + side
        // Six in two rows, as WhatsApp lays them out.
        : btn('camera', c.camOn ? 'video' : 'camoff', 'Video', c.camOn ? 'lit' : '', c.camOn) +
          (canFlip ? btn('flip', 'flip', 'Flip') : c.info.conv ? btn('chat', 'chat', 'Chat') : btn('link', 'link', 'Link')) +
          btn('mute', c.mic ? 'mic' : 'micoff', 'Mute', 'keep' + (c.mic ? '' : ' lit'), !c.mic) +
          btn('more', 'more', 'More') +
          (canShare ? btn('share', 'screen', 'Share', c.screen ? 'lit' : '', !!c.screen) : btn('hand', 'hand', 'Raise', c.hand ? 'lit' : '', c.hand)) +
          btn('hang', 'end', c.info.dm ? 'End' : 'Leave', 'red keep');
      var slot = c.box.querySelector('.call-flip');
      slot.innerHTML = canFlip ? round('flip', 'flip', 'Switch camera') : '';
    }

    /** On video, the buttons get out of the way until the screen is touched. */
    function stir() {
      var c = now;
      if (!c || !c.joined) return;
      c.box.classList.remove('quiet');
      clearTimeout(c.hide);
      c.hide = setTimeout(function () {
        var video = Object.keys(c.peers).some(function (k) { return c.peers[k].state.cam || c.peers[k].state.screen; });
        if (now === c && video && Object.keys(c.peers).length === 1 && !c.box.querySelector('.call-sheet') && !c.box.classList.contains('mini') && !c.box.contains(document.activeElement)) c.box.classList.add('quiet');
      }, 4500);
    }

    function toast(text) {
      var c = now;
      if (!c) return;
      var old = c.box.querySelector('.call-toast');
      if (old) old.remove();
      var t = el('p', 'call-toast');
      t.setAttribute('role', 'status'); t.textContent = text;
      c.box.appendChild(t);
      setTimeout(function () { t.remove(); }, 3500);
    }

    // ── connections: one to each other person ──
    var out = function (c) { return c.screen || (c.camOn ? c.cam : null); };
    // ── big calls: you send once to Cloudflare's SFU, and take from it only what is on screen ──
    var ask = function (c, step, more) {
      var op = { do: 'sfu', id: c.info.id, step: step };
      Object.keys(more || {}).forEach(function (k) { op[k] = more[k]; });
      return post(op).then(function (res) { if (!res.ok) throw new Error(res.error || 'No connection'); return res; });
    };
    /** Waits for the browser to list its network addresses, so they travel with the description. */
    function gathered(pc) {
      return new Promise(function (done) {
        if (pc.iceGatheringState === 'complete') return done();
        var t = setTimeout(done, 1500);
        pc.addEventListener('icegatheringstatechange', function () { if (pc.iceGatheringState === 'complete') { clearTimeout(t); done(); } });
      });
    }
    /** A black picture stands in while the camera is off: the SFU forgets a track that sends nothing. */
    function blank(c) {
      if (!c.black) {
        var v = document.createElement('canvas'); v.width = v.height = 16;
        var g = v.getContext('2d'), paint = function () { g.fillStyle = '#000'; g.fillRect(0, 0, 16, 16); };
        paint();
        c.black = v.captureStream(1).getVideoTracks()[0];
        c.paint = setInterval(paint, 1000);
      }
      return c.black;
    }
    function connection(c) {
      var pc = new RTCPeerConnection({ iceServers: c.ice, bundlePolicy: 'max-bundle' });
      pc.onconnectionstatechange = function () {
        if (now !== c || (pc !== c.up && pc !== c.down)) return;
        if (pc.connectionState === 'connected') { if (c.ring && c.info.dm) { c.ring(); c.ring = null; } rate(c); }
        if (pc.connectionState === 'failed') { toast('Reconnecting…'); if (pc === c.up) publish(c); else listen(c); }
        status();
      };
      return pc;
    }
    /** Sends this person's sound and picture. */
    function publish(c) {
      if (c.up) c.up.close();
      var pc = c.up = connection(c);
      var a = pc.addTransceiver('audio', { direction: 'sendonly' }), v = pc.addTransceiver('video', { direction: 'sendonly' });
      c.videoOut = v.sender;
      return Promise.all([a.sender.replaceTrack(c.audio || null), v.sender.replaceTrack(out(c) || blank(c))])
        .then(function () { return pc.createOffer(); })
        .then(function (d) { return pc.setLocalDescription(d); })
        .then(function () { return gathered(pc); })
        .then(function () { return ask(c, 'publish', { sdp: pc.localDescription.sdp, audio: a.mid, video: v.mid }); })
        .then(function (res) { return pc.setRemoteDescription({ type: 'answer', sdp: res.sdp }); })
        .then(function () { rate(c); })
        .catch(function (e) {
          console.error('[call]', e);
          if (now === c && c.up === pc) setTimeout(function () { if (now === c && c.up === pc) publish(c); }, 3000);
        });
    }
    /** The more people, the smaller each picture, so that everyone's data lasts. */
    function rate(c) {
      var s = c.videoOut, n = Object.keys(c.peers).length;
      if (!s) return;
      var p = s.getParameters();
      if (!p.encodings || !p.encodings.length) return;
      p.encodings[0].maxBitrate = c.screen ? 1200000 : n <= 3 ? 700000 : n <= 8 ? 450000 : 220000;
      p.encodings[0].scaleResolutionDownBy = !c.screen && n > 8 ? 2 : 1;
      s.setParameters(p).catch(function () {});
    }
    /** Drops everything being received and starts that side again. */
    function listen(c) {
      if (c.down) c.down.close();
      c.down = null; c.fresh = true;
      Object.keys(c.peers).forEach(function (k) { forget(c.peers[k]); });
      sync(c);
    }
    function forget(p) {
      p.mids = {};
      p.stream.getTracks().forEach(function (t) { p.stream.removeTrack(t); });
    }
    function downward(c) {
      if (c.down) return c.down;
      return (c.down = connection(c));
    }
    /** Puts each received sound and picture on its person's tile, by the number the SFU gave it. */
    function attach(c, pc) {
      pc.getTransceivers().forEach(function (t) {
        var found = t.mid != null && c.mids[t.mid], p = found && c.peers[found.k], track = t.receiver.track;
        if (!p || p.mids[found.name] !== t.mid || p.stream.getTracks().indexOf(track) >= 0) return;
        p.stream.getTracks().forEach(function (old) { if (old.kind === track.kind) p.stream.removeTrack(old); });
        p.stream.addTrack(track);
        var v = p.tile.querySelector('video');
        v.srcObject = p.stream;
        v.play().catch(function () {});
      });
    }
    /** Makes what is being received match who is here and whose picture is showing. One change at a time. */
    function sync(c) {
      if (now !== c || !c.sfu) return;
      if (c.syncing) { c.again = true; return; }
      c.mids = c.mids || {};
      var want = [], stop = [];
      Object.keys(c.peers).forEach(function (k) {
        var p = c.peers[k], s = p.state, mids = p.mids;
        // Someone who reconnected is sending on a new session.
        if (mids.from && mids.from !== s.pub) { Object.keys(mids).forEach(function (n) { if (n !== 'from') stop.push(mids[n]); }); forget(p); mids = p.mids; }
        if (!s.pub) return;
        var picture = p.shown && (s.cam || s.screen);
        if (!mids.a) want.push({ k: k, name: 'a' });
        if (picture && !mids.v) want.push({ k: k, name: 'v' });
        if (!picture && mids.v) { stop.push(mids.v); delete mids.v; p.stream.getVideoTracks().forEach(function (t) { p.stream.removeTrack(t); }); }
      });
      (c.gone || []).splice(0).forEach(function (mid) { stop.push(mid); });
      if (!want.length && !stop.length) return;
      c.syncing = true; c.again = false;
      var failed = false;
      var closing = stop.length && c.down ? ask(c, 'close', { mids: stop }) : Promise.resolve();
      closing.catch(function () {}).then(function () {
        if (!want.length || now !== c) return;
        var pc = downward(c);
        return ask(c, 'pull', { tracks: want.slice(0, 64), fresh: !!c.fresh }).then(function (res) {
          if (now !== c || c.down !== pc) return;
          c.fresh = false;
          res.tracks.forEach(function (t) {
            var p = c.peers[t.k];
            if (!p || t.mid == null) { failed = true; return; }
            p.mids[t.name] = t.mid; p.mids.from = p.state.pub;
            c.mids[t.mid] = { k: t.k, name: t.name };
          });
          if (!res.offer) return attach(c, pc);
          return pc.setRemoteDescription({ type: 'offer', sdp: res.offer })
            .then(function () { return pc.createAnswer(); })
            .then(function (d) { return pc.setLocalDescription(d); })
            .then(function () { attach(c, pc); return gathered(pc); })
            .then(function () { return ask(c, 'answer', { sdp: pc.localDescription.sdp }); });
        });
      }).catch(function (e) { console.error('[call]', e); failed = true; }).then(function () {
        c.syncing = false;
        if (now === c && (c.again || failed)) setTimeout(function () { sync(c); }, failed ? 2500 : 50);
      });
    }
    /** In a big call only so many fit: the screen being shared, whoever is pinned, speaking or has a hand up, then cameras. */
    function choose(c) {
      var others = Object.keys(c.peers), beside = others.some(function (k) { return k === c.pinned || c.peers[k].state.screen; });
      var room = innerWidth >= 900 ? (beside ? 6 : 8) : 5;
      if (!c.sfu || others.length <= room) { others.forEach(function (k) { c.peers[k].shown = true; }); return others; }
      var worth = function (k) {
        var p = c.peers[k], s = p.state;
        return (s.screen ? 1e15 : 0) + (c.pinned === k ? 1e14 : 0) + (p.spoke || 0) + (s.hand ? 2e9 : 0) + (s.cam ? 1e9 : 0);
      };
      var best = others.slice().sort(function (a, b) { return worth(b) - worth(a); }).slice(0, room - 1);
      // Whoever is already on screen stays where they are, so tiles do not jump about.
      others.forEach(function (k) { c.peers[k].shown = best.indexOf(k) >= 0; });
      return others.filter(function (k) { return c.peers[k].shown; });
    }
    function send(c, to, data) {
      // One at a time, so the offer is always there before the addresses that follow it.
      c.out = (c.out || Promise.resolve()).then(function () { return post({ do: 'signal', id: c.info.id, to: to, data: data }); });
    }
    /** Everyone's upload is shared out, so a full call does not choke a phone. */
    function throttle(c) {
      var n = Object.keys(c.peers).length, rate = n <= 1 ? 1200000 : n <= 3 ? 500000 : 220000;
      Object.keys(c.peers).forEach(function (k) {
        c.peers[k].pc.getSenders().forEach(function (s) {
          if (!s.track || s.track.kind !== 'video') return;
          var p = s.getParameters();
          if (!p.encodings || !p.encodings.length) return;
          p.encodings[0].maxBitrate = c.screen ? rate * 2 : rate;
          s.setParameters(p).catch(function () {});
        });
      });
    }
    function sendVideo(c) {
      var track = out(c);
      if (c.sfu) { if (c.videoOut) c.videoOut.replaceTrack(track || blank(c)).then(function () { rate(c); }).catch(function () {}); return; }
      Object.keys(c.peers).forEach(function (k) {
        var s = c.peers[k].video;
        if (s) s.replaceTrack(track).then(function () { throttle(c); }).catch(function () {});
      });
    }

    function meet(c, k, info) {
      if (c.sfu) return (c.peers[k] = { n: info.n, state: info, stream: new MediaStream(), mids: {}, tile: tile(c, k, info.name) });
      var pc = new RTCPeerConnection({ iceServers: c.ice });
      var p = c.peers[k] = { pc: pc, n: info.n, state: info, stream: new MediaStream(), waiting: [], ices: [], offerer: c.n > info.n };
      p.tile = tile(c, k, info.name);
      var v = p.tile.querySelector('video');
      pc.ontrack = function (e) {
        p.stream.addTrack(e.track);
        v.srcObject = p.stream;
        v.play().catch(function () {});
      };
      pc.onicecandidate = function (e) {
        if (!e.candidate) return;
        // A few are gathered and sent together.
        if (!p.ices.length) setTimeout(function () { if (now === c && c.peers[k] === p) send(c, k, { ices: p.ices.splice(0) }); }, 250);
        p.ices.push(e.candidate.toJSON());
      };
      pc.onconnectionstatechange = function () {
        if (now !== c || c.peers[k] !== p) return;
        var note = p.tile.querySelector('.tile-note'), s = pc.connectionState;
        note.hidden = s !== 'disconnected' && s !== 'failed';
        note.textContent = 'Reconnecting…';
        if (s === 'connected') { if (c.ring) c.ring(); c.ring = null; throttle(c); }
        if (s === 'failed') {
          // Try once more by another route before giving up.
          if (p.retried) { note.textContent = 'Cannot connect. Try another network.'; return; }
          p.retried = true;
          if (p.offerer) offer(c, k, true);
        }
        status();
      };
      if (p.offerer) {
        var a = pc.addTransceiver('audio', { direction: 'sendrecv' }), vt = pc.addTransceiver('video', { direction: 'sendrecv' });
        p.video = vt.sender;
        Promise.all([a.sender.replaceTrack(c.audio || null), vt.sender.replaceTrack(out(c))]).then(function () { offer(c, k); });
      }
      return p;
    }

    function drop(c, k) {
      var p = c.peers[k];
      if (p.pc) {
        p.pc.onconnectionstatechange = p.pc.onicecandidate = p.pc.ontrack = null;
        p.pc.close();
      } else if (now === c) {
        c.gone = c.gone || [];
        ['a', 'v'].forEach(function (n) { if (p.mids[n]) c.gone.push(p.mids[n]); });
      }
      p.tile.remove();
      delete c.peers[k];
    }

    function offer(c, k, restart) {
      var p = c.peers[k];
      p.pc.createOffer(restart ? { iceRestart: true } : {}).then(function (d) {
        return p.pc.setLocalDescription(d).then(function () { send(c, k, { sdp: { type: d.type, sdp: d.sdp } }); });
      }).catch(function (e) { console.error('[call]', e); });
    }

    function take(c, k, data) {
      var p = c.peers[k];
      if (!p) return Promise.resolve();
      if (data.voice) { if (c.camOn) { toVoice(c, true); toast(person(k, p.state.name).name + ' switched to voice'); } return Promise.resolve(); }
      var pc = p.pc, add = function (i) { return pc.addIceCandidate(i).catch(function () {}); };
      if (data.ices) {
        if (!pc.remoteDescription) { p.waiting = p.waiting.concat(data.ices); return Promise.resolve(); }
        return Promise.all(data.ices.map(add));
      }
      if (!data.sdp) return Promise.resolve();
      return pc.setRemoteDescription(data.sdp).then(function () {
        p.waiting.splice(0).forEach(add);
        if (data.sdp.type !== 'offer') return;
        return Promise.all(pc.getTransceivers().map(function (t) {
          var kind = t.receiver.track.kind;
          t.direction = 'sendrecv';
          if (kind === 'video') p.video = t.sender;
          return t.sender.replaceTrack(kind === 'video' ? out(c) : c.audio || null);
        })).then(function () { return pc.createAnswer(); }).then(function (d) {
          return pc.setLocalDescription(d).then(function () { send(c, k, { sdp: { type: d.type, sdp: d.sdp } }); });
        });
      }).catch(function (e) { console.error('[call]', e); });
    }

    function tellState(c) { post({ do: 'state', id: c.info.id, mic: c.mic, cam: c.camOn, screen: !!c.screen, hand: c.hand }); }
    function changed(c) { showSelf(c); bar(); arrange(); tellState(c); }

    /** What the server says about the call we are in. */
    function read(c, call) {
      if (!call || call.state === 'over' || !call.here) {
        var why = call && call.why;
        stop(why === 'declined' ? 'Call declined' : why === 'missed' ? 'No answer' : call && call.state !== 'over' && !call.here ? 'You left the call' : 'Call ended');
        return;
      }
      c.n = call.n; c.ringing = call.ringing;
      var renamed = c.info.dm && !call.dm;
      c.info.dm = call.dm; c.info.title = call.title;
      if (renamed) { c.box.querySelector('.call-title b').textContent = 'Group call'; bar(); }
      var others = call.people.filter(function (p) { return p.k !== ME; });
      Object.keys(c.peers).forEach(function (k) {
        if (!others.some(function (p) { return p.k === k && p.n === c.peers[k].n; })) { drop(c, k); if (!call.dm) toast(person(k).name + ' left'); }
      });
      others.forEach(function (info) {
        var p = c.peers[info.k] || meet(c, info.k, info);
        if (c.info.dm && !c.info.video && info.cam && !p.state.cam && !c.camOn && c.caughtUp) askVideo(c, person(info.k, info.name).name);
        if (info.screen && !p.state.screen) toast(person(info.k, info.name).name + ' is sharing their screen');
        if (info.hand && !p.state.hand) toast(person(info.k, info.name).name + ' raised their hand');
        var flipped = p.state.cam !== info.cam;
        p.state = info;
        if (flipped) bar();
        dress_tile(p.tile, info);
      });
      call.signals.forEach(function (s) {
        c.after = Math.max(c.after, s.n);
        var p = c.peers[s.from];
        if (p && p.n === s.j) p.chain = (p.chain || Promise.resolve()).then(function () { return take(c, s.from, s.d); });
      });
      call.reacts.forEach(function (r) {
        c.seen = Math.max(c.seen, r.n);
        if (c.caughtUp) fly(c, r);
      });
      c.caughtUp = true;
      var badge = c.box.querySelector('.call-side em');
      if (badge) badge.textContent = others.length + 1;
      arrange(); status();
    }

    function fly(c, r) {
      var f = el('div', 'call-fly');
      f.textContent = r.e;
      var who = el('small'); who.textContent = r.from === ME ? 'You' : person(r.from).name.split(' ')[0];
      f.appendChild(who);
      f.style.left = (8 + Math.random() * 60) + '%';
      c.box.appendChild(f);
      setTimeout(function () { f.remove(); }, 3000);
    }

    // ── buttons ──
    function closeSheet() { var s = now && now.box.querySelector('.call-sheet'); if (s) s.remove(); }
    function sheet(html) { closeSheet(); var s = el('div', 'call-sheet', html); now.box.appendChild(s); return s; }

    var emojis = function () { return '<div class="call-emo">' + ['👍', '❤️', '😂', '😮', '👏', '🎉'].map(function (e) { return '<button type="button" data-emo="' + e + '" aria-label="React ' + e + '">' + e + '</button>'; }).join('') + '</div>'; };
    var item = function (act, icon, label) { return '<button type="button" data-act="' + act + '">' + svg(icon) + esc(label) + '</button>'; };
    var toggle = function (kind, draw) {
      var open = now.box.querySelector('.call-sheet');
      var same = open && open.dataset.kind === kind;
      closeSheet();
      if (!same) draw().dataset.kind = kind;
    };

    function more(c) {
      var wide = innerWidth >= 900;
      return sheet((wide ? '' : emojis()) +
        (videoOn(c) ? item('voice', 'phone', 'Switch to voice call') : item('camera', 'video', 'Switch to video call')) +
        (!wide && canShare ? item('hand', 'hand', c.hand ? 'Lower your hand' : 'Raise your hand') : '') +
        (!wide && c.info.conv ? item('chat', 'chat', 'In-call messages') : '') +
        (wide ? '' : item('people', 'people', 'People')) +
        item('link', 'link', 'Share the call link'));
    }

    function details(c) {
      var s = sheet('<h3>Call details</h3><p></p><p></p>' + item('link', 'link', 'Copy the joining link'));
      s.querySelectorAll('p')[0].textContent = callName(c.info);
      s.querySelectorAll('p')[1].textContent = location.origin + location.pathname + '#call=' + c.info.id;
      s.classList.add('side');
      return s;
    }

    function people(c) {
      var here = [ME].concat(Object.keys(c.peers));
      var row = function (p, tag, attr) { return '<' + tag + ' class="call-who-row"' + attr + '>' + (p.pic || '') + '<span>' + esc(p.k === ME ? p.name + ' (you)' : p.name) + '</span></' + tag + '>'; };
      var s = sheet('<h3>In this call · ' + here.length + '</h3>' + here.map(function (k) { return row(person(k), 'div', ''); }).join('') +
        '<h3>Add people</h3><input type="search" placeholder="Search by name" aria-label="Search people"><div></div>' + item('link', 'link', 'Share the call link'));
      s.classList.add('side');
      var list = s.querySelector('input').nextSibling, input = s.querySelector('input');
      var draw = function () {
        var q = input.value.toLowerCase();
        list.innerHTML = cfg.people.filter(function (p) { return !p.gone && here.indexOf(p.k) < 0 && !(cfg.blocked && cfg.blocked.has(p.k)) && p.name.toLowerCase().indexOf(q) >= 0; }).slice(0, 30)
          .map(function (p) { return row(p, 'button', ' type="button" data-add="' + esc(p.k) + '"'); }).join('') || '<p>Nobody found.</p>';
      };
      input.addEventListener('input', draw);
      draw();
      return s;
    }

    function shareLink(c) {
      var url = location.origin + location.pathname + '#call=' + c.info.id;
      closeSheet();
      var copied = function () { toast('Link copied'); };
      var copy = function () { navigator.clipboard ? navigator.clipboard.writeText(url).then(copied, function () { prompt('Copy the call link', url); }) : prompt('Copy the call link', url); };
      if (navigator.share && matchMedia('(pointer:coarse)').matches) navigator.share({ title: 'Join my 24FPS call', url: url }).catch(function () {});
      else copy();
    }

    function shareScreen(c) {
      closeSheet();
      var done = function () {
        if (!c.screen) return;
        c.screen.stop(); c.screen = null;
        if (now === c) { sendVideo(c); changed(c); }
      };
      if (c.screen) return done();
      navigator.mediaDevices.getDisplayMedia({ video: true }).then(function (s) {
        if (now !== c) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
        c.screen = s.getVideoTracks()[0];
        c.screen.onended = done;
        sendVideo(c); changed(c);
      }, function () {});
    }

    function camera(c) {
      if (c.camOn) {
        // Stopping the track puts the camera's light out.
        c.camOn = false;
        if (c.cam) c.cam.stop();
        c.cam = null;
        if (c.lobby) return preview(c);
        sendVideo(c); return changed(c);
      }
      navigator.mediaDevices.getUserMedia({ video: { facingMode: c.facing, width: { ideal: 640 }, height: { ideal: 480 } } }).then(function (s) {
        var t = s.getVideoTracks()[0];
        if (now !== c) { t.stop(); return; }
        c.cam = t; c.camOn = true;
        if (c.lobby) return preview(c);
        sendVideo(c); changed(c);
      }, function () { alert('Allow the camera for this site, then try again.'); });
    }

    function flip(c) {
      var was = c.facing, facing = was === 'user' ? 'environment' : 'user';
      // Phones will not open the second camera while the first is still held.
      if (c.cam) c.cam.stop();
      var use = function (side) {
        return navigator.mediaDevices.getUserMedia({ video: { facingMode: side } }).then(function (s) {
          var t = s.getVideoTracks()[0];
          if (now !== c || !c.camOn) { t.stop(); return; }
          c.cam = t; c.facing = side;
          sendVideo(c); showSelf(c);
        });
      };
      use(facing).catch(function () { return use(was); }).catch(function () {});
    }

    function openChat(id) {
      location.hash = cfg.route || (admin ? '#chat' : '#messages');
      setTimeout(function () { var row = root.querySelector('[data-ch="' + id + '"]'); if (row) row.click(); }, 50);
    }

    // ── the Calls list: what is going on now, then every call written in your chats ──
    var panel = null;
    var CALLED = /^(Missed (voice|video) call|(Voice|Video) call · )/;
    function callsHtml() {
      var name = function (conv) { return conv.kind === 'dm' ? person(conv.members.find(function (k) { return k !== ME; })).name : conv.name; };
      var face = function (conv, title) { return conv && conv.kind === 'dm' ? person(conv.members.find(function (k) { return k !== ME; })).pic || '' : '<span class="ini c-purple">' + esc((title || 'M')[0]) + '</span>'; };
      var when = function (ts) { return new Date(ts).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }); };
      var past = [];
      cfg.convs.forEach(function (conv) {
        (conv.msgs || []).forEach(function (m) { if (!m.gone && !m.img?.length && !(conv._hid || []).includes(m.id) && CALLED.test(m.text || '')) past.push({ conv: conv, m: m }); });
      });
      past.sort(function (a, b) { return b.m.ts - a.m.ts; });
      var row = function (conv, title, sub, subCls, video, attr, on, log) {
        return '<div class="calls-row' + (on ? ' on' : '') + '" ' + attr + ' data-v="' + (video ? 1 : '') + '"' + (log ? ' data-log="' + log + '"' : '') + '>' + face(conv, title) + '<span class="t"><b>' + esc(title) + '</b><small class="' + subCls + '">' + esc(sub) + '</small></span><button type="button" class="calls-go" aria-label="' + (on ? 'Join ' : 'Call ') + esc(title) + '">' + svg(video ? 'video' : 'phone') + '</button></div>';
      };
      var going = live.map(function (l) {
        var conv = convOf(l.conv), title = conv ? name(conv) : l.title || 'Meeting';
        return row(conv, title, 'Tap to join', '', l.video, 'data-join="' + esc(l.id) + '"', true);
      }).join('');
      var lines = past.slice(0, 60).map(function (x) {
        var k = cfg.callOf && cfg.callOf(x.m), missed = k ? k.dir === 'missed' : /^Missed/.test(x.m.text) && x.m.from !== ME;
        var said = k ? k.title + ' · ' + k.sub : x.m.text;
        return { at: x.m.ts, html: row(x.conv, name(x.conv), (x.m.from === ME ? '↗ ' : '↙ ') + said + ' · ' + when(x.m.ts), missed ? 'missed' : '', /video/i.test(x.m.text), 'data-again="' + x.conv.id + '"', false, x.conv.id + ':' + x.m.id) };
      });
      readLog();
      // Meetings sit among the other calls, by when they were.
      var met = meetings.map(function (m) {
        var missed = !m.joined && m.by !== ME, mins = m.ms < 60000 ? Math.round(m.ms / 1000) + ' s' : Math.round(m.ms / 60000) + ' min';
        var said = (missed ? 'Missed meeting' : (m.video ? 'Video' : 'Voice') + ' meeting') + (m.count > 1 ? ' · ' + mins + ' · ' + m.count + ' people joined' : ' · Nobody joined');
        return { at: m.at, html: row(null, m.title || 'Meeting', (m.by === ME ? '↗ ' : '↙ ') + said + ' · ' + when(m.at), missed ? 'missed' : '', m.video, 'data-meet-again="' + esc(m.id) + '"', false, 'meet:' + esc(m.id)) };
      });
      var html = going + lines.concat(met).sort(function (a, b) { return b.at - a.at; }).map(function (x) { return x.html; }).join('');
      return '<div class="calls-box calls-inline"><button type="button" class="calls-row calls-new" data-meet><span class="ini" style="background:#E9295D;color:#fff">' + svg('video') + '</span><span class="t"><b>New meeting</b><small>Set it up, then start</small></span></button>' +
        (html ? '<h3 class="calls-h">Recent</h3>' + html : '<div class="calls-none"><i>' + svg('phone') + '</i><b>No calls yet</b><span>Calls you make, get or miss will show up here.</span></div>') + '</div>';
    }
    // Meetings have no chat to be written in, so their log is asked for.
    var meetings = [], logAsked = 0;
    function readLog() {
      if (Date.now() - logAsked < 5000) return;
      logAsked = Date.now();
      post({ do: 'poll', log: true }).then(function (res) {
        if (!res.ok || !res.meetings || JSON.stringify(res.meetings) === JSON.stringify(meetings)) return;
        meetings = res.meetings;
        redrawCalls();
      });
    }

    function redrawCalls() {
      var box = root.querySelector('.calls-inline');
      if (box) box.outerHTML = callsHtml();
    }

    /** A meeting is set up before anything starts: its name, camera and microphone, and who to ring. */
    function setupMeeting(already) {
      if (now) return;
      var chosen = already.filter(function (k, i) { return k !== ME && already.indexOf(k) === i; });
      lobby({ conv: 0, video: true, dm: false, by: ME, title: 'Meeting', to: chosen }, []);
      var c = now;
      if (!c) return;
      var go = c.box.querySelector('[data-act="go"]');
      var extra = el('div', 'meet-set', '<input type="text" maxlength="60" placeholder="Name this meeting" aria-label="Meeting name"><button type="button" class="meet-add">' + svg('add') + '<span></span></button>');
      c.box.insertBefore(extra, go);
      c.box.querySelector('h2').textContent = 'New meeting';
      var say = function () {
        var names = c.info.to.map(function (k) { return person(k).name.split(' ')[0]; });
        c.box.querySelector('p').textContent = 'Check your camera and microphone. Nothing starts until you press Start.';
        extra.querySelector('.meet-add span').textContent = !names.length ? 'Choose who to ring' : 'Ringing ' + names.slice(0, 3).join(', ') + (names.length > 3 ? ' and ' + (names.length - 3) + ' more' : '');
        go.textContent = 'Start meeting';
      };
      extra.querySelector('input').addEventListener('input', function () { c.info.title = this.value.trim() || 'Meeting'; });
      extra.querySelector('.meet-add').addEventListener('click', function () {
        pickPeople(c.box, c.info.to, function (picked) { c.info.to = picked; say(); });
      });
      say();
    }

    /** A list of people with a tick circle each. Nothing changes until Done. */
    function pickPeople(into, already, done) {
      var chosen = already.slice();
      var back = el('div', 'meet-pick', '<div role="dialog" aria-modal="true" aria-label="Who to ring"><h3>Who to ring</h3><input type="search" placeholder="Search people" aria-label="Search people"><div class="meet-list"></div><div class="meet-acts"><button type="button" class="meet-no">Cancel</button><button type="button" class="meet-go">Done</button></div></div>');
      var list = back.querySelector('.meet-list'), find = back.querySelector('input');
      var draw = function () {
        var q = find.value.trim().toLowerCase();
        list.innerHTML = cfg.people.filter(function (p) { return !p.gone && p.k !== ME && !(cfg.blocked && cfg.blocked.has(p.k)) && p.name.toLowerCase().indexOf(q) >= 0; }).slice(0, 40)
          .map(function (p) { return '<button type="button" data-meet-who="' + esc(p.k) + '" aria-pressed="' + (chosen.indexOf(p.k) >= 0) + '">' + (p.pic || '') + '<span>' + esc(p.name) + '</span><i></i></button>'; }).join('') || '<p>Nobody found.</p>';
      };
      back.addEventListener('click', function (e) {
        var who = e.target.closest('[data-meet-who]');
        if (who) { var at = chosen.indexOf(who.dataset.meetWho); if (at < 0) chosen.push(who.dataset.meetWho); else chosen.splice(at, 1); draw(); return; }
        if (e.target.closest('.meet-go')) { back.remove(); done(chosen); }
        else if (e.target === back || e.target.closest('.meet-no')) back.remove();
      });
      find.addEventListener('input', draw);
      into.append(back);
      draw();
    }
    // Held meeting lines are taken off the log along with the others.
    root.addEventListener('call-rows', function (e) {
      var ids = e.detail.ids.filter(function (x) { return x.indexOf('meet:') === 0; }).map(function (x) { return x.slice(5); });
      var del = e.detail.actions.filter(function (a) { return /^Delete/.test(a.label); })[0];
      if (!ids.length || !del) return;
      var rest = del.run;
      del.run = function () {
        rest();
        meetings = meetings.filter(function (m) { return ids.indexOf(m.id) < 0; });
        post({ do: 'hide', ids: ids });
        redrawCalls();
      };
    });

    // The chat draws the Calls tab with this.
    cfg.callsHtml = callsHtml;
    root.addEventListener('click', function (e) {
      // Tapping a call card in a chat calls back.
      var card = e.target.closest('[data-call-again]');
      if (card && !now) {
        var chat = cfg.convs.find(function (x) { return String(x.id) === card.dataset.callAgain; });
        if (chat) ring(chat, !!card.dataset.v);
        return;
      }
      if (now || !e.target.closest('.calls-inline')) return;
      var join = e.target.closest('[data-join]'), again = e.target.closest('[data-again]');
      var past = e.target.closest('[data-meet-again]');
      if (e.target.closest('[data-meet]')) setupMeeting([]);
      else if (past) { var was = meetings.filter(function (m) { return m.id === past.dataset.meetAgain; })[0]; if (was) setupMeeting([was.by].concat(Array.isArray(was.to) ? was.to : [])); }
      else if (join) open(join.dataset.join, true);
      else if (again) {
        var conv = cfg.convs.find(function (x) { return String(x.id) === again.dataset.again; });
        if (conv) ring(conv, !!again.dataset.v);
      }
    });

    function clicked(e) {
      var c = now;
      if (!c) return;
      var add = e.target.closest('[data-add]'), emo = e.target.closest('[data-emo]'), b = e.target.closest('[data-act]'), t = e.target.closest('.tile');
      if (add) {
        var k = add.dataset.add;
        closeSheet();
        post({ do: 'invite', id: c.info.id, to: k }).then(function (res) { if (now === c) toast(res.ok ? 'Ringing ' + person(k).name + '…' : res.error || 'That did not work.'); });
        return;
      }
      if (emo) { closeSheet(); post({ do: 'react', id: c.info.id, emoji: emo.dataset.emo }).then(function () { soon(50); }); return; }
      var act = b && b.dataset.act;
      if (act === 'cancel' || act === 'hang') return leave();
      if (act === 'decline') return leave();
      if (act === 'message') { var conv = c.info.conv; leave(); return openChat(conv); }
      if (act === 'accept') { c.ring(); c.ring = null; c.box.querySelector('[role="status"]').textContent = 'Connecting…'; c.box.querySelector('.ring-acts').innerHTML = btn('hang', 'end', 'End', 'red'); c.incoming = false; return withMedia(c, function () { join(c); }); }
      if (act === 'go') { b.disabled = true; b.textContent = 'Joining…'; return c.info.id ? join(c) : begin(c); }
      if (act === 'mute') { c.mic = !c.mic; remember('mic', c.mic); if (c.audio) c.audio.enabled = c.mic; return c.lobby ? preview(c) : changed(c); }
      if (act === 'camera') { closeSheet(); remember('cam', !c.camOn); return camera(c); }
      if (act === 'voice') { remember('cam', false); return toVoice(c); }
      if (act === 'dismiss') return closeSheet();
      if (act === 'flip') return flip(c);
      if (act === 'shrink') { closeSheet(); c.box.classList.add('mini'); dock(); return; }
      if (act === 'more') return toggle('more', function () { return more(c); });
      if (act === 'react') return toggle('react', function () { return sheet(emojis()); });
      if (act === 'info') return toggle('info', function () { return details(c); });
      if (act === 'hand') { c.hand = !c.hand; closeSheet(); return changed(c); }
      if (act === 'share') return shareScreen(c);
      if (act === 'link') return shareLink(c);
      if (act === 'people') return toggle('people', function () { return people(c); });
      if (act === 'chat') {
        closeSheet(); c.box.classList.add('mini');
        return openChat(c.info.conv);
      }
      if (c.box.classList.contains('mini')) { c.box.classList.remove('mini'); c.box.removeAttribute('style'); dock(); return; }
      if (e.target.closest('.call-sheet')) return;
      closeSheet();
      if (t && c.joined && !c.dragged) {
        var lay = c.box.querySelector('.call-stage').classList;
        if (!t.dataset.k) return;
        if (lay.contains('lay-duo') && t.classList.contains('float')) { c.swapped = !c.swapped; arrange(); }
        else if ((lay.contains('lay-grid') || lay.contains('lay-spot')) && t.dataset.k !== ME) { c.pinned = c.pinned === t.dataset.k ? null : t.dataset.k; arrange(); }
      }
    }

    // The small picture can be dragged out of the way.
    document.addEventListener('pointerdown', function (e) {
      var t = now && now.joined && e.target.closest && e.target.closest('.lay-duo .tile.float');
      if (!t) return;
      var c = now, r = t.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top, sx = e.clientX, sy = e.clientY;
      c.dragged = false;
      var move = function (ev) {
        if (!c.dragged && Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) < 8) return;
        c.dragged = true;
        t.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, ev.clientX - dx)) + 'px';
        t.style.top = Math.max(8, Math.min(innerHeight - r.height - 8, ev.clientY - dy)) + 'px';
        t.style.right = t.style.bottom = 'auto'; t.style.width = r.width + 'px'; t.style.height = r.height + 'px';
      };
      var up = function () {
        document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
        setTimeout(function () { c.dragged = false; }, 50);
      };
      document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });

    // ── asking the server ──
    var timer = 0, asking = false;
    function soon(ms) { clearTimeout(timer); timer = setTimeout(poll, ms); }
    function wait() {
      if (signedOut) return 0;
      // Fifty screens asking every second would be too many requests.
      if (now && now.joined && now.sfu) { var n = Object.keys(now.peers).length; return n < 8 ? 2000 : n < 16 ? 3000 : 5000; }
      if (now && now.joined) return Object.keys(now.peers).every(function (k) { return now.peers[k].pc.connectionState === 'connected'; }) && Object.keys(now.peers).length ? 2000 : 1000;
      if (now) return 2000;
      return document.hidden ? 12000 : 4000;
    }
    function poll() {
      clearTimeout(timer);
      if (signedOut || asking) return;
      var c = now;
      asking = true;
      // In a big call, say every so often that this screen is still here.
      var beat = !!(c && c.joined && c.sfu && !(Date.now() - c.beat < 10000));
      if (beat) c.beat = Date.now();
      post(c && c.joined ? { do: 'poll', id: c.info.id, after: c.after, seen: c.seen, beat: beat } : { do: 'poll' }).then(function (res) {
        asking = false;
        if (res.ok) {
          var was = JSON.stringify(live);
          live = res.live || [];
          if (JSON.stringify(live) !== was) { dress(); refresh(); }
          if (now && now === c) {
            if (c.joined) read(c, res.call);
            else if (c.incoming && (!res.ringing || res.ringing.id !== c.info.id)) stop('Missed call');
          } else if (!now && !c && res.ringing) incoming(res.ringing);
          // It was on this screen a moment ago and has just ended.
          if (c && now !== c) { refresh(); logAsked = 0; if (root.querySelector('.calls-inline')) readLog(); }
        }
        var ms = wait();
        if (ms) soon(ms);
      });
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) soon(100); });
    addEventListener('pagehide', function () {
      if (!now || !now.info.id || !now.joined) return;
      navigator.sendBeacon(API_URL, new Blob([JSON.stringify({ do: 'end', id: now.info.id, dev: DEV })], { type: 'application/json' }));
    });

    // ── in the chat: call buttons, "a call is on" and New meeting ──
    function dress() {
      var list = root.querySelector('.calls-inline');
      if (list) {
        var fresh = callsHtml(), was = list.dataset.of || '';
        // Only when something changed, or redrawing it would set this off again.
        if (was !== String(live.length)) { list.outerHTML = fresh; root.querySelector('.calls-inline').dataset.of = String(live.length); }
      }
      var d = root.querySelector('[data-c]'), box = d && d.querySelector('.ch-head'), hact = box && box.querySelector('.ch-hact');
      if (!hact) return;
      var conv = cfg.convs.find(function (c) { return String(c.id) === d.dataset.c; });
      var going = conv && live.find(function (l) { return l.conv === conv.id && !(now && now.info.id === l.id); });
      var banner = box.querySelector('.call-live');
      if (banner && (!going || banner.dataset.id !== going.id || banner.dataset.n !== String(going.count))) { banner.remove(); banner = null; }
      if (going && !banner) {
        banner = el('div', 'call-live', svg(going.video ? 'video' : 'phone') + '<span>' + (going.video ? 'Video call' : 'Voice call') + ' going on · ' + going.count + (going.count === 1 ? ' person' : ' people') + '</span><button type="button">Join</button>');
        banner.dataset.id = going.id; banner.dataset.n = going.count;
        banner.querySelector('button').addEventListener('click', function () { open(going.id, true); });
        box.appendChild(banner);
      }
      if (hact.querySelector('.ch-call') || !conv || conv.closed || (cfg.chatOff && cfg.chatOff.has(ME))) return;
      if (conv.kind === 'dm') {
        var other = conv.members.find(function (k) { return k !== ME; });
        if (!other || person(other).gone || (cfg.blocked && cfg.blocked.has(other))) return;
      }
      [[false, 'phone', 'Voice call'], [true, 'video', 'Video call']].forEach(function (k, i) {
        var b = el('button', 'ch-ib ch-call', svg(k[1]));
        b.type = 'button'; b.title = k[2]; b.setAttribute('aria-label', k[2]);
        b.addEventListener('click', function () { ring(conv, k[0]); });
        hact.insertBefore(b, hact.children[i] || null);
      });
    }
    new MutationObserver(dress).observe(root, { childList: true, subtree: true });
    dress();

    function linked() {
      var id;
      try { id = sessionStorage.getItem('call-link'); sessionStorage.removeItem('call-link'); } catch (e) {}
      if (id) open(id);
    }
    addEventListener('hashchange', function () { if (note()) linked(); });
    linked();
    soon(1200);
  });
})();
