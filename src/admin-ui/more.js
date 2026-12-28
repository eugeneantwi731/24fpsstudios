// A page header keeps one main button. The other actions sit behind the three dots.
(function () {
  var css = document.createElement('style');
  css.textContent = '.tm-more{position:relative}.tm-more>summary{list-style:none;cursor:pointer;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;box-shadow:inset 0 0 0 1.5px var(--line);font-size:20px;font-weight:900;line-height:1}.tm-more>summary::-webkit-details-marker{display:none}.tm-more>summary:hover,.tm-more[open]>summary{background:#F4F2F6}'
    + '.tm-menu{position:absolute;z-index:30;left:0;top:46px;min-width:220px;padding:6px;border-radius:16px;background:#fff;box-shadow:0 0 0 1px var(--line),0 18px 40px -18px rgba(26,26,26,.35);display:flex;flex-direction:column}'
    + '.tm-menu>*{display:flex!important;align-items:center;gap:10px;width:100%;margin:0!important;height:auto!important;padding:10px 12px!important;border:0!important;border-radius:10px!important;background:none!important;box-shadow:none!important;justify-content:flex-start!important;text-align:left;font-size:14px;font-weight:700;color:var(--black)!important;white-space:nowrap}.tm-menu>*:hover{background:#F4F2F6!important}'
    + '.tm-acts:not(.tm-top>.tm-acts) .tm-menu{left:auto;right:0}';
  document.head.append(css);

  function tidy() {
    document.querySelectorAll('.tm-acts').forEach(function (bar) {
      var extras = [].filter.call(bar.children, function (c) { return !c.matches('.tm-edit,.tm-more'); });
      var more = bar.querySelector(':scope > .tm-more');
      if (!extras.length || (!more && extras.length < 2)) return;
      if (!more) {
        more = document.createElement('details');
        more.className = 'tm-more';
        more.innerHTML = '<summary aria-label="More actions" title="More actions">\u22EF</summary><div class="tm-menu"></div>';
        bar.append(more);
      }
      extras.forEach(function (e) { more.lastElementChild.append(e); });
    });
  }
  new MutationObserver(tidy).observe(document.documentElement, { childList: true, subtree: true });
  tidy();
  // Choosing something, clicking elsewhere or pressing Escape shuts the menu.
  function shut(keep) { document.querySelectorAll('.tm-more[open]').forEach(function (m) { if (m !== keep) m.open = false; }); }
  document.addEventListener('click', function (e) {
    var at = e.target.closest && e.target.closest('.tm-more');
    shut(e.target.closest && e.target.closest('.tm-menu') ? null : at);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') shut(null); });
})();

// Changed your mind about adding a link: a cross closes the box, and so does Escape. Nothing typed is kept.
(function () {
  var bars = '.ac-linkbar, .cw-lbar';
  function shut(bar) {
    var input = bar.querySelector('input');
    if (input) input.value = '';
    bar.hidden = true;
  }
  function add() {
    document.querySelectorAll(bars).forEach(function (bar) {
      if (bar.querySelector('[data-link-x]')) return;
      var x = document.createElement('button');
      x.type = 'button';
      x.setAttribute('data-link-x', '');
      x.setAttribute('aria-label', 'Close without adding a link');
      x.title = 'Cancel';
      x.textContent = '\u2715';
      x.style.cssText = 'flex:none;align-self:center;width:36px;height:36px;border:0;border-radius:50%;background:none;font-size:15px;font-weight:800;cursor:pointer';
      bar.append(x);
    });
  }
  new MutationObserver(add).observe(document.documentElement, { childList: true, subtree: true });
  add();
  document.addEventListener('click', function (e) {
    var x = e.target.closest && e.target.closest('[data-link-x]');
    if (x) shut(x.closest(bars));
  });
  document.addEventListener('keydown', function (e) {
    var bar = e.key === 'Escape' && e.target.closest && e.target.closest(bars);
    if (bar) { e.stopPropagation(); shut(bar); }
  }, true);
})();

// A numbered list beside the bulleted one, wherever there is one.
(function () {
  var keys = ['data-fmt', 'data-ch-fmt', 'data-wb-fmt'];
  var find = keys.map(function (k) { return 'button[' + k + '="insertUnorderedList"]'; }).join(',');
  function add() {
    document.querySelectorAll(find).forEach(function (bullets) {
      var next = bullets.nextElementSibling;
      // Some writing boxes already have one.
      if (next && next.hasAttribute('data-numbered') || bullets.parentElement.querySelector('[' + keys.join('="insertOrderedList"], [') + '="insertOrderedList"]')) return;
      var b = bullets.cloneNode(false);
      keys.forEach(function (k) { if (b.hasAttribute(k)) b.setAttribute(k, 'insertOrderedList'); });
      b.setAttribute('data-numbered', '');
      b.setAttribute('aria-label', 'Numbered list');
      b.title = 'Numbered list';
      b.innerHTML = '<span aria-hidden="true" style="font-size:14px;font-weight:900">1.</span>';
      bullets.after(b);
    });
  }
  new MutationObserver(add).observe(document.documentElement, { childList: true, subtree: true });
  add();
})();

// Something waiting is shown as the same pink tag as in the side menu, not a bare number.
(function () {
  var css = document.createElement('style');
  css.textContent = '.ap-tab b[data-waiting]{display:inline-block;min-width:20px;height:20px;padding:0 6px;margin-left:4px;border-radius:10px;background:var(--pink);color:#fff;font-size:11.5px;font-weight:900;line-height:20px;text-align:center}';
  document.head.append(css);
  function mark() {
    document.querySelectorAll('.ap-tab[data-k="new"] b, .ap-tab[data-k="pending"] b').forEach(function (b) {
      b.toggleAttribute('data-waiting', Number(b.textContent) > 0);
    });
  }
  new MutationObserver(mark).observe(document.documentElement, { childList: true, subtree: true });
  mark();
})();

// The hello on the home screen changes: by time of day, by the day, and from one visit to the next.
window.greeting = (function () {
  var picked;
  return function (now) {
    if (picked && !now) return picked;
    var at = now || new Date(), h = at.getHours(), day = at.getDay();
    var list = h < 5 ? ['Still up', 'Burning the midnight oil', 'Late night', 'Hello, night owl']
      : h < 12 ? ['Good morning', 'Rise and animate', 'Morning', 'Fresh start']
      : h < 17 ? ['Good afternoon', 'Keep it rolling', 'Hope your day is going well', 'Afternoon']
      : ['Good evening', 'Evening', 'Nice to see you tonight', 'Winding down'];
    list = list.concat(['Akwaaba', 'Welcome back', 'Hello', 'Good to see you']);
    if (day === 1) list.push('Happy Monday', 'New week, new frames');
    if (day === 5) list.push('Happy Friday');
    if (day === 0 || day === 6) list.push('Happy weekend');
    var words = list[Math.floor(Math.random() * list.length)];
    if (!now) picked = words;
    return words;
  };
})();

// Your own photo in the box with your name, and the logo on the Everyone group. Anyone without a photo keeps their initials.
(function () {
  var css = document.createElement('style');
  css.textContent = '.ch-all{background:url(/images/everyone-' + (/Crew/.test(document.title) ? 'crew' : 'admin') + '.svg) center/cover no-repeat!important;color:transparent!important}.ch-all>svg{visibility:hidden}.ch-all img~svg{display:none}';
  document.head.append(css);
  // The box with your name wears your own photo: the one on your account, or on your Team profile.
  var endsOf = function (name) { var w = String(name || '').toLowerCase().split(/\s+/).filter(Boolean); return w.length ? w[0] + ' ' + w[w.length - 1] : ''; };
  var broken = false;
  function myPhoto() {
    var crew = typeof CREW !== 'undefined', data = crew ? CREW : typeof DATA !== 'undefined' ? DATA : null;
    if (!data || !data.me) return '';
    var mine = crew ? data.me : data.account;
    if (mine && mine.photo) return mine.photo;
    var email = String(data.me.email || '').toLowerCase(), name = endsOf(data.me.name);
    var found = (data.members || []).find(function (m) {
      return m.photo && ((email && String(m.email || '').toLowerCase() === email) || endsOf(m.name || m.first + ' ' + m.last) === name);
    });
    return found ? found.photo : '';
  }
  function wear() {
    var photo = broken ? '' : myPhoto();
    if (!photo) return;
    document.querySelectorAll('.me .av').forEach(function (el) {
      if (el.querySelector('img')) return;
      var img = document.createElement('img');
      img.alt = '';
      img.style.cssText = 'width:100%;height:100%;border-radius:50%;object-fit:cover';
      img.onerror = function () { broken = true; img.remove(); };
      img.src = photo;
      el.textContent = '';
      el.append(img);
    });
  }
  new MutationObserver(wear).observe(document.documentElement, { childList: true, subtree: true });
  wear();
})();

// Smaller and larger text, on every editor that did not have it yet.
(function () {
  if (!/Crew/.test(document.title)) return;
  var SIZES = [13, 15, 18, 22, 28];
  function add() {
    document.querySelectorAll('.cw-tools, .pj-rtb, .bk-rtb, .an-comp .cw-ctools').forEach(function (bar) {
      if (bar.querySelector('.wb-szg')) return;
      var group = document.createElement('span');
      group.className = 'wb-szg tsz';
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', 'Text size');
      group.innerHTML = [[-1, 'Smaller text', 'A\u2212'], [1, 'Larger text', 'A+']].map(function (b) {
        return '<button type="button" data-tsize="' + b[0] + '" aria-label="' + b[1] + '" title="' + b[1] + '">' + b[2] + '</button>';
      }).join('');
      bar.append(group);
    });
  }
  var css = document.createElement('style');
  css.textContent = '.tsz{display:inline-flex;align-items:center;margin:0 2px;border-radius:10px;box-shadow:inset 0 0 0 1px rgba(26,26,26,.14);overflow:hidden}.tsz button{width:34px!important;height:32px!important;margin:0!important;border:0!important;border-radius:0!important;background:none;cursor:pointer;font:800 13px "Raleway",sans-serif!important;color:#4a4752}.tsz button:hover{background:#F4F2F6}';
  document.head.append(css);
  // Pressing the button must not lose the words that are selected.
  document.addEventListener('mousedown', function (e) { if (e.target.closest('[data-tsize]')) e.preventDefault(); }, true);
  document.addEventListener('click', function (e) {
    var button = e.target.closest('[data-tsize]');
    if (!button) return;
    e.preventDefault();
    var box = button.closest('.cw-rt, .cw-comp, .pj-rtw, .bk-rt');
    var editor = box && box.querySelector('[contenteditable="true"]');
    if (!editor) return;
    var picked = getSelection();
    if (!picked.rangeCount || !editor.contains(picked.anchorNode)) editor.focus();
    // With nothing selected, the line the cursor is on is resized.
    if (picked.isCollapsed) {
      var line = picked.anchorNode;
      while (line && line !== editor && line.parentNode !== editor) line = line.parentNode;
      if (!line || line === editor) return;
      var all = document.createRange();
      all.selectNodeContents(line);
      picked.removeAllRanges();
      picked.addRange(all);
    }
    if (picked.isCollapsed) return;
    var at = picked.anchorNode;
    if (at.nodeType === 1) at = at.childNodes[picked.anchorOffset] || at;
    while (at.nodeType === 1 && at.firstChild) at = at.firstChild;
    var now = parseFloat(getComputedStyle(at.nodeType === 1 ? at : at.parentElement).fontSize);
    var near = SIZES.reduce(function (best, size, i) { return Math.abs(size - now) < Math.abs(SIZES[best] - now) ? i : best; }, 0);
    var next = SIZES[Math.max(0, Math.min(SIZES.length - 1, near + Number(button.dataset.tsize)))];
    document.execCommand('styleWithCSS', false, false);
    document.execCommand('fontSize', false, '7');
    var made = [...editor.querySelectorAll('font[size="7"]')].map(function (font) {
      var span = document.createElement('span');
      span.style.fontSize = next + 'px';
      span.append(...font.childNodes);
      span.querySelectorAll('[style]').forEach(function (inner) { inner.style.fontSize = ''; });
      font.replaceWith(span);
      return span;
    });
    if (made.length) {
      var again = document.createRange();
      again.setStartBefore(made[0]);
      again.setEndAfter(made[made.length - 1]);
      picked.removeAllRanges();
      picked.addRange(again);
    }
    editor.dispatchEvent(new Event('input', { bubbles: true }));
  });
  new MutationObserver(add).observe(document.documentElement, { childList: true, subtree: true });
  add();
})();

// Which of the two you are signing in to: its sticker under the 24FPS logo, the one the sidebar wears.
(function () {
  var crew = /Crew/.test(document.title);
  var css = document.createElement('style');
  // Centred, but a tall card starts at the top, so the logo is never cut off.
  css.textContent = '.login{justify-content:safe center!important}.l-stk{display:block;width:170px;margin:-4px auto 10px;transform:rotate(-4deg)}.l-stk svg{display:block;width:100%;height:auto}';
  document.head.append(css);
  function add() {
    var title = document.querySelector('.l-art h1');
    if (!title || typeof stkSvg !== 'function' || document.querySelector('.l-stk')) return;
    var sticker = document.createElement('span');
    sticker.className = 'l-stk';
    sticker.setAttribute('role', 'img');
    sticker.setAttribute('aria-label', crew ? 'Crew' : 'Admin');
    sticker.innerHTML = stkSvg({ title: crew ? 'CREW' : 'ADMIN' }).replaceAll('#ec2a5a', crew ? '#1dbfa9' : '#ec2a5a');
    title.before(sticker);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add);
  else add();
})();

// The little stars round the Crew and Admin stickers sparkle.
(function () {
  var css = document.createElement('style');
  css.textContent = '.spk{transform-box:fill-box;transform-origin:center;animation:spk 1.8s ease-in-out infinite}.spk.s1{animation-delay:-.6s}.spk.s2{animation-delay:-1.2s}@keyframes spk{0%,100%{scale:1;rotate:0deg;opacity:1}50%{scale:.4;rotate:60deg;opacity:.5}}@media (prefers-reduced-motion:reduce){.spk{animation:none}}';
  document.head.append(css);
  // A star is placed by its own transform, so that moves to a wrapper and the star is free to turn in place.
  function add(root) {
    (root || document).querySelectorAll('.fsx-stk path[transform]').forEach(function (star, i) {
      var holder = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      holder.setAttribute('transform', star.getAttribute('transform'));
      star.removeAttribute('transform');
      star.setAttribute('class', 'spk s' + (i % 3));
      star.replaceWith(holder);
      holder.append(star);
    });
  }
  // For a sticker drawn later, such as the one on the Crew tour.
  window.sparkle = add;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(function () { add(); }); });
  else setTimeout(function () { add(); });
})();

