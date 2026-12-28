import { describe, expect, it } from 'vitest';
import { reviewView } from '../../src/lib/crew/chat-review';
import { typeOf } from '../../src/lib/crew/files';

const nameOf = (k: string) => ({ m1: 'Ama', m2: 'Kofi' } as Record<string, string>)[k] ?? k;

describe('main admin chat review', () => {
  const convs = [{ id: 5, kind: 'dm', members: ['m1', 'm2'], msgs: [
    { id: 1, from: 'm1', ts: 10, gone: true, text: '' },
    { id: 2, from: 'm2', ts: 20, text: 'kind words', files: [{ n: 'a.pdf', url: '/api/crew/file/chat/x/a%20b.pdf' }] },
  ] }, { id: 6, kind: 'group', name: 'Quiet', members: ['m1'], msgs: [] }];
  const log = [
    { conv: 5, msg: 1, text: 'first words', files: [] },
    { conv: 5, msg: 2, text: 'unkind words' },
  ];

  it('shows deleted and edited messages as they were first written', () => {
    const [c, ...rest] = reviewView(convs, log, nameOf, 'crew');
    expect(rest).toEqual([]);
    expect(c.name).toBe('Ama and Kofi');
    expect(c.msgs[0]).toMatchObject({ who: 'Ama', state: 'deleted', text: 'first words' });
    expect(c.msgs[1]).toMatchObject({ state: 'edited', text: 'kind words', was: 'unkind words' });
    expect(c.msgs[1].files[0].url).toBe('/api/admin/chat/review?room=crew&file=chat%2Fx%2Fa%20b.pdf');
  });

  it('accepts the voice note formats phones and computers record', () => {
    expect(typeOf('Voice note 0m05s.m4a')).toBe('audio/mp4');
    expect(typeOf('Voice note 0m05s.weba')).toBe('audio/webm');
  });
});
