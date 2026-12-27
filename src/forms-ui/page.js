// The public form: keeps what is typed, redraws as the design's preview does, and sends it.
import { setup } from './render.js';
import { wire, robotCheck } from './fields.js';
import { pageErrors } from '../lib/public/forms';

const { form, token, robotKey, gate, fill } = JSON.parse(document.getElementById('data').textContent);
const { fsThanks, fmIntroHtml, fmPv, esc, fsSections, fsShown, stkSvg, fmVal, fmPrivacy, fsWords, font, FS_STAMP, fmBan } = setup();
const box = document.getElementById('form'), note = document.getElementById('note');
let done = false, busy = false, page = 0;
const ARROW = '<svg viewBox="0 0 20 20" fill="none"><path d="M3 10h14M10 4l6 6-6 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const BACK = '<svg viewBox="0 0 20 20" fill="none"><path d="M17 10H3M10 4l-6 6 6 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const pages = () => (form.paged ? fsSections(form, true) : []);
const top = () => `${fmBan(form) ? stkSvg(form) : ''}<div class="fsx-top">${fmBan(form) ? `<h2>${esc(form.title)}</h2>` : stkSvg(form) || `<h2>${esc(form.title)}</h2>`}${form.intro ? `<p>${fmIntroHtml(form.intro)}</p>` : ''}</div>`;
const sendButton = () => `<button type="button" class="fsx-send" data-pv-send>${esc(busy ? 'Sending…' : form.button || 'Send')}${ARROW}</button>`;

function paged(all) {
  page = Math.min(page, all.length - 1);
  const last = page === all.length - 1;
  return `${page === 0 ? top() : ''}<div class="fsx-steps" role="progressbar" aria-valuemin="1" aria-valuemax="${all.length}" aria-valuenow="${page + 1}" aria-label="Page ${page + 1} of ${all.length}">${all.map((p, i) => `<span${i <= page ? ` class="on" style="background:${p.c}"` : ''}></span>`).join('')}</div>${all[page].html}<div class="fsx-strip fsx-pg">${page ? `<button type="button" class="fsx-back" data-pv-back>${BACK}Back</button>` : ''}${last ? sendButton() : `<button type="button" class="fsx-send" data-pv-next>Next${ARROW}</button>`}</div>${last ? `<p class="fsx-priv">${fmPrivacy(form)}</p>` : ''}`;
}
const robot = robotCheck(robotKey);

function draw() {
  const at = document.activeElement?.id;
  if (done) box.innerHTML = fsThanks(form);
  else if (gate) box.innerHTML = `<div class="fsx-end${fmBan(form) ? ' ban' : ''}">${stkSvg(form) || `<h2>${esc(form.title)}</h2>`}${fmBan(form) ? `<h2>${esc(form.title)}</h2>` : ''}<p>${esc(gate.says)}</p>${gate.href ? `<div class="fsx-strip"><a class="fsx-send" style="text-decoration:none" href="${esc(gate.href)}">Sign in to Crew${ARROW}</a></div>` : ''}</div>`;
  else if (form.status === 'closed') box.innerHTML = `<div class="fsx-end closed${fmBan(form) ? ' ban' : ''}"><div class="fsx-shut">${stkSvg(form) || `<h2>${esc(form.title)}</h2>`}${FS_STAMP}</div>${fmBan(form) ? `<h2>${esc(form.title)}</h2>` : ''}<p>${esc(form.closedMsg)}</p></div>`;
  else if (pages().length > 1) box.innerHTML = paged(pages());
  else box.innerHTML = `${top()}${fsSections(form)}<div class="fsx-strip">${sendButton()}</div><p class="fsx-priv">${fmPrivacy(form)}</p>`;
  if (at) document.getElementById(at)?.focus({ preventScroll: true });
}

const values = wire({ box, form, R: { fmPv, fsShown, fsWords }, draw, note, upload: { slug: form.slug, token }, onSend: send });

if (fill) for (const q of form.fields) {
  if (q.type === 'name') fmPv[q.id] = { first: fill.first, last: fill.last };
  if (q.type === 'email') fmPv[q.id] = fill.email;
}

function showErrors(errors) {
  // Go to the first page that has something to put right.
  const at = pages().findIndex((s) => Object.keys(errors).some((id) => s.html.includes(`data-fsq="${id}"`)));
  if (at >= 0) page = at;
  for (const q of form.fields) fmPv['!' + q.id] = errors[q.id] || '';
  draw();
  box.querySelector('.fsx-q.bad')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

const turn = () => { draw(); box.querySelector('.fsx-steps')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
box.addEventListener('click', (e) => {
  if (e.target.closest('[data-pv-back]')) { page = Math.max(0, page - 1); return turn(); }
  if (!e.target.closest('[data-pv-next]')) return;
  const ids = [...box.querySelectorAll('[data-fsq]')].map((x) => x.dataset.fsq);
  const errors = pageErrors(form, values(), ids);
  if (Object.keys(errors).length) return showErrors(errors);
  note.textContent = '';
  page += 1; turn();
});

async function send() {
  if (busy) return;
  busy = true; note.textContent = ''; draw();
  const res = await fetch(`/api/forms/${form.slug}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ values: values(), token, robot: robot.get(), website: document.getElementById('website').value }) }).catch(() => null);
  const out = res ? await res.json().catch(() => ({})) : {};
  busy = false;
  // A pass is good for one send.
  robot.reset();
  if (res?.ok) { done = true; draw(); return scrollTo({ top: 0 }); }
  note.textContent = out.error || 'That did not send. Check your connection and try again.';
  if (out.errors) showErrors(out.errors);
  else draw();
}

draw();
// The hand-lettered title is measured, so it is drawn again once its font has arrived.
new FontFace('Luckiest Guy', `url(${font})`).load().then((f) => { document.fonts.add(f); draw(); }).catch(() => {});