// The side panel: only its links scroll. The logo, Open Crew or Open admin and your name stay put,
// and scrolling on the panel never drags the page behind it along.
(function () {
  var css = document.createElement('style');
  css.textContent = '@media (max-width:700px){aside{overflow:visible!important;height:100dvh!important}aside>*{flex-shrink:0}.side-tg{display:none!important}aside nav{flex:1 1 auto!important;min-height:0;overflow-y:auto!important;overflow-x:hidden;overscroll-behavior:contain;margin-top:18px}body.nav-open{overflow:hidden}}@media (max-width:700px) and (max-height:520px){aside{overflow-y:auto!important;overscroll-behavior:contain}aside nav{flex:none!important;overflow:visible!important}}';
  document.head.append(css);
  // Whether anything between where they scrolled and the panel can still move that way.
  function moves(from, panel, down) {
    for (var el = from; el && el !== document.body; el = el.parentElement) {
      var room = el.scrollHeight - el.clientHeight;
      if (room > 1 && /auto|scroll/.test(getComputedStyle(el).overflowY) && (down ? el.scrollTop < room - 1 : el.scrollTop > 0)) return true;
      if (el === panel) return false;
    }
    return false;
  }
  function hold() {
    var panel = document.querySelector('aside');
    if (!panel) return;
    var y = 0;
    panel.addEventListener('wheel', function (e) {
      if (!e.ctrlKey && e.deltaY && !moves(e.target, panel, e.deltaY > 0)) e.preventDefault();
    }, { passive: false });
    panel.addEventListener('touchstart', function (e) { y = e.touches[0].clientY; }, { passive: true });
    panel.addEventListener('touchmove', function (e) {
      var now = e.touches[0].clientY, down = now < y;
      if (e.touches.length === 1 && !moves(e.target, panel, down)) e.preventDefault();
      y = now;
    }, { passive: false });
    // The dimmed page behind an open menu stays still too.
    var scrim = document.querySelector('.scrim');
    if (scrim) scrim.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hold);
  else hold();
})();

