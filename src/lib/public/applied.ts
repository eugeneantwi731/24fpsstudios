/** Whether this email already has an application waiting to be looked at. */
export async function alreadyApplied(db: any, email: string): Promise<boolean> {
  const { data, error } = await db.from('join_submissions').select('id').eq('email', email.trim().toLowerCase()).eq('status', 'pending');
  if (error) throw new Error(error.message);
  return Boolean(data?.length);
}
