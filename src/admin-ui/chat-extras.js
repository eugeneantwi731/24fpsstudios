// What WhatsApp people expect from a chat, on top of Crew chat and Admin chat: message info,
// stars, joined and left lines, previews, a viewer for photos and video, swipe to reply and
// a gallery of everything shared. It dresses the chat after each redraw.
document.addEventListener('DOMContentLoaded', function () {
  var chat = typeof CHAT !== 'undefined' ? CHAT : typeof TCHAT !== 'undefined' ? TCHAT : null;
  if (!chat || !chat.cfg) return;
  var cfg = chat.cfg, root = cfg.root, ME = cfg.me;

  var VIDEO = /\.(mp4|webm|mov|m4v|ogv)($|\?)/i, IMAGE = /\.(png|jpe?g|gif|webp|avif)($|\?)/i;
  var el = function (tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  var button = function (cls, text, run) {
    var b = el('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', run);
    return b;
  };
  var person = function (k) { return cfg.people.find(function (p) { return p.k === k; }) || { k: k, name: 'Someone' }; };
  var name = function (k) { return k === ME ? 'You' : person(k).name; };
  var when = function (ts) { return new Date(ts).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }); };
  var openConv = function () {
    var d = root.querySelector('[data-c]');
    return d && cfg.convs.find(function (c) { return String(c.id) === d.dataset.c; });
  };
  var msgOf = function (node) {
    var c = openConv(), m = node.closest('.ch-m, .ch-sys');
    return c && m && c.msgs.find(function (x) { return 'chm-' + x.id === m.id; });
  };
  var shown = function (c) { return c.msgs.filter(function (m) { return !m.gone && (c._hid || []).indexOf(m.id) < 0; }); };
  var starred = function (c, m) { return Boolean(cfg.star && cfg.star.has(c.id + ':' + m.id)); };
  var links = function (m) {
    var box = el('div');
    box.innerHTML = m.text || '';
    var found = Array.from(box.querySelectorAll('a[href]'), function (a) { return a.getAttribute('href'); });
    (box.textContent.match(/https?:\/\/[^\s<>"]+/g) || []).forEach(function (u) { found.push(u.replace(/[.,!?)\]]+$/, '')); });
    return found.filter(function (u, i) { return /^https?:\/\//i.test(u) && found.indexOf(u) === i; });
  };
  var media = function (m) {
    return (m.img || []).map(function (g) { return { n: g.n || 'photo', url: g.src, video: false }; })
      .concat((m.files || []).filter(function (f) { return f.url && (VIDEO.test(f.n) || IMAGE.test(f.n)); })
        .map(function (f) { return { n: f.n, url: f.url, video: VIDEO.test(f.n) }; }));
  };
  var docs = function (m) { return (m.files || []).filter(function (f) { return !VIDEO.test(f.n) && !IMAGE.test(f.n); }); };
  var youtube = function (u) { var x = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/))([\w-]{11})/.exec(u); return x && x[1]; };

  // ── panels over the page ──
  var sheet = null;
  function close() { if (sheet) sheet.remove(); sheet = null; }
  function open(title, cls) {
    close();
    sheet = el('div', 'cx-ov ' + (cls || ''));
    var card = el('div', 'cx-card'), head = el('div', 'cx-head'), body = el('div', 'cx-body');
    head.append(el('b', null, title), button('cx-x', '×', close));
    head.lastChild.setAttribute('aria-label', 'Close');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', title);
    card.append(head, body);
    sheet.append(card);
    sheet.addEventListener('click', function (e) { if (e.target === sheet) close(); });
    document.body.append(sheet);
    return { card: card, body: body };
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  window.addEventListener('hashchange', close);

  // Doing something to a message uses the chat's own buttons.
  function act(id, what) {
    close();
    var m = document.getElementById('chm-' + id);
    if (!m) return;
    var press = function (sel) { var b = document.querySelector('#chm-' + id + ' ' + sel); if (b) b.click(); };
    if (what === 'reply') press('[data-ch-reply]');
    else if (what === 'react') press('[data-ch-emo]');
    else if (what === 'forward') { press('[data-ch-mm]'); setTimeout(function () { press('[data-ch-fwd]'); }, 60); return; }
    var now = document.getElementById('chm-' + id);
    if (now) { now.scrollIntoView({ block: 'center' }); now.classList.add('flash'); setTimeout(function () { now.classList.remove('flash'); }, 1600); }
  }

  function view(m, item) {
    var p = open(name(m.from) + ' · ' + when(m.ts), 'cx-view');
    var stage = el('div', 'cx-stage'), thing = el(item.video ? 'video' : 'img');
    thing.src = item.url;
    if (item.video) {
      thing.controls = true;
      thing.autoplay = true;
      thing.playsInline = true;
    } else thing.alt = item.n;
    stage.append(thing);
    p.body.append(stage);
    if (item.video) {
      var speeds = el('div', 'cx-speed');
      [0.5, 1, 1.5, 2].forEach(function (s) {
        var b = button(s === 1 ? 'on' : '', s + '×', function () {
          thing.playbackRate = s;
          Array.from(speeds.children).forEach(function (x) { x.classList.toggle('on', x === b); });
        });
        speeds.append(b);
      });
      p.body.append(speeds);
    }
    var row = el('div', 'cx-acts');
    [['Reply', 'reply'], ['React', 'react'], ['Forward', 'forward'], ['Show in chat', 'show']].forEach(function (a) {
      row.append(button('', a[0], function () { act(m.id, a[1]); }));
    });
    if (navigator.share) row.append(button('', 'Share', function () {
      navigator.share({ url: new URL(item.url, location.href).href, title: item.n }).catch(function () {});
    }));
    var save = el('a', null, 'Download');
    save.href = item.url;
    save.download = item.n;
    save.target = '_blank';
    save.rel = 'noopener';
    row.append(save);
    p.body.append(row);
  }

  function info(c, m) {
    var p = open('Message info');
    var keys = (c.kind === 'group' && c.all ? cfg.people.filter(function (x) { return !x.gone; }).map(function (x) { return x.k; }) : c.members || [])
      .filter(function (k) { return k !== m.from; });
    var mineOff = cfg.rcptOff && cfg.rcptOff.has(ME);
    var read = [], got = [], not = [];
    keys.forEach(function (k) {
      var hidden = mineOff || (cfg.rcptOff && cfg.rcptOff.has(k));
      if (!hidden && (m.read || []).indexOf(k) >= 0) read.push(k);
      else if ((m.read || []).indexOf(k) >= 0 || ((cfg.got || {})[k] || 0) >= m.ts) got.push(k);
      else not.push(k);
    });
    p.body.append(el('p', 'cx-note', 'Sent ' + when(m.ts)));
    [['Read by', read], ['Delivered to', got], ['Not delivered yet', not]].forEach(function (g) {
      p.body.append(el('h4', null, g[0] + ' ' + g[1].length));
      g[1].forEach(function (k) { p.body.append(el('div', 'cx-row', person(k).name)); });
      if (!g[1].length) p.body.append(el('p', 'cx-note', 'Nobody'));
    });
    if (mineOff) p.body.append(el('p', 'cx-note', 'You have read receipts off, so you cannot see who has read it.'));
  }

  function toggleStar(c, m) {
    cfg.star = cfg.star || new Set();
    var k = c.id + ':' + m.id;
    if (cfg.star.has(k)) cfg.star.delete(k); else cfg.star.add(k);
    chat.draw('keep');
  }

  function gallery(c, start) {
    var p = open(start === 'Starred' ? 'Starred messages' : 'Media, links and docs', 'cx-gal');
    var tabs = el('div', 'cx-tabs'), list = el('div'), foot = el('div', 'cx-acts');
    var tab = start || 'Media', picking = false, picked = new Set();
    var toChat = function (m) { return button('cx-go', 'Show in chat', function () { act(m.id, 'show'); }); };
    function choose(node, m) {
      node.classList.toggle('picked', picked.has(m.id));
      node.addEventListener('click', function (e) {
        if (!picking) return;
        e.preventDefault();
        e.stopPropagation();
        if (picked.has(m.id)) picked.delete(m.id); else picked.add(m.id);
        draw();
      }, true);
    }
    function draw() {
      Array.from(tabs.children).forEach(function (b) { b.classList.toggle('on', b.textContent === tab); });
      list.textContent = '';
      list.className = tab === 'Media' ? 'cx-grid' : '';
      var all = shown(c).slice().reverse();
      all.forEach(function (m) {
        if (tab === 'Media') media(m).forEach(function (item) {
          var b = button('cx-tile', '', function () { view(m, item); });
          var t = el(item.video ? 'video' : 'img');
          t.src = item.url + (item.video ? '#t=0.1' : '');
          if (item.video) { t.muted = true; t.preload = 'metadata'; b.append(el('span', 'cx-play', '▶')); }
          b.prepend(t);
          b.setAttribute('aria-label', item.n);
          choose(b, m);
          list.append(b);
        });
        if (tab === 'Links') links(m).forEach(function (u) {
          var row = el('div', 'cx-row'), a = el('a', null, u);
          a.href = u; a.target = '_blank'; a.rel = 'noopener';
          row.append(a, el('small', null, name(m.from) + ' · ' + when(m.ts)), toChat(m));
          choose(row, m);
          list.append(row);
        });
        if (tab === 'Docs') docs(m).forEach(function (f) {
          var row = el('div', 'cx-row'), a = el('a', null, f.n);
          if (f.url) { a.href = f.url; a.download = f.n; a.target = '_blank'; a.rel = 'noopener'; }
          row.append(a, el('small', null, name(m.from) + ' · ' + when(m.ts)), toChat(m));
          choose(row, m);
          list.append(row);
        });
        if (tab === 'Starred' && starred(c, m)) {
          var words = el('div');
          words.innerHTML = m.text || '';
          var row = el('div', 'cx-row');
          row.append(el('b', null, name(m.from)), el('p', null, words.textContent || 'A photo or file'), el('small', null, when(m.ts)), toChat(m));
          choose(row, m);
          list.append(row);
        }
      });
      if (!list.children.length) list.append(el('p', 'cx-note', 'Nothing here yet.'));
      foot.textContent = '';
      foot.append(button('', picking ? 'Cancel' : 'Select', function () { picking = !picking; picked.clear(); draw(); }));
      if (picking && picked.size) foot.append(button('', 'Delete ' + picked.size + ' for me', function () {
        c._hid = Array.from(new Set((c._hid || []).concat(Array.from(picked))));
        picked.clear();
        picking = false;
        chat.draw('keep');
        draw();
      }));
    }
    ['Media', 'Links', 'Docs', 'Starred'].forEach(function (t) {
      tabs.append(button('', t, function () { tab = t; picked.clear(); draw(); }));
    });
    p.body.append(tabs, list, foot);
    draw();
  }

  // ── dressing each redraw ──
  function preview(u) {
    var a = el('a', 'cx-link');
    a.href = u; a.target = '_blank'; a.rel = 'noopener';
    var yt = youtube(u);
    if (yt || IMAGE.test(u)) {
      var img = el('img');
      img.src = yt ? 'https://i.ytimg.com/vi/' + yt + '/hqdefault.jpg' : u;
      img.alt = '';
      img.loading = 'lazy';
      a.append(img);
    }
    var x = new URL(u);
    a.append(el('b', null, yt ? 'YouTube video' : x.hostname.replace(/^www\./, '')), el('small', null, u));
    return a;
  }
  function mine(sel, label, ic, run) {
    var b = button('', '', run);
    b.setAttribute('role', 'menuitem');
    b.dataset.cx = sel;
    b.innerHTML = '<svg class="i" viewBox="0 0 24 24">' + ic + '</svg>';
    b.append(label);
    return b;
  }
  var STAR = '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>';
  var INFO = '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>';
  var GRID = '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m4 16 5-5 4 4 3-3 4 4"/>';

  function dress() {
    var c = openConv();
    if (!c) return;
    root.querySelectorAll('.ch-mmenu:not([data-cx])').forEach(function (menu) {
      menu.dataset.cx = '1';
      var m = msgOf(menu);
      if (!m) return;
      menu.prepend(mine('star', starred(c, m) ? 'Unstar' : 'Star', STAR, function () { toggleStar(c, m); }));
      if (m.from === ME) menu.prepend(mine('info', 'Info', INFO, function () { info(c, m); }));
    });
    root.querySelectorAll('.ch-more:not(.ch-mmenu):not([data-cx])').forEach(function (menu) {
      menu.dataset.cx = '1';
      menu.prepend(
        mine('media', 'Media, links and docs', GRID, function () { gallery(c); }),
        mine('starred', 'Starred messages', STAR, function () { gallery(c, 'Starred'); }));
    });
    root.querySelectorAll('.ch-sys:not([data-cx])').forEach(function (line) {
      line.dataset.cx = '1';
      var m = msgOf(line);
      if (!m || !m.ev) return;
      var who = (m.who || []).map(name).join(', ');
      line.querySelector('span').textContent = m.ev === 'left' ? who + ' left'
        : name(m.by) + (m.ev === 'add' ? ' added ' : ' removed ') + (who === 'You' ? 'you' : who);
    });
    root.querySelectorAll('.ch-msgs .ch-m:not([data-cx])').forEach(function (node) {
      node.dataset.cx = '1';
      var m = msgOf(node), bubble = node.querySelector('.ch-b'), time = bubble && bubble.querySelector('time');
      if (!m || m.gone || !time) return;
      if (starred(c, m)) time.prepend('★ ');
      var clips = media(m).filter(function (x) { return x.video; });
      clips.forEach(function (item) {
        var b = button('cx-clip', '', function () { view(m, item); }), v = el('video');
        v.src = item.url + '#t=0.1';
        v.muted = true;
        v.preload = 'metadata';
        b.setAttribute('aria-label', 'Play ' + item.n);
        b.append(v, el('span', 'cx-play', '▶'));
        time.before(b);
      });
      var first = links(m)[0];
      if (first && !(m.img || []).length && !clips.length) try { time.before(preview(first)); } catch (e) {}
    });
  }
  var due = false;
  new MutationObserver(function () {
    if (due) return;
    due = true;
    requestAnimationFrame(function () { due = false; dress(); });
  }).observe(root, { childList: true, subtree: true });
  dress();

  // A photo opens in the viewer, with reply, react and forward.
  root.addEventListener('click', function (e) {
    var shot = e.target.closest('[data-ch-view]');
    if (!shot || root.querySelector('.ch-selbar')) return;
    var m = msgOf(shot), img = shot.querySelector('img');
    if (!m || !img) return;
    e.preventDefault();
    e.stopPropagation();
    view(m, { n: img.alt || 'photo', url: img.src, video: false });
  }, true);

  // Swipe a message to the right to reply.
  var from = null;
  root.addEventListener('touchstart', function (e) {
    var m = e.target.closest('.ch-msgs .ch-m');
    from = m && e.touches.length === 1 && !root.querySelector('.ch-selbar') && !e.target.closest('.ch-poll,.ch-ev')
      ? { m: m, x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0 } : null;
  }, { passive: true });
  root.addEventListener('touchmove', function (e) {
    if (!from) return;
    var dx = e.touches[0].clientX - from.x, dy = Math.abs(e.touches[0].clientY - from.y);
    if (dy > 30 && dx < 30) { from.m.style.transform = ''; from = null; return; }
    from.dx = dx;
    from.m.style.transform = dx > 8 ? 'translateX(' + Math.min(dx, 80) + 'px)' : '';
  }, { passive: true });
  var drop = function () {
    if (!from) return;
    var m = from.m, go = from.dx > 60;
    m.style.transform = '';
    from = null;
    if (go) { var b = m.querySelector('[data-ch-reply]'); if (b) b.click(); }
  };
  root.addEventListener('touchend', drop);
  root.addEventListener('touchcancel', drop);

  var css = document.createElement('style');
  css.textContent = '.ch-msgs .ch-m{touch-action:pan-y;transition:transform .12s}' +
    '.cx-ov{position:fixed;inset:0;z-index:3500;background:rgba(26,26,26,.55);display:flex;align-items:center;justify-content:center;padding:16px}' +
    '.cx-card{width:min(460px,100%);max-height:100%;display:flex;flex-direction:column;background:#fff;color:#1a1a1a;border-radius:18px;overflow:hidden}' +
    '.cx-head{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid var(--line)}.cx-head b{flex:1;font-size:15px;font-weight:900}.cx-x{width:32px;height:32px;border-radius:50%;font-size:22px;line-height:1}' +
    '.cx-body{padding:12px 16px 16px;overflow-y:auto;overscroll-behavior:contain}.cx-body h4{margin:14px 0 4px;font-size:13px;color:var(--pink)}.cx-note{margin:6px 0;font-size:13px;font-weight:600;color:var(--muted)}' +
    '.cx-row{padding:9px 0;border-bottom:1px solid var(--line);font-size:14px;font-weight:700;overflow-wrap:anywhere}.cx-row a{display:block}.cx-row small{display:block;color:var(--muted);font-size:12px}.cx-row p{margin:2px 0}.cx-go{font-size:12.5px;font-weight:800;color:var(--pink);padding:2px 0}' +
    '.cx-tabs,.cx-acts,.cx-speed{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px}.cx-acts{margin:12px 0 0}' +
    '.cx-tabs button,.cx-acts button,.cx-acts a,.cx-speed button{padding:8px 14px;border-radius:999px;box-shadow:inset 0 0 0 1.5px #E4E1E8;font-size:13px;font-weight:800;color:inherit;text-decoration:none}.cx-tabs .on,.cx-speed .on{background:#D92C62;color:#fff;box-shadow:none}' +
    '.cx-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}.cx-grid .cx-note{grid-column:1/-1}.cx-tile{position:relative;aspect-ratio:1;overflow:hidden;border-radius:8px;background:#eee}.cx-tile img,.cx-tile video{width:100%;height:100%;object-fit:cover;display:block}.cx-gal .picked{outline:3px solid #D92C62;outline-offset:-3px}' +
    '.cx-play{position:absolute;inset:0;margin:auto;width:40px;height:40px;border-radius:50%;background:rgba(26,26,26,.65);color:#fff;display:grid;place-items:center;font-size:14px}' +
    '.cx-view .cx-card{width:min(880px,100%)}.cx-stage{display:flex;justify-content:center;background:#111;border-radius:12px}.cx-stage img,.cx-stage video{max-width:100%;max-height:60vh;display:block}.cx-speed{justify-content:center;margin:10px 0 0}' +
    '.cx-clip{position:relative;display:block;width:min(280px,100%);margin:2px 0 6px;border-radius:12px;overflow:hidden;background:#111}.cx-clip video{display:block;width:100%;aspect-ratio:16/10;object-fit:cover}' +
    '.cx-link{display:block;max-width:300px;margin:4px 0 6px;border-radius:12px;overflow:hidden;background:rgba(255,255,255,.75);color:inherit;text-decoration:none}.cx-link img{display:block;width:100%;max-height:170px;object-fit:cover}.cx-link b,.cx-link small{display:block;padding:0 10px}.cx-link b{padding-top:7px;font-size:13px}.cx-link small{padding-bottom:8px;font-size:11.5px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}';
  document.head.append(css);
});
