/** Whether this address already has a submission under review or approved. */
export async function emailTaken(db: any, email: string): Promise<boolean> {
  const { count, error } = await db
    .from('member_submissions')
    .select('id', { count: 'exact', head: true })
    .eq('email', email)
    .in('status', ['pending', 'approved']);
  if (error) throw new Error(error.message);
  return (count ?? 0) > 0;
}
