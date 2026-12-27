import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getAccount, invite } from '../../src/lib/crew/accounts';
import { savePrefs } from '../../src/lib/crew/settings';
import { fakeDb } from '../admin/fakes';

describe('the welcome tour', () => {
  it('is remembered on the account once seen', async () => {
    const db = fakeDb();
    const sent = await invite(db, { email: 'kofi@example.test', first: 'Kofi', last: 'Boat', cat: 'student' });
    const id = sent.ok ? sent.account.id : '';
    await savePrefs(db, id, { ob: { tour: true } });
    expect((await getAccount(db, id))?.prefs?.ob).toEqual({ tour: true });
  });
});

describe('messages on the Crew sign-in', () => {
  // The message box is hidden until it has the "show" class, so writing the text is not enough.
  it('are made visible when there is something to say', () => {
    for (const file of ['src/crew-ui/signin.js', 'src/crew-ui/crew.html']) {
      expect(readFileSync(file, 'utf8')).toContain('e.classList.toggle("show",!!t)');
    }
  });
});
