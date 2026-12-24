// The Join and member pages: the admin's wording, and the questions added there.
import { setup } from './render.js';
import { wire, robotCheck } from './fields.js';

const data = JSON.parse(document.getElementById('built').textContent);
const invite = new URLSearchParams(location.search).get('invite') || '';

// Where each built-in question sits on its page.
const AT = {
  join: { name: 'first-name', email: 'email', phone: 'phone', status: 'status-btn', program: 'student-program', year: 'student-year', why: 'why-join', level: 'experience-btn', portfolio: 'portfolio' },
  member: { name: 'first-name', initials: 'initials', nick: 'nickname', cat: 'category-btn', program: 'program', role: 'role', bio: 'bio', email: 'email', portfolio: 'portfolio' },
}[data.page];
// The page's own choices, and the values it stores for them.
const CHOICES = {
  join: { status: ['status', ['student', 'alumni', 'non-student']], heard: ['heard-about', ['word-of-mouth', 'poster', 'social-media', 'friend-referral', 'other']], level: ['experience', ['beginner', 'some-experience', 'experienced']] },
  member: { cat: ['category', ['student', 'alumni', 'faculty']] },
}[data.page];

const text = (el, value) => {
  if (!el || !value) return;
  const node = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
  if (node) node.textContent = value + ' '; else el.textContent = value;
};

function words() {
  for (const [id, id2] of Object.entries(AT)) {
    const w = data.words[id], input = document.getElementById(id2);
    if (!w || !input) continue;
    // The name is split into three boxes; its own label points at the first.
    text(document.querySelector(`label[for="${id2}"]`), w.label);
    if (w.ph && id !== 'name' && 'placeholder' in input) input.placeholder = w.ph;
    const field = input.closest('.field');
    if (w.help && field) {
      let hint = field.querySelector('.hint');
      if (!hint) { hint = document.createElement('span'); hint.className = 'hint'; field.append(hint); }
      hint.textContent = w.help;
    }
  }
  if (data.words.consent) text(document.querySelector('.consent-check__label'), data.words.consent.label);
  if (data.words.heard) text(document.getElementById('heard-label'), data.words.heard.label);
  Object.keys(data.words).filter((id) => /^s\d$/.test(id)).forEach((id) => {
    const section = document.getElementById(`sec-0${id.slice(1)}`);
    text(section?.querySelector('.section__title'), data.words[id].label);
    text(section?.querySelector('.section__sub'), data.words[id].help);
  });
  const intro = document.querySelector('.hero__sub');
  if (intro && data.intro) intro.textContent = data.intro;
  text(document.querySelector('#submit-btn .submit-btn__label, #go-to-review-btn .submit-btn__label'), data.button);
  // The thank-you is replaced whole, or the page's own paragraph would follow it.
  const done = document.querySelector('.success-text');
  if (done && data.thanks) done.textContent = data.thanks;
}

const locked = () => Object.fromEntries(Object.entries(CHOICES).map(([id, [input, codes]]) => {
  const i = codes.indexOf(document.getElementById(input)?.value);
  return [id, data.known.find((q) => q.id === id)?.opts[i] ?? ''];
}).filter(([, v]) => v));

const R = setup();
const robot = robotCheck(data.robotKey);
const box = document.getElementById('extra'), note = document.getElementById('extra-note');
const form = { fields: data.fields, built: null };
// Questions added here can wait for one of the page's own choices.
const all = { fields: [...data.known.map((q) => ({ ...q, type: 'dropdown', hidden: true })), ...data.fields] };
let values = () => ({});

function draw() {
  if (!data.fields.length) return;
  Object.assign(R.fmPv, locked());
  const at = document.activeElement?.id;
  box.innerHTML = R.fsSections({ ...form, fields: data.fields.map((q) => (q.when && !R.fsShown(all.fields, q, R.fmPv) ? { ...q, type: 'skip' } : q)).filter((q) => q.type !== 'skip').map((q) => ({ ...q, when: undefined })) });
  // One run of numbers down the page, the added section among its own.
  document.querySelectorAll('.section__num, #extra .fsx-num').forEach((el, i) => { el.textContent = String(i + 1).padStart(2, '0'); });
  if (at && box.contains(document.getElementById(at))) document.getElementById(at).focus({ preventScroll: true });
}

if (data.fields.length) {
  values = wire({ box, form: all, R, draw, note, upload: { slug: data.slug, token: invite } });
  // A choice made on the page can show or hide an added question.
  document.addEventListener('click', (e) => { if (!box.contains(e.target)) setTimeout(draw); });
  draw();
}
words();
// Name boxes are made by the page's script, which may run after this one.
setTimeout(words);

/** Sent along with what the page itself sends. */
window.builtForm = {
  payload() {
    const extra = values();
    for (const id of Object.keys(CHOICES)) delete extra[id];
    return { extra, invite, robot: robot.get(), locked: locked() };
  },
  reset: () => robot.reset(),
};
