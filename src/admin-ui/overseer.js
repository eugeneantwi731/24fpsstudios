// Overseer, main admin only: every chat as it happened, with delete and restore.
// Runs before the design's script, so its router sees the new section. It borrows
// the chat screen's own styles, so a conversation looks the way people saw it.
;(() => {
  const chatLink = document.querySelector('aside nav a[data-route="chat"]');
  const chatView = document.querySelector('section.view[data-view="chat"]');
  if (!chatLink || !chatView || !DATA.mainAdmin) return;
  chatLink.insertAdjacentHTML('afterend', '<a href="#overseer" data-route="overseer"><svg class="i"><use href="#eye-o"/></svg>Overseer</a>');
  chatView.insertAdjacentHTML('afterend', '<section class="view" data-view="overseer" hidden><div class="lhead"><div class="page-h"><h1>Overseer</h1><p id="ov-sum">Every chat on Crew and in the admin.</p></div><div class="ov-bar"><div class="ap-tabs" id="ov-tabs" role="tablist"></div><label class="box ov-find"><svg class="i"><use href="#search"/></svg><input id="ov-q" type="search" placeholder="Search names and messages" aria-label="Search names and messages"></label><button type="button" class="ap-tab ov-only" id="ov-del" aria-pressed="false"><svg class="i"><use href="#trash"/></svg>Deleted only</button></div></div><div class="ap-wrap" id="ov-wrap"><div class="ap-list panel" id="ov-list"></div><article class="ap-detail panel ov-chat" id="ov-read"></article></div></section>');

  // Settings > Your account: the Overseer is only in the menu while it is switched on.
  const link = document.querySelector('aside nav a[data-route="overseer"]');
  link.hidden = !DATA.overseerOn;
  const account = document.getElementById('account');
  account?.insertAdjacentHTML('beforeend', '<div class="panel ov-set"><div><b>Overseer</b><p>See every chat on Crew and in the admin. Switch it on when you need it. Chats are kept either way.</p></div><label class="sw"><input type="checkbox" id="ov-on" aria-label="Turn the Overseer on"><span></span></label></div>');
  const power = document.getElementById('ov-on');
  if (power) {
    power.checked = !!DATA.overseerOn;
    // It saves at once, so the settings save bar is left alone.
    power.addEventListener('input', (e) => e.stopPropagation());
    power.addEventListener('change', async (e) => {
      e.stopPropagation();
      power.disabled = true;
      const res = await fetch('/api/admin/overseer', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ act: power.checked ? 'on' : 'off' }) }).catch(() => null);
      if (res?.ok) { DATA.overseerOn = power.checked; link.hidden = !power.checked; } else { power.checked = !power.checked; alert('That did not save. Try again.'); }
      power.disabled = false;
    });
  }

  const css = document.createElement('style');
  css.textContent = [
    '.ov-bar{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin-bottom:18px}.ov-bar .ap-tabs{margin:0}',
    '.ov-find{display:flex;align-items:center;gap:10px;flex:1;min-width:200px;height:40px;padding:0 16px;border-radius:999px;background:#fff;box-shadow:0 0 0 1px var(--line)}.ov-find:focus-within{box-shadow:0 0 0 1.5px var(--pink)}.ov-find svg.i{width:17px;height:17px;flex:none;color:var(--muted)}.ov-find input{flex:1;min-width:0;border:0;background:none;outline:0;font:inherit}',
    '.ov-only[aria-pressed="true"]{background:var(--pink);box-shadow:none;color:#fff}.ov-only[aria-pressed="true"]:hover{color:#fff}',
    '.ov-row .ini,.ov-head .ini{width:42px;height:42px;flex:none;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:900;background:var(--bg);color:var(--fg)}',
    '.ov-tag{display:inline-block;margin-left:6px;padding:2px 7px 1px;border-radius:5px;font-size:10.5px;font-weight:900;font-style:normal;background:#FDECEA;color:#B3261E}.ov-tag.quiet{background:#ECEAF0;color:#5b5862}',
    '.ov-head{display:flex;align-items:center;gap:12px;padding-bottom:14px;border-bottom:1px solid #ECEAF0}.ov-head>div:not(.ov-more){flex:1;min-width:0}.ov-head h2{font-size:18px;overflow-wrap:anywhere}.ov-head p{font-size:13px;font-weight:600;color:#6B6773}.ov-head>.ov-more{flex:none;margin-left:auto}',
    'aside nav a[data-route="overseer"][hidden]{display:none}.ov-set{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-top:16px;padding:20px}.ov-set p{margin-top:4px;font-size:13.5px;font-weight:600;color:#6B6773}',
    // The window fits the screen: only the messages and the list move, never the page.
    '#ov-wrap{align-items:stretch;min-height:0}#ov-list{position:static;max-height:none;min-height:0;overflow-y:auto}#ov-read{display:flex;flex-direction:column;min-height:0;overflow:hidden}',
    '.ov-chat .ad-back{margin-bottom:12px;align-self:flex-start}.ov-chat .ch-msgs{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:16px 4px}',
    '.ov-more{position:relative}.ov-dots{width:36px;height:36px;border-radius:50%;font-weight:900;color:#57535e}.ov-dots:hover{background:#F4F2F6}.ov-menu{position:absolute;right:0;top:40px;z-index:9;min-width:180px;padding:6px;border-radius:14px;background:#fff;box-shadow:0 0 0 1px var(--line),0 16px 36px -14px rgba(26,26,26,.35)}.ov-menu button{display:block;width:100%;padding:10px 12px;border-radius:9px;text-align:left;font-size:13.5px;font-weight:800}.ov-menu button:hover{background:#F4F2F6}.ov-menu .dan{color:#B3261E}',
    '.ov-chat .ch-m .ov-more{align-self:flex-start;opacity:0}.ov-chat .ch-m:hover .ov-more,.ov-chat .ch-m.on .ov-more,.ov-chat .ov-more:focus-within{opacity:1}.ov-chat .ch-m .ov-menu{right:auto;left:0}.ov-chat .ch-m.ch-mine .ov-menu{left:auto;right:0}',
    '.ov-menu.up{top:auto;bottom:40px}.ov-chat .ch-m .ov-menu.flip{left:auto;right:0}.ov-chat .ch-m .ov-menu.flop{right:auto;left:0}',
    '.ov-back{display:block;margin:-4px 0 12px;padding:4px 10px;border-radius:999px;background:#fff;box-shadow:0 0 0 1px var(--line);font-size:12px;font-weight:800}.ov-back:hover{box-shadow:0 0 0 1.5px var(--pink);color:var(--pink)}',
    '.ov-undo{position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom));z-index:80;transform:translateX(-50%);display:flex;align-items:center;gap:14px;width:max-content;max-width:calc(100vw - 32px);padding:10px 10px 10px 20px;border-radius:999px;background:#1A1A1A;color:#fff;font-size:14px;font-weight:700;box-shadow:0 16px 36px -12px rgba(26,26,26,.5)}.ov-undo[hidden]{display:none}.ov-undo-go{padding:7px 16px;border-radius:999px;background:var(--pink);color:#fff;font-weight:900}.ov-undo-x{width:30px;height:30px;border-radius:50%;color:#fff;font-size:18px;opacity:.7}.ov-undo-x:hover{opacity:1}',
    '.ov-gone{display:block;margin-top:6px;padding:5px 9px;border-radius:9px;background:#FDECEA;color:#8F1F18;font-size:12px;font-weight:800}',
    '.ov-pick{width:min(380px,calc(100vw - 32px));max-height:min(560px,calc(100dvh - 48px));margin:auto;padding:22px;border:0;border-radius:20px;box-shadow:0 30px 70px -20px rgba(26,26,26,.5);color:#1A1A1A}.ov-pick[open]{display:flex;flex-direction:column;gap:12px}.ov-pick::backdrop{background:rgba(26,26,26,.55)}.ov-pick h2{font-size:18px}.ov-pick>p{font-size:13.5px;font-weight:600;color:#6B6773;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:none}',
    '.ov-pick .btn2{justify-content:center;flex:none}',
    '.ov-people{display:flex;flex-direction:column;gap:2px;overflow-y:auto;min-height:0}.ov-person{display:flex;align-items:center;gap:12px;flex:none;padding:8px 10px;border-radius:12px;text-align:left;font-weight:800}.ov-person:hover,.ov-person:focus-visible{background:#FFF1F5}.ov-person .ini{width:36px;height:36px;flex:none;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:900;background:var(--bg);color:var(--fg);object-fit:cover}',
    '.ov-edits{display:block;margin-top:6px;font-size:12px;font-weight:800;color:var(--pink)}.ov-vers{margin-top:6px;padding-left:10px;box-shadow:inset 2px 0 0 #D9D6E0}.ov-vers p{margin:0 0 8px;font-size:13px;white-space:pre-wrap}.ov-vers small{display:block;font-size:11px;font-weight:800;color:#6B6773}',
    '.ov-row img.ini,.ov-head img.ini,.ov-chat img.ini{object-fit:cover}',
    '@media (min-width:901px){#ov-wrap{grid-template-columns:280px minmax(0,1fr)}}#ov-read{padding:20px}',
    '.ov-chat .ch-m{align-items:flex-start;max-width:min(88%,520px)}.ov-chat .ch-b{overflow-wrap:anywhere}.ov-chat .ms-rich{white-space:pre-wrap}',
    '.ov-chat .ch-m:has(.ch-poll,.ch-ev){width:100%;max-width:min(100%,440px)}.ov-chat .ch-m:has(.ch-poll,.ch-ev) .ch-bw{flex:1}.ov-chat .ch-poll,.ov-chat .ch-ev{min-width:0}.ov-chat .ch-b:has(.ch-poll),.ov-chat .ch-b:has(.ch-ev){min-width:0}',
    '.ov-chat .ch-m.gone .ch-b{background:#fff;box-shadow:inset 0 0 0 1.5px #EBA9A4}',
    '.ov-chat audio,.ov-chat video{display:block;max-width:100%;width:260px;margin:2px 0 6px}.ov-chat video{width:320px;border-radius:12px}',
    '.ov-only[hidden]{display:none}.ov-report{display:grid;gap:8px;margin:12px 0 0;padding:14px 16px;border-radius:14px;background:#FFF5F7;box-shadow:inset 3px 0 0 var(--pink)}.ov-report b{font-size:13.5px;font-weight:900}.ov-report p{font-size:14px;font-weight:600;overflow-wrap:anywhere}.ov-report-acts{display:flex;flex-wrap:wrap;gap:8px}.ov-report-acts .btn2{height:36px}.ov-chat .ch-m.hit .ch-b{box-shadow:0 0 0 2px var(--pink)}',
    '#ov-wrap.ov-calls{grid-template-columns:minmax(0,1fr)}#ov-wrap.ov-calls #ov-read,.ov-only[hidden]{display:none}.ov-call{cursor:default}.ov-call .t small{white-space:normal}.ov-call .t b>span{white-space:normal}',
    '.ov-none{padding:14px;font-weight:700;color:#6B6773}',
    '@media (max-width:900px){.ov-chat .ch-m{max-width:100%}.ov-chat .ch-m .ov-more{opacity:1}section[data-view="overseer"]:has(.show-detail) .lhead{display:none}}',
  ].join('');
  document.head.append(css);

  const $ = (id) => document.getElementById(id);
  const wrap = $('ov-wrap'), list = $('ov-list'), read = $('ov-read'), tabs = $('ov-tabs'), find = $('ov-q'), only = $('ov-del');
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const button = (cls, text, run) => {
    const b = el('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', run);
    return b;
  };
  const icon = (id) => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    s.setAttribute('class', 'i'); use.setAttribute('href', '#' + id); s.append(use);
    return s;
  };
  const plain = (html) => new DOMParser().parseFromString(String(html).replace(/<br\s*\/?>|<\/(div|p|li|blockquote)>/gi, '$&\n'), 'text/html').body.textContent.trim();
  const time = (t) => new Date(t).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true });
  const day = (t) => new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const short = (t) => (t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '');
  const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
  const TONES = ['c-pink', 'c-teal', 'c-purple', 'c-yellow'];
  const initials = (name) => el('span', 'ini ' + TONES[[...name].reduce((n, ch) => n + ch.charCodeAt(0), 0) % 4], name.split(/\s+/).map((w) => [...w][0]).slice(0, 2).join('').toUpperCase());
  const face = (name, photo) => {
    if (!photo) return initials(name);
    const img = el('img', 'ini');
    img.src = photo; img.alt = '';
    // A photo that has gone leaves the initials.
    img.addEventListener('error', () => img.replaceWith(initials(name)));
    return img;
  };
  // Actions sit behind a button, so none is pressed by accident.
  const menu = (label, items) => {
    const box = el('div', 'ov-more'), pop = el('div', 'ov-menu');
    pop.hidden = true;
    const dots = button('ov-dots', '•••', (e) => {
      e.stopPropagation();
      const open = pop.hidden;
      closeMenus();
      pop.hidden = !open;
      dots.setAttribute('aria-expanded', String(open));
      // Near the foot of the messages it opens upwards, so it is not cut off.
      const thread = box.closest('.ch-msgs');
      pop.classList.remove('up', 'flip', 'flop');
      if (!open || !thread) return;
      // Inside the messages it opens toward whichever side has room.
      const room = thread.getBoundingClientRect(), at = pop.getBoundingClientRect();
      if (at.bottom > room.bottom) pop.classList.add('up');
      if (at.right > room.right) pop.classList.add('flip');
      if (at.left < room.left) pop.classList.add('flop');
    });
    dots.setAttribute('aria-label', label);
    dots.setAttribute('aria-expanded', 'false');
    pop.append(...items.map(([text, run, cls]) => button(cls ?? '', text, run)));
    box.append(dots, pop);
    return box;
  };
  const closeMenus = () => document.querySelectorAll('.ov-menu').forEach((m) => { m.hidden = true; });
  document.addEventListener('click', closeMenus);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenus(); });

  const TABS = { crew: 'Crew', admin: 'Admin' };
  let deletedOnly = false, reports = [], calls = [], report = null, wanted = null, arriving = false, convs = [], tab = 'crew', open = '', asked = 0, busy = false;
  const key = (c) => c.room + c.id;
  const hasDeleted = (c) => c.tag === 'Deleted' || c.msgs.some((m) => m.state === 'deleted' || m.hiddenFor?.length);
  // What a message says, whatever it is made of, for previews, search and saved copies.
  const words = (m) => m.sys ? m.text : [
    plain(m.text),
    m.poll && `Poll: ${m.poll.q} (${m.poll.opts.map((o) => `${o.t} ${o.n}`).join(', ')})`,
    m.event && `Event: ${m.event.title}, ${m.event.date} ${m.event.time}`,
    m.card && `${m.card.label}: ${m.card.title}`,
    ...m.files.map((f) => (window.chatGist ? window.chatGist(f.pic ? { img: [{}] } : { files: [f] }).label : f.n)),
  ].filter(Boolean).join(' · ');
  const found = (c) => {
    const q = find.value.trim().toLowerCase();
    return (!deletedOnly || hasDeleted(c)) && (!q || c.name.toLowerCase().includes(q) || c.msgs.some((m) => words(m).toLowerCase().includes(q)));
  };

  // ── one message ──
  const poll = (p) => {
    const box = el('div', 'ch-poll'), options = el('div', 'ch-po');
    const head = el('div', 'ch-pk');
    head.append(el('span', null, p.anon ? 'Poll, votes are hidden' : 'Poll'));
    box.append(head, el('b', 'ch-pqq', p.q));
    for (const o of p.opts) {
      const row = el('div', 'ch-opt'), bar = el('span', 'ch-obar'), text = el('span', 'ch-ot', o.t);
      bar.style.width = (p.voters ? Math.round((o.n / p.voters) * 100) : 0) + '%';
      if (o.who.length) text.append(el('small', null, o.who.join(', ')));
      row.append(bar, text, el('span', 'ch-on', o.n));
      options.append(row);
    }
    const foot = el('div', 'ch-pf');
    foot.append(el('span', null, `${many(p.voters, 'person', 'people')} voted${p.closed ? ' · Closed' : ''}`));
    box.append(options, foot);
    return box;
  };
  const event = (e) => {
    const box = el('div', 'ch-ev'), date = el('div', 'ch-evd'), body = el('div', 'ch-evb'), d = new Date(e.date + 'T12:00');
    date.append(el('span', null, d.toLocaleDateString('en-GB', { month: 'short' }).toUpperCase()), el('b', null, d.getDate()));
    body.append(el('i', null, 'Event'), el('b', null, e.title), el('small', null, [e.time, e.where].filter(Boolean).join(' · ')));
    if (e.details) body.append(el('p', null, e.details));
    for (const [label, who] of [['Going', e.going], ["Can't go", e.no], ['Came', e.came]]) if (who.length) body.append(el('small', 'ch-evc', `${label}: ${who.join(', ')}`));
    box.append(date, body);
    return box;
  };
  const attachment = (f) => {
    const kind = /\.(m4a|weba|mp3|wav|ogg|aac)$/i.test(f.n) ? 'audio' : /\.(mp4|webm|mov)$/i.test(f.n) ? 'video' : '';
    if (f.url && kind) {
      const media = el(kind);
      media.controls = true; media.preload = 'none'; media.src = f.url;
      return media;
    }
    const chip = el('span', 'ac-file', f.n);
    if (f.url) {
      const a = el('a');
      a.href = f.url; a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('aria-label', 'Open ' + f.n);
      a.append(icon('dl'));
      chip.append(a);
    }
    return chip;
  };

  // The last thing done, with a few seconds to take it back.
  const bar = el('div', 'ov-undo'), said = el('span');
  bar.setAttribute('role', 'status');
  bar.hidden = true;
  let back = null, gone = 0;
  const undo = button('ov-undo-go', 'Undo', () => { const run = back; bar.hidden = true; run?.(); });
  const shut = button('ov-undo-x', '×', () => { bar.hidden = true; });
  shut.setAttribute('aria-label', 'Close');
  bar.append(said, undo, shut);
  document.querySelector('section.view[data-view="overseer"]').append(bar);
  const offer = (text, run) => {
    said.textContent = text;
    back = run;
    undo.hidden = !run;
    bar.hidden = false;
    clearTimeout(gone);
    gone = setTimeout(() => { bar.hidden = true; }, 10_000);
  };

  const send = async (c, body) => {
    if (busy) return false;
    busy = true;
    const res = await fetch('/api/admin/overseer', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ room: c.room, conv: c.id, ...body }) }).catch(() => null);
    if (!res?.ok) alert((await res?.json().catch(() => ({})))?.error || 'That did not save. Try again.');
    await load();
    busy = false;
    return !!res?.ok;
  };
  const DONE = { delete: 'deleted', restore: 'restored' };
  // A message or chat for everyone, or a message for one person.
  const change = async (c, act, m, person) => {
    const what = m ? 'this message' : 'this whole chat';
    const who = person ? person.name : 'everyone';
    const question = act === 'delete'
      ? `Delete ${what} for ${who}? ${person ? 'Everyone else will still see it. ' : ''}You can restore it here.`
      : `Restore ${what} for ${who}? ${person ? person.name : 'Everyone in the chat'} will see it again.`;
    if (!await ask(question, act === 'delete' ? 'Delete' : 'Restore')) return;
    const body = { msg: m?.id, person: person?.k };
    if (await send(c, { act, ...body })) offer(`${m ? 'Message' : 'Chat'} ${DONE[act]} for ${who}`, () => send(c, { act: act === 'delete' ? 'restore' : 'delete', ...body }));
  };

  // Choosing the one person a message is deleted for.
  const pickPerson = (c, m) => {
    const box = el('dialog', 'ov-pick'), list = el('div', 'ov-people');
    const gone = new Set(m.hiddenFor.map((p) => p.k));
    const close = () => { box.close(); box.remove(); };
    for (const p of c.members.filter((p) => !gone.has(p.k))) {
      const row = button('ov-person', '', () => { close(); change(c, 'delete', m, p); });
      row.append(face(p.name, p.photo), el('span', null, p.name));
      list.append(row);
    }
    if (!list.children.length) list.append(el('p', 'ov-none', 'Nobody in this chat can still see it.'));
    box.append(el('h2', null, 'Delete for one person'), el('p', null, plain(m.text) || words(m)), list, button('btn2 ghost', 'Cancel', close));
    box.addEventListener('cancel', close);
    box.addEventListener('click', (e) => { if (e.target === box) close(); });
    document.body.append(box);
    box.showModal();
  };
  const goBack = async (c, m, version) => {
    if (!await ask('Put this earlier version back? Everyone in the chat will see it. The current words are kept.', 'Put it back')) return;
    // What is on screen now becomes the newest saved version, which is what Undo returns to.
    const now = m.versions.length;
    if (await send(c, { act: 'version', msg: m.id, version })) offer('Earlier version put back', () => send(c, { act: 'version', msg: m.id, version: now }));
  };

  const opened = new Set();
  const message = (c, m, prev) => {
    if (m.sys) {
      const line = el('div', 'ch-sys');
      line.append(el('span', null, m.text), el('time', null, time(m.ts)));
      return line;
    }
    const mine = c.right && m.from === c.right;
    const same = prev && !prev.sys && prev.from === m.from && !m.quote && m.ts - prev.ts < 5 * 60_000 && day(prev.ts) === day(m.ts);
    const row = el('div', `ch-m${mine ? ' ch-mine' : ''}${same ? ' same' : ''}${m.state === 'deleted' ? ' gone' : ''}`);
    const column = el('div', 'ch-bw'), bubble = el('div', 'ch-b');
    if (!same) row.append(face(m.who, m.photo));
    if (!mine && !same && c.kind === 'Group') bubble.append(el('span', 'ch-who', m.who));
    if (m.fwd !== undefined) bubble.append(el('span', 'ch-fwd', m.fwd ? `Forwarded from ${m.fwd}` : 'Forwarded'));
    if (m.quote) {
      const q = el('div', 'ch-quote');
      q.append(el('b', null, m.quote.who), el('span', null, plain(m.quote.text) || 'An attachment'));
      bubble.append(q);
    }
    if (m.card) {
      const card = el('div', 'ch-item'), text = el('span', 'ch-item-t');
      text.append(el('i', null, m.card.label), el('b', null, m.card.title), el('small', null, m.card.sub));
      card.append(text);
      bubble.append(card);
    }
    if (m.poll) bubble.append(poll(m.poll));
    if (m.event) bubble.append(event(m.event));
    const pictures = m.files.filter((f) => f.pic && f.url), others = m.files.filter((f) => !(f.pic && f.url));
    if (pictures.length) {
      const grid = el('div', 'ch-imgs n' + Math.min(pictures.length, 4));
      for (const f of pictures) {
        const a = el('a'), img = el('img');
        a.href = f.url; a.target = '_blank'; a.rel = 'noopener';
        img.src = f.url; img.alt = f.n; img.loading = 'lazy';
        a.append(img);
        grid.append(a);
      }
      bubble.append(grid);
    }
    if (others.length) {
      const files = el('div', 'ch-files');
      files.append(...others.map(attachment));
      bubble.append(files);
    }
    if (plain(m.text)) {
      const text = el('div', 'ms-rich');
      text.append(el('p', null, plain(m.text)));
      bubble.append(text);
    }
    if (m.versions.length) {
      const id = `${key(c)}:${m.id}`, vers = el('div', 'ov-vers');
      // Each version with when it was written: the first when sent, the rest when the one before was changed.
      m.versions.forEach((v, i) => {
        const p = el('p', null, plain(v.text)), t = i ? m.versions[i - 1].until : m.ts;
        p.prepend(el('small', null, `${i ? 'Version ' + (i + 1) : 'First written'}, ${short(t)} ${time(t)}`));
        vers.append(p);
        if (m.state !== 'deleted' && c.tag !== 'Deleted' && v.text !== m.text) vers.append(button('ov-back', 'Put this version back', (e) => { e.stopPropagation(); goBack(c, m, i); }));
      });
      vers.hidden = !opened.has(id);
      const label = () => (vers.hidden ? `See ${many(m.versions.length, 'earlier version')}` : 'Hide earlier versions');
      const toggle = button('ov-edits', label(), (e) => {
        e.stopPropagation();
        vers.hidden = !vers.hidden;
        if (vers.hidden) opened.delete(id); else opened.add(id);
        toggle.textContent = label();
      });
      bubble.append(toggle, vers);
    }
    const stamp = el('time', null, `${mine && c.kind === 'Group' ? m.who + ' · ' : ''}${time(m.ts)}`);
    if (m.state === 'edited') stamp.append(el('em', 'ov-tag quiet', 'Edited'));
    if (m.state === 'deleted') stamp.append(el('em', 'ov-tag', `Deleted for everyone by ${m.removedBy || m.deletedBy}`));
    if (m.reported) stamp.append(el('em', 'ov-tag', 'Reported'));
    bubble.append(stamp);
    for (const p of m.hiddenFor) bubble.append(el('span', 'ov-gone', p.admin ? `Deleted for ${p.name} only, by the Super admin` : `${p.name} deleted this for themselves`));
    column.append(bubble);
    if (m.reacts.length) {
      const reacts = el('div', 'ch-reacts');
      for (const r of m.reacts) {
        const b = el('button', null, r.e);
        b.type = 'button'; b.title = r.who.join(', ');
        b.append(el('b', null, r.who.length));
        reacts.append(b);
      }
      column.append(reacts);
    }
    // Nothing can be changed in a chat that is itself deleted, or one kept only as old copies.
    row.append(column);
    row.dataset.msg = m.id;
    const acts = [];
    if (c.tag !== 'Deleted') {
      if (m.state === 'deleted') acts.push(['Restore for everyone', () => change(c, 'restore', m)]);
      else {
        for (const p of m.hiddenFor) acts.push([`Restore for ${p.name}`, () => change(c, 'restore', m, p)]);
        acts.push(['Delete for one person', () => pickPerson(c, m), 'dan'], ['Delete for everyone', () => change(c, 'delete', m), 'dan']);
      }
    }
    if (acts.length) row.append(menu('Message actions', acts));
    if (same) row.style.paddingLeft = row.style.paddingRight = '42px';
    // A tap shows the action where there is no pointer to hover with.
    row.addEventListener('click', () => row.classList.toggle('on'));
    return row;
  };

  const saveCopy = (c) => {
    const lines = [`${c.name} (${TABS[c.room]}, ${c.kind})${c.tag ? ' [' + c.tag + ']' : ''}`, '',
      ...c.msgs.map((m) => `${day(m.ts)} ${time(m.ts)}  ${m.sys ? '' : m.who + ': '}${words(m)}${m.state ? ' [' + m.state + ']' : ''}`)];
    const a = el('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain' }));
    a.download = `${c.name.replace(/[^\w ]+/g, '').trim() || 'chat'}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  let shownChat = '';
  const show = () => {
    const c = convs.find((x) => key(x) === open);
    const before = read.querySelector('.ch-msgs'), at = shownChat === open && before ? before.scrollTop : null;
    read.textContent = '';
    shownChat = open;
    if (!c) return;
    const head = el('div', 'ov-head'), title = el('h2', null, c.name), about = el('div');
    if (c.tag) title.append(el('em', 'ov-tag', c.tag));
    about.append(title, el('p', null, c.deleted ? `Deleted by ${c.deleted.by}, ${short(c.deleted.at)} at ${time(c.deleted.at)}` : c.kind === 'Group' && c.people.length ? c.people.join(', ') : c.kind));
    const actions = [['Download as TXT', () => saveCopy(c)]];
    if (c.can) actions.push([c.can === 'delete' ? 'Delete chat' : 'Restore chat', () => change(c, c.can), c.can === 'delete' ? 'dan' : '']);
    head.append(face(c.name, c.photo), about, menu('Chat actions', actions));
    const thread = el('div', 'ch-msgs');
    if (!c.msgs.length) thread.append(el('p', 'ov-none', 'Started, but nothing has been written yet.'));
    c.msgs.forEach((m, i) => {
      const prev = c.msgs[i - 1];
      if (!prev || day(prev.ts) !== day(m.ts)) {
        const mark = el('div', 'ch-day');
        mark.append(el('span', null, day(m.ts)));
        thread.append(mark);
      }
      thread.append(message(c, m, prev));
    });
    const r = tab === 'reports' ? report : null;
    read.append(button('ad-back', r ? 'All reports' : 'All chats', () => { wrap.classList.remove('show-detail'); fit(); }), head, ...(r ? [reportBar(r)] : []), thread);
    fit();
    thread.scrollTop = at ?? thread.scrollHeight;
    // A report opens on the message it is about.
    const hit = r && thread.querySelector(`[data-msg="${r.msg}"]`);
    if (hit) {
      hit.classList.add('hit');
      if (at === null) thread.scrollTop += hit.getBoundingClientRect().top - thread.getBoundingClientRect().top - thread.clientHeight / 3;
    }
  };

  // ── reports ──
  const STATE = { open: 'Open', removed: 'Message removed', off: 'Chat turned off', dismissed: 'Dismissed' };
  const reportKey = (r) => r.room + r.id;
  const reportBar = (r) => {
    const box = el('div', 'ov-report'), acts = el('div', 'ov-report-acts');
    const run = (what) => send({ room: r.room, id: r.conv }, { act: 'report', report: r.id, do: what });
    const add = (text, what, cls, question, yes) => acts.append(button('btn2 ' + cls, text, async () => { if (!question || await ask(question, yes)) run(what); }));
    if (r.state === 'open') {
      add('Dismiss', 'dismiss', 'ghost');
      add('Remove the message', 'remove', 'ghost', `Remove this message for everyone? You can restore it here.`, 'Remove');
      if (r.canOff && !r.isOff) add(`Turn off chat for ${r.about}`, 'off', 'danger', `Turn off chat for ${r.about}? They can read messages but not send them.`, 'Turn off');
    } else {
      if (r.isOff) add(`Turn chat back on for ${r.about}`, 'on', 'ghost');
      add('Open it again', 'open', 'ghost');
    }
    box.append(el('b', null, `${r.by} reported ${r.about} · ${STATE[r.state] || r.state}`), el('p', null, r.note || 'No note was added.'), acts);
    return box;
  };
  const reportsFound = () => {
    const q = find.value.trim().toLowerCase();
    return reports.filter((r) => !q || [r.by, r.about, r.note].some((t) => t.toLowerCase().includes(q)))
      // Those still waiting come first.
      .sort((a, b) => (a.state !== 'open') - (b.state !== 'open') || b.ts - a.ts);
  };
  const drawReports = () => {
    const shown = reportsFound();
    if (!shown.some((r) => report && reportKey(r) === reportKey(report))) report = shown[0] && innerWidth > 900 ? shown[0] : null;
    else report = shown.find((r) => reportKey(r) === reportKey(report));
    open = report ? report.room + report.conv : '';
    list.textContent = '';
    if (!shown.length) list.append(el('p', 'ov-none', find.value ? 'Nothing matches.' : 'No reports.'));
    for (const r of shown) {
      const row = button('ap-row ov-row', '', () => { report = r; wrap.classList.add('show-detail'); draw(); if (innerWidth <= 900) scrollTo(0, 0); });
      const text = el('span', 't'), top = el('b'), name = el('span', null, r.about);
      if (r.state === 'open') name.append(el('em', 'ov-tag', 'Open'));
      top.append(name, el('time', null, short(r.ts)));
      text.append(top, el('small', null, `${TABS[r.room]} · reported by ${r.by}${r.state === 'open' ? '' : ' · ' + STATE[r.state]}`));
      row.setAttribute('aria-current', String(!!report && reportKey(r) === reportKey(report)));
      row.append(initials(r.about), text);
      list.append(row);
    }
    show();
  };

  // As tall as the screen has room for, so the page itself stays still.
  const fit = () => {
    if (!wrap.offsetParent) return;
    const under = parseFloat(getComputedStyle(document.querySelector('main')).paddingBottom) || 0;
    wrap.style.height = Math.max(320, innerHeight - (wrap.getBoundingClientRect().top + scrollY) - under) + 'px';
  };
  addEventListener('resize', fit);

  // Who called who: one line each, newest first.
  const length = (s) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`);
  const callsFound = () => {
    const q = find.value.trim().toLowerCase();
    return calls.filter((c) => !q || [c.from, c.group, ...c.to, ...c.answered].some((n) => n.toLowerCase().includes(q)));
  };
  const drawCalls = () => {
    const shown = callsFound();
    list.textContent = '';
    read.textContent = '';
    if (!shown.length) list.append(el('p', 'ov-none', find.value ? 'Nothing matches.' : 'No calls yet.'));
    for (const c of shown) {
      const row = el('div', 'ap-row ov-row ov-call'), text = el('span', 't'), top = el('b');
      const who = c.group || c.to.join(', ') || 'a meeting';
      const name = el('span', null, `${c.from} called ${who}`);
      if (c.state !== 'answered') name.append(el('em', 'ov-tag', c.state === 'missed' ? 'Missed' : 'Declined'));
      top.append(name, el('time', null, `${short(c.at)}, ${time(c.at)}`));
      text.append(top, el('small', null, [
        `${TABS[c.room]} ${c.video ? 'video' : 'voice'} call`,
        c.state === 'answered' && length(c.seconds),
        (c.group || c.to.length > 1) && c.answered.length && `Joined: ${c.answered.join(', ')}`,
      ].filter(Boolean).join(' · ')));
      row.append(face(c.from, c.photo), text);
      list.append(row);
    }
  };

  const draw = () => {
    tabs.textContent = '';
    for (const [k, name] of Object.entries({ ...TABS, reports: 'Reports', calls: 'Calls' })) {
      const b = button('ap-tab', name + ' ', () => { tab = k; wrap.classList.remove('show-detail'); draw(); });
      b.dataset.ovTab = k;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(k === tab));
      b.append(el('b', null, k === 'reports' ? reports.filter((r) => r.state === 'open').length : k === 'calls' ? callsFound().length : convs.filter((c) => c.room === k && found(c)).length));
      tabs.append(b);
    }
    wrap.classList.toggle('ov-calls', tab === 'calls');
    only.hidden = tab === 'reports' || tab === 'calls';
    if (tab === 'reports') { drawReports(); return; }
    if (tab === 'calls') { drawCalls(); fit(); return; }
    const shown = convs.filter((c) => c.room === tab && found(c));
    // On a wide screen the newest chat is already open beside the list.
    if (!shown.some((c) => key(c) === open)) open = shown[0] && innerWidth > 900 ? key(shown[0]) : '';
    list.textContent = '';
    if (!shown.length) list.append(el('p', 'ov-none', find.value || deletedOnly ? 'Nothing matches.' : 'No chats here yet.'));
    for (const c of shown) {
      const row = button('ap-row ov-row', '', () => {
        open = key(c);
        wrap.classList.add('show-detail');
        draw();
        if (innerWidth <= 900) scrollTo(0, 0);
      });
      row.dataset.ov = key(c);
      row.setAttribute('aria-current', String(key(c) === open));
      const text = el('span', 't'), top = el('b'), name = el('span', null, c.name), last = [...c.msgs].reverse().find((m) => !m.sys);
      if (c.tag) name.append(el('em', 'ov-tag', c.tag));
      top.append(name, el('time', null, short(c.last)));
      text.append(top, el('small', null, last ? `${last.who}: ${words(last)}` : 'No messages yet'));
      row.append(face(c.name, c.photo), text);
      list.append(row);
    }
    show();
  };

  // Whether people are actually using it, in one line.
  const summary = () => {
    const since = Date.now() - 7 * 86_400_000;
    const recent = convs.flatMap((c) => c.msgs.filter((m) => !m.sys && m.ts > since));
    $('ov-sum').textContent = `In the last 7 days: ${many(recent.length, 'message')} from ${many(new Set(recent.map((m) => m.who)).size, 'person', 'people')}.`;
  };

  async function load() {
    if (location.hash !== '#overseer') return;
    if (!DATA.overseerOn) { location.hash = 'dashboard'; return; }
    const mine = ++asked;
    if (!convs.length) list.textContent = 'Loading…';
    const data = await fetch('/api/admin/overseer', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (mine !== asked) return;
    if (!data) { list.textContent = 'The chats did not load. Open this page again to retry.'; return; }
    convs = data.convs;
    calls = data.calls || [];
    reports = data.reports || [];
    // A report pressed in the chat opens here, on its message.
    const asked4 = wanted && reports.find((r) => r.room === wanted.room && r.id === wanted.id);
    wanted = null;
    if (asked4) { report = asked4; find.value = ''; wrap.classList.add('show-detail'); }
    summary();
    draw();
  }
  window.ovReport = (room, id) => {
    tab = 'reports'; wanted = { room, id }; shownChat = ''; arriving = location.hash !== '#overseer';
    if (location.hash === '#overseer') load(); else location.hash = 'overseer';
  };
  find.addEventListener('input', draw);
  only.addEventListener('click', () => {
    deletedOnly = !deletedOnly;
    only.setAttribute('aria-pressed', String(deletedOnly));
    draw();
  });
  addEventListener('hashchange', () => { if (!arriving) wrap.classList.remove('show-detail'); arriving = false; load(); });
  addEventListener('load', load);
})();