// Moving between Crew and the admin: say where they are going before the page changes.
(function () {
  var css = document.createElement('style');
  css.textContent = '.sw-go{position:fixed;inset:0;z-index:4000;background:#1a1a1a;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:24px;text-align:center;font-size:18px;font-weight:900}' +
    '.sw-go span{display:block;width:min(230px,60vw);line-height:0;transform:rotate(-4deg)}.sw-go span svg{display:block;width:100%;height:auto}' +
    // Something moves the whole time, so it is plain that the other side is on its way.
    '.sw-go span{animation:swPop .45s cubic-bezier(.2,1.6,.4,1) both,swBob 1.1s ease-in-out .45s infinite alternate}' +
    '.sw-go i{display:block;width:min(230px,60vw);height:6px;border-radius:99px;background:rgba(255,255,255,.14);overflow:hidden}.sw-go i b{display:block;height:100%;border-radius:99px;background:#ec2a5a;animation:swBar .9s cubic-bezier(.3,.6,.4,1) both}' +
    '@keyframes swPop{from{transform:scale(.5) rotate(-12deg);opacity:0}to{transform:rotate(-4deg);opacity:1}}@keyframes swBob{to{transform:rotate(-4deg) translateY(-8px)}}@keyframes swBar{from{width:6%}to{width:100%}}' +
    '@media (prefers-reduced-motion:reduce){.sw-go span{animation:none}}';
  document.head.append(css);

  function show(to) {
    if (document.querySelector('.sw-go')) return;
    var admin = /\/\/admin\./.test(to), box = document.createElement('div');
    box.className = 'sw-go';
    box.setAttribute('role', 'status');
    if (typeof stkSvg === 'function') {
      var mark = document.createElement('span');
      mark.innerHTML = stkSvg({ title: admin ? 'ADMIN' : 'CREW' }).replaceAll('#ec2a5a', admin ? '#ec2a5a' : '#1dbfa9');
      mark.setAttribute('aria-hidden', 'true');
      box.append(mark);
      if (window.sparkle) window.sparkle(mark);
    }
    var bar = document.createElement('i');
    bar.setAttribute('aria-hidden', 'true');
    bar.innerHTML = '<b></b>';
    box.append(admin ? 'Opening the admin' : 'Opening Crew', bar);
    document.body.append(box);
    // Long enough to be read, even when the other side loads at once.
    setTimeout(function () { location.href = to; }, 900);
  }

  var asked = '';
  // On window, so that the "Leave without saving?" question has had its say first.
  window.addEventListener('click', function (e) {
    var link = e.target.closest('[data-admin-sw],[data-crew-sw]');
    if (link) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
      asked = link.href;
      if (!e.defaultPrevented) { e.preventDefault(); show(link.href); }
    }
  });
  // "Leave anyway" on that question moves on by itself; this covers the wait with the same screen.
  window.addEventListener('click', function (e) {
    if (asked && e.target.closest('[data-sw-go]')) show(asked);
  });
  // Coming back with the Back button must not find the screen still up.
  window.addEventListener('pageshow', function () {
    var old = document.querySelector('.sw-go');
    if (old) old.remove();
  });
})();

