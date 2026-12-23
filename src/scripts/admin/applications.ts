// The Applications screen: tabs, the list and the open application.

import { postForm } from './request';

const wrap = document.querySelector<HTMLElement>('.ap-wrap')!;
const tabs = [...document.querySelectorAll<HTMLButtonElement>('.ap-tab')];
const rows = [...wrap.querySelectorAll<HTMLButtonElement>('.ap-row')];
const details = [...wrap.querySelectorAll<HTMLElement>('[data-detail]')];
const empty = wrap.querySelector<HTMLElement>('.ap-empty')!;

// Which tab and application are open survives a reload after a change.
const kept = new URLSearchParams(location.hash.slice(1));
let tab = kept.get('tab') ?? 'pending';
let open = kept.get('id') ?? '';

function draw() {
  tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.k === tab)));
  const shown = rows.filter((r) => tab === 'all' || r.dataset.state === tab);
  if (!shown.some((r) => r.dataset.id === open)) open = shown[0]?.dataset.id ?? '';
  rows.forEach((r) => {
    r.hidden = !shown.includes(r);
    r.setAttribute('aria-selected', String(r.dataset.id === open));
    r.querySelector<HTMLElement>('.rt')!.hidden = tab !== 'all';
  });
  details.forEach((d) => { d.hidden = d.dataset.detail !== open; });
  empty.hidden = shown.length > 0;
  history.replaceState(null, '', `#tab=${tab}&id=${open}`);
}

tabs.forEach((t) => t.addEventListener('click', () => { tab = t.dataset.k!; open = ''; wrap.classList.remove('show-detail'); draw(); }));
rows.forEach((r) => r.addEventListener('click', () => {
  open = r.dataset.id!;
  wrap.classList.add('show-detail');
  draw();
  if (innerWidth <= 900) scrollTo(0, 0);
}));

details.forEach((detail) => {
  const id = detail.dataset.detail!;
  const mail = detail.querySelector<HTMLFormElement>('[data-mail]')!;
  const send = async (button: HTMLButtonElement, fields: Record<string, string>) => {
    const body = new FormData();
    Object.entries(fields).forEach(([k, v]) => body.set(k, v));
    button.disabled = true;
    const { ok, data } = await postForm(`/api/admin/applications/${id}`, body);
    button.disabled = false;
    if (ok) location.reload();
    else alert(data.error);
  };

  detail.addEventListener('click', (e) => {
    const button = (e.target as HTMLElement).closest('button');
    if (!button) return;
    const { set, compose } = button.dataset;
    if ('back' in button.dataset) wrap.classList.remove('show-detail');
    else if (set) send(button, { action: 'state', state: set });
    else if ('note' in button.dataset) send(button, { action: 'note', note: detail.querySelector<HTMLTextAreaElement>('.ad-addnote textarea')!.value });
    else if ('cancel' in button.dataset) mail.hidden = true;
    else if ('copy' in button.dataset) {
      navigator.clipboard.writeText(detail.querySelector<HTMLInputElement>('.ad-link input')!.value);
      button.textContent = 'Link copied';
    } else if (compose) {
      const first = detail.dataset.name!.split(' ')[0];
      const invite = compose === 'invite';
      (mail.elements.namedItem('subject') as HTMLInputElement).value = invite ? 'Welcome to 24fps' : 'About your 24fps application';
      (mail.elements.namedItem('body') as HTMLTextAreaElement).value = invite
        ? `Hi ${first},\n\nWelcome to 24fps! Add your member profile here so you appear on our Team page:\nhttps://24fpsstudios.com/member-form\n\nSee you soon,`
        : `Hi ${first},\n\n`;
      mail.hidden = false;
      mail.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  });
  mail.addEventListener('submit', (e) => {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(mail)) as Record<string, string>;
    send(mail.querySelector<HTMLButtonElement>('button:not([type])')!, { action: 'email', ...fields });
  });
});

draw();
