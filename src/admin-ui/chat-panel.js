// The space under the chat's message box, where the keyboard would be. The add menu (+) and the
// emoji and sticker panel take turns in it, typing takes it back, and a tap elsewhere closes it.
(function () {
  var open = null; // { id: the chat's message box, kind: 'add' or 'emoji' }

  var editor = function (box) { return box.querySelector('[data-ch-ed]'); };
  var boxes = function () { return [].slice.call(document.querySelectorAll('.ch-comp[data-ch-comp]')); };

  // The keyboard goes away, but the place in the words is remembered for the emoji that follow.
  function putAway(box) {
    var ed = editor(box), sel = window.getSelection();
    if (!ed) return;
    if (sel.rangeCount && ed.contains(sel.anchorNode)) ed.chCaret = sel.getRangeAt(0).cloneRange();
    if (document.activeElement === ed) ed.blur();
  }

  // Members, chosen from the add menu: tick who to mention and they go into the message together.
  function people(detail) {
    var el = function (tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
    var panel = el('div', 'ch-people ch-under'), head = el('div', 'ch-phead'), find = el('input'), done = el('button', 'btn2 pink', 'Add'), list = el('div', 'ch-plist');
    var chosen = [];
    find.type = 'search';
    find.name = 'search';
    find.placeholder = 'Search members';
    find.setAttribute('aria-label', 'Search members');
    done.type = 'button';
    done.disabled = true;
    head.append(find, done);
    var rows = detail.items.map(function (item) {
      var row = el('button', 'ch-prow'), words = el('span', 'ch-pt');
      row.type = 'button';
      row.setAttribute('aria-pressed', 'false');
      row.innerHTML = item.pic;
      words.append(el('b', '', item.name), el('small', '', item.sub));
      row.append(words, el('i', 'ch-ptick'));
      row.addEventListener('click', function () {
        var at = chosen.indexOf(item.k);
        if (at < 0) chosen.push(item.k); else chosen.splice(at, 1);
        row.setAttribute('aria-pressed', String(at < 0));
        done.disabled = !chosen.length;
        done.textContent = chosen.length ? 'Add ' + chosen.length : 'Add';
      });
      list.append(row);
      return { row: row, words: (item.name + ' ' + item.sub).toLowerCase() };
    });
    var none = el('p', 'empty', 'Nobody found.');
    none.hidden = !!rows.length;
    list.append(none);
    find.addEventListener('input', function () {
      var want = find.value.trim().toLowerCase().replace(/^@/, '');
      none.hidden = rows.reduce(function (n, r) { r.row.hidden = r.words.indexOf(want) < 0; return r.row.hidden ? n : n + 1; }, 0) > 0;
    });
    done.addEventListener('click', function (e) {
      e.stopPropagation();
      var keys = chosen.slice();
      show(null);
      detail.add(keys);
    });
    panel.append(head, list);
    return panel;
  }
  document.addEventListener('ch-members', function (e) {
    var box = e.target.closest('.ch-comp[data-ch-comp]');
    if (!box) return;
    if (open && open.id === e.detail.id && open.kind === 'members') return show(null);
    putAway(box);
    show({ id: e.detail.id, kind: 'members', node: people(e.detail) });
  });

  function paint() {
    var found = false;
    boxes().forEach(function (box) {
      var mine = open && box.dataset.chComp === open.id, kind = mine ? open.kind : '';
      var tray = box.querySelector('.ch-tray'), pick = box.querySelector('.cm-pick');
      if (mine) found = true;
      if (tray) {
        tray.hidden = kind !== 'add';
        tray.classList.toggle('ch-under', kind === 'add');
        if (kind === 'add' && box.lastElementChild !== tray) box.append(tray);
      }
      var who = box.querySelector('.ch-people');
      if (who && (kind !== 'members' || who !== open.node)) who.remove();
      if (kind === 'members' && open.node.parentNode !== box) box.append(open.node);
      if (pick && kind !== 'emoji') pick.remove();
      if (!pick && kind === 'emoji' && window.chatPicker) {
        pick = window.chatPicker(box, Number(box.dataset.chComp.slice(1)));
        pick.classList.add('ch-under');
        box.append(pick);
      }
      [['[data-ch-plus]', 'add'], ['[data-ch-smile]', 'emoji']].forEach(function (b) {
        var button = box.querySelector(b[0]);
        if (button) button.setAttribute('aria-expanded', String(kind === b[1]));
      });
    });
    // The chat was left: nothing to bring back.
    if (!found) open = null;
  }

  // Someone reading the latest messages stays on them when the panel takes its room.
  function show(next) {
    var list = document.querySelector('.ch-wrap.show-detail .ch-msgs') || document.querySelector('.ch-msgs');
    var atEnd = list && list.scrollHeight - list.scrollTop - list.clientHeight < 80;
    open = next;
    paint();
    if (atEnd) requestAnimationFrame(function () { list.scrollTop = list.scrollHeight; });
  }
  window.chatPanelClose = function () { if (open) show(null); };

  // Photos and Document each have a picker of their own that stays put: the chat can redraw while
  // someone is still choosing, and what they chose must not go with it.
  var KINDS = { photos: 'image/*,video/*', doc: 'application/*,text/*' }, pickers = {};
  function choose(kind, id) {
    var input = pickers[kind];
    if (!input || !input.isConnected) {
      input = pickers[kind] = document.createElement('input');
      input.type = 'file';
      input.multiple = true;
      input.accept = KINDS[kind];
      input.hidden = true;
      input.className = 'ch-picker';
      input.setAttribute('data-ch-picker', kind);
      input.addEventListener('change', function () {
        var into = document.querySelector('[data-ch-comp="' + input.dataset.for + '"] [data-ch-file]');
        if (into && input.files.length) {
          var held = new window.DataTransfer();
          [].forEach.call(input.files, function (f) { held.items.add(f); });
          into.files = held.files;
          into.dispatchEvent(new window.Event('change', { bubbles: true }));
        }
        input.value = '';
      });
      document.body.append(input);
    }
    input.dataset.for = id;
    input.click();
  }

  var toggles = '[data-ch-plus],[data-ch-smile]';
  // Pressing a toggle must not drop the keyboard first, or the message box would jump down and up.
  document.addEventListener('mousedown', function (e) { if (e.target.closest && e.target.closest(toggles)) e.preventDefault(); });

  document.addEventListener('click', function (e) {
    var box = e.target.closest && e.target.closest('.ch-comp[data-ch-comp]');
    if (!box) return;
    var toggle = e.target.closest(toggles);
    if (toggle) {
      var kind = toggle.matches('[data-ch-plus]') ? 'add' : 'emoji', id = box.dataset.chComp;
      var same = open && open.id === id && open.kind === kind;
      if (!same) putAway(box);
      show(same ? null : { id: id, kind: kind });
      return;
    }
    var add = e.target.closest('[data-ch-add]');
    if (add) {
      if (add.dataset.chAdd === 'camera') {
        var camera = box.querySelector('.cx-mic[aria-label="Camera"]');
        if (camera) camera.click();
      } else choose(add.dataset.chAdd, box.dataset.chComp);
    }
    if (add || e.target.closest('.ch-tray [data-ch-fmt],.ch-tray [data-ch-kit]')) show(null);
  });

  document.addEventListener('focusin', function (e) {
    if (open && e.target.closest && e.target.closest('[data-ch-ed]')) show(null);
  });

  // A tap anywhere else closes the panel and the keyboard. A finger that moved was scrolling.
  var down = null;
  document.addEventListener('pointerdown', function (e) { down = { x: e.clientX, y: e.clientY }; }, true);
  document.addEventListener('pointerup', function (e) {
    var from = down;
    down = null;
    if (!from || Math.abs(e.clientX - from.x) > 10 || Math.abs(e.clientY - from.y) > 10) return;
    // The reaction sheet and the file picker sit outside the box but belong to it.
    if (!e.target.closest || e.target.closest('.ch-comp,.cm-all')) return;
    var ed = document.activeElement;
    if (ed && ed.matches && ed.matches('[data-ch-ed]')) ed.blur();
    if (open) show(null);
  }, true);

  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) show(null); });

  // As in WhatsApp on Android: holding a chat in the list (or right-clicking it) selects it, more can
  // be tapped, and what can be done with them sits as icons across the top.
  var hold = 0, from = null, heldAt = 0, picked = [], bar = null;
  // A message being replied to: an icon for what it is, a small picture for a photo, then its words.
  window.chatGist = function (m, words, call) {
    var esc = function (v) { return String(v).replace(/[&<>"]/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
    var icon = function (id) { return '<svg class="i ch-qi" aria-hidden="true"><use href="#' + id + '"/></svg>'; };
    var mic = '<svg class="i ch-qi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>';
    var say = function (art, label) { return { art: art, label: String(label), html: art + '<span class="ch-ql">' + esc(label) + '</span>' }; };
    var photo = (m.img || [])[0], file = (m.files || [])[0], said = String(words || '').slice(0, 90);
    if (m.gone) return say('', 'This message was deleted');
    if (call) return say(icon(/video/i.test(call.title) ? 'b-vid' : 'phone'), call.title);
    if (photo) return say((photo.src ? '<img class="ch-qt" src="' + esc(photo.src) + '" alt="">' : '') + icon('b-img'), said || 'Photo');
    if (file) {
      var voice = /Voice note (\d+)m(\d+)s/.exec(file.n);
      if (voice) return say(mic, 'Voice note ' + Number(voice[1]) + ':' + voice[2]);
      if (/\.(mp4|mov|webm)$/i.test(file.n)) return say(icon('b-vid'), said || 'Video');
      return say(icon(/\.(png|jpe?g|webp|gif)$/i.test(file.n) ? 'b-img' : 'b-file'), said || file.n);
    }
    if (m.poll) return say(icon('t-check'), 'Poll: ' + m.poll.q);
    if (m.event) return say(icon('t-clock'), 'Event: ' + m.event.title);
    if (m.item) return say(icon('b-file'), m.item.title);
    return say('', said || 'Message');
  };
  window.chatQuote = function (m, words, call) { return window.chatGist(m, words, call).html; };

  // Chats in the list, and lines in the call log.
  var ROWS = '.ch-row[data-ch], .calls-row[data-log]';
  var idOf = function (line) { return line.dataset.ch || line.dataset.log; };
  var row = function (t) { return t && t.closest && t.closest(ROWS); };
  var drop = function () { clearTimeout(hold); };

  function mark() {
    document.querySelectorAll(ROWS).forEach(function (line) {
      var on = picked.indexOf(idOf(line)) >= 0;
      if (line.classList.contains('ch-picked') !== on) line.classList.toggle('ch-picked', on);
    });
  }
  function button(label, icon, run) {
    var b = document.createElement('button');
    b.type = 'button';
    b.title = label;
    b.setAttribute('aria-label', label);
    b.innerHTML = icon;
    b.addEventListener('click', run);
    return b;
  }
  function unpick() {
    picked = [];
    if (bar) bar.remove();
    bar = null;
    mark();
  }
  function head() {
    var line = picked.length && Array.prototype.find.call(document.querySelectorAll(ROWS), function (l) { return idOf(l) === picked[0]; });
    if (!line) return unpick();
    var detail = { ids: picked.slice(), actions: [] };
    line.dispatchEvent(new window.CustomEvent(line.dataset.log ? 'call-rows' : 'ch-rows', { bubbles: true, detail: detail }));
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'ch-pickbar';
      bar.setAttribute('role', 'toolbar');
      document.body.append(bar);
    }
    bar.textContent = '';
    bar.append(button('Cancel', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>', unpick));
    var count = document.createElement('b');
    count.textContent = String(picked.length);
    bar.append(count);
    detail.actions.forEach(function (a) { bar.append(button(a.label, a.icon, function () { unpick(); a.run(); })); });
    mark();
  }
  function pick(id) {
    var at = picked.indexOf(id);
    if (at < 0) picked.push(id); else picked.splice(at, 1);
    head();
  }

  document.addEventListener('pointerdown', function (e) {
    drop();
    var line = row(e.target);
    if (!line || e.pointerType !== 'touch' || picked.length) return;
    from = { x: e.clientX, y: e.clientY };
    hold = setTimeout(function () {
      if (window.navigator.vibrate) window.navigator.vibrate(15);
      heldAt = Date.now();
      pick(idOf(line));
    }, 480);
  });
  document.addEventListener('pointermove', function (e) { if (from && (Math.abs(e.clientX - from.x) > 10 || Math.abs(e.clientY - from.y) > 10)) drop(); });
  ['pointerup', 'pointercancel', 'scroll'].forEach(function (ev) { document.addEventListener(ev, drop, true); });
  document.addEventListener('contextmenu', function (e) {
    var line = row(e.target);
    if (!line) return;
    e.preventDefault();
    drop();
    if (Date.now() - heldAt > 800) pick(idOf(line));
  });
  // While chats are selected a tap picks or unpicks; anywhere else lets them go.
  document.addEventListener('click', function (e) {
    var line = row(e.target);
    var letGo = line && Date.now() - heldAt < 600;
    if (line && (picked.length || letGo)) {
      e.preventDefault();
      e.stopPropagation();
      if (!letGo) pick(idOf(line));
    } else if (picked.length && !(e.target.closest && e.target.closest('.ch-pickbar'))) unpick();
  }, true);
  window.addEventListener('hashchange', unpick);
  // The list redraws as messages arrive; what was selected stays selected.
  new MutationObserver(function () { if (picked.length) mark(); }).observe(document.documentElement, { childList: true, subtree: true });

  // The panel is as tall as this phone's keyboard, once it has been seen.
  var view = window.visualViewport, tallest = 0, width = 0;
  function measure() {
    if (window.innerWidth !== width) { width = window.innerWidth; tallest = 0; }
    tallest = Math.max(tallest, view.height);
    var up = tallest - view.height, el = document.activeElement;
    if (up > 150 && el && el.matches && el.matches('[data-ch-ed]')) document.documentElement.style.setProperty('--kb', Math.round(up) + 'px');
  }
  if (view) { view.addEventListener('resize', measure); measure(); }

  // The chat redraws as messages arrive; the open panel comes back with it.
  new MutationObserver(function () { if (open) paint(); }).observe(document.documentElement, { childList: true, subtree: true });
})();