// The number on the installed Crew icon: unread chats and notifications, as the screen counts them.
(function () {
  if (!/Crew/.test(document.title) || !navigator.setAppBadge) return;
  var last = -1;
  function count() {
    if (typeof CREW === 'undefined' || !CREW.signedIn) return 0;
    var chat = document.querySelector('aside a[data-route="messages"] .n:not([hidden])');
    var news = 0;
    try { news = ntfLog().filter(function (x) { return !NTF.seen[x.k]; }).length; } catch (e) {}
    return (chat ? Number(chat.textContent) || 0 : 0) + news;
  }
  function show() {
    var n = count();
    if (n === last) return;
    last = n;
    (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(function () {});
  }
  setInterval(show, 3000);
  document.addEventListener('visibilitychange', show);
})();

// An open chat on a small screen fills it: the name stays at the top, the typing box at the bottom and only the messages scroll.
(function () {
  var css = document.createElement('style');
  css.textContent = '@media (max-width:900px){html.ch-open,html.ch-open body{overflow:hidden!important;overscroll-behavior:none}' +
    'html.ch-open .ch-wrap.show-detail .ap-detail{position:fixed!important;left:0;right:0;top:var(--ch-top,70px);height:var(--ch-h,calc(100dvh - 70px))!important;min-height:0!important;max-height:none!important;margin:0!important;border-radius:0!important;border:0!important;z-index:19;background:#fff;padding:10px 14px calc(10px + env(safe-area-inset-bottom))!important}' +
    'html.ch-open .ch-wrap .ch-msgs{overscroll-behavior:contain}' +
    // The page's own title and filters sit above the chat; they step aside.
    'html.ch-open :has(~.ch-wrap.show-detail){visibility:hidden!important}}' +
    '@media (max-width:700px){html.ch-open main>.top{display:none}}' +
    // A phone on its side has little height: the typing tools give up their room.
    '@media (max-width:900px) and (max-height:520px){html.ch-open .ch-head{padding-bottom:6px}html.ch-open .ch-hrow .ini{width:34px;height:34px}html.ch-open .ch-msgs{padding:6px 2px}}';
  // With the keyboard up the chat takes all the space above it, and the text is large enough that phones do not zoom in.
  css.textContent += '@media (max-width:900px){html.ch-open [contenteditable],html.ch-open input,html.ch-open textarea{font-size:16px!important}' +
    'html.ch-open.ch-kbd .ch-wrap.show-detail .ap-detail{z-index:60;padding-top:4px!important;padding-bottom:6px!important}' +
    'html.ch-open.ch-kbd .ap-detail .ad-back{display:none!important}html.ch-open.ch-kbd .ch-head{padding-bottom:6px}html.ch-open.ch-kbd .ch-hrow .ini{width:32px;height:32px}html.ch-open.ch-kbd .ch-msgs{padding:6px 2px}}';
  document.head.append(css);
  // Android shrinks the page for the keyboard instead of covering it.
  var meta = document.querySelector('meta[name="viewport"]');
  if (meta && meta.content.indexOf('interactive-widget') < 0) meta.content += ', interactive-widget=resizes-content';
  // The apps never zoom: a zoomed screen leaves things cut off with no clear way back.
  if (meta && meta.content.indexOf('maximum-scale') < 0) meta.content += ', maximum-scale=1, user-scalable=no';
  css.textContent += 'html,body{touch-action:pan-x pan-y}';
  // iPhones ignore the line above for two fingers, so the pinch is stopped as it starts.
  ['gesturestart', 'gesturechange'].forEach(function (name) { document.addEventListener(name, function (e) { e.preventDefault(); }, { passive: false }); });
  var touch = window.matchMedia('(pointer:coarse)');
  function typingIn(open) {
    var el = document.activeElement;
    return touch.matches && !!el && open.contains(el) && (el.isContentEditable || /^(INPUT|TEXTAREA)$/.test(el.tagName));
  }
  // Only what has something to scroll may be dragged: otherwise the phone slides the whole page about under the chat.
  function scrolls(el) {
    for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      var tall = el.scrollHeight > el.clientHeight + 1, wide = el.scrollWidth > el.clientWidth + 1;
      if (!tall && !wide) continue;
      var style = getComputedStyle(el);
      if ((tall && /auto|scroll/.test(style.overflowY)) || (wide && /auto|scroll/.test(style.overflowX))) return true;
    }
    return false;
  }
  document.addEventListener('touchmove', function (e) {
    if (e.cancelable && document.documentElement.classList.contains('ch-open') && e.target.closest && e.target.closest('.ch-wrap') && !scrolls(e.target)) e.preventDefault();
  }, { passive: false });
  var waiting = false, pinned = null, height0 = 0;
  function fit() {
    waiting = false;
    var open = [].find.call(document.querySelectorAll('.ch-wrap.show-detail'), function (el) { return el.offsetParent !== null; });
    var on = !!open && window.innerWidth <= 900, root = document.documentElement;
    if (on !== root.classList.contains('ch-open')) {
      if (on) window.scrollTo(0, 0);
      root.classList.toggle('ch-open', on);
    }
    if (!on) { root.classList.remove('ch-kbd'); return; }
    // The add menu and the emoji panel stand where the keyboard does, so the chat keeps the same room for them.
    var typing = typingIn(open) || (touch.matches && !!open.querySelector('.ch-under')), list = open.querySelector('.ch-msgs');
    // Someone reading the latest messages stays on them when the room changes, and only then: this runs
    // on every change to the page, and pinning each time pulls the chat out from under their finger.
    var room = list ? list.clientHeight : 0, had = list && list === pinned ? height0 : room;
    var atEnd = list && list.scrollHeight - list.scrollTop - room - Math.max(0, had - room) < 80;
    root.classList.toggle('ch-kbd', typing);
    // Below the bar at the top, and above the keyboard when it is up.
    var bar = document.querySelector('.mbar') || document.querySelector('main>.top'), view = window.visualViewport;
    var top = bar && bar.offsetParent !== null ? Math.max(0, Math.round(bar.getBoundingClientRect().bottom)) : 0;
    var from = view ? Math.round(view.offsetTop) : 0, height = view ? Math.round(view.height) : window.innerHeight;
    // While typing the bar at the top gives up its room too.
    root.style.setProperty('--ch-top', (typing ? from : top) + 'px');
    root.style.setProperty('--ch-h', (typing ? height : from + height - top) + 'px');
    pinned = list;
    height0 = list ? list.clientHeight : 0;
    if (atEnd && height0 !== had) requestAnimationFrame(function () { list.scrollTop = list.scrollHeight; });
  }
  function soon() { if (!waiting) { waiting = true; requestAnimationFrame(fit); } }
  new MutationObserver(soon).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  window.addEventListener('resize', soon);
  window.addEventListener('hashchange', soon);
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', soon); window.visualViewport.addEventListener('scroll', soon); }
  // Phones report the keyboard's last movement late, or not at all, so the room is measured again once it has settled.
  function settle() { soon(); setTimeout(soon, 400); setTimeout(soon, 900); }
  document.addEventListener('focusin', settle);
  // A moment later, so that pressing Send does not make the chat jump before the press lands.
  document.addEventListener('focusout', function () { setTimeout(settle, 250); });
  soon();
})();

