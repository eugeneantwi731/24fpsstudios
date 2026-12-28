// Cloudflare Realtime SFU: in a big call each browser sends its picture once, to Cloudflare,
// which passes it on. Only this server holds the app's secret and the session numbers.

type Row = Record<string, any>;

export const hasSfu = (env: any) => !!(env?.SFU_APP_ID && env?.SFU_APP_SECRET);

async function ask(env: any, method: string, path: string, body?: Row): Promise<Row> {
  const send: typeof fetch = env.SFU_FETCH ?? fetch;
  const res = await send(`https://rtc.live.cloudflare.com/v1/apps/${env.SFU_APP_ID}/sessions/${path}`, {
    method,
    headers: { Authorization: `Bearer ${env.SFU_APP_SECRET}`, 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || data.errorCode) throw new Error(`SFU ${path} answered ${res.status} ${data.errorCode ?? ''} ${data.errorDescription ?? ''}`);
  return data;
}

export const newSession = async (env: any): Promise<string> => (await ask(env, 'POST', 'new')).sessionId;
export const addTracks = (env: any, id: string, body: Row) => ask(env, 'POST', `${id}/tracks/new`, body);
export const answerOffer = (env: any, id: string, sdp: string) => ask(env, 'PUT', `${id}/renegotiate`, { sessionDescription: { type: 'answer', sdp } });
export const closeTracks = (env: any, id: string, mids: string[]) => ask(env, 'PUT', `${id}/tracks/close`, { tracks: mids.map((mid) => ({ mid })), force: true });
