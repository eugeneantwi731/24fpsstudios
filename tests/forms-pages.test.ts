import { describe, expect, it } from 'vitest';
import { checkAnswers, copyEmail, pageErrors } from '../src/lib/public/forms';

const form = {
  id: 3, title: 'Night', thanksTitle: 'Thank you', thanks: 'We got it.',
  fields: [
    { id: 'h1', type: 'heading', label: 'About you' },
    { id: 'rate', type: 'scale', label: 'How was it?', range: '1-5', req: true },
    { id: 'age', type: 'number', label: 'Age', min: 10, max: 99 },
    { id: 'h2', type: 'heading', label: 'Why so low?', when: { q: 'rate', is: '1' } },
    { id: 'why', type: 'short', label: 'Tell us', req: true },
    { id: 'h3', type: 'heading', label: 'Last' },
    { id: 'pic', type: 'file', label: 'Poster', req: true },
  ],
};
const file = 'x';

describe('scales, number ranges and section conditions', () => {
  it('hides a whole section until its answer is given', () => {
    const out = checkAnswers({ ...form, fields: form.fields.slice(0, 5) }, { rate: '4' });
    expect(out).toEqual({ ok: true, answers: { rate: '4' } });
    expect(checkAnswers({ ...form, fields: form.fields.slice(0, 5) }, { rate: '1' })).toMatchObject({ ok: false, errors: { why: 'This one is required.' } });
  });

  it('refuses a number outside its range and a score off the scale', () => {
    const fields = form.fields.slice(0, 3);
    expect(checkAnswers({ ...form, fields }, { rate: '9', age: '5' })).toMatchObject({ errors: { rate: 'Pick from the scale.', age: 'Enter 10 or more.' } });
    expect(checkAnswers({ ...form, fields }, { rate: '3', age: 'ten' })).toMatchObject({ errors: { age: 'Enter a number.' } });
    expect(checkAnswers({ ...form, fields }, { rate: '3', age: '120' })).toMatchObject({ errors: { age: 'Enter 99 or less.' } });
  });

  it('checks only the questions on the page being left, and trusts a chosen file', () => {
    expect(pageErrors(form, { rate: '3', pic: file }, ['rate', 'age'])).toEqual({});
    expect(pageErrors(form, {}, ['rate'])).toEqual({ rate: 'This one is required.' });
    expect(pageErrors(form, { pic: file }, ['pic'])).toEqual({});
  });
});

describe('the copy of their answers', () => {
  it('groups answers under section titles, leaves hidden ones out and shows the score', () => {
    const html = copyEmail({ ...form, fields: form.fields.slice(0, 5) }, { rate: '4', why: 'hidden <b>' });
    expect(html).toContain('About you');
    expect(html).toContain('4 out of 5');
    expect(html).not.toContain('Why so low?');
    expect(html).not.toContain('<b>');
    expect(html).toContain('https://24fpsstudios.com/images/email/24fps-mark.png');
  });
});
