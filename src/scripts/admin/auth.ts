// Sign in, ask for a reset link, and choose a password.

import { postForm } from './request';

const { home, signIn } = document.body.dataset;
const form = (id: string) => document.getElementById(id) as HTMLFormElement | null;

function message(f: HTMLFormElement, selector: '.l-err' | '.l-ok', text: string) {
  f.querySelectorAll('.l-err, .l-ok').forEach((p) => p.classList.remove('show'));
  const p = f.querySelector(selector);
  if (!p || !text) return;
  p.textContent = text;
  p.classList.add('show');
}

async function send(f: HTMLFormElement, url: string, busy: string) {
  const button = f.querySelector<HTMLButtonElement>('.l-btn')!;
  const label = button.textContent;
  button.disabled = true;
  button.textContent = busy;
  const result = await postForm(url, new FormData(f));
  button.disabled = false;
  button.textContent = label;
  return result;
}

// The next page takes a moment: the button stays busy, so the card never looks untouched.
function leave(f: HTMLFormElement, to: string) {
  const button = f.querySelector<HTMLButtonElement>('.l-btn')!;
  button.disabled = true;
  button.textContent = 'Opening your dashboard…';
  location.href = to;
}

document.querySelectorAll<HTMLButtonElement>('[data-peek]').forEach((b) => b.addEventListener('click', () => {
  const input = document.getElementById(b.dataset.peek!) as HTMLInputElement;
  input.type = input.type === 'password' ? 'text' : 'password';
  b.textContent = input.type === 'password' ? 'Show' : 'Hide';
}));

const login = form('l-form'), reset = form('r-form'), set = form('p-form');
const swap = (forgot: boolean) => {
  if (!login || !reset) return;
  login.hidden = forgot;
  reset.hidden = !forgot;
  if (!forgot) return;
  // Start clean, with whatever was already typed on the sign-in card.
  message(reset, '.l-ok', '');
  const typed = document.getElementById('l-mail') as HTMLInputElement | null;
  const field = document.getElementById('r-mail') as HTMLInputElement | null;
  if (typed && field) field.value = typed.value;
};
// A message is about what was sent: typing something else clears it.
[login, reset].forEach((f) => f?.addEventListener('input', () => message(f, '.l-ok', '')));
document.getElementById('l-forgot')?.addEventListener('click', (e) => { e.preventDefault(); swap(true); });
document.getElementById('r-back')?.addEventListener('click', () => swap(false));
if (new URLSearchParams(location.search).has('forgot')) swap(true);

login?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = new FormData(login);
  if (!data.get('username') || !data.get('password')) return message(login, '.l-err', 'Enter your username or email, and your password.');
  const res = await send(login, '/api/admin/login', 'Signing in…');
  if (res.status === 200) leave(login, res.data.mustChangePassword ? `${signIn}?first=1` : home!);
  else message(login, '.l-err', res.status === 401 ? 'That username or password is not right.' : res.data.error);
});

reset?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const res = await send(reset, '/api/admin/password/request', 'Sending…');
  message(reset, res.status === 200 ? '.l-ok' : '.l-err', res.data.message ?? res.data.error);
});

set?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const res = await send(set, '/api/admin/password/set', 'Saving…');
  if (res.status === 200) leave(set, home!);
  else message(set, '.l-err', res.status === 410 ? 'This link has expired. Ask for a new one.' : res.data.error);
});
