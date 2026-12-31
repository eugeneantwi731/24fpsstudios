// Settings and History on the design's own screens. Runs before the design's script.
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const post = async (url, fields) => {
    const body = new FormData();
    for (const [k, v] of Object.entries(fields)) if (v !== undefined) body.append(k, v);
    const res = await fetch(url, { method: 'POST', body }).catch(() => null);
    const out = res ? await res.json().catch(() => ({})) : {};
    return { ok: !!res && res.ok, out };
  };
  const password = () => { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; return [...crypto.getRandomValues(new Uint8Array(12))].map((n, i) => (i && i % 4 === 0 ? '-' : '') + a[n % a.length]).join(''); };
  const root = document.querySelector('section.view[data-view="settings"]');
  const me = DATA.account, people = DATA.people, s = DATA.site;
  const names = (n) => { const w = String(n).trim().split(/\s+/).filter(Boolean); return w.length > 1 ? [w.slice(0, -1).join(' '), w[w.length - 1]] : [w[0] ?? '', '']; };
  const full = (...parts) => parts.map((x) => x.trim()).filter(Boolean).join(' ');
  const initials = (n) => String(n).split(/\s+/).map((w) => [...w][0]).slice(0, 2).join('').toUpperCase();

  // ── your account ──
  const av = root.querySelector('.photo .av');
  const face = (src) => { av.textContent = src ? '' : initials(me.name); if (src) { const i = document.createElement('img'); i.src = src; i.alt = ''; i.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:inherit'; av.append(i); } };
  face(me.photo);
  [$('f-name').value, $('f-last').value] = names(me.fullName); $('f-mail').value = me.email; $('f-role').value = me.roleLine;
  root.querySelector('#account .box.locked').textContent = me.username;

  // Says why, when email is not arriving.
  const test = document.createElement('button'), said = document.createElement('p');
  test.type = 'button'; test.className = 'btn2 ghost'; test.textContent = 'Send me a test email';
  test.style.cssText = 'margin-top:10px';
  said.setAttribute('role', 'status');
  said.style.cssText = 'margin-top:8px;font-size:13.5px;font-weight:700;overflow-wrap:anywhere';
  $('f-mail').closest('.box').after(test, said);
  test.addEventListener('click', async () => {
    test.disabled = true;
    said.textContent = 'Sending…';
    const { ok, out } = await post('/api/admin/test-email', {});
    said.textContent = ok ? out.message : out.error || 'That did not send.';
    said.style.color = ok ? '#0A6668' : '#A3163E';
    test.disabled = false;
  });
  const notices = [...root.querySelectorAll('#account .swrow input')];
  const MAILS = ['apps', 'messages', 'profiles', 'answers', 'access'];
  const needs = { apps: 'decide', profiles: 'approve' };
  MAILS.forEach((kind, i) => {
    const box = notices[i], act = needs[kind];
    // Without the permission there is nothing to be told about yet.
    const locked = act && !me.isAdmin && !DATA.access.perm[DATA.me.name]?.[act];
    box.checked = !locked && DATA.prefs[kind] === true;
    if (!locked) return;
    box.disabled = true;
    const row = box.closest('.swrow');
    row.querySelector('.sw').style.cssText = 'filter:grayscale(1);opacity:.45';
    row.style.color = '#a19dab';
    row.insertAdjacentHTML('beforeend', '<small style="font-weight:700">Needs permission first</small>');
  });
  const when = root.querySelector('#account select');
  when.selectedIndex = me.notifyWhen === 'daily' ? 1 : 0;

  let photo;
  const pick = document.createElement('input');
  pick.type = 'file'; pick.accept = 'image/*'; pick.hidden = true;
  root.querySelector('.photo').append(pick);
  root.querySelector('.photo button').addEventListener('click', () => pick.click());
  pick.addEventListener('change', () => {
    const file = pick.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      photo = reader.result;
      face(photo);
      $('savebar').classList.add('show');
    };
    reader.readAsDataURL(file);
  });

  // ── the site, the join form and messages ──
  const socials = [...root.querySelectorAll('#site .stack input')];
  $('f-contact').value = s.contact; $('f-reel').value = s.reel;
  [s.instagram, s.tiktok, s.youtube, s.linkedin].forEach((v, i) => { socials[i].value = v; });
  $('f-fwd').value = s.forward;
  const mailState = root.querySelectorAll('#messages-settings .state b');
  if (DATA.emailReady) mailState[0].textContent = 'Connected.';
  if (DATA.replyReady) mailState[1].textContent = 'Connected.';
  // The switch beside each social link: off, it stays here but leaves the site.
  const NETWORKS = ['instagram', 'tiktok', 'youtube', 'linkedin'];
  const off = new Set(s.hidden || []);
  NETWORKS.forEach((key, i) => {
    const box = socials[i].closest('.box'), row = document.createElement('div'), toggle = document.createElement('label');
    row.style.cssText = 'display:flex;align-items:center;gap:12px';
    box.style.cssText = 'flex:1;min-width:0';
    toggle.className = 'sw';
    toggle.title = 'Show on the site';
    toggle.innerHTML = `<input type="checkbox" aria-label="Show ${key} on the site"><span></span>`;
    const input = toggle.firstElementChild;
    input.checked = !off.has(key);
    const draw = () => { box.style.opacity = input.checked ? '' : '.5'; };
    input.addEventListener('change', () => {
      input.checked ? off.delete(key) : off.add(key);
      draw();
      $('savebar').classList.add('show');
    });
    box.before(row);
    row.append(box, toggle);
    draw();
  });
  const siteNow = () => ({
    id: 1, year: s.year, contact: $('f-contact').value.trim(), instagram: socials[0].value.trim(), tiktok: socials[1].value.trim(),
    youtube: socials[2].value.trim(), linkedin: socials[3].value.trim(), reel: $('f-reel').value.trim(), open: s.open,
    close: s.close, closed: s.closed, forward: $('f-fwd').value.trim(), hidden: NETWORKS.filter((key) => off.has(key)),
  });
  const accountNow = () => JSON.stringify([$('f-name').value, $('f-last').value, $('f-mail').value, $('f-role').value, notices.map((n) => n.checked), when.selectedIndex]);
  let siteWas, accountWas;
  window.accountChanged = () => Boolean(photo || $('pw-new').value || accountNow() !== accountWas);
  addEventListener('load', () => { siteWas = JSON.stringify(siteNow()); accountWas = accountNow(); });

  window.saved = () => {
    const bar = $('savebar'), text = bar.querySelector('p'), buttons = bar.querySelectorAll('button');
    text.textContent = 'Saved.';
    buttons.forEach((b) => { b.hidden = true; });
    bar.classList.add('show');
    setTimeout(() => { bar.classList.remove('show'); text.textContent = 'You have unsaved changes.'; buttons.forEach((b) => { b.hidden = false; }); }, 1500);
  };

  // Discard puts the saved values back where they are, without loading the page again.
  window.discardSettings = () => {
    const [first, last, mail, role, on, often] = JSON.parse(accountWas);
    [$('f-name').value, $('f-last').value, $('f-mail').value, $('f-role').value] = [first, last, mail, role];
    notices.forEach((n, i) => { n.checked = on[i]; });
    when.selectedIndex = often;
    photo = undefined; pick.value = ''; face(me.photo);
    root.querySelectorAll('#pw input').forEach((i) => { i.value = ''; });
    $('pw').hidden = true;
    const site = JSON.parse(siteWas);
    $('f-contact').value = site.contact; $('f-reel').value = site.reel; $('f-fwd').value = site.forward;
    off.clear(); site.hidden.forEach((key) => off.add(key));
    NETWORKS.forEach((key, i) => {
      const box = socials[i].closest('.box'), input = box.parentElement.querySelector('.sw input');
      socials[i].value = site[key]; input.checked = !off.has(key); box.style.opacity = input.checked ? '' : '.5';
    });
    root.querySelectorAll('.is-err').forEach((x) => x.classList.remove('is-err'));
    root.querySelectorAll('.ferr').forEach((x) => x.remove());
    $('savebar').classList.remove('show');
  };

  $('save').addEventListener('click', async (e) => {
    const view = location.hash.slice(1);
    if (!['settings', 'account', 'site', 'join', 'messages-settings', 'people'].includes(view)) return;
    e.stopImmediatePropagation();
    const newPassword = $('pw-new').value;
    if (window.accountChanged()) {
      const { ok, out } = await post('/api/admin/account', {
        name: full($('f-name').value, $('f-last').value), roleLine: $('f-role').value, email: $('f-mail').value, photo,
        ...Object.fromEntries(MAILS.map((kind, i) => [`mail_${kind}`, notices[i].checked ? 'on' : undefined])),
        notifyWhen: when.selectedIndex ? 'daily' : 'now',
        currentPassword: $('pw-cur').value, newPassword, again: root.querySelectorAll('#pw input')[2].value,
      });
      if (!ok) return alert((out.fields || []).map((f) => f[1]).join('\n') || out.error || 'That did not save.');
      // Show the new details where they appear, so the page need not load again.
      const name = full($('f-name').value, $('f-last').value), mail = $('f-mail').value.trim();
      Object.assign(me, { fullName: name, email: mail });
      Object.assign(DATA.me, { name, first: name.split(' ')[0], email: mail });
      document.querySelector('.me .av').textContent = initials(name);
      document.querySelector('.me b').textContent = name;
      document.querySelector('.mm-head b').textContent = name;
      document.querySelector('.mm-head span').textContent = mail;
      const greeting = document.querySelector('.hello h1')?.firstChild;
      if (greeting) greeting.textContent = greeting.textContent.replace(/,.*$/, ', ' + DATA.me.first);
      photo = undefined;
      root.querySelectorAll('#pw input').forEach((i) => { i.value = ''; });
      $('pw').hidden = true;
      accountWas = accountNow();
    }
    if (me.isAdmin && JSON.stringify(siteNow()) !== siteWas) {
      const res = await fetch('/api/admin/store', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'settings', version: STORED.settings?.version ?? 0, data: [siteNow()] }) }).catch(() => null);
      if (!res?.ok) return alert((await res?.json().catch(() => ({})))?.error || 'That did not save.');
      STORED.settings = { data: [siteNow()], version: (await res.json()).version };
      siteWas = JSON.stringify(siteNow());
    }
    window.saved();
  });

  // ── see their form: what someone sent, on the form they filled in ──
  const origin = new URL(SITE, location.href).origin;
  const showForm = ({ form, row }) => {
    const over = document.createElement('div');
    over.style.cssText = 'position:fixed;inset:0;z-index:1000;background:rgba(26,26,26,.6);display:flex;flex-direction:column;align-items:center;padding:16px';
    over.innerHTML = '<div style="width:min(980px,100%);height:100%;display:flex;flex-direction:column;background:#fff;border-radius:20px;overflow:hidden"><div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 18px;border-bottom:1px solid #ECEAF0"><b>Their form, as they filled it in</b><button type="button" class="btn2 ghost">Close</button></div><iframe title="Their form" style="flex:1;border:0;width:100%"></iframe></div>';
    const frame = over.querySelector('iframe');
    // Kept out of sight until the answers are in, so the empty page never flashes.
    frame.style.visibility = 'hidden';
    const wait = document.createElement('p');
    wait.textContent = 'Opening their form…';
    wait.style.cssText = 'position:absolute;left:0;right:0;top:40%;text-align:center;font-weight:800;color:#6B6773';
    frame.parentElement.style.position = 'relative';
    frame.before(wait);
    const shown = () => { frame.style.visibility = ''; wait.remove(); };
    const late = setTimeout(shown, 8000);
    const ready = (e) => {
      if (e.source !== frame.contentWindow || e.origin !== origin) return;
      if (e.data?.type === 'form-view-ready') frame.contentWindow.postMessage({ type: 'form-view', row }, origin);
      if (e.data?.type === 'form-view-filled') { clearTimeout(late); setTimeout(shown, 150); }
    };
    const close = () => { removeEventListener('message', ready); over.remove(); };
    addEventListener('message', ready);
    over.querySelector('button').addEventListener('click', close);
    over.addEventListener('click', (e) => { if (e.target === over) close(); });
    frame.src = origin + '/' + form + '?view=1';
    document.body.append(over);
  };
  // The screens redraw themselves, so the button is put back whenever they do.
  addEventListener('load', () => {
    const chosen = {
      applications: () => APPS.find((a) => a.id === apSel)?.uid,
      team: () => (tmTab === 'pending' ? PENDING : MEMBERS).find((x) => x.id === tmSel)?.uid,
    };
    Object.entries(chosen).forEach(([view, uid]) => {
      const section = document.querySelector(`section.view[data-view="${view}"]`);
      const add = () => {
        // An application has a row of pills to join; a profile has its top row.
        const top = section.querySelector('.ad-contact') ?? section.querySelector('.tm-top');
        if (!top || section.querySelector('[data-see-form]') || !DATA.forms[uid()]) return;
        const b = document.createElement('button');
        b.type = 'button';
        if (!top.classList.contains('ad-contact')) b.className = 'btn2 ghost';
        b.dataset.seeForm = '';
        b.textContent = 'See their form';
        if (b.className) b.insertAdjacentHTML('afterbegin', '<svg class="i" aria-hidden="true"><use href="#apply"/></svg>');
        b.addEventListener('click', (e) => { e.stopPropagation(); showForm(DATA.forms[uid()]); });
        (top.querySelector('.tm-acts') ?? top).append(b);
      };
      new MutationObserver(add).observe(section, { childList: true, subtree: true });
      add();
    });
  });

  // ── people and access ──
  if (!me.isAdmin) return;
  const list = root.querySelector('.plist');
  const tones = ['c-pink', 'c-teal', 'c-purple', 'c-yellow'];
  const roles = { main_admin: 'Super admin', admin: 'Admin', coordinator: 'Coordinator', editor: 'Editor' };
  // The list is redrawn after every change, so the page never has to load again.
  const drawPeople = () => {
  list.querySelectorAll('.prow').forEach((r) => r.remove());
  people.forEach((p, i) => {
    const row = document.createElement('div');
    row.className = 'prow';
    const button = (does, text, cls = 'rp') => `<button type="button" class="${cls}" data-do="${does}">${text}</button>`;
    row.innerHTML = `<div class="who ${tones[i % 4]}"><span class="ini">${esc(initials(p.name))}</span><div><b>${esc(p.name)}</b><small>@${esc(p.username)} · ${p.email ? esc(p.email) : '<i>no email</i>'}</small></div></div>
      <div class="p-role">${p.manage
        ? `<div class="rolebox"><select aria-label="Role for ${esc(p.name)}"><option value="admin"${p.role === 'admin' ? ' selected' : ''} data-desc="Everything, including people and deleting">Admin</option><option value="coordinator"${p.role === 'coordinator' ? ' selected' : ''} data-desc="Publishes and handles join applications">Coordinator</option><option value="editor"${p.role === 'editor' ? ' selected' : ''} data-desc="Adds and changes content">Editor</option></select></div>`
        : `<span class="rolebox fixed">${roles[p.role]}</span>`}</div>
      <div class="p-last"><span class="lbl">Last signed in</span>${esc(p.seen)}</div>
      <div class="p-act">${p.self ? '<a class="rp" href="#account">Edit</a>' : ''}${p.editable ? button('edit', 'Edit') : ''}${p.manage ? button('reset', 'Reset password') : ''}${p.manage && p.email && p.seen === 'Never' ? button('resend', 'Resend invite') : ''}${p.manage ? button('remove', 'Remove') : ''}</div>
      <div class="p-note" hidden></div>`;
    list.append(row);
    const note = row.querySelector('.p-note');
    const say = (html) => { note.innerHTML = html; note.hidden = false; };
    const act = async (fields) => {
      const { ok, out } = await post(`/api/admin/people/${p.id}`, fields);
      if (!ok) alert(out.error || 'That did not work.');
      return ok && out;
    };
    row.querySelector('select')?.addEventListener('change', async (e) => { e.stopPropagation(); if (await act({ action: 'update', role: e.target.value })) p.role = e.target.value; drawPeople(); await refresh(); });
    row.querySelector('.p-role').addEventListener('input', (e) => e.stopPropagation());
    row.addEventListener('click', async (e) => {
      const does = e.target.closest('[data-do]')?.dataset.do;
      if (does === 'edit') {
        say(`<div class="pe"><label class="box"><input value="${esc(names(p.name)[0])}" placeholder="First name" aria-label="First name"></label><label class="box"><input value="${esc(names(p.name)[1])}" placeholder="Last name" aria-label="Last name"></label><label class="box"><input value="${esc(p.username)}" placeholder="Username" aria-label="Username" autocapitalize="none"></label><label class="box"><input type="email" value="${esc(p.email)}" placeholder="Email" aria-label="Email"></label><span class="pe-act"><button type="button" class="btn2 ghost" data-do="cancel">Cancel</button><button type="button" class="btn2 pink" data-do="keep">Save</button></span></div>`);
      } else if (does === 'cancel') note.hidden = true;
      else if (does === 'keep') {
        const [first, last, username, email] = [...note.querySelectorAll('input')].map((x) => x.value.trim());
        const name = full(first, last);
        if (await act({ action: 'update', name, username, email })) { Object.assign(p, { name, username: username.toLowerCase(), email: email.toLowerCase() }); drawPeople(); }
      } else if (does === 'reset') {
        if (!await ask(p.email ? `Send ${p.name} a link to choose a new password? They will be signed out.` : `Make a new first password for ${p.name}? They will be signed out.`)) return;
        const first = p.email ? undefined : password();
        const out = await act({ action: 'reset', firstPassword: first });
        if (out) say(first ? `<span>New password for ${esc(p.name)}:</span><code>${first}</code><span>Send it to them privately.</span>` : `<span>${out.emailSent === false ? 'The email could not be sent. Email is not connected yet.' : 'Reset link sent. It works for one hour.'}</span>`);
      } else if (does === 'resend') {
        const out = await act({ action: 'resend' });
        if (out) say(`<span>${out.emailSent === false ? 'The invite could not be sent. Email is not connected yet.' : 'Invite sent again.'}</span>`);
      } else if (does === 'remove') {
        if (await ask(`Remove ${p.name}? They will no longer be able to sign in.`, 'Remove') && await act({ action: 'remove' })) { people.splice(people.indexOf(p), 1); drawPeople(); }
      }
    });
  });
  };
  drawPeople();

  // ── sign-in activity: main admin only ──
  if (DATA.mainAdmin) {
    const panel = document.createElement('div');
    panel.className = 'panel act';
    list.closest('.ppl').after(panel);
    const when = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
    const online = (a) => !a.visits[0]?.out && Date.now() - Date.parse(a.last) < 5 * 60000;
    let open = null;
    window.acDraw = () => {
      panel.innerHTML = '<h3>Sign-in activity</h3><p class="d">Only you can see this. It covers the admin and Crew for the last 90 days.</p>'
        + (DATA.activity.length ? DATA.activity.map((a) => {
          const key = a.kind + a.id;
          return `<div class="act-p"><button type="button" class="act-h" data-act="${esc(key)}" aria-expanded="${open === key}"><b>${esc(a.name)}</b><span class="act-k">${a.kind === 'admin' ? 'Admin' : 'Crew'}</span>${online(a) ? '<span class="act-on">Online now</span>' : `<span>Last seen ${when(a.last)}</span>`}</button>
            ${open === key ? `<ul>${a.visits.map((v) => `<li><span>${v.in ? 'Signed in ' + when(v.in) : 'Already signed in'}</span><span>${v.out ? 'Signed out ' + when(v.out) : 'Last used ' + when(v.last)}</span><span>${esc(v.device)}</span></li>`).join('')}</ul>` : ''}</div>`;
        }).join('') : '<p class="d">Nothing yet.</p>');
    };
    panel.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (!b) return; open = open === b.dataset.act ? null : b.dataset.act; window.acDraw(); });
    const css = document.createElement('style');
    css.textContent = '.act{margin-top:16px;padding:20px;color:#1A1A1A;font-weight:500}.act h3{margin:0;color:#1A1A1A}.act-h b{font-weight:800}.act-h span{opacity:.75}.act .d{margin:4px 0 8px}.act-p{border-top:1px solid rgba(0,0,0,.08)}.act-h{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;width:100%;padding:12px 0;background:none;border:0;font:inherit;text-align:left;cursor:pointer;color:inherit}.act-h b{flex:1 1 180px}.act-k{font-size:12px;font-weight:800;text-transform:uppercase;opacity:.6}.act-on{color:#0F7B6C;font-weight:800}.act ul{list-style:none;margin:0 0 12px;padding:0}.act li{display:flex;flex-wrap:wrap;gap:4px 16px;padding:6px 0;font-size:14px}.act li span{flex:1 1 180px}';
    document.head.append(css);
    window.acDraw();
  }
  // Someone already on the team can be chosen instead of typed. The fields stay editable.
  const teamPick = document.createElement('label');
  teamPick.className = 'box';
  teamPick.style.gridColumn = '1 / -1';
  teamPick.innerHTML = '<select aria-label="Choose from the team" style="width:100%;border:0;background:none;font:inherit;outline:0"></select>';
  $('ap-grid').prepend(teamPick);
  const choose = teamPick.firstChild;
  const fillChoices = () => {
    const taken = new Set(people.flatMap((p) => [p.name, p.email].filter(Boolean).map((v) => v.toLowerCase())));
    choose.replaceChildren(new Option('Choose someone from the team, or type below', ''), ...MEMBERS
      .filter((m) => !m.deleting && !taken.has(tmName(m).toLowerCase()) && !(m.email && taken.has(m.email.toLowerCase())))
      .map((m) => new Option(tmName(m) + (m.email ? ' · ' + m.email : ''), m.id)));
  };
  // The team list is made further down the page, so it is read once everything has loaded.
  choose.append(new Option('Choose someone from the team, or type below', ''));
  addEventListener('load', fillChoices);
  choose.addEventListener('focus', fillChoices);
  choose.addEventListener('change', () => {
    const m = MEMBERS.find((x) => String(x.id) === choose.value);
    if (!m) return;
    $('ap-name').value = m.first || '';
    $('ap-last').value = m.last || '';
    $('ap-mail').value = m.email || '';
    $('ap-user').value = tmName(m).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
    ['ap-name', 'ap-last', 'ap-mail', 'ap-user'].forEach((id) => $(id).dispatchEvent(new Event('input', { bubbles: true })));
  });
  const addNote = $('ap-note');
  $('ap-add').addEventListener('click', async () => {
    const name = full($('ap-name').value, $('ap-last').value), username = $('ap-user').value.trim(), email = $('ap-mail').value.trim();
    const role = root.querySelector('.addp select').selectedOptions[0].textContent.trim().toLowerCase();
    const first = email ? undefined : password();
    const { ok, out } = await post('/api/admin/people', { name, username, email, role, firstPassword: first });
    if (!ok) { addNote.innerHTML = `<span>${esc((out.fields || []).map((f) => f[1]).join(' ') || out.error)}</span>`; addNote.hidden = false; return; }
    addNote.innerHTML = first
      ? `<span>First password for @${esc(username)}:</span><code>${first}</code><span>Copy it now and send it privately. It is shown once.</span>`
      : `<span>${out.emailSent ? 'Added. The invite is on its way.' : 'Added, but the invite could not be sent because email is not connected yet.'}</span>`;
    addNote.hidden = false;
    people.push({ id: out.id, name, username: username.toLowerCase(), email: email.toLowerCase(), role, seen: 'Never', self: false, editable: true, manage: true });
    drawPeople();
    await refresh();
    ['ap-name', 'ap-last', 'ap-user', 'ap-mail'].forEach((id) => { $(id).value = ''; });
  });
})();

// "Open Zoho Mail" on a message: the address is ready to paste into a new email there.
document.addEventListener('click', (e) => {
  const link = e.target.closest?.('[data-ms-zoho]');
  if (!link) return;
  navigator.clipboard?.writeText(link.dataset.msZoho).then(() => { link.textContent = 'Address copied'; }).catch(() => {});
});

// Change or Remove in the photo view opens the profile for editing and does it there; Save keeps it.
document.addEventListener('click', (e) => {
  const change = e.target.closest('[data-lb-change]');
  if (!change && !e.target.closest('[data-lb-remove]')) return;
  document.getElementById('tm-lb').hidden = true;
  document.querySelector('[data-tm-edit]')?.click();
  document.querySelector(change ? '#tm-form [data-ph-file]' : '#tm-form [data-ph-del]')?.click();
});
