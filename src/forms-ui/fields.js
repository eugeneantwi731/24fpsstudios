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
    if (!id) return;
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
