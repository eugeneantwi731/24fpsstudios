// How the public team pages group people, colour them and tidy what was typed.

const ACCENTS = ['pink', 'teal', 'yellow', 'purple'] as const;

export function teamSections<T extends { slug: string; name?: string; category?: string; created_at?: string }>(
  members: T[], leads: { founders: string[]; coordinators: string[] },
) {
  // A person who submitted twice is shown once (the newest submission wins).
  const byName = new Map<string, T>();
  for (const m of [...members].sort((x, y) => String(x.created_at || '').localeCompare(String(y.created_at || '')))) {
    byName.set((m.name || '').trim().toLowerCase().replace(/\s+/g, ' '), m);
  }
  const all = [...byName.values()].sort((x, y) => (x.name || '').localeCompare(y.name || ''));
  const founder = (m: T) => leads.founders.includes(m.slug);
  const coordinator = (m: T) => leads.coordinators.includes(m.slug) && !founder(m);
  const rest = (category: string) => all.filter((m) => m.category === category && !founder(m) && !coordinator(m));
  return [
    { id: 'founders', title: 'Founders', list: all.filter(founder) },
    { id: 'coordinators', title: 'Coordinators', list: all.filter(coordinator) },
    { id: 'faculty', title: 'Faculty', list: rest('faculty') },
    { id: 'student', title: 'Students', list: rest('student') },
    { id: 'alumni', title: 'Alumni', list: rest('alumni') },
  ].filter((section) => section.list.length > 0);
}

/** The colour of someone's card: its place in its own section. */
export function accentFor(sections: { list: { slug: string }[] }[], slug: string) {
  for (const section of sections) {
    const at = section.list.findIndex((m) => m.slug === slug);
    if (at >= 0) return ACCENTS[at % ACCENTS.length];
  }
  return ACCENTS[0];
}

/** A web address made usable, or nothing when it is not one. */
export function cleanLink(url: unknown): string {
  const typed = String(url ?? '').replace(/\s+/g, '');
  const full = /^https?:\/\//i.test(typed) ? typed : /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$)/i.test(typed) ? `https://${typed}` : '';
  return full.includes('.') ? full : '';
}

export const withoutEmptyHeadings = (html: unknown) => String(html ?? '').replace(/<(h[1-6])[^>]*>(?:\s|&nbsp;|<br\s*\/?>)*<\/\1>/gi, '');
