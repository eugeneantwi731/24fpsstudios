// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const msText = new Function(`${readFileSync('scripts/admin-mail-text.js', 'utf8')};return msText`)();

it('sends the lines as they were typed', () => {
  const body = document.createElement('div');
  body.innerHTML = '<p>Hi Ama,</p><p><br></p><p>First line<br>second line</p><ul><li>one</li><li>two</li></ul><ol><li>first</li><li>next</li></ol><p><br></p><p><br></p><p>Sam</p>';
  expect(msText(body)).toBe('Hi Ama,\n\nFirst line\nsecond line\n• one\n• two\n1. first\n2. next\n\nSam');
});
