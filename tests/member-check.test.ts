import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { emailTaken } from '../src/lib/member-check';

// Answers like the database: a count of the rows that match every filter.
const fakeDb = (rows: { email: string; status: string }[], error: { message: string } | null = null) => ({
  from: () => ({
    select: () => ({
      eq: (_c: string, email: string) => ({
        in: async (_s: string, statuses: string[]) => ({
          count: error ? null : rows.filter((r) => r.email === email && statuses.includes(r.status)).length,
          error,
        }),
      }),
    }),
  }),
});

describe('the duplicate email check', () => {
  const db = fakeDb([{ email: 'a@x.test', status: 'pending' }, { email: 'b@x.test', status: 'approved' }, { email: 'c@x.test', status: 'rejected' }]);

  it('says yes while one is still under review', async () => {
    expect(await emailTaken(db, 'a@x.test')).toBe(true);
  });
  it('lets someone already approved send it again, to correct their details', async () => {
    expect(await emailTaken(db, 'b@x.test')).toBe(false);
  });
  it('says no for a rejected or unknown address', async () => {
    expect(await emailTaken(db, 'c@x.test')).toBe(false);
    expect(await emailTaken(db, 'z@x.test')).toBe(false);
  });
  it('fails instead of saying no when the database is down', async () => {
    await expect(emailTaken(fakeDb([], { message: 'down' }), 'a@x.test')).rejects.toThrow('down');
  });
  it('is asked of the site, not read from the table by the browser', () => {
    const form = readFileSync('src/scripts/member-form.ts', 'utf8');
    expect(form).not.toContain('member_submissions?select');
    expect(form).toContain('/api/member-check');
  });
});