// Message tools stay inside the screen, and picking messages (hold one, or Select) has its own bar.
(function () {
  var css = document.createElement('style');
  css.textContent = '.ch-m .ch-acts,.ch-m .ch-mmenu{right:auto;left:8px}.ch-m.ch-mine .ch-acts,.ch-m.ch-mine .ch-mmenu{left:auto;right:8px}' +
    '.ch-m.picked{background:#FFE9F0;border-radius:14px;box-shadow:0 0 0 4px #FFE9F0}.ch-m.picked .ch-acts{display:none!important}' +
    '.ch-selbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 12px;border-top:1px solid var(--line)}.ch-selbar b{margin-right:auto;font-size:14px}' +
    '.ch-clear{margin-left:8px;width:22px;height:22px;border-radius:50%;font-size:15px;line-height:1;color:var(--muted);vertical-align:middle}.ch-clear:hover{background:rgba(26,26,26,.08)}' +
    '.ch-logrow{padding:10px 0;border-bottom:1px solid var(--line)}.ch-logrow small{display:block;color:var(--muted);font-weight:700;font-size:12px}.ch-logrow p{margin:4px 0;white-space:pre-wrap;overflow-wrap:anywhere}.ch-logrow a{margin-right:8px;color:var(--pink);font-weight:800}' +
    '@media (pointer:coarse){.ch-msgs .ch-b{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}' +
    // once a message is picked, holding its words selects part of the text
    '.ch-msgs .ch-m.picked .ch-b{-webkit-user-select:text;user-select:text;-webkit-touch-callout:default}}';
  document.head.appendChild(css);
})();

