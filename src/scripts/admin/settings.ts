// Your account, and People and access.

import { watchForm } from './save-bar';
import { showErrors } from './fields';

async function post(url: string, body: FormData) {
  try {
    const res = await fetch(url, { method: 'POST', body });
    return { ok: res.ok, data: await res.json().catch(() => ({})) };
  } catch {
    return { ok: false, data: { error: 'Could not reach the server. Check your connection and try again.' } };
  }
}

const account = document.getElementById('account-form') as HTMLFormElement;
const password = document.getElementById('pw')!;
document.getElementById('pw-toggle')!.addEventListener('click', () => { password.hidden = !password.hidden; });

watchForm(account, async () => {
  const { ok, data } = await post('/api/admin/account', new FormData(account));
  const errors = (data.fields ?? []).map(([field, message]: [string, string]) => [`[name="${field}"]`, message] as [string, string]);
  showErrors(account, errors);
  if (ok) location.reload();
  else if (!errors.length) alert(data.error);
  return ok;
});

const note = document.getElementById('ap-note');
const say = (text: string) => { if (note) { note.textContent = text; note.hidden = false; } };
const after = (message: string) => { sessionStorage.setItem('people-note', message); location.hash = 'people'; location.reload(); };
const kept = sessionStorage.getItem('people-note');
if (kept) { say(kept); sessionStorage.removeItem('people-note'); }

const add = document.getElementById('add-person') as HTMLFormElement | null;
add?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = new FormData(add);
  const { ok, data } = await post('/api/admin/people', body);
  if (!ok) return say(data.error);
  if (!body.get('email')) return after('Added. Give them their username and first password. They will choose their own when they sign in.');
  after(data.emailSent ? 'Added. The invite is on its way.' : 'Added, but the invite could not be sent. Use Resend invite.');
});

async function act(id: string, fields: Record<string, string>, done: string) {
  const body = new FormData();
  Object.entries(fields).forEach(([k, v]) => body.set(k, v));
  const { ok, data } = await post(`/api/admin/people/${id}`, body);
  if (!ok) { alert(data.error); return; }
  after(data.emailSent === false && fields.action === 'resend' ? 'The invite could not be sent.' : done);
}

document.querySelectorAll<HTMLElement>('[data-person]').forEach((row) => {
  const { person: id, name, email } = row.dataset;
  row.querySelector<HTMLSelectElement>('[data-role]')?.addEventListener('change', (e) =>
    act(id!, { action: 'update', role: (e.target as HTMLSelectElement).value }, `${name}'s role was changed.`));
  row.querySelectorAll<HTMLButtonElement>('[data-do]').forEach((button) => button.addEventListener('click', () => {
    const what = button.dataset.do;
    if (what === 'edit') {
      const newName = prompt('Full name', name);
      if (newName === null) return;
      const newEmail = prompt('Email (leave empty for none)', email);
      if (newEmail === null) return;
      act(id!, { action: 'update', name: newName, email: newEmail }, 'Saved.');
    } else if (what === 'reset') {
      if (email) {
        if (confirm(`Send ${name} a link to choose a new password? They will be signed out.`)) act(id!, { action: 'reset' }, 'Reset link sent.');
      } else {
        const first = prompt(`New first password for ${name} (at least 8 characters)`);
        if (first !== null) act(id!, { action: 'reset', firstPassword: first }, `Password set. Give it to ${name}.`);
      }
    } else if (what === 'resend') {
      act(id!, { action: 'resend' }, 'Invite sent again.');
    } else if (what === 'remove') {
      if (confirm(`Remove ${name}? They will no longer be able to sign in.`)) act(id!, { action: 'remove' }, `${name} was removed.`);
    }
  }));
});
