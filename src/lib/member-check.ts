/** Whether this address has a submission still under review. An approved one may be sent again, to correct it. */
export async function emailTaken(db: any, email: string): Promise<boolean> {
  const { count, error } = await db
    .from('member_submissions')
    .select('id', { count: 'exact', head: true })
    .eq('email', email)
    .in('status', ['pending']);
  if (error) throw new Error(error.message);
  return (count ?? 0) > 0;
}
