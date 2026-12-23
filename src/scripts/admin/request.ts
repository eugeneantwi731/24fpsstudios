// Posting a form to the admin API. Whatever happens, there is something to show.

export async function postForm(url: string, body: FormData): Promise<{ ok: boolean; status: number; data: any }> {
  try {
    const res = await fetch(url, { method: 'POST', body });
    const data = await res.json().catch(() => ({}));
    if (!res.ok && !data.error) data.error = 'Something went wrong. Please try again.';
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: 'Could not reach the server. Check your connection and try again.' } };
  }
}
