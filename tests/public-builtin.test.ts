import { describe, expect, it } from 'vitest';
import { builtView, takesIt, withExtras } from '../src/lib/public/builtin';

const join = {
  id: 1, built: 'join', status: 'open', closeOn: '', intro: 'Hi', button: 'Go', sent: [{ token: 'tok', sent: '2027-01-01' }],
  fields: [
    { id: 's1', type: 'heading', label: 'About You', help: 'Basics', lock: true },
    { id: 'name', type: 'name', label: 'Your name', help: '', lock: true },
    { id: 'q9', type: 'short', label: 'Favourite film', help: '' },
    { id: 's2', type: 'heading', label: 'Why', help: '', lock: true },
    { id: 'why', type: 'long', label: 'Why?', help: '', ph: 'Tell us', lock: true },
  ],
};
const now = new Date('2027-01-05T00:00:00Z');

describe('the Join and member pages follow their form', () => {
  it('gives the page its wording, and only the added questions to draw', () => {
    const view = builtView([join], 'join')!;
    expect(view.words.name).toEqual({ label: 'Your name', help: '', ph: '' });
    expect(view.words.why.ph).toBe('Tell us');
    // One title for them all, not a second copy of the page's own section.
    expect(view.extras.map((q) => q.label)).toEqual(['A few more questions', 'Favourite film']);
    expect(builtView(null, 'join')).toBe(null);
  });
  it('takes applications while open, or with a personal link', () => {
    expect(takesIt(join, '', [], now)).toBe(true);
    const shut = { ...join, status: 'closed' };
    expect(takesIt(shut, '', [], now)).toBe(false);
    expect(takesIt(shut, 'tok', [], now)).toBe(true);
    expect(takesIt(null, '', [], now)).toBe(true);
  });
  it('writes added answers under what the person said', () => {
    expect(withExtras('I love it', join.fields, { q9: 'Up' })).toBe('I love it\n\nFavourite film: Up');
  });
});

describe('graduation year', () => {
  it('replaces the old Year / Level wording on a saved Join form', () => {
    const saved = { ...join, fields: [{ id: 'year', type: 'short', label: 'Year / Level', help: '', ph: 'e.g. Level 300 / Year 3', lock: true }] };
    expect(builtView([saved], 'join')!.words.year).toEqual({ label: 'Graduation Year', help: '', ph: 'e.g. 2027' });
    const renamed = { ...saved, fields: [{ ...saved.fields[0], label: 'Finishing in', ph: '2028' }] };
    expect(builtView([renamed], 'join')!.words.year.label).toBe('Finishing in');
  });
});
