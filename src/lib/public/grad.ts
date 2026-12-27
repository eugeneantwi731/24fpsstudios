export const GRAD = /^(19|20)\d\d-(0[1-9]|1[0-2])$/;

export function gradProblem(value: string): string {
  if (GRAD.test(value)) return '';
  return value ? 'Pick both the month and the year.' : 'Pick the month and the year.';
}
