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

  // A photo or video takes the whole screen, laid out the way people know from WhatsApp.
  var svg = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; };
  var icon = function (cls, label, d, run) {
    var x = button(cls, '', run);
    x.innerHTML = svg(d);
    x.setAttribute('aria-label', label);
    x.title = label;
    return x;
  };
  var BACK = '<path d="m15 5-7 7 7 7"/>';
  var DOTS = '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.5"/>';
  var PLAY = '<path d="M7 5v14l12-7z" fill="currentColor"/>';
  var PAUSE = '<path d="M8 5v14M16 5v14" stroke-width="3.5"/>';
  var SOUND = '<path d="M4 9v6h4l5 4V5L8 9zM16 8.5a5 5 0 0 1 0 7M18.5 6a8.500 8.500 0 0 1 0 12"/>';
  var MUTE = '<path d="M4 9v6h4l5 4V5L8 9zM17 9.500l5 5M22 9.500l-5 5"/>';
  var PIP = '<path d="M3 5h18v14H3zM12 12h7v5h-7z"/>';
  var SHARE = '<path d="M12 15V4M8 8l4-4 4 4M5 12v7h14v-7"/>';
  var FWD = '<path d="m14 6 6 6-6 6M20 12h-7c-5 0-9 2-9 7"/>';
  var BIN = '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>';
  var SMILE = '<circle cx="12" cy="12" r="9"/><path d="M8 14a5 5 0 0 0 8 0M9 9.500h.01M15 9.500h.01"/>';
  var NEXT = '<path d="m9 5 7 7-7 7"/>';
  var CROSS = '<path d="M6 6l12 12M18 6 6 18"/>';
  var REPLY = '<path d="m10 6-6 6 6 6M4 12h7c5 0 9 2 9 7"/>';
  var DOWN = '<path d="M12 4v11M8 11l4 4 4-4M5 20h14"/>';
  var CHAT_ICON = '<path d="M4 5h16v11H9l-5 4zM8 9h8M8 12h5"/>';
  var clock = function (t) { t = Math.max(0, Math.round(t || 0)); return Math.floor(t / 60) + ':' + ('0' + (t % 60)).slice(-2); };
  var keys = null;
  document.addEventListener('keydown', function (e) { if (keys && sheet && /ArrowLeft|ArrowRight/.test(e.key)) keys(e.key === 'ArrowLeft' ? -1 : 1); });

  function press(id, sel) { var x = document.querySelector('#chm-' + id + ' ' + sel); if (x) x.click(); }

  function view(m, item) {
    close();
    var c = openConv();
    if (!c) return;
    var all = [];
    shown(c).forEach(function (x) { media(x).forEach(function (y) { all.push({ m: x, item: y }); }); });
    var at = all.findIndex(function (x) { return x.m.id === m.id && x.item.url === item.url; });
    if (at < 0) at = all.push({ m: m, item: item }) - 1;
    sheet = el('div', 'cx-ov cx-view');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-label', 'Photos and videos');
    document.body.append(sheet);
    var speed = 1;
    var go = function (n) { if (all[at + n]) { at += n; draw(); } };
    keys = go;

    function draw() {
      var now = all[at], msg = now.m, it = now.item;
      sheet.textContent = '';

      var top = el('div', 'cx-top'), who = el('div', 'cx-who'), menu = el('div', 'cx-menu');
      who.append(el('b', null, name(msg.from)), el('small', null, when(msg.ts)));
      menu.hidden = true;
      var save = el('a', null, 'Download');
      save.href = it.url; save.download = it.n; save.target = '_blank'; save.rel = 'noopener';
      // The picture or video itself is sent on, never its address: a link only opens for someone signed in here.
      var fileOf = function () {
        return fetch(it.url).then(function (r) { if (!r.ok) throw new Error('gone'); return r.blob(); }).then(function (b) {
          var ext = (b.type.split('/')[1] || 'bin').split('+')[0].replace('jpeg', 'jpg').replace('quicktime', 'mov');
          return new File([b], String(it.n || 'file').replace(/\.[a-z0-9]{2,4}$/i, '') + '.' + ext, { type: b.type });
        });
      };
      // A picture is fetched ahead: iPhones only open the share sheet straight after the tap.
      var ready = null;
      if (navigator.share && !it.video) fileOf().then(function (f) { ready = f; }, function () {});
      var share = function () {
        if (!navigator.share) { save.click(); return; }
        var send = function (f) {
          if (!navigator.canShare || !navigator.canShare({ files: [f] })) { save.click(); return; }
          navigator.share({ files: [f] }).catch(function (e) { if (e.name !== 'AbortError') save.click(); });
        };
        if (ready) send(ready); else fileOf().then(send, function () { save.click(); });
      };
      var bin = function () {
        close();
        press(msg.id, '[data-ch-mm]');
        setTimeout(function () { press(msg.id, '[data-ch-del]'); }, 60);
      };
      var flag = function () { return icon(starred(c, msg) ? 'on' : '', starred(c, msg) ? 'Unstar' : 'Star', STAR, function () { toggleStar(c, msg); draw(); }); };
      menu.append(button('', 'Show in chat', function () { act(msg.id, 'show'); }), save, button('cx-wide', 'Share', share), button('cx-wide', 'Delete', bin));
      // On a computer the actions sit along the top.
      var tools = el('div', 'cx-tools');
      tools.append(
        icon('', 'Show in chat', CHAT_ICON, function () { act(msg.id, 'show'); }),
        icon('', 'Reply', REPLY, function () { act(msg.id, 'reply'); }),
        flag(),
        icon('', 'React', SMILE, function () { act(msg.id, 'react'); }),
        icon('', 'Forward', FWD, function () { act(msg.id, 'forward'); }),
        icon('', 'Download', DOWN, function () { save.click(); }));
      top.append(icon('cx-round cx-back', 'Back', BACK, close), who, tools, icon('cx-round', 'More', DOTS, function () { menu.hidden = !menu.hidden; }), icon('cx-round cx-shut', 'Close', CROSS, close), menu);
      sheet.append(top);

      var thing = el(it.video ? 'video' : 'img');
      thing.src = it.url;
      if (it.video) {
        thing.autoplay = true;
        thing.playsInline = true;
        thing.playbackRate = speed;
        var bar = el('div', 'cx-bar'), past = el('span', null, '0:00'), left = el('span', null, ''), seek = el('input');
        var play = icon('', 'Play or pause', PAUSE, function () { if (thing.paused) thing.play(); else thing.pause(); });
        seek.type = 'range'; seek.min = 0; seek.max = 1000; seek.value = 0;
        seek.setAttribute('aria-label', 'Move through the video');
        var rate = button('cx-rate', speed + '×', function () {
          var steps = [1, 1.5, 2, 0.5];
          speed = steps[(steps.indexOf(speed) + 1) % steps.length];
          thing.playbackRate = speed;
          rate.textContent = speed + '×';
        });
        var sound = icon('', 'Mute', SOUND, function () {
          thing.muted = !thing.muted;
          sound.innerHTML = svg(thing.muted ? MUTE : SOUND);
          sound.setAttribute('aria-label', thing.muted ? 'Unmute' : 'Mute');
        });
        bar.append(play, past, seek, left, rate);
        if (document.pictureInPictureEnabled) bar.append(icon('', 'Picture in picture', PIP, function () { thing.requestPictureInPicture().catch(function () {}); }));
        bar.append(sound);
        var tick = function () {
          var d = isFinite(thing.duration) ? thing.duration : 0;
          past.textContent = clock(thing.currentTime);
          left.textContent = d ? '-' + clock(d - thing.currentTime) : '';
          if (d) seek.value = Math.round(thing.currentTime / d * 1000);
        };
        ['timeupdate', 'loadedmetadata', 'durationchange'].forEach(function (e) { thing.addEventListener(e, tick); });
        thing.addEventListener('play', function () { play.innerHTML = svg(PAUSE); });
        thing.addEventListener('pause', function () { play.innerHTML = svg(PLAY); });
        thing.addEventListener('click', function () { play.click(); });
        seek.addEventListener('input', function () { if (isFinite(thing.duration)) thing.currentTime = seek.value / 1000 * thing.duration; });
        sheet.append(bar);
      } else thing.alt = it.n;

      var stage = el('div', 'cx-stage'), x0 = null;
      stage.append(thing);
      if (all.length > 1) {
        var prev = icon('cx-arrow cx-prev', 'Previous', BACK, function () { go(-1); }), next = icon('cx-arrow cx-next', 'Next', NEXT, function () { go(1); });
        prev.disabled = !at;
        next.disabled = at === all.length - 1;
        stage.append(prev, next);
      }
      stage.addEventListener('touchstart', function (e) { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
      stage.addEventListener('touchend', function (e) {
        var dx = x0 === null ? 0 : e.changedTouches[0].clientX - x0;
        if (Math.abs(dx) > 60) go(dx > 0 ? -1 : 1);
      });
      sheet.append(stage);

      var reply = el('div', 'cx-reply');
      reply.append(button('cx-say', 'Reply…', function () { act(msg.id, 'reply'); }));
      ['❤️', '🙏'].forEach(function (e) {
        reply.append(button('cx-emo', e, function () {
          press(msg.id, '[data-ch-emo]');
          press(msg.id, '[data-ch-react][data-e="' + e + '"]');
          close();
        }));
      });
      reply.append(icon('', 'More reactions', '<path d="M12 5v14M5 12h14"/>', function () { act(msg.id, 'react'); }));
      sheet.append(reply);

      if (all.length > 1) {
        var strip = el('div', 'cx-strip');
        all.forEach(function (x, i) {
          var t = button(i === at ? 'on' : '', '', function () { at = i; draw(); });
          var p = el(x.item.video ? 'video' : 'img');
          p.src = x.item.url + (x.item.video ? '#t=0.1' : '');
          if (x.item.video) { p.muted = true; p.preload = 'metadata'; }
          t.setAttribute('aria-label', x.item.n);
          t.append(p);
          strip.append(t);
        });
        sheet.append(strip);
        var on = strip.children[at];
        requestAnimationFrame(function () { strip.scrollLeft = on.offsetLeft - strip.clientWidth / 2 + on.clientWidth / 2; });
      }

      var foot = el('div', 'cx-foot'), mid = el('div', 'cx-mid');
      mid.append(icon('', 'Forward', FWD, function () { act(msg.id, 'forward'); }), flag());
      foot.append(icon('cx-round', 'Share', SHARE, share), mid, icon('cx-round', 'Delete', BIN, bin));
      sheet.append(foot);
    }
    draw();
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
    var icons = { Media: GRID, Links: LINK, Docs: DOC, Starred: STAR };
    ['Media', 'Links', 'Docs', 'Starred'].forEach(function (t) {
      var b = button('', '', function () { tab = t; picked.clear(); draw(); });
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + icons[t] + '</svg>';
      b.append(t);
      tabs.append(b);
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
    var x = new URL(u), title = el('b', null, yt ? 'YouTube video' : x.hostname.replace(/^www\./, '')), words = el('small', null, u);
    a.append(title, words);
    if (!IMAGE.test(u)) details(u, function (card) {
      if (!card) return;
      // The page's own picture, title and words, then where it is from.
      title.textContent = card.title;
      words.textContent = card.text;
      words.className = 'cx-about';
      words.hidden = !card.text;
      if (card.image && !yt) {
        var pic = el('img');
        pic.alt = ''; pic.loading = 'lazy'; pic.referrerPolicy = 'no-referrer';
        pic.onerror = function () { pic.remove(); };
        pic.src = card.image;
        a.prepend(pic);
      }
      a.append(el('em', null, card.site));
    });
    return a;
  }
  // Each link is asked about once, however often the chat is redrawn.
  var cards = {};
  function details(u, use) {
    var admin = typeof DATA !== 'undefined' && DATA.chat && DATA.chat.me;
    if (!cards[u]) cards[u] = fetch(admin ? '/api/admin/unfurl' : '/api/crew/unfurl', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: u }) })
      .then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { return d && d.card; }).catch(function () { delete cards[u]; return null; });
    cards[u].then(use);
  }
  function mine(sel, label, ic, run) {
    var b = button('', '', run);
    b.setAttribute('role', 'menuitem');
    b.dataset.cx = sel;
    b.innerHTML = '<svg class="i" viewBox="0 0 24 24">' + ic + '</svg>';
    b.append(label);
    return b;
  }
  var LINK = '<path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1.5 1.5M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5"/>';
  var DOC = '<path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM14 3v5h5M9 13h6M9 17h6"/>';
  var STAR = '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>';
  var INFO = '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>';
  var GRID = '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m4 16 5-5 4 4 3-3 4 4"/>';

  function dress() {
    var c = openConv();
    if (!c) return;
    root.querySelectorAll('.ch-pins:not([data-cx])').forEach(function (list) { onePin(c, list); });
    root.querySelectorAll('.ch-mmenu:not([data-cx])').forEach(function (menu) {
      menu.dataset.cx = '1';
      var m = msgOf(menu);
      if (!m) return;
      menu.prepend(mine('star', starred(c, m) ? 'Unstar' : 'Star', STAR, function () { toggleStar(c, m); }));
      if (m.from === ME) menu.prepend(mine('info', 'Info', INFO, function () { info(c, m); }));
      fit(menu);
    });
    root.querySelectorAll('.ch-more:not(.ch-mmenu):not([data-cx])').forEach(function (menu) {
      menu.dataset.cx = '1';
      menu.prepend(
        mine('media', 'Media, links and docs', GRID, function () { gallery(c); }),
        mine('starred', 'Starred messages', STAR, function () { gallery(c, 'Starred'); }));
    });
    // The group photo leads the details; tapping it offers add, change or remove.
    root.querySelectorAll('.ch-gph:not([data-cx])').forEach(function (row) {
      row.dataset.cx = '1';
      var pic = row.querySelector('.ini'), about = row.parentElement.querySelector('.ch-about');
      if (!pic) return;
      var tap = button('cx-gph', '', function () {});
      tap.setAttribute('data-ch-gview', '');
      tap.setAttribute('aria-label', 'Group photo: view or change');
      tap.append(pic, el('span', 'cx-cam'));
      tap.lastChild.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.2"/></svg>';
      row.textContent = '';
      row.append(tap);
      if (about) about.before(row);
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

  // However many are pinned, one shows: the latest first. A tap goes to it and brings up the one before.
  var pinned = {};
  function onePin(c, list) {
    list.dataset.cx = '1';
    var rows = Array.from(list.children), ids = (c.pins || []).join();
    if (rows.length < 2) return;
    // Something newly pinned or unpinned starts again from the latest.
    var at = pinned[c.id] && pinned[c.id].ids === ids ? pinned[c.id] : (pinned[c.id] = { ids: ids, back: 0 });
    var count = el('small', 'cx-pinno');
    var show = function () {
      var on = rows.length - 1 - at.back % rows.length;
      rows.forEach(function (row, i) { row.hidden = i !== on; });
      count.textContent = (on + 1) + ' of ' + rows.length;
      rows[on].querySelector('svg').after(count);
    };
    rows.forEach(function (row) {
      row.querySelector('[data-ch-goto]').addEventListener('click', function () {
        // After the chat has gone to the message.
        setTimeout(function () { at.back++; show(); }, 0);
      });
    });
    show();
  }

  // A message menu too tall for the space under the pins would be cut off, so it is lifted out of
  // the list and kept whole on the screen.
  function fit(menu) {
    var list = menu.closest('.ch-msgs');
    if (!list) return;
    var at = menu.getBoundingClientRect(), box = list.getBoundingClientRect();
    if (!at.height || (at.top >= box.top && at.bottom <= box.bottom)) return;
    var high = window.innerHeight - 16, tall = Math.min(at.height, high);
    var top = Math.max(8, Math.min(at.top, window.innerHeight - 8 - tall));
    var put = function (name, value) { menu.style.setProperty(name, value, 'important'); };
    put('position', 'fixed'); put('left', at.left + 'px'); put('top', top + 'px');
    put('right', 'auto'); put('bottom', 'auto'); put('width', at.width + 'px');
    put('max-height', high + 'px'); put('overflow-y', 'auto'); put('z-index', '120');
    // Lifted out, it no longer travels with its message, so scrolling the chat closes it.
    list.addEventListener('scroll', function () { if (menu.isConnected) list.click(); }, { once: true, passive: true });
  }

  // Voice notes: record in the chat, then they go out like any other attachment.
  var MIC = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>';
  var canRecord = !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  var recording = null, players = {}, playing = null;
  var mmss = function (s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); };

  // Hold the microphone to talk and let go to send. Slide left to throw it away, slide up to carry on
  // hands-free. A tap records hands-free straight away.
  var PLANE = '<path d="M3.4 20.4 21.8 12 3.4 3.6 3.4 10.1 15 12 3.4 13.9z" fill="currentColor" stroke="none"/>';
  var picture = function (paths) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + paths + '</svg>'; };
  var CANCEL_AT = 80, LOCK_AT = 70, LEAVE_MS = 260;
  function held(e, convId) {
    if (e.button || recording) return;
    e.preventDefault();
    var rec = record(convId, true), x = e.clientX, y = e.clientY, since = Date.now(), id = e.pointerId;
    var over = function () {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', lost);
    };
    var move = function (m) {
      if (m.pointerId !== id) return;
      // The button goes whichever way the finger is heading most.
      var left = Math.max(0, x - m.clientX), up = Math.max(0, y - m.clientY);
      if (left > up) up = 0; else left = 0;
      rec.drag(Math.min(left, CANCEL_AT), Math.min(up, LOCK_AT));
      if (left >= CANCEL_AT) { over(); rec.bin(); }
      else if (up >= LOCK_AT) { over(); rec.lock(true); }
    };
    var up = function (m) {
      if (m.pointerId !== id) return;
      over();
      // A quick tap, or letting go before recording has begun, leaves it running.
      if (Date.now() - since < 350 || !rec.live()) rec.lock(); else rec.end(true);
    };
    var lost = function (m) { if (m.pointerId === id) { over(); rec.lock(); } };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', lost);
  }

  function record(convId, holding) {
    if (recording) return;
    var bar = null, hint = null, stop = null, wanted = null, leaving = false, place = function () {};
    // Slid up to the padlock, it snaps shut and pops before it goes.
    var lock = function (slid) {
      holding = false;
      if (bar) bar.classList.remove('holding');
      var gone = hint;
      hint = null;
      if (gone && slid) { gone.classList.add('shut'); setTimeout(function () { gone.remove(); }, 450); }
      else if (gone) gone.remove();
      if (bar) place();
    };
    // How far the finger has gone, for the button and the padlock to follow.
    var drag = function (left, up) {
      if (!bar || !hint) return;
      var c = left / CANCEL_AT, p = up / LOCK_AT;
      bar.style.setProperty('--x', -left);
      bar.style.setProperty('--y', -up);
      bar.style.setProperty('--c', c);
      hint.style.setProperty('--p', p);
      hint.style.setProperty('--c', c);
      hint.classList.toggle('pulled', p > 0 || c > 0);
    };
    var control = recording = {
      live: function () { return !!stop; },
      lock: lock,
      drag: drag,
      // Slid all the way left: the button carries on off and the bar fades behind it.
      bin: function () { leaving = true; if (bar) bar.classList.add('binned'); control.end(false); },
      end: function (send) { if (stop) stop(send); else wanted = send; }
    };
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      // Thrown away before the microphone was ready.
      if (wanted === false) { stream.getTracks().forEach(function (t) { t.stop(); }); recording = null; return; }
      // m4a plays on every phone, so it is used wherever the browser can record it.
      var mp4 = MediaRecorder.isTypeSupported('audio/mp4'), parts = [], seconds = 0, keep = false;
      var rec = new MediaRecorder(stream, { mimeType: mp4 ? 'audio/mp4' : 'audio/webm', audioBitsPerSecond: 32000 });
      bar = el('div', 'cx-rec' + (holding ? ' holding' : ''));
      var time = el('b', null, '0:00'), wave = el('canvas');
      // The waveform scrolls along as the voice comes in.
      var Sound = window.AudioContext || window.webkitAudioContext, ears = new Sound(), mic = ears.createAnalyser();
      ears.createMediaStreamSource(stream).connect(mic);
      var samples = new Uint8Array(mic.fftSize), levels = [], count = 0;
      // The bar takes the message box's place, and follows it if the screen moves.
      place = function () {
        var box = root.querySelector('[data-ch-comp="c' + convId + '"] .cw-cbar');
        if (!box) return;
        var at = box.getBoundingClientRect();
        if (!at.width) return;
        var floor = Math.min(at.bottom, (window.visualViewport ? visualViewport.height : innerHeight) - 8);
        bar.style.left = at.left + 'px'; bar.style.width = at.width + 'px';
        // Held, it is the size of the message box; hands-free it grows upwards from the same place.
        bar.style.height = holding ? at.height + 'px' : 'auto';
        var top = floor - (holding ? at.height : bar.offsetHeight);
        bar.style.top = top + 'px';
        // The padlock sits straight above the microphone.
        // Its first height is kept, so it shrinks from the bottom as the arrow folds away.
        if (hint) { hint.tall = hint.tall || hint.offsetHeight; hint.style.left = at.right - 26 - hint.offsetWidth / 2 + 'px'; hint.style.top = top - hint.tall - 12 + 'px'; }
      };
      var meter = setInterval(function () {
        place();
        if (rec.state === 'paused') return;
        mic.getByteTimeDomainData(samples);
        var peak = 0;
        for (var i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i] - 128) / 128);
        levels.push(peak);
        var w = wave.width = wave.clientWidth * 2, h = wave.height = 60, pen = wave.getContext('2d');
        pen.fillStyle = '#E9295D';
        for (var x = w - 5, n = levels.length - 1; x >= 0 && n >= 0; x -= 8, n--) {
          var tall = Math.max(5, Math.min(1, levels[n] * 2.2) * h);
          pen.fillRect(x, (h - tall) / 2, 4, tall);
        }
      }, 80);
      stop = function (send) { keep = send; if (rec.state !== 'inactive') rec.stop(); };
      bar.setAttribute('role', 'dialog');
      bar.setAttribute('aria-label', 'Recording a voice note');
      var bin = button('cx-bin', '', function () { stop(false); }), send = button('cx-send', '', function () { stop(true); });
      bin.innerHTML = picture(BIN); bin.title = 'Cancel'; bin.setAttribute('aria-label', 'Cancel');
      send.innerHTML = picture(PLANE); send.title = 'Send'; send.setAttribute('aria-label', 'Send');
      var slide = el('span', 'cx-slide');
      slide.innerHTML = '<span class="cx-shine">slide to cancel</span><span class="cx-arrow2">' + picture('<path d="M19 12H5M11 6l-6 6 6 6"/>') + '</span>';
      var talking = el('span', 'cx-held');
      talking.innerHTML = picture(MIC);
      var PAUSE = '<path d="M9 5v14M15 5v14"/>';
      var pause = button('cx-pause', '', function () {
        var going = rec.state === 'recording';
        if (going) rec.pause(); else rec.resume();
        bar.classList.toggle('paused', going);
        show(going);
      });
      var show = function (paused) {
        var name = paused ? 'Carry on recording' : 'Pause';
        pause.innerHTML = picture(paused ? MIC : PAUSE); pause.title = name; pause.setAttribute('aria-label', name);
      };
      show(false);
      var keys = el('div', 'cx-keys');
      keys.append(bin, pause, send);
      bar.append(el('i'), time, wave, slide, talking, keys);
      // Pressing its buttons leaves the keyboard where it is.
      bar.addEventListener('mousedown', function (e) { e.preventDefault(); });
      document.body.append(bar);
      if (holding) {
        hint = el('div', 'cx-lockhint');
        hint.innerHTML = '<span class="cx-padlock">' + picture('<path class="cx-shackle" d="M8.500 11V8a3.500 3.500 0 0 1 7 0v3"/><rect x="5.500" y="11" width="13" height="9.500" rx="2.500"/>') + '</span><span class="cx-arrow2 up">' + picture('<path d="M7 14l5-5 5 5"/>') + '</span>';
        document.body.append(hint);
      }
      document.body.classList.add('cx-recording');
      place();
      var clockTimer = setInterval(function () { if (rec.state !== 'recording') return; time.textContent = mmss(++seconds); if (seconds >= 300) stop(true); }, 1000);
      rec.ondataavailable = function (e) { if (e.data.size) parts.push(e.data); };
      rec.onstop = function () {
        clearInterval(clockTimer);
        clearInterval(meter);
        ears.close();
        stream.getTracks().forEach(function (t) { t.stop(); });
        var out = bar, lockPill = hint;
        var tidy = function () {
          out.remove();
          if (lockPill) lockPill.remove();
          if (!document.querySelector('.cx-rec')) document.body.classList.remove('cx-recording');
        };
        if (leaving) setTimeout(tidy, LEAVE_MS); else tidy();
        recording = null;
        if (!keep || !parts.length) return;
        var name = 'Voice note ' + Math.floor(seconds / 60) + 'm' + ('0' + (seconds % 60)).slice(-2) + 's.' + (mp4 ? 'm4a' : 'weba');
        var box = new DataTransfer();
        box.items.add(new File(parts, name, { type: mp4 ? 'audio/mp4' : 'audio/webm' }));
        if (!root.querySelector('[data-ch-comp="c' + convId + '"]')) chat.go(convId);
        setTimeout(function () {
          var input = root.querySelector('[data-ch-comp="c' + convId + '"] [data-ch-file]');
          if (!input) return;
          // Sending redraws the chat. The keyboard stays as it was, open or closed.
          var field = '[data-ch-ed="c' + convId + '"]';
          var typing = !!(document.activeElement && document.activeElement.matches(field));
          var keyboard = function () {
            var ed = root.querySelector(field);
            if (ed && typing) ed.focus(); else if (ed && ed === document.activeElement) ed.blur();
          };
          input.files = box.files;
          input.dispatchEvent(new Event('change', { bubbles: true }));
          keyboard();
          setTimeout(function () { var go = root.querySelector('[data-ch-send="c' + convId + '"]'); if (go) go.click(); keyboard(); }, 80);
        }, 80);
      };
      rec.start();
    }).catch(function () {
      recording = null;
      var say = 'Allow the microphone for this site to record a voice note.';
      if (window.ask) window.ask(say, 'OK'); else alert(say);
    });
    return control;
  }

  // How loud each slice of a recording is, for drawing its shape.
  var BARS = 36;
  function shape(url) {
    var Sound = window.AudioContext || window.webkitAudioContext;
    return fetch(url).then(function (r) { return r.arrayBuffer(); }).then(function (bytes) {
      var ears = new Sound();
      return ears.decodeAudioData(bytes).then(function (audio) {
        ears.close();
        var data = audio.getChannelData(0), step = Math.floor(data.length / BARS), out = [];
        for (var i = 0; i < BARS; i++) {
          var peak = 0;
          for (var j = i * step; j < (i + 1) * step; j += 16) peak = Math.max(peak, Math.abs(data[j]));
          out.push(peak);
        }
        var top = Math.max.apply(null, out) || 1;
        return out.map(function (v) { return v / top; });
      });
    });
  }

  // The player is kept outside the page, so a refresh of the chat does not stop it.
  function player(url, length) {
    var p = players[url] || (players[url] = { audio: new Audio(), rate: 1, length: length });
    var box = el('div', 'cx-voice'), mid = el('div', 'cx-mid2'), wave = el('div', 'cx-wave'), time = el('small', null, mmss(length));
    var go = button('cx-vplay', '', function () {
      if (!p.audio.src) p.audio.src = url;
      if (playing && playing !== p.audio) playing.pause();
      playing = p.audio;
      if (p.audio.paused) p.audio.play().catch(function () {}); else p.audio.pause();
    });
    var rate = button('cx-fast', p.rate + '×', function () {
      p.rate = p.rate === 1 ? 1.5 : p.rate === 1.5 ? 2 : 1;
      p.audio.playbackRate = p.rate;
      rate.textContent = p.rate + '×';
    });
    rate.setAttribute('aria-label', 'Playback speed');
    for (var i = 0; i < BARS; i++) wave.append(el('i'));
    var draw = function () {
      var on = !p.audio.paused && !p.audio.ended;
      go.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (on ? PAUSE : PLAY) + '</svg>';
      go.setAttribute('aria-label', on ? 'Pause voice note' : 'Play voice note');
      var at = p.audio.ended ? 0 : p.audio.currentTime || 0, heard = p.length ? at / p.length * BARS : 0;
      for (var n = 0; n < BARS; n++) wave.children[n].className = n < heard ? 'on' : '';
      time.textContent = mmss(at || p.length);
    };
    var heights = function (list) { list.forEach(function (v, n) { wave.children[n].style.height = Math.round(4 + v * 20) + 'px'; }); };
    if (p.peaks) heights(p.peaks);
    else (p.loading || (p.loading = shape(url))).then(function (list) { p.peaks = list; heights(list); }).catch(function () {});
    // Tap anywhere on the wave to play from there, or drag along it.
    var seek = function (e) {
      var r = wave.getBoundingClientRect();
      if (!p.length || !r.width) return;
      if (!p.audio.src) p.audio.src = url;
      p.audio.currentTime = Math.max(0, Math.min(0.999, (e.clientX - r.left) / r.width)) * p.length;
      p.draw();
    };
    wave.addEventListener('pointerdown', function (e) {
      e.stopPropagation();
      if (wave.setPointerCapture) try { wave.setPointerCapture(e.pointerId); } catch (x) {}
      seek(e);
      wave.onpointermove = seek;
      wave.onpointerup = wave.onpointercancel = function () { wave.onpointermove = null; };
    });
    // Dragging along the wave is not a swipe to reply or a long press.
    wave.addEventListener('touchstart', function (e) { e.stopPropagation(); }, { passive: true });
    mid.append(wave, time);
    box.append(go, mid, rate);
    // Listened to once; after a redraw of the chat the newest controls take over.
    if (!p.draw) ['play', 'pause', 'ended', 'timeupdate'].forEach(function (e) {
      p.audio.addEventListener(e, function () { p.audio.playbackRate = p.rate; p.draw(); });
    });
    p.draw = draw;
    draw();
    return box;
  }

  function voice() {
    if (canRecord) root.querySelectorAll('.ch-comp .ch-att:not([data-cx])').forEach(function (att) {
      att.dataset.cx = '1';
      var id = att.closest('[data-ch-comp]').dataset.chComp.slice(1);
      // The pointer does the work; a click with no pointer is the keyboard.
      var mic = button('cx-mic cx-talk', '', function (e) { if (!e.detail) record(Number(id), false); });
      mic.addEventListener('pointerdown', function (e) { held(e, Number(id)); });
      // A finger on the microphone must not take the keyboard from the message box.
      mic.addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false });
      mic.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      mic.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + MIC + '</svg>';
      mic.setAttribute('aria-label', 'Record a voice note');
      mic.title = 'Record a voice note';
      att.after(mic);
    });
    root.querySelectorAll('.ch-files .ac-file:not([data-cx])').forEach(function (chip) {
      var link = chip.querySelector('a[href]'), found = /Voice note (\d+)m(\d+)s\.(m4a|weba)/.exec(chip.textContent);
      if (!link || !found) return;
      chip.dataset.cx = '1';
      chip.style.display = 'none';
      chip.after(player(link.getAttribute('href'), found[1] * 60 + +found[2]));
    });
  }

  var due = false;
  new MutationObserver(function () {
    // Straight away, before the screen is painted: a frame late and every voice note flashes as a plain file.
    voice();
    if (due) return;
    due = true;
    requestAnimationFrame(function () { due = false; dress(); });
  }).observe(root, { childList: true, subtree: true });
  dress();
  voice();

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
  css.textContent = '' +
    '.ch-comp .cw-ctools{flex-wrap:wrap;min-width:0;max-width:100%}.cx-mic svg,.cx-vplay svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
    '.cx-rec{position:fixed;left:8px;bottom:12px;width:calc(100% - 16px);box-sizing:border-box;z-index:95;display:flex;align-items:center;gap:10px;padding:5px 5px 5px 18px;border-radius:999px;background:#F4F2F6;color:#1a1a1a;font-size:14px;font-weight:800}.cx-rec[style*="top"]{bottom:auto}.cx-rec i{flex:none;width:10px;height:10px;border-radius:50%;background:#E9295D;animation:cx-blink 1s steps(2,start) infinite}@keyframes cx-blink{to{visibility:hidden}}' +
    'body.cx-recording .ch-comp .cw-cbar{opacity:0;pointer-events:none}' +
    '.cx-rec canvas{flex:1;min-width:0;height:30px}' +
    '.cx-talk{touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}' +
    '.cx-rec svg,.cx-lockhint svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
    // While held: the timer, then "slide to cancel" with light running along it. The waves come once locked.
    '.cx-rec.holding canvas{display:none}.cx-rec.holding .cx-slide{flex:1;justify-content:center}' +
    '.cx-shine{font-size:13.5px;font-weight:700;white-space:nowrap;background:linear-gradient(100deg,#77737f 40%,#d9d5df 50%,#77737f 60%) 100% 0/250% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:cx-shine 1.8s linear infinite}@keyframes cx-shine{to{background-position:-50% 0}}' +
    '.cx-padlock{display:grid;animation:cx-up 1s ease-in-out infinite}.cx-padlock svg{overflow:visible}' +
    // --p runs from 0 to 1 on the way up: the open shackle swings round and drops in as the pill rises.
    '.cx-shackle{transform-origin:15.5px 11px;transform:translateY(calc((1 - var(--p,0)) * -3px)) rotate(calc((1 - var(--p,0)) * 32deg));transition:transform .08s linear}' +
    '@media (prefers-reduced-motion:reduce){.cx-padlock,.cx-shine{animation:none}}' +
    // Held: one line the size of the message box. Hands-free: a card with the waves on top and the three keys below.
    '.cx-rec:not(.holding){flex-wrap:wrap;row-gap:12px;padding:14px 14px 12px;border-radius:26px;background:#fff;box-shadow:0 8px 30px rgba(26,26,26,.16),0 0 0 1px rgba(26,26,26,.06)}' +
    '.cx-rec:not(.holding) b{font-variant-numeric:tabular-nums}.cx-rec:not(.holding) canvas{height:36px}.cx-rec.paused i{animation:none;background:#B8B4BE}.cx-rec.paused canvas{opacity:.45}' +
    '.cx-rec .cx-keys{flex-basis:100%;display:flex;align-items:center;justify-content:space-between}.cx-rec.holding .cx-keys{display:none}' +
    '.cx-rec .cx-bin,.cx-rec .cx-pause,.cx-rec .cx-send,.cx-rec .cx-held{flex:none;display:grid;place-items:center;width:48px;height:48px;padding:0;border-radius:50%}.cx-rec.holding .cx-held{width:42px;height:42px}' +
    '.cx-rec .cx-bin{color:#57535e;background:#F4F2F6}.cx-rec .cx-pause{color:#E9295D;background:#FFF1F5}.cx-rec .cx-send,.cx-rec .cx-held{color:#fff;background:#E9295D}.cx-rec .cx-held{display:none}.cx-rec.holding .cx-held{display:grid}' +
    '.cx-rec .cx-slide{display:none;align-items:center;gap:6px;height:40px;color:#5F5B68}.cx-arrow2{display:grid;animation:cx-left 1s ease-in-out infinite}.cx-arrow2.up{animation-name:cx-up}@keyframes cx-left{50%{transform:translateX(-6px)}}@keyframes cx-up{50%{transform:translateY(-6px)}}@media (prefers-reduced-motion:reduce){.cx-arrow2{animation:none}}.cx-rec.holding .cx-slide{display:flex}' +
    '.cx-lockhint{position:fixed;z-index:96;display:flex;flex-direction:column;align-items:center;gap:12px;width:44px;box-sizing:border-box;padding:13px 0 9px;border-radius:999px;background:#fff;color:#5F5B68;box-shadow:0 8px 24px rgba(26,26,26,.16),0 0 0 1px rgba(26,26,26,.06)}' +
    '.cx-lockhint{transform:translateY(calc(var(--p,0) * -30px));opacity:calc(1 - var(--c,0));transition:color .2s,background .2s}' +
    '.cx-lockhint .cx-arrow2{height:20px;overflow:hidden}.cx-lockhint.pulled .cx-arrow2{animation:none;height:calc((1 - var(--p,0)) * 20px);margin-top:calc(var(--p,0) * -12px);opacity:calc(1 - var(--p,0))}.cx-lockhint.pulled .cx-padlock{animation:none}' +
    '.cx-lockhint.shut{--p:1!important;color:#fff;background:#E9295D;animation:cx-snap .45s ease forwards}@keyframes cx-snap{35%{transform:translateY(-30px) scale(1.25)}60%{transform:translateY(-30px) scale(1);opacity:1}to{transform:translateY(-30px) scale(.6);opacity:0}}' +
    // The held button and the words travel with the finger.
    '.cx-rec.holding .cx-held{position:relative;z-index:1;transform:translate(calc(var(--x,0) * 1px),calc(var(--y,0) * 1px)) scale(1.12);transition:transform .08s linear}' +
    '.cx-rec.holding .cx-slide{transform:translateX(calc(var(--x,0) * .6px));opacity:calc(1 - var(--c,0) * .9)}' +
    '.cx-rec.binned{pointer-events:none;opacity:0;transition:opacity .2s ease .06s}.cx-rec.binned .cx-held{transform:translateX(-150px) scale(.5);transition:transform .26s ease-in}' +
    '.cx-voice{display:flex;align-items:center;gap:10px;width:272px;max-width:100%;padding:4px 0}.cx-voice .cx-vplay{width:38px;height:38px;flex:none;border-radius:50%;display:grid;place-items:center;background:#D92C62;color:#fff}' +
    '.ch-bw>.ch-b{max-width:100%;min-width:0}.ch-b .cx-voice{min-width:0}' +
    // The actions for a selection stay on one line, narrowing to fit a small phone.
    '.ch-head .ch-selbar{flex-wrap:nowrap;gap:0}.ch-head .ch-selbar button{flex:0 1 36px;min-width:0}' +
    '.ch-pin[hidden]{display:none}.cx-pinno{flex:none;font-size:11px;font-weight:800;color:#8A6000}' +
    // Anything selected wears a tick.
    '.ch-m.picked::after,.ch-row.ch-picked::after,.calls-row.ch-picked::after,.cx-gal .picked::after{content:"";position:absolute;width:22px;height:22px;border-radius:50%;box-shadow:0 0 0 2px #fff;background:#E9295D url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 16 16%27 fill=%27none%27 stroke=%27%23fff%27 stroke-width=%272.4%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M3.5 8.5l3 3 6-6.5%27/%3E%3C/svg%3E") center/14px no-repeat;pointer-events:none;z-index:2}' +
    '.ch-m.picked::after{top:calc(50% - 11px);right:-28px;pointer-events:auto;cursor:pointer}.ch-m.ch-mine.picked::after{right:auto;left:-28px}' +
    '.ch-row.ch-picked,.calls-row.ch-picked{position:relative}.ch-row.ch-picked::after,.calls-row.ch-picked::after{left:36px;bottom:6px}.cx-gal .picked::after{top:6px;right:6px}' +
    '.cx-mid2{flex:1;min-width:0}.cx-wave{display:flex;align-items:center;justify-content:space-between;height:26px;cursor:pointer}.cx-wave i{width:2.5px;height:6px;border-radius:2px;background:currentColor;opacity:.28}.cx-wave i.on{background:#D92C62;opacity:1}.cx-voice small{display:block;font-weight:800;font-size:11px;opacity:.7;margin-top:2px}' +
    '.cx-voice .cx-fast{flex:none;align-self:center;width:40px;height:28px;border-radius:999px;background:#1a1a1a;color:#fff;font-size:12px;font-weight:900;display:grid;place-items:center}' +
    '.ch-gph{justify-content:center}.ch-gph .cx-gph{position:relative}.ch-gph .cx-gph .ini{width:84px;height:84px}.ch-gph .cx-gph .ini svg.i{width:34px;height:34px}.ch-gph .cx-gph img{width:100%;height:100%;object-fit:cover;border-radius:50%}' +
    '.cx-cam{position:absolute;right:-2px;bottom:-2px;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:#D92C62;color:#fff;box-shadow:0 0 0 3px #fff}.cx-cam svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linejoin:round}' +
    '.ch-gov img[src=""]{display:none}' +
    '.ch-msgs .ch-m{touch-action:pan-y;transition:transform .12s}' +
    '.cx-ov{position:fixed;inset:0;z-index:3500;background:rgba(26,26,26,.55);display:flex;align-items:center;justify-content:center;padding:16px}' +
    '.cx-card{width:min(460px,100%);max-height:100%;display:flex;flex-direction:column;background:#fff;color:#1a1a1a;border-radius:18px;overflow:hidden}' +
    '.cx-head{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid var(--line)}.cx-head b{flex:1;font-size:15px;font-weight:900}.cx-x{width:32px;height:32px;border-radius:50%;font-size:22px;line-height:1}' +
    '.cx-body{padding:12px 16px 16px;overflow-y:auto;overscroll-behavior:contain}.cx-body h4{margin:14px 0 4px;font-size:13px;color:var(--pink)}.cx-note{margin:6px 0;font-size:13px;font-weight:600;color:var(--muted)}' +
    '.cx-row{padding:9px 0;border-bottom:1px solid var(--line);font-size:14px;font-weight:700;overflow-wrap:anywhere}.cx-row a{display:block}.cx-row small{display:block;color:var(--muted);font-size:12px}.cx-row p{margin:2px 0}.cx-go{font-size:12.5px;font-weight:800;color:var(--pink);padding:2px 0}' +
    '.cx-tabs,.cx-acts,.cx-speed{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px}.cx-acts{margin:12px 0 0}' +
    '.cx-card .cx-tabs{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.cx-card .cx-tabs button{display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 4px;border-radius:14px}.cx-tabs svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
    '.cx-tabs button,.cx-acts button,.cx-acts a,.cx-speed button{padding:8px 14px;border-radius:999px;box-shadow:inset 0 0 0 1.5px #E4E1E8;font-size:13px;font-weight:800;color:inherit;text-decoration:none}.cx-tabs .on,.cx-speed .on{background:#D92C62;color:#fff;box-shadow:none}' +
    '.cx-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}.cx-grid .cx-note{grid-column:1/-1}.cx-tile{position:relative;aspect-ratio:1;overflow:hidden;border-radius:8px;background:#eee}.cx-tile img,.cx-tile video{width:100%;height:100%;object-fit:cover;display:block}.cx-gal .picked{outline:3px solid #D92C62;outline-offset:-3px}' +
    '.cx-play{position:absolute;inset:0;margin:auto;width:40px;height:40px;border-radius:50%;background:rgba(26,26,26,.65);color:#fff;display:grid;place-items:center;font-size:14px}' +
    '.cx-ov.cx-view{flex-direction:column;align-items:stretch;justify-content:flex-start;gap:10px;background:#000;color:#fff;padding:max(10px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom));height:100vh;height:100dvh}' +
    '.cx-view svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.cx-view button{color:inherit;display:inline-flex;align-items:center;justify-content:center;flex:none}' +
    '.cx-top,.cx-foot,.cx-bar,.cx-reply,.cx-strip,.cx-stage{width:100%;max-width:900px;margin:0 auto}' +
    '.cx-top{position:relative;display:flex;align-items:center;gap:10px}.cx-who{flex:1;text-align:center}.cx-who b{display:block;font-size:16px;font-weight:800}.cx-who small{display:block;font-size:12px;opacity:.75;font-weight:700}' +
    '.cx-view .cx-round{width:46px;height:46px;border-radius:50%;background:#1f1f22}' +
    '.cx-menu{position:absolute;right:0;top:52px;z-index:2;display:flex;flex-direction:column;background:#1f1f22;border-radius:14px;overflow:hidden;min-width:170px}.cx-menu[hidden]{display:none}.cx-view .cx-menu>*{justify-content:flex-start;padding:12px 16px;color:#fff;font-size:14px;font-weight:700;text-decoration:none}' +
    '.cx-bar{display:flex;align-items:center;gap:10px;background:#1f1f22;border-radius:999px;padding:6px 14px;font-size:12.5px;font-weight:800}.cx-bar button{width:34px;height:34px}.cx-bar input{flex:1;min-width:0;accent-color:#fff}.cx-view .cx-rate{font-size:14px;font-weight:900}' +
    '.cx-stage{flex:1;min-height:0;display:flex;align-items:center;justify-content:center}.cx-stage img,.cx-stage video{width:100%;height:100%;object-fit:contain;display:block}' +
    '.cx-reply{display:flex;align-items:center;gap:6px;background:#1f1f22;border-radius:999px;padding:5px 8px 5px 18px}.cx-view .cx-say{flex:1;justify-content:flex-start;min-height:38px;font-size:15px;font-weight:700;opacity:.75}.cx-view .cx-emo{font-size:24px;width:40px;height:40px}.cx-reply>button:last-child{width:40px;height:40px}' +
    '.cx-strip{display:flex;gap:5px;overflow-x:auto;scrollbar-width:none;justify-content:safe center;flex:none}.cx-strip button{width:44px;height:52px;border-radius:7px;overflow:hidden;opacity:.55}.cx-strip button.on{opacity:1;outline:2px solid #fff;outline-offset:-2px}.cx-strip img,.cx-strip video{width:100%;height:100%;object-fit:cover}' +
    '.cx-foot{display:flex;align-items:center;justify-content:space-between}.cx-mid{display:flex;gap:34px;background:#1f1f22;border-radius:999px;padding:11px 30px}.cx-view .cx-mid .on svg{fill:#FFC53D;stroke:#FFC53D}' +
    '.cx-view .cx-tools,.cx-view .cx-shut,.cx-view .cx-arrow,.cx-view .cx-menu .cx-wide{display:none}.cx-view .cx-tools .on svg{fill:#FFC53D;stroke:#FFC53D}.cx-stage{position:relative}' +
    '@media (min-width:800px){.cx-ov.cx-view{background:#161717;padding:10px 20px 12px}.cx-top,.cx-stage,.cx-strip{max-width:none}' +
    '.cx-view .cx-back.cx-round,.cx-reply,.cx-foot{display:none}.cx-who{text-align:left}.cx-view .cx-tools{display:flex;gap:6px}.cx-view .cx-tools button,.cx-view .cx-shut,.cx-view .cx-round{display:inline-flex;width:42px;height:42px;background:transparent;border-radius:50%}.cx-view .cx-back.cx-round{display:none}' +
    '.cx-view .cx-tools button:hover,.cx-view .cx-round:hover{background:#2a2b2b}.cx-menu{right:52px}.cx-view .cx-menu .cx-wide{display:flex}' +
    '.cx-view .cx-arrow{display:inline-flex;position:absolute;top:50%;margin-top:-22px;width:44px;height:44px;border-radius:50%;background:#000;z-index:1}.cx-prev{left:10px}.cx-next{right:10px}.cx-view .cx-arrow:disabled{opacity:.25}' +
    '.cx-stage{padding:0 70px;order:1}.cx-bar{order:2;background:transparent}.cx-strip{order:3;border-top:1px solid #2a2b2b;padding-top:10px}.cx-strip button{width:56px;height:56px}.cx-strip button.on{outline-color:#D92C62}}' +
    '.cx-clip{position:relative;display:block;width:min(280px,100%);margin:2px 0 6px;border-radius:12px;overflow:hidden;background:#111}.cx-clip video{display:block;width:100%;aspect-ratio:16/10;object-fit:cover}' +
    '.cx-link{display:block;max-width:300px;margin:4px 0 6px;border-radius:12px;overflow:hidden;background:rgba(255,255,255,.75);color:inherit;text-decoration:none}.cx-link img{display:block;width:100%;max-height:170px;object-fit:cover}.cx-link b,.cx-link small{display:block;padding:0 10px}.cx-link b{padding-top:7px;font-size:13px}.cx-link small{padding-bottom:8px;font-size:11.5px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}';
  document.head.append(css);
});
