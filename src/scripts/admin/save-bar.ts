// The save bar appears only when the form differs from what was saved, not
// merely because someone typed.

export function snapshot(form: HTMLFormElement): string {
  const fields = form.querySelectorAll<HTMLElement>('input:not([type="file"]), select, textarea, [contenteditable]');
  return JSON.stringify([...fields].map((el) => {
    if (el.hasAttribute('contenteditable')) return el.innerHTML;
    const input = el as HTMLInputElement;
    return input.type === 'checkbox' || input.type === 'radio' ? input.checked : input.value;
  }));
}

export function watchForm(form: HTMLFormElement, onSave: () => Promise<boolean>): void {
  const bar = document.getElementById('savebar')!;
  const save = bar.querySelector<HTMLButtonElement>('[data-save]')!;
  let saved = snapshot(form);
  const check = () => bar.classList.toggle('show', snapshot(form) !== saved);
  form.addEventListener('input', check);
  form.addEventListener('change', check);
  form.addEventListener('submit', (e) => { e.preventDefault(); save.click(); });
  bar.querySelector('[data-discard]')!.addEventListener('click', () => location.reload());
  save.addEventListener('click', async () => {
    const sent = snapshot(form);
    save.disabled = true;
    const ok = await onSave().catch(() => false);
    save.disabled = false;
    if (ok) saved = sent;
    check();
  });
}