// Typing shortcuts, as in WhatsApp: *bold*, _italic_, ~crossed out~, ```fixed width```,
// and "1. ", "- " or "> " at the start of a line.
(function () {
  var css = document.createElement('style');
  css.textContent = '.ms-rich code,[contenteditable] code{font-family:"DM Mono",monospace;font-size:.92em;background:rgba(26,26,26,.07);border-radius:5px;padding:1px 4px}' +
    '.ms-rich blockquote,[contenteditable] blockquote{margin:4px 0;padding-left:10px;border-left:3px solid #D92C62}' +
    // The signs that did the formatting stay while the message is being written, faded.
    '[data-md]{opacity:.35;font-weight:400;font-style:normal;text-decoration:none}';
  document.head.appendChild(css);

  var marks = { '*': 'b', '_': 'i', '~': 's', '```': 'code' };
  var busy = false;
  function select(node, from, to) {
    var r = document.createRange();
    r.setStart(node, from);
    r.setEnd(node, to);
    var s = getSelection();
    s.removeAllRanges();
    s.addRange(r);
  }
  document.addEventListener('input', function (e) {
    var box = e.target.closest && e.target.closest('[contenteditable]');
    if (busy || !box) return;
    tidy(box, /^delete/.test(e.inputType || ''));
    if (!e.data || !/^insert/.test(e.inputType || '')) return;
    // Just after the keystroke: the browser refuses to change the text while it is still typing it.
    var typed = e.data;
    setTimeout(function () { shortcut(typed); }, 0);
  });
  // An emptied box starts plain again, and a pair that has lost a sign loses its formatting.
  function tidy(box, deleting) {
    if (deleting && !box.textContent.replace(/\u200b/g, '') && !box.querySelector('img')) {
      // An empty bullet, quote or bold left behind would otherwise stay for every message after.
      if (box.innerHTML) box.innerHTML = '';
      // A moment later: the browser will not change styles while it is still deleting.
      if (document.queryCommandState) setTimeout(function () {
        if (!box.textContent && box.contains(getSelection().anchorNode)) ['bold', 'italic', 'strikeThrough'].forEach(function (c) { if (document.queryCommandState(c)) document.execCommand(c); });
      }, 0);
      return;
    }
    box.querySelectorAll('[data-md]').forEach(function (sign) {
      var pair = sign.parentNode, mark = sign.getAttribute('data-md');
      if (!pair || pair === box) return sign.replaceWith.apply(sign, sign.childNodes);
      var ends = Array.prototype.filter.call(pair.childNodes, function (n) { return n.nodeType === 1 || n.textContent; });
      var whole = function (n) { return n && n.nodeType === 1 && n.getAttribute('data-md') === mark && n.textContent === mark; };
      if (ends.length > 2 && whole(ends[0]) && whole(ends[ends.length - 1])) return;
      var s = getSelection(), node = s.anchorNode, at = s.anchorOffset;
      pair.querySelectorAll('[data-md]').forEach(function (n) { n.replaceWith.apply(n, n.childNodes); });
      pair.replaceWith.apply(pair, pair.childNodes);
      if (node && node.nodeType === 3 && box.contains(node)) s.collapse(node, Math.min(at, node.length));
    });
  }
  // The first sign put in last, in front of words that already end in one: the pair, and where it starts and ends.
  function opened(node, before, at) {
    var lead = /(^|[\s\u00a0(])(```|[*_~])$/.exec(before);
    if (!lead) return null;
    var sign = lead[2], close = sign.replace(/\*/g, '\\*');
    var rest = new RegExp('^(?![\\s\\u00a0])([^*_~`]*[^\\s\\u00a0*_~`])' + close + '(?=$|[\\s\\u00a0\\u200b).,!?:;])').exec(node.textContent.slice(at));
    return rest ? [sign, rest[1], at - sign.length, at + rest[0].length] : null;
  }
  function shortcut(typed) {
    var s = getSelection(), node = s.anchorNode, at = s.anchorOffset;
    if (!s.isCollapsed || !node || node.nodeType !== 3 || node.parentNode.closest('code,a,[data-md]')) return;
    var before = node.textContent.slice(0, at);
    busy = true;
    var pair;
    var start = /^(1\.|-|\*|>)[ \u00a0]$/.exec(before);
    var first = !node.previousSibling || node.previousSibling.nodeName === 'BR';
    var found = /(^|[\s\u00a0(])(```|[*_~])(?![\s\u00a0])([^*_~`]*[^\s\u00a0*_~`])\2$/.exec(before);
    if (/[ \u00a0]$/.test(typed) && start && first && !node.parentNode.closest('li,blockquote')) {
      select(node, 0, at);
      document.execCommand('delete');
      if (start[1] === '>') document.execCommand('formatBlock', false, '<blockquote>');
      else document.execCommand(start[1] === '1.' ? 'insertOrderedList' : 'insertUnorderedList');
    } else if (found || (pair = opened(node, before, at))) {
      var used = found ? [found[2], found[3], at - found[0].length + found[1].length, at] : pair;
      var words = used[1].replace(/&/g, '&amp;').replace(/</g, '&lt;');
      var tag = marks[used[0]];
      select(node, used[2], used[3]);
      // In a chat the signs stay, faded, and come off when the message is sent.
      var sign = node.parentNode.closest('[data-ch-ed]') ? '<span data-md="' + used[0] + '">' + used[0] + '</span>' : '';
      // The empty space after it keeps what is typed next plain.
      document.execCommand('insertHTML', false, '<' + tag + '>' + sign + words + sign + '</' + tag + '>\u200b');
    }
    busy = false;
  }
})();

// The side panel: the logo is not a link, nothing runs under the divider above the switch,
// and on a phone the scroll bar no longer sits on the current page.
(function () {
  var css = document.createElement('style');
  css.textContent = 'aside .logo,aside .logo-sub{pointer-events:none;cursor:default}' +
    '@media (max-width:700px){aside>nav{flex:1 1 auto!important;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-width:none}' +
    'aside>nav::-webkit-scrollbar{display:none}aside>nav>*{flex:none}}' +
    'aside .crew-sw{margin-top:18px!important}';
  document.head.appendChild(css);
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('aside .logo').forEach(function (l) { l.tabIndex = -1; });
  });
})();

