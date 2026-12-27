import { describe, expect, it } from 'vitest';
import { cleanHtml } from '../../src/lib/crew/classroom';

describe('text size', () => {
  it('keeps the sizes the editor offers', () => {
    expect(cleanHtml('<span style="font-size: 22px;">Big</span>')).toBe('<span style="font-size:22px">Big</span>');
  });
  it('drops every other size and style', () => {
    expect(cleanHtml('<span style="font-size: 90px">x</span>')).toBe('<span>x</span>');
    expect(cleanHtml('<span style="font-size:18px;position:fixed">x</span>')).toBe('<span style="font-size:18px">x</span>');
    expect(cleanHtml('<p style="font-size:18px">x</p>')).toBe('<p>x</p>');
  });
});
