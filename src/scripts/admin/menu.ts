// Slide-in navigation on small screens, and the menu under your name.

const toggle = (buttonId: string, apply: (open: boolean) => void) => {
  const button = document.getElementById(buttonId);
  let open = false;
  const set = (value: boolean) => { open = value; apply(open); button?.setAttribute('aria-expanded', String(open)); };
  button?.addEventListener('click', (e) => { e.stopPropagation(); set(!open); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
  return set;
};

const setNav = toggle('mbtn', (open) => document.body.classList.toggle('nav-open', open));
document.getElementById('scrim')?.addEventListener('click', () => setNav(false));
const setMe = toggle('me', (open) => document.getElementById('memenu')?.classList.toggle('open', open));
addEventListener('click', () => setMe(false));
