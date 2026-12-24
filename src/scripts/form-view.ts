// The admin shows what someone sent on the form they filled in: it frames this
// page with ?view=1 and passes the answers across. Nothing can be sent from it.

export const trusted = (origin: string, here: string) => origin === here || origin === 'https://admin.24fpsstudios.com';

function lock() {
  document.querySelectorAll('form').forEach((f) => f.setAttribute('inert', ''));
  document.querySelectorAll<HTMLElement>('.hero, .submit-strip, .stage-bar, .join-closed').forEach((el) => { el.style.display = 'none'; });
}

export function formView<T>(
  fill: (row: T) => void,
  at = { view: new URLSearchParams(location.search).get('view') === '1', framed: window.parent !== window, here: location.origin },
) {
  if (!at.view || !at.framed) return null;
  document.querySelectorAll<HTMLFormElement>('form').forEach((f) => { f.hidden = false; });
  let done = false;
  const receive = (e: { origin: string; data: any }) => {
    if (done || !trusted(e.origin, at.here) || e.data?.type !== 'form-view') return;
    done = true;
    fill(e.data.row);
    lock();
    // Only now is it worth looking at.
    window.parent.postMessage({ type: 'form-view-filled' }, '*');
  };
  window.addEventListener('message', receive);
  window.parent.postMessage({ type: 'form-view-ready' }, '*'); // carries nothing
  return receive;
}
