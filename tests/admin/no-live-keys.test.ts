import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? files(path) : [path];
});

describe('a preview never talks to the live database', () => {
  it('has no database address or key written into the code', () => {
    const hits = files('src').filter((f) => /\.(ts|astro|js)$/.test(f) && /[a-z]{20}\.supabase\.co|eyJhbGciOi/.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });
});
