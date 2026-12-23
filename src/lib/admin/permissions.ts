// Who may do what. Every API route asks here; the page only mirrors these rules.

export type Role = 'main_admin' | 'admin' | 'editor';

interface Actor {
  id: string;
  role: Role;
}

export const isAdmin = (role: Role): boolean => role === 'main_admin' || role === 'admin';

/** Edit, reset or remove a person. Only the main admin may act on the main admin. */
export function canManage(actor: Actor, target: Actor): boolean {
  if (!isAdmin(actor.role)) return false;
  return target.role !== 'main_admin' || actor.id === target.id;
}

/** Profiles, projects, posts and photos. */
export const canDeleteContent = (role: Role): boolean => isAdmin(role);
