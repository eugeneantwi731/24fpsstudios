// The public form: keeps what is typed, redraws as the design's preview does, and sends it.
import { setup } from './render.js';

const { form, token, robotKey } = JSON.parse(document.getElementById('data').textContent);
const { fmPv, esc, fsSections, fsShown, stkSvg, fmVal, fmPrivacy, fsWords, font } = setup();
const box = document.getElementById('form'), note = document.getElementById('note');
let done = false, busy = false;
const files = {};
// Cloudflare's invisible check: a fresh pass is kept ready for the next send.
let robot = '', widget;
if (robotKey) {
  window.robotReady = () => { widget = window.turnstile.render('#robot', { sitekey: robotKey, size: 'flexible', appearance: 'interaction-only', callback: (t) => { robot = t; }, 'expired-callback': () => { robot = ''; } }); };
  const script = document.createElement('script');
  script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=robotReady&render=explicit';
  document.head.append(script);
}

const end = (cls, icon, heading, text) => `<div class="fsx-end ${cls}"><span class="fsx-big"><svg class="i"><use href="#${icon}"/></svg></span><h2>${heading}</h2><p>${esc(text)}</p></div>`;

function draw() {
  const at = document.activeElement?.id;
  const words = (form.thanksTitle || 'Sent').trim().split(' ');
  const thanks = words.length > 1 ? `${esc(words.slice(0, -1).join(' '))} <span>${esc(words.at(-1))}</span>` : `<span>${esc(words[0])}</span>`;
  if (done) box.innerHTML = end('', 't-check', thanks, form.thanks);
  else if (form.status === 'closed') box.innerHTML = end('closed', 'lock', esc(form.title), form.closedMsg);
  else box.innerHTML = `<div class="fsx-top">${stkSvg(form) || `<h2>${esc(form.title)}</h2>`}${form.intro ? `<p>${esc(form.intro)}</p>` : ''}</div>${fsSections(form)}<div class="fsx-strip"><button type="button" class="fsx-send" data-pv-send>${esc(busy ? 'Sending…' : form.button || 'Send')}</button></div><p class="fsx-priv">${fmPrivacy(form)}</p>`;
  if (at) document.getElementById(at)?.focus({ preventScroll: true });
}

const set = (id, value) => { fmPv[id] = value; fmPv['!' + id] = ''; };

// The file goes up as soon as it is chosen; the answer is the link to it.
async function upload(id, file) {
  if (!file) return;
  note.textContent = `Uploading ${file.name}…`;
  const body = new FormData();
  body.append('file', file);
  body.append('question', id);
  body.append('token', token);
  const res = await fetch(`/api/forms/${form.slug}/file`, { method: 'POST', body }).catch(() => null);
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
  if (t.type === 'file') return upload(id, t.files[0]);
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
    if (count) { const q = form.fields.find((x) => x.id === id), n = fsWords(t.value); count.textContent = `${n} / ${q.words} words`; count.classList.toggle('over', n > q.words); }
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
    const dd = open.closest('.fsx-dd'), show = !dd.classList.contains('open');
    box.querySelectorAll('.fsx-dd.open').forEach((x) => { x.classList.remove('open'); x.querySelector('.fsx-ddl').hidden = true; });
    dd.classList.toggle('open', show); dd.querySelector('.fsx-ddl').hidden = !show;
    return;
  }
  const pick = on('[data-pvdd-pick]');
  if (pick) { set(pick.closest('[data-pvdd]').dataset.pvdd, pick.dataset.pvddPick); return draw(); }
  const add = on('[data-pv-tagadd]');
  if (add) return addTag(add.dataset.pvTagadd);
  const remove = on('[data-pv-tagrm]');
  if (remove) { const id = remove.dataset.pvTagrm; set(id, (fmPv[id] || []).filter((_, i) => i !== +remove.dataset.i)); return draw(); }
  if (on('[data-pv-send]')) send();
});

function showErrors(errors) {
  for (const q of form.fields) fmPv['!' + q.id] = errors[q.id] || '';
  draw();
  box.querySelector('.fsx-q.bad')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

async function send() {
  if (busy) return;
  busy = true; note.textContent = ''; draw();
  const values = {};
  for (const q of form.fields) {
    if (q.type === 'heading' || !fsShown(form.fields, q, fmPv)) continue;
    let v = fmPv[q.id];
    // What was typed beside "Other" is the answer.
    const typed = (fmPv[q.id + '~'] || '').trim();
    if (typed && v === 'Other') v = typed;
    else if (typed && Array.isArray(v)) v = v.map((x) => (x === 'Other' ? typed : x));
    values[q.id] = q.type === 'file' ? files[q.id] : v;
  }
  const res = await fetch(`/api/forms/${form.slug}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ values, token, robot, website: document.getElementById('website').value }) }).catch(() => null);
  const out = res ? await res.json().catch(() => ({})) : {};
  busy = false;
  // A pass is good for one send.
  if (widget !== undefined) { robot = ''; window.turnstile.reset(widget); }
  if (res?.ok) { done = true; draw(); return scrollTo({ top: 0 }); }
  note.textContent = out.error || 'That did not send. Check your connection and try again.';
  if (out.errors) showErrors(out.errors);
  else draw();
}

draw();
// The hand-lettered title is measured, so it is drawn again once its font has arrived.
new FontFace('Luckiest Guy', `url(${font})`).load().then((f) => { document.fonts.add(f); draw(); }).catch(() => {});
