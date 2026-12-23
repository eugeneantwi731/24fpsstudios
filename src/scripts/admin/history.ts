// Group changes by day, filter them, open one, undo it.

import { dayGroup } from '../../lib/admin/day-group';

const list = document.getElementById('hs-list')!;
const items = [...list.querySelectorAll<HTMLElement>('.hs-item')];
const who = document.getElementById('hs-who') as HTMLSelectElement;
const section = document.getElementById('hs-sec') as HTMLSelectElement;

for (const item of items) {
  const at = new Date(item.dataset.at!);
  item.querySelector('time')!.textContent = at.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  item.querySelector('a.row')!.addEventListener('click', (e) => {
    e.preventDefault();
    const more = item.querySelector<HTMLElement>('.hs-more')!;
    more.hidden = !more.hidden;
    item.classList.toggle('open', !more.hidden);
  });
  item.querySelector('[data-undo]')?.addEventListener('click', () => undo(item, false));
}

function draw() {
  const shown = items.filter((i) => (!who.value || i.dataset.who === who.value) && (!section.value || i.dataset.sec === section.value));
  list.textContent = '';
  let heading = '', panel: HTMLElement | null = null;
  for (const item of shown) {
    const group = dayGroup(new Date(item.dataset.at!));
    if (group !== heading) {
      heading = group;
      panel = document.createElement('section');
      panel.className = 'panel log hs-grp';
      panel.innerHTML = '<div class="ph"><h2></h2></div>';
      panel.querySelector('h2')!.textContent = group;
      list.append(panel);
    }
    panel!.append(item);
  }
  document.getElementById('hs-empty')!.hidden = shown.length > 0;
}

async function undo(item: HTMLElement, force: boolean) {
  if (!force && !confirm('Undo this change?')) return;
  const body = new FormData();
  if (force) body.set('force', 'yes');
  const res = await fetch(`/api/admin/history/${item.dataset.id}/undo`, { method: 'POST', body });
  if (res.ok) return location.reload();
  const data = await res.json().catch(() => ({}));
  if (data.reason === 'newer_change') {
    if (confirm(`${data.error} Undo anyway? The newer change to the same fields will be lost.`)) undo(item, true);
  } else alert(data.error ?? 'That did not work.');
}

who.addEventListener('change', draw);
section.addEventListener('change', draw);
draw();