// Once the page has loaded, its parts ease into place, one just after another. Only that first time.
(function () {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  var html = document.documentElement;
  var css = document.createElement('style');
  // "backwards" leaves nothing behind afterwards, so fixed panels inside a page keep their place.
  css.textContent = '@keyframes pgIn{from{opacity:0;transform:translateY(14px)}}' +
    'html.pg-in main>.top{animation:pgIn .45s cubic-bezier(.2,.7,.3,1) backwards}' +
    'html.pg-in main>:not(.top)>*{animation:pgIn .5s cubic-bezier(.2,.7,.3,1) .06s backwards}' +
    'html.pg-in main>:not(.top)>:nth-child(2){animation-delay:.13s}html.pg-in main>:not(.top)>:nth-child(3){animation-delay:.2s}' +
    'html.pg-in main>:not(.top)>:nth-child(n+4){animation-delay:.27s}';
  document.head.appendChild(css);
  html.classList.add('pg-in');
  addEventListener('load', function () { setTimeout(function () { html.classList.remove('pg-in'); }, 900); });
})();

// The handle that closes the side panel stays in view when the panel is open on a phone.
(function () {
  var css = document.createElement('style');
  css.textContent = '@media (max-width:700px){aside .side-tg{display:grid!important;position:absolute;top:14px;right:10px;z-index:2}}';
  document.head.appendChild(css);
})();

// The top bar buttons answer the first touch. A phone can show a button pressed and then drop the click,
// for instance when the touch also stops a page that was still gliding.
(function () {
  var css = document.createElement('style');
  // A touch screen has no hover, so a button must not stay dark after it has been tapped.
  css.textContent = '@media (hover:none){.mbar .mbtn:hover:not(:active){background:#fff;color:var(--black)}}';
  document.head.append(css);
  var start = null;
  document.addEventListener('touchstart', function (e) {
    var button = e.target.closest && e.target.closest('.mbar button');
    start = button && e.touches.length === 1 ? { button: button, x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    var was = start;
    start = null;
    if (!was || !e.cancelable) return;
    var at = e.changedTouches[0];
    if (Math.hypot(at.clientX - was.x, at.clientY - was.y) > 24) return;
    // Stops the phone's own click, so it is not pressed twice.
    e.preventDefault();
    was.button.click();
  }, { passive: false });
})();
