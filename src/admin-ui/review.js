// Main admin only: read every chat, private ones included. Nothing here can change a message.
(function () {
  var start = function () {
    var css = document.createElement('style');
    css.textContent = '.rv-open{margin-left:auto;margin-right:8px;padding:10px 14px;border-radius:999px;box-shadow:inset 0 0 0 1.5px #E4E2E8;background:#fff;font-weight:800;font-size:13px}' +
      '.rv{position:fixed;inset:0;z-index:90;background:#F7F6F9;display:flex;flex-direction:column;color:#1a1a1a}.rv-top{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:max(12px,env(safe-area-inset-top)) 16px 12px;border-bottom:1px solid #E4E2E8;background:#fff}' +
      '.rv-top h2{font-size:17px;margin:0 auto 0 0}.rv-top button,.rv-back{padding:8px 14px;border-radius:999px;box-shadow:inset 0 0 0 1.5px #E4E2E8;font-weight:800;font-size:13px}.rv-top button.on{background:#D92C62;color:#fff;box-shadow:none}' +
      '.rv-body{flex:1;min-height:0;display:grid;grid-template-columns:300px 1fr}.rv-list,.rv-read{overflow-y:auto;overscroll-behavior:contain;padding:10px}.rv-list{border-right:1px solid #E4E2E8;background:#fff}' +
      '.rv-row{display:block;width:100%;text-align:left;padding:10px 12px;border-radius:12px}.rv-row.on,.rv-row:hover{background:#FDEAF1}.rv-row b{display:block;font-size:14px}.rv-row small,.rv-msg small{color:#6B6773;font-size:12px;font-weight:700}' +
      '.rv-msg{max-width:720px;background:#fff;border-radius:14px;padding:10px 14px;margin:0 0 8px}.rv-msg p{margin:4px 0 0;white-space:pre-wrap;overflow-wrap:anywhere}.rv-msg.deleted{box-shadow:inset 0 0 0 1.5px #B3261E}.rv-msg em{color:#B3261E;font-style:normal;font-weight:800}.rv-msg a{display:block;margin-top:6px;font-weight:800;color:#D92C62}.rv-back{display:none;margin:0 0 10px}' +
      '@media (max-width:700px){.rv-body{grid-template-columns:1fr}.rv-list{border:0}.rv-read{display:none}.rv.in .rv-list{display:none}.rv.in .rv-read{display:block}.rv-back{display:inline-block}}';
    document.head.appendChild(css);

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
    var plain = function (html) {
      var spaced = String(html).replace(/<br\s*\/?>|<\/(div|p|li|blockquote)>/gi, '$&\n');
      return new DOMParser().parseFromString(spaced, 'text/html').body.textContent.trim();
    };
    var when = function (t) { return new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }); };

    function open() {
      var sheet = el('div', 'rv'), top = el('div', 'rv-top'), body = el('div', 'rv-body'), list = el('div', 'rv-list'), read = el('div', 'rv-read');
      sheet.setAttribute('role', 'dialog');
      sheet.setAttribute('aria-label', 'Review chats');
      var rooms = {}, asked = 0;
      var load = function (room) {
        var mine = ++asked;
        Object.keys(rooms).forEach(function (k) { rooms[k].classList.toggle('on', k === room); });
        sheet.classList.remove('in');
        list.textContent = 'Loading…';
        read.textContent = '';
        fetch('/api/admin/chat/review?room=' + room, { credentials: 'same-origin' })
          .then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
          .then(function (data) {
            if (mine !== asked) return;
            list.textContent = data.convs.length ? '' : 'No messages yet.';
            data.convs.forEach(function (c) {
              var row = button('rv-row', '', function () {
                list.querySelectorAll('.on').forEach(function (x) { x.classList.remove('on'); });
                row.classList.add('on');
                show(c);
              });
              row.append(el('b', null, c.name), el('small', null, c.kind + ' · ' + c.msgs.length + (c.msgs.length === 1 ? ' message' : ' messages') + ' · ' + when(c.last)));
              list.append(row);
            });
          })
          .catch(function () { if (mine === asked) list.textContent = 'The chats did not load. Try again.'; });
      };
      var show = function (c) {
        sheet.classList.add('in');
        read.textContent = '';
        read.append(button('rv-back', 'All chats', function () { sheet.classList.remove('in'); }), el('h3', null, c.name));
        c.msgs.forEach(function (m) {
          var box = el('div', 'rv-msg ' + m.state);
          box.append(el('small', null, m.who + ' · ' + when(m.ts)));
          if (m.state) box.append(el('em', null, ' ' + (m.state === 'deleted' ? 'Deleted' : 'Edited')));
          if (m.text) box.append(el('p', null, plain(m.text)));
          if (m.was !== undefined) box.append(el('small', null, 'First written: ' + plain(m.was)));
          m.files.forEach(function (f) {
            if (!f.url) return box.append(el('small', null, f.n));
            var a = el('a', null, f.n);
            a.href = f.url; a.target = '_blank'; a.rel = 'noopener';
            box.append(a);
          });
          read.append(box);
        });
        read.scrollTop = read.scrollHeight;
      };
      top.append(el('h2', null, 'Review chats'));
      [['crew', 'Crew'], ['admin', 'Admin']].forEach(function (r) {
        rooms[r[0]] = button('', r[1], function () { load(r[0]); });
        top.append(rooms[r[0]]);
      });
      top.append(button('', 'Close', function () { sheet.remove(); }));
      body.append(list, read);
      sheet.append(top, body);
      document.body.append(sheet);
      load('crew');
    }

    // The button sits beside "New message" at the top of the chats.
    var dress = function () {
      var add = document.querySelector('[data-ch-new]');
      if (add && !add.parentElement.querySelector('.rv-open')) add.before(button('rv-open', 'Review chats', open));
    };
    var due = false;
    new MutationObserver(function () {
      if (due) return;
      due = true;
      requestAnimationFrame(function () { due = false; dress(); });
    }).observe(document.body, { childList: true, subtree: true });
    dress();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
