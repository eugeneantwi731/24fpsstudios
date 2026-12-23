// The Team screen: approving, editing, adding and deleting profiles.

import { postForm } from './request';
import { tabbedList } from './list';

const { wrap, details, show } = tabbedList(document.querySelector<HTMLElement>('.ap-wrap')!.dataset.start!);
document.getElementById('tm-new')!.addEventListener('click', () => show('new'));

const colours = ['c-pink', 'c-teal', 'c-yellow', 'c-purple'];

function addTag(input: HTMLInputElement) {
  const text = input.value.trim().replace(/,$/, '');
  if (!text) return;
  const chip = document.createElement('span');
  chip.className = `tm-tag ${colours[input.parentElement!.querySelectorAll('.tm-tag').length % 4]}`;
  chip.textContent = text;
  const value = Object.assign(document.createElement('input'), { type: 'hidden', name: 'expertise', value: text });
  const remove = Object.assign(document.createElement('button'), { type: 'button', textContent: '×' });
  remove.dataset.untag = '';
  remove.setAttribute('aria-label', `Remove ${text}`);
  chip.append(value, remove);
  input.before(chip);
  input.value = '';
}

wrap.addEventListener('keydown', (e) => {
  const input = e.target as HTMLInputElement;
  if (!input.matches('[data-tag-input]') || (e.key !== 'Enter' && e.key !== ',')) return;
  e.preventDefault();
  addTag(input);
});

details.forEach((detail) => {
  const id = detail.dataset.detail!;
  const form = detail.querySelector<HTMLFormElement>('[data-form]');
  const view = detail.querySelector<HTMLElement>('.tm-view-b');
  const foot = detail.querySelector<HTMLElement>('[data-foot]');
  const editing = (on: boolean) => {
    if (!form || !view) return;
    form.hidden = !on;
    view.hidden = on;
    if (foot) foot.hidden = on;
    if (!on) form.reset();
  };

  // What is in the form, including a skill typed but not yet entered.
  const formData = () => {
    if (!form) return new FormData();
    form.querySelectorAll<HTMLInputElement>('[data-tag-input]').forEach(addTag);
    return new FormData(form);
  };

  const send = async (button: HTMLButtonElement, url: string, body: FormData) => {
    button.disabled = true;
    const { ok, data } = await postForm(url, body);
    button.disabled = false;
    if (!ok) return alert(data.error);
    if (id === 'new') location.hash = `tab=all&id=${data.id}`;
    location.reload();
  };

  detail.addEventListener('click', (e) => {
    const button = (e.target as HTMLElement).closest('button');
    if (!button) return;
    const { act, ask, merge, goto } = button.dataset;
    if ('edit' in button.dataset) editing(true);
    else if ('discard' in button.dataset) {
      if (id === 'new') { form!.reset(); wrap.classList.remove('show-detail'); document.querySelector<HTMLButtonElement>('.ap-tab[aria-selected="true"]')!.click(); }
      else editing(false);
    } else if ('untag' in button.dataset) button.parentElement!.remove();
    else if ('addLink' in button.dataset) {
      const box = button.previousElementSibling!.cloneNode(true) as HTMLElement;
      box.querySelector('input')!.value = '';
      button.before(box);
      box.querySelector('input')!.focus();
    } else if (goto) show(goto);
    else if (ask) { foot!.hidden = true; detail.querySelector<HTMLElement>(`[data-confirm="${ask}"]`)!.hidden = false; }
    else if ('keep' in button.dataset) { button.parentElement!.hidden = true; foot!.hidden = false; }
    else if (act) {
      const body = act === 'approve' ? formData() : new FormData();
      body.set('action', act);
      if (merge) body.set('mergeInto', merge);
      send(button, `/api/admin/team/${id}`, body);
    }
  });

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const body = formData();
    if (id !== 'new') body.set('action', view && foot?.querySelector('[data-act="approve"]') ? 'save-submission' : 'save');
    send(form.querySelector<HTMLButtonElement>('button:not([type])')!, id === 'new' ? '/api/admin/team' : `/api/admin/team/${id}`, body);
  });
});
