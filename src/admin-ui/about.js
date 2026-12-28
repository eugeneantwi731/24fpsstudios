// About this app at the foot of Settings, and a notice when a newer release is out.
(function () {
  var here = window.RELEASE;
  if (!here) return;
  var el = function (tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  var css = el('style');
  css.textContent = '.abt{margin:18px 0 0;padding:18px;border-radius:18px;background:#fff;box-shadow:0 0 0 1px var(--line,#ECEAF0);max-width:760px}'
    + '.abt h2{margin:0 0 2px;font-size:17px;font-weight:900}.abt h3{margin:14px 0 6px;font-size:13.5px;font-weight:800}'
    + '.abt p{margin:2px 0;font-size:13.5px;font-weight:600;color:#6B6773}.abt ul{margin:0;padding-left:18px;font-size:13.5px;font-weight:600;line-height:1.5}.abt a{color:#A8173F;font-weight:800}'
    + '.upd{position:fixed;z-index:400;left:50%;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom));display:flex;align-items:center;gap:10px;width:max-content;max-width:calc(100vw - 24px);padding:8px 8px 8px 16px;border-radius:99px;background:#1A1A1A;color:#fff;font:800 13.5px Raleway,Arial,sans-serif;box-shadow:0 12px 30px -12px rgba(0,0,0,.5)}'
    + '.upd button{border:0;border-radius:99px;font:inherit;cursor:pointer}.upd .go{padding:8px 14px;background:#E8386D;color:#fff}.upd .no{width:32px;height:32px;background:none;color:#fff}';
  document.head.append(css);

  var card = function (view) {
    var box = el('section', 'abt'), crew = /crew/i.test(document.title);
    box.setAttribute('aria-label', 'About this app');
    box.append(el('h2', '', crew ? '24FPS Crew' : '24FPS Admin'), el('p', '', 'Version ' + here.version));
    box.append(el('p', '', 'Released ' + new Date(here.built).toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' })));
    var list = el('ul');
    here.news.forEach(function (line) { list.append(el('li', '', line)); });
    var help = el('p', '', 'Something not working? '), mail = el('a', '', 'info@24fpsstudios.com');
    mail.href = 'mailto:info@24fpsstudios.com';
    help.style.marginTop = '14px';
    help.append(mail);
    box.append(el('h3', '', 'What’s new'), list, help);
    view.append(box);
  };
  var view = document.querySelector('[data-view="settings"]');
  if (view) card(view);
  else document.addEventListener('DOMContentLoaded', function () { var late = document.querySelector('[data-view="settings"]'); if (late) card(late); });

  var notice = null, asked = 0, waved = '';
  var check = function () {
    if (document.hidden || Date.now() - asked < 60000) return;
    asked = Date.now();
    fetch('/api/version', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (now) {
      if (!now || !now.id || now.id === here.id || now.id === waved || notice) return;
      notice = el('div', 'upd');
      notice.setAttribute('role', 'status');
      var go = el('button', 'go', 'Update'), no = el('button', 'no', '✕');
      go.type = no.type = 'button';
      no.setAttribute('aria-label', 'Later');
      go.addEventListener('click', function () { location.reload(); });
      no.addEventListener('click', function () { waved = now.id; notice.remove(); notice = null; });
      notice.append(el('span', '', 'A new version is ready'), go, no);
      document.body.append(notice);
    }).catch(function () {});
  };
  document.addEventListener('visibilitychange', check);
  window.addEventListener('online', check);
  setInterval(check, 600000);
  setTimeout(check, 30000);
})();
