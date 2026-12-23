// The Applications screen: tabs, the list and the open application.

import { postForm } from './request';
import { tabbedList } from './list';

const { wrap, details } = tabbedList('pending');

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
    if (set) send(button, { action: 'state', state: set });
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
