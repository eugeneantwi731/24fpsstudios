// What a drawn form does as it is filled in. Shared by /forms/<link> and the built-in pages.
export function wire({ box, form, R, draw, note, upload, onSend }) {
  const { fmPv } = R;
  const files = {};
  const set = (id, value) => { fmPv[id] = value; fmPv['!' + id] = ''; };

  // The file goes up as soon as it is chosen; the answer is the link to it.
  async function send(id, file) {
    if (!file) return;
    note.textContent = `Uploading ${file.name}…`;
    const body = new FormData();
    body.append('file', file);
    body.append('question', id);
    body.append('token', upload.token);
    const res = await fetch(`/api/forms/${upload.slug}/file`, { method: 'POST', body }).catch(() => null);
    const out = res ? await res.json().catch(() => ({})) : {};
    if (!res?.ok) { note.textContent = out.error || 'That did not upload.'; return draw(); }
    note.textContent = '';
    files[id] = out.url;
    set(id, file.name);
    draw();
  }

  function addTag(id) {
    const value = (box.querySelector(`[data-pv-tagin="${id}"]`)?.value || '').trim();
    if (!value) return;
    const all = fmPv[id] || [];
    if (!all.includes(value)) set(id, [...all, value]);
    draw();
  }

  box.addEventListener('input', (e) => {
    const t = e.target, id = t.dataset.pv;
    if (!id || t.matches('[data-pvcb-in]')) return;
    if (t.type === 'file') return send(id, t.files[0]);
    if (t.hasAttribute('data-pv-other')) fmPv[id + '~'] = t.value;
    else if (t.dataset.pvPart) set(id, { ...fmPv[id], [t.dataset.pvPart]: t.value });
    else if (t.type === 'checkbox') {
      if (t.closest('.fsx-agree')) set(id, t.checked);
      else { const all = new Set(fmPv[id] || []); t.checked ? all.add(t.value) : all.delete(t.value); set(id, [...all]); }
      draw();
    } else if (t.type === 'radio') { set(id, t.value); draw(); }
    else {
      fmPv[id] = t.value;
      const count = box.querySelector(`[data-pv-count="${id}"]`);
      if (count) { const q = form.fields.find((x) => x.id === id), n = R.fsWords(t.value); count.textContent = `${n} / ${q.words} words`; count.classList.toggle('over', n > q.words); }
    }
  });

  box.addEventListener('keydown', (e) => {
    const tag = e.target.closest('[data-pv-tagin]');
    if (tag && e.key === 'Enter') { e.preventDefault(); addTag(tag.dataset.pvTagin); }
  });

  // A long list with "Other": type to narrow it down, or type your own answer.
  const attr = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const parts = (cb) => ({ id: cb.dataset.pvcb, list: cb.querySelector('.fsx-ddl'), input: cb.querySelector('[data-pvcb-in]') });
  function open(cb, typed) {
    const { id, list, input } = parts(cb);
    const q = form.fields.find((x) => x.id === id), t = typed.trim(), low = t.toLowerCase();
    const hits = q.opts.filter(Boolean).filter((o) => !low || o.toLowerCase().includes(low));
    const mark = (o) => { const i = low ? o.toLowerCase().indexOf(low) : -1; return i < 0 ? attr(o) : `${attr(o.slice(0, i))}<b>${attr(o.slice(i, i + t.length))}</b>${attr(o.slice(i + t.length))}`; };
    let html = hits.map((o) => `<button type="button" role="option" data-pvcb-pick="${attr(o)}" aria-selected="${o === fmPv[id]}">${mark(o)}</button>`).join('');
    if (t && !q.opts.some((o) => o.toLowerCase() === low)) html += `<button type="button" role="option" class="fsx-use" data-pvcb-pick="${attr(t)}"><span>Use </span>“${attr(t)}”</button>`;
    list.innerHTML = html; list.hidden = !html; cb.classList.toggle('open', !!html); input.setAttribute('aria-expanded', !!html);
  }
  const shut = (cb) => { const { list, input } = parts(cb); cb.classList.remove('open'); list.hidden = true; input.setAttribute('aria-expanded', 'false'); };
  function choose(cb, value) {
    const { id, input } = parts(cb);
    set(id, value); input.value = value; shut(cb);
    if (form.fields.some((x) => x.when?.q === id)) draw();
  }
  box.addEventListener('mousedown', (e) => { if (e.target.closest('.fsx-cb .fsx-ddl, [data-pvcb-tog]')) e.preventDefault(); });
  box.addEventListener('focusout', (e) => { const cb = e.target.closest('[data-pvcb]'); if (cb && !cb.contains(e.relatedTarget)) shut(cb); });
  box.addEventListener('click', (e) => {
    const cb = e.target.closest('[data-pvcb]');
    if (!cb) return;
    const pick = e.target.closest('[data-pvcb-pick]');
    if (pick) return choose(cb, pick.dataset.pvcbPick);
    const { id, input } = parts(cb);
    if (e.target.closest('[data-pvcb-tog]')) { if (cb.classList.contains('open')) return shut(cb); open(cb, ''); return input.focus(); }
    if (e.target === input && !cb.classList.contains('open')) open(cb, form.fields.find((x) => x.id === id).opts.includes(input.value) ? '' : input.value);
  });
  box.addEventListener('input', (e) => {
    const cb = e.target.matches('[data-pvcb-in]') && e.target.closest('[data-pvcb]');
    if (!cb) return;
    fmPv[cb.dataset.pvcb] = e.target.value; fmPv['!' + cb.dataset.pvcb] = '';
    open(cb, e.target.value);
  });
  box.addEventListener('keydown', (e) => {
    const cb = e.target.matches('[data-pvcb-in]') && e.target.closest('[data-pvcb]');
    if (!cb) return;
    const shown = cb.classList.contains('open'), all = [...parts(cb).list.querySelectorAll('button')];
    let at = all.findIndex((b) => b.classList.contains('act'));
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!shown) return open(cb, '');
      all.forEach((b) => b.classList.remove('act'));
      at = e.key === 'ArrowDown' ? Math.min(all.length - 1, at + 1) : Math.max(0, at - 1);
      all[at]?.classList.add('act'); all[at]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && shown && at >= 0) { e.preventDefault(); choose(cb, all[at].dataset.pvcbPick); }
    else if (e.key === 'Escape' || e.key === 'Tab') shut(cb);
  });

  box.addEventListener('click', (e) => {
    const on = (s) => e.target.closest(s);
    const open = on('[data-pvdd-btn]');
    if (open) {
      e.preventDefault();
      const dd = open.closest('.fsx-dd'), show = !dd.classList.contains('open');
      box.querySelectorAll('.fsx-dd.open').forEach((x) => { x.classList.remove('open'); x.querySelector('.fsx-ddl').hidden = true; });
      dd.classList.toggle('open', show); dd.querySelector('.fsx-ddl').hidden = !show;
      return;
    }
    const pick = on('[data-pvdd-pick]');
    if (pick) { e.preventDefault(); set(pick.closest('[data-pvdd]').dataset.pvdd, pick.dataset.pvddPick); return draw(); }
    const add = on('[data-pv-tagadd]');
    if (add) { e.preventDefault(); return addTag(add.dataset.pvTagadd); }
    const remove = on('[data-pv-tagrm]');
    if (remove) { e.preventDefault(); const id = remove.dataset.pvTagrm; set(id, (fmPv[id] || []).filter((_, i) => i !== +remove.dataset.i)); return draw(); }
    if (on('[data-pv-send]')) onSend?.();
  });

  /** What to send: only the questions on show, with "Other" and files filled in. */
  return function values() {
    const out = {};
    for (const q of form.fields) {
      if (q.type === 'heading' || !R.fsShown(form.fields, q, fmPv)) continue;
      let v = fmPv[q.id];
      const typed = (fmPv[q.id + '~'] || '').trim();
      if (typed && v === 'Other') v = typed;
      else if (typed && Array.isArray(v)) v = v.map((x) => (x === 'Other' ? typed : x));
      out[q.id] = q.type === 'file' ? files[q.id] : v;
    }
    return out;
  };
}

/** Cloudflare's invisible check: a fresh pass is kept ready for the next send. */
export function robotCheck(key) {
  let pass = '', widget;
  if (key) {
    window.robotReady = () => { widget = window.turnstile.render('#robot', { sitekey: key, size: 'flexible', appearance: 'interaction-only', callback: (t) => { pass = t; }, 'expired-callback': () => { pass = ''; } }); };
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=robotReady&render=explicit';
    document.head.append(script);
  }
  return { get: () => pass, reset: () => { if (widget !== undefined) { pass = ''; window.turnstile.reset(widget); } } };
}
