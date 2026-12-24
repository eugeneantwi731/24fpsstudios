// The public form: keeps what is typed, redraws as the design's preview does, and sends it.
import { setup } from './render.js';
import { wire, robotCheck } from './fields.js';

const { form, token, robotKey } = JSON.parse(document.getElementById('data').textContent);
const { fmPv, esc, fsSections, fsShown, stkSvg, fmVal, fmPrivacy, fsWords, font } = setup();
const box = document.getElementById('form'), note = document.getElementById('note');
let done = false, busy = false;
const robot = robotCheck(robotKey);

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

const values = wire({ box, form, R: { fmPv, fsShown, fsWords }, draw, note, upload: { slug: form.slug, token }, onSend: send });

function showErrors(errors) {
  for (const q of form.fields) fmPv['!' + q.id] = errors[q.id] || '';
  draw();
  box.querySelector('.fsx-q.bad')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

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
