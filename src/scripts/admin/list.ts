// Tabs, a list of rows and the one that is open (Applications and Team).

export function tabbedList(start: string) {
  const wrap = document.querySelector<HTMLElement>('.ap-wrap')!;
  const tabs = [...document.querySelectorAll<HTMLButtonElement>('.ap-tab')];
  const rows = [...wrap.querySelectorAll<HTMLButtonElement>('.ap-row')];
  const details = [...wrap.querySelectorAll<HTMLElement>('[data-detail]')];
  const empty = wrap.querySelector<HTMLElement>('.ap-empty')!;

  // Which tab and row are open survives the reload after a change.
  const kept = new URLSearchParams(location.hash.slice(1));
  let tab = kept.get('tab') ?? start;
  let open = kept.get('id') ?? '';

  const inTab = (r: HTMLElement) => r.dataset.tabs!.split(' ').includes(tab);

  function draw() {
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.k === tab)));
    const shown = rows.filter(inTab);
    if (open !== 'new' && !shown.some((r) => r.dataset.id === open)) open = shown[0]?.dataset.id ?? '';
    rows.forEach((r) => {
      r.hidden = !shown.includes(r);
      r.setAttribute('aria-selected', String(r.dataset.id === open));
      const state = r.querySelector<HTMLElement>('[data-state]');
      if (state) state.hidden = tab !== 'all';
    });
    details.forEach((d) => { d.hidden = d.dataset.detail !== open; });
    empty.hidden = shown.length > 0;
    history.replaceState(null, '', `#tab=${tab}&id=${open}`);
  }

  function show(id: string) {
    open = id;
    const row = rows.find((r) => r.dataset.id === id);
    if (row && !inTab(row)) tab = row.dataset.tabs!.split(' ').at(-1)!;
    wrap.classList.add('show-detail');
    draw();
    if (innerWidth <= 900) scrollTo(0, 0);
  }

  tabs.forEach((t) => t.addEventListener('click', () => { tab = t.dataset.k!; open = ''; wrap.classList.remove('show-detail'); draw(); }));
  rows.forEach((r) => r.addEventListener('click', () => show(r.dataset.id!)));
  wrap.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('[data-back]')) wrap.classList.remove('show-detail');
  });
  draw();

  return { wrap, details, show };
}
