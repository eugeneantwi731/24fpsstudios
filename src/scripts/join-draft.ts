// Keeps what has been typed into the Join form, so leaving or reloading does not lose it.
const KEY = 'fps-join-draft';
const KEEP = 3 * 86_400_000; // then forgotten: the phone or computer may be shared

interface Form { read: () => Record<string, any>; fill: (row: Record<string, any>) => void; now?: () => number }

export function keepDraft({ read, fill, now = Date.now }: Form) {
  let sent = false;
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (kept && now() - kept.at < KEEP) fill(kept.row);
    else localStorage.removeItem(KEY);
  } catch { /* storage is blocked or the copy is broken: start empty */ }

  const save = () => {
    if (sent) return;
    try {
      const row = read();
      const typed = Object.values(row).some((v) => (Array.isArray(v) ? v.length : v));
      if (typed) localStorage.setItem(KEY, JSON.stringify({ at: now(), row }));
      else localStorage.removeItem(KEY);
    } catch { /* storage is full or blocked */ }
  };
  document.addEventListener('input', save);
  document.addEventListener('visibilitychange', save);
  window.addEventListener('pagehide', save);

  return {
    done() {
      sent = true;
      try { localStorage.removeItem(KEY); } catch { /* nothing kept */ }
    },
  };
}
