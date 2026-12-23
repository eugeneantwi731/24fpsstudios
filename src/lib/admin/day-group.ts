/** The heading a change sits under, by calendar day where the reader is. */
export function dayGroup(at: Date, now = new Date()): string {
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(now) - midnight(at)) / 86400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return 'This week';
  return at.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}
