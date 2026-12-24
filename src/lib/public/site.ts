// The site details and form switches set in the admin's Settings.

export interface Site {
  year: string; contact: string; instagram: string; tiktok: string; youtube: string; linkedin: string;
  reel: string; open: boolean; close: string; closed: string; forward: string; hidden: string[];
}
export const DEFAULTS: Site = {
  year: '2025', contact: 'info@24fpsstudios.com',
  instagram: '24fps.studio', tiktok: '24fps.studio', youtube: '24fps.studio', linkedin: '24fps-studio',
  reel: '', open: true, close: '', closed: 'Applications are closed for now. Follow us to hear when they open again.', forward: '', hidden: [],
};
const NETWORKS = { instagram: 'https://www.instagram.com/', tiktok: 'https://www.tiktok.com/@', youtube: 'https://www.youtube.com/@', linkedin: 'https://www.linkedin.com/company/' } as const;
type Network = keyof typeof NETWORKS;
const MAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

export function site(saved: any[] | null): Site {
  const s = { ...DEFAULTS, ...(saved?.[0] ?? {}) };
  const handle = (v: unknown, usual: string) => String(v ?? '').replace(/[^\w.-]/g, '') || usual;
  return {
    year: /^(19|20)\d\d$/.test(s.year) ? String(s.year) : DEFAULTS.year,
    contact: MAIL.test(s.contact) ? s.contact : DEFAULTS.contact,
    instagram: handle(s.instagram, DEFAULTS.instagram), tiktok: handle(s.tiktok, DEFAULTS.tiktok),
    youtube: handle(s.youtube, DEFAULTS.youtube), linkedin: handle(s.linkedin, DEFAULTS.linkedin),
    reel: /^https?:\/\//i.test(s.reel) ? s.reel : '',
    open: s.open !== false,
    close: /^\d{4}-\d\d-\d\d$/.test(s.close) ? s.close : '',
    closed: String(s.closed || DEFAULTS.closed),
    forward: MAIL.test(s.forward) ? s.forward : '',
    hidden: Array.isArray(s.hidden) ? s.hidden.filter((k: unknown) => typeof k === 'string' && k in NETWORKS) : [],
  };
}

/** The social links the site shows: all of them, less the ones switched off in Settings. */
export const socialLinks = (s: Site) => (Object.keys(NETWORKS) as Network[])
  .filter((key) => !s.hidden.includes(key))
  .map((key) => ({ key, url: `${NETWORKS[key]}${s[key]}` }));

/** Ghana keeps UTC all year, so the closing day ends at midnight UTC. */
export const joinClosed = (s: Site, now = new Date()) => !s.open || (!!s.close && now.toISOString().slice(0, 10) > s.close);
