// A red outline and a short message under each field that needs attention.

export function showErrors(form: HTMLElement, errors: [selector: string, message: string][]): boolean {
  const clear = (field: Element) => {
    field.classList.remove('is-err');
    field.querySelector('.ferr')?.remove();
    field.querySelectorAll('.bad').forEach((x) => x.classList.remove('bad'));
  };
  form.querySelectorAll('.field.is-err').forEach(clear);
  for (const [selector, message] of errors) {
    const el = form.querySelector<HTMLElement>(selector);
    const field = el?.closest<HTMLElement>('.field');
    if (!el || !field) continue;
    field.classList.add('is-err');
    (el.closest('.box') ?? el).classList.add('bad');
    const note = Object.assign(document.createElement('p'), { className: 'ferr', textContent: message });
    note.setAttribute('role', 'alert');
    field.append(note);
    field.addEventListener('input', () => clear(field), { once: true });
  }
  const first = form.querySelector('.field.is-err');
  first?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  first?.querySelector<HTMLElement>('input, textarea, select')?.focus({ preventScroll: true });
  return errors.length === 0;
}
