import { hashPassword } from '../auth';
import { passwordChanged } from './link';
import { voidTokens } from './tokens';

export function passwordError(password: string, again: string): string | null {
  if (password.trim().length < 8) return 'Your password needs at least 8 characters.';
  if (password !== again) return 'The two passwords do not match.';
  return null;
}

/** Saves a new password, records the sign-in that follows, and signs the person out everywhere else. Null if the account is gone. */
export async function setPassword(db: any, userId: string, password: string) {
  const { data: user } = await db.from('admin_users').select('id, session_version').eq('id', userId).maybeSingle();
  if (!user) return null;
  const session_version = user.session_version + 1;
  const password_hash = await hashPassword(password);
  const { error } = await db
    .from('admin_users')
    .update({ password_hash, must_change_password: false, session_version, last_sign_in: new Date().toISOString() })
    .eq('id', userId);
  if (error) throw new Error(error.message);
  await voidTokens(db, userId);
  await passwordChanged(db, 'admin', userId, password_hash);
  return { id: userId, session_version };
}
