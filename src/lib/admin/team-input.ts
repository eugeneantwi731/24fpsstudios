import type { ProfileInput } from './team';

export function profileInput(form: FormData): ProfileInput {
  const one = (name: string) => String(form.get(name) ?? '');
  const many = (name: string) => form.getAll(name).map(String);
  return {
    name: one('name'), nickname: one('nickname'), category: one('category'), program: one('program'), role: one('role'),
    expertise: many('expertise'), bio: one('bio'), email: one('email'), portfolio: one('portfolio'), socials: many('socials'),
    removePhoto: one('removePhoto') === 'yes',
    photo: one('photo') || undefined,
  };
}
