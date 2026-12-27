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

// Anyone without a photo, and any group without one, gets the same drawing until a photo is added.
(function () {
  var css = document.createElement('style');
  css.textContent = '.pic-default{background:url(/images/profile-avatar.svg) center/cover no-repeat!important;color:transparent!important}.pic-default>svg{visibility:hidden}';
  // The Everyone group wears the logo, saying which of the two it is.
  css.textContent += '.pic-default.ch-all{background-image:url(/images/everyone-' + (/Crew/.test(document.title) ? 'crew' : 'admin') + '.svg)!important}';
  document.head.append(css);
  // People who write in, or apply, are not members, so they keep their initials.
  // In the admin "messages" is the website's inbox; in Crew it is the chat, where everyone is a member.
  var outsiders = /Crew/.test(document.title) ? '[data-view="applications"]' : '[data-view="messages"], [data-view="applications"]';
  function mark() {
    document.querySelectorAll('.ini, .tm-photo, .av, .ph-ini').forEach(function (el) {
      // A spot holding an icon is not a person: a classwork star or a dues wallet stays itself. Only a group's icon counts.
      var svg = el.querySelector('svg'), use = svg && svg.querySelector('use');
      var icon = !!svg && !(use && use.getAttribute('href') === '#team');
      var bare = !el.querySelector('img') && !icon && !el.closest(outsiders) && !el.closest('.ph-thumb');
      if (el.classList.contains('pic-default') !== bare) el.classList.toggle('pic-default', bare);
    });
  }
  new MutationObserver(mark).observe(document.documentElement, { childList: true, subtree: true });
  mark();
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

// Which of the two you are signing in to: its sticker under the 24fps logo, the one the sidebar wears.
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
