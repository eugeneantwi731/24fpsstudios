// A short tour of Crew on someone's first visit: where things are, ending on the Start here list, which is what to do.
// Skipping or finishing is remembered on the account. The account menu and Settings play it again.
document.addEventListener('DOMContentLoaded', function () {
  if (typeof CREW === 'undefined') return;

  var css = document.createElement('style');
  css.textContent = [
    '.tour{position:fixed;inset:0;z-index:3000}',
    '.tour-hole{position:fixed;border-radius:14px;box-shadow:0 0 0 3px var(--pink,#D92C62),0 0 0 9999px rgba(20,18,24,.72);transition:top .3s,left .3s,width .3s,height .3s}',
    '.tour-card{position:fixed;width:min(344px,calc(100vw - 24px));max-height:calc(100vh - 24px);max-height:calc(100dvh - 24px);overflow-y:auto;overscroll-behavior:contain;background:#fff;color:#1a1a1a;border-radius:22px;box-shadow:0 24px 60px rgba(0,0,0,.35);transition:top .3s,left .3s}',
    '.tour-card.lit::before{content:"";position:absolute;left:-7px;top:var(--arrow,28px);width:16px;height:16px;background:#1a1a1a;transform:rotate(45deg);border-radius:3px}',
    // The top of the card is a strip of film: it names the place, on black like the menu.
    '.tour-top{position:relative;background:#1a1a1a;color:#fff;border-radius:22px 22px 0 0;padding:20px 22px 18px;display:flex;align-items:center;gap:14px}',
    '.tour-top::after{content:"";position:absolute;left:12px;right:12px;bottom:5px;height:5px;background:repeating-linear-gradient(90deg,#4a4650 0 7px,transparent 7px 15px)}',
    '.tour-ic{flex:none;width:44px;height:44px;border-radius:13px;background:var(--pink,#D92C62);display:grid;place-items:center}.tour-ic svg{width:23px;height:23px}',
    '.tour-top h2{margin:0;font-size:20px;font-weight:900;line-height:1.2}',
    '.tour.cover .tour-top{flex-direction:column;text-align:center;padding:26px 22px 24px;gap:10px}.tour.cover .tour-ic{width:170px;height:auto;background:none}.tour.cover .tour-ic svg{display:block;width:100%;height:auto;transform:rotate(-4deg)}.tour-logo{display:block;height:22px;width:auto;margin:0 0 -6px auto;position:relative;z-index:1}',
    '.tour-name{color:#E9295D}',
    '.tour-body{padding:18px 22px 20px}.tour-body p{margin:0;font-size:14.5px;line-height:1.6;color:#4a4651}.tour.cover .tour-body{text-align:center}',
    // One frame for each step, filled as they are passed.
    '.tour-frames{display:flex;gap:4px;margin:18px 0 14px}.tour-frames i{flex:1;height:6px;border-radius:3px;background:#ebe8ef;transition:background .3s}.tour-frames i.done{background:var(--pink,#D92C62)}',
    '.tour-foot{display:flex;align-items:center;gap:8px}.tour-foot button{border:0;border-radius:999px;font:inherit;font-size:14px;font-weight:800;padding:12px 20px;cursor:pointer}',
    '.tour-skip{background:none;color:#77727f;padding-left:0!important;margin-right:auto}.tour-skip[hidden]+.tour-back{margin-left:auto}.tour-back{background:#f3f1f6;color:#1a1a1a}.tour-next{background:var(--pink,#D92C62);color:#fff}',
    '.tour-again{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:18px;background:#fff;border-radius:18px;padding:18px 20px}.tour-again b{display:block;font-size:15px}.tour-again span{font-size:13px;color:#77727f}',
    '@media (max-width:900px){.tour-card{left:12px!important;right:12px;width:auto;top:auto!important;bottom:12px}.tour-card.lit::before{display:none}.tour-card.up{top:12px!important;bottom:auto}.tour.cover .tour-card{top:50%!important;bottom:auto;transform:translateY(-50%)}}',
    // Short screens, such as a phone on its side: a smaller header so the buttons stay on screen.
    '@media (max-height:520px){.tour-top{padding-top:12px;padding-bottom:14px}.tour-ic{width:34px;height:34px}.tour-body{padding-top:12px;padding-bottom:14px}.tour-frames{margin:10px 0}.tour.cover .tour-top{padding:12px 22px 14px;gap:4px}.tour.cover .tour-ic{width:104px;height:auto}.tour-logo{height:16px}}',
    '@media (prefers-reduced-motion:reduce){.tour-hole,.tour-card,.tour-frames i{transition:none}}'
  ].join('');
  document.head.append(css);

  var link = function (route) { return document.querySelector('aside nav a[data-route="' + route + '"]'); };
  var shown = function (el) { return !!el && !el.hidden && getComputedStyle(el).display !== 'none'; };
  var icon = function (route) { var i = link(route) && link(route).querySelector('svg'); return i ? i.outerHTML : ''; };

  function steps() {
    var list = [
      { cover: true, title: 'Welcome to Crew', name: CREW.me && CREW.me.first, text: 'This is where the 24FPS team learns, makes things and talks. It takes under a minute to look round.' },
      { at: 'classroom', title: 'Classroom', text: 'Lessons and challenges. Hand in your work here and get feedback on it.' },
      { at: 'messages', title: 'Crew chat', text: 'Talk to the whole crew, a group or one person.' },
      { at: 'productions', title: 'Productions', text: 'The films we are making, who is on them and what is due.' },
      { at: 'dues', title: 'Dues', text: 'What you owe, what you have paid and your receipts.' },
      { at: 'members', title: 'Members', text: 'Everyone on the team. Open a card to see who they are.' },
      { at: 'profile', title: 'My profile', text: 'This is how others see you. Check your photo and bio, and add anything missing.' }
    ].filter(function (s) { return s.cover || shown(link(s.at)); });
    var todo = document.querySelector('.hm-start');
    list.push(todo ? { el: '.hm-start', title: 'Your turn', text: 'Start here lists your first few things to do. Anything already done is ticked.' }
      : { cover: true, title: 'You are set', text: 'Have a look round. You can take this tour again from the menu under your name.' });
    return list;
  }

  var sticker = function () {
    return typeof stkSvg === 'function' ? stkSvg({ title: 'CREW' }).replaceAll('#ec2a5a', '#1dbfa9') : '';
  };

  // The 24FPS wordmark, small at the top right of the sticker, as on the menu.
  var logo = function () {
    var img = document.querySelector('aside .logo img');
    return img ? '<img class="tour-logo" src="' + img.src + '" alt="24FPS">' : '';
  };

  function start() {
    if (document.querySelector('.tour')) return;
    var list = steps(), at = 0, later = 0;
    var box = document.createElement('div');
    box.className = 'tour';
    box.innerHTML = '<div class="tour-hole"></div><div class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-t"><div class="tour-top"><span class="tour-ic"></span><h2 id="tour-t"></h2></div><div class="tour-body"><p></p><div class="tour-frames" aria-hidden="true"></div><div class="tour-foot"><button type="button" class="tour-skip">Skip</button><button type="button" class="tour-back">Back</button><button type="button" class="tour-next"></button></div></div></div>';
    document.body.append(box);
    var hole = box.querySelector('.tour-hole'), card = box.querySelector('.tour-card'), next = box.querySelector('.tour-next');

    function target() {
      var s = list[at];
      if (s.el) return document.querySelector(s.el);
      return s.at ? link(s.at) : null;
    }
    // On a phone the menu is tucked away: it opens for the steps that point into it.
    var phone = function () { return window.innerWidth <= 700; };
    function menu() { document.body.classList.toggle('nav-open', phone() && !!list[at].at); }
    function place() {
      var el = target(), r = null;
      if (el) { el.scrollIntoView({ block: 'nearest' }); r = el.getBoundingClientRect(); }
      var pad = list[at].el ? 6 : 0, h = hole.style;
      h.left = (r ? r.left - pad : window.innerWidth / 2) + 'px';
      h.top = (r ? r.top - pad : window.innerHeight / 2) + 'px';
      h.width = (r ? r.width + pad * 2 : 0) + 'px';
      h.height = (r ? r.height + pad * 2 : 0) + 'px';
      var w = card.offsetWidth, tall = card.offsetHeight;
      // On a small screen the card sits at the bottom or the top, whichever leaves the list in view.
      var up = false;
      if (r && window.innerWidth <= 900 && list[at].at) {
        // Beside an item in the open menu, the card takes whichever end of the screen is clear of it.
        up = r.bottom > window.innerHeight - tall - 24;
      } else if (r && window.innerWidth <= 900 && list[at].el) {
        window.scrollBy({ top: r.top - 76, behavior: 'instant' });
        r = el.getBoundingClientRect();
        var room = window.innerHeight - tall - 24;
        up = r.bottom + pad > room && r.top - pad >= tall + 20;
        var from = r.top - pad, to = r.bottom + pad;
        if (!up) to = Math.min(to, room + 4);
        h.top = from + 'px';
        h.height = Math.max(0, to - from) + 'px';
      }
      card.classList.toggle('up', up);
      var left = r ? r.right + 20 : (window.innerWidth - w) / 2;
      var fits = r && !phone() && left + w < window.innerWidth - 8;
      if (!fits) left = (window.innerWidth - w) / 2;
      var top = fits ? Math.max(12, Math.min(r.top - 14, window.innerHeight - tall - 12))
        : r ? Math.max(12, window.innerHeight - tall - 12) : Math.max(12, (window.innerHeight - tall) / 2);
      card.classList.toggle('lit', !!fits);
      card.style.left = left + 'px';
      card.style.top = top + 'px';
      if (fits) card.style.setProperty('--arrow', Math.max(20, Math.min(tall - 36, r.top + Math.min(r.height, 44) / 2 - top - 8)) + 'px');
    }
    function draw() {
      var s = list[at];
      box.classList.toggle('cover', !!s.cover);
      box.querySelector('.tour-ic').innerHTML = s.cover ? logo() + sticker() : s.at ? icon(s.at) : icon('home');
      if (s.cover && window.sparkle) window.sparkle(box.querySelector('.tour-ic'));
      var h2 = box.querySelector('h2');
      h2.textContent = s.title;
      // Their own name, in the 24FPS red.
      if (s.name) { var who = document.createElement('span'); who.className = 'tour-name'; who.textContent = s.name; h2.append(', ', who); }
      box.querySelector('p').textContent = s.text;
      box.querySelector('.tour-frames').innerHTML = list.map(function (_, i) { return '<i' + (i <= at ? ' class="done"' : '') + '></i>'; }).join('');
      box.querySelector('.tour-back').hidden = !at;
      box.querySelector('.tour-skip').hidden = at === list.length - 1;
      next.textContent = at === 0 ? 'Show me round' : at === list.length - 1 ? 'Get started' : 'Next';
      menu();
      place();
      next.focus({ preventScroll: true });
      // Once more when the menu has finished sliding in or out.
      clearTimeout(later);
      later = setTimeout(place, 320);
    }
    function end() {
      window.removeEventListener('resize', place);
      document.removeEventListener('keydown', key, true);
      box.remove();
      clearTimeout(later);
      document.body.classList.remove('nav-open');
      if (typeof obMark === 'function') obMark('tour');
    }
    function key(e) {
      if (e.key === 'Escape') { e.stopPropagation(); end(); }
    }
    next.addEventListener('click', function () { if (at === list.length - 1) end(); else { at++; draw(); } });
    box.querySelector('.tour-back').addEventListener('click', function () { at--; draw(); });
    box.querySelector('.tour-skip').addEventListener('click', end);
    window.addEventListener('resize', place);
    document.addEventListener('keydown', key, true);
    draw();
  }

  function replay(e) {
    e.preventDefault();
    location.hash = '#home';
    setTimeout(start, 250);
  }
  // In the menu under their name, just above Settings.
  var gear = document.querySelector('.mm-head ~ a[href="#settings"]');
  if (gear) {
    var item = document.createElement('a');
    item.href = '#home';
    item.innerHTML = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M10 8.5l5.5 3.5-5.5 3.5z"/></svg>Take the tour';
    item.addEventListener('click', replay);
    gear.before(item);
  }
  var settings = document.querySelector('[data-view="settings"]');
  if (settings) {
    var row = document.createElement('div');
    row.className = 'tour-again';
    row.innerHTML = '<div><b>Welcome tour</b><span>A quick look round Crew.</span></div><button type="button" class="btn2">Take the tour</button>';
    row.querySelector('button').addEventListener('click', replay);
    settings.append(row);
  }

  if (CREW.signedIn && !CREW.pickName && !CREW.newEmail && !CREW.emailGone && !(CREW.prefs && CREW.prefs.ob && CREW.prefs.ob.tour)) setTimeout(start, 600);
});
