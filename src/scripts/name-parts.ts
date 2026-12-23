// The public forms ask for first, other and last names. The result is written
// into the form's original full-name box, which everything else still reads.

export function splitName(full: string) {
  const words = full.trim().split(/\s+/).filter(Boolean);
  return { first: words[0] ?? '', other: words.slice(1, -1).join(' '), last: words.length > 1 ? words[words.length - 1] : '' };
}

export const joinName = (...parts: string[]) => parts.map((p) => p.trim()).filter(Boolean).join(' ');

export function nameParts(id = 'full-name') {
  const full = document.getElementById(id) as HTMLInputElement | null;
  if (!full) return;
  const now = splitName(full.value);
  const row = document.createElement('div');
  row.className = 'name-parts';
  row.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px';
  const inputs = ([
    ['first-name', 'First name', 'given-name', now.first, true],
    ['other-names', 'Other names', 'additional-name', now.other, false],
    ['last-name', 'Last name', 'family-name', now.last, true],
  ] as const).map(([inputId, label, autocomplete, value, required]) => {
    const input = document.createElement('input');
    Object.assign(input, { id: inputId, className: full.className, type: 'text', placeholder: label, autocomplete, value, required });
    input.setAttribute('aria-label', label);
    input.style.cssText = `flex:${inputId === 'other-names' ? '1.35 1 112px' : '1 1 78px'};min-width:0`;
    row.append(input);
    return input;
  });
  row.addEventListener('input', (e) => {
    e.stopPropagation();
    full.value = joinName(...inputs.map((i) => i.value));
    full.dispatchEvent(new Event('input', { bubbles: true }));
  });
  full.required = false;
  full.type = 'hidden';
  full.after(row);
  const label = full.parentElement?.querySelector(`label[for="${id}"]`) as HTMLLabelElement | null;
  if (label) label.htmlFor = 'first-name';
}
