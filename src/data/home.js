// ============================================================
// Homepage content — edit here, not in index.astro.
//
// Sections that depend on content you don't have yet should stay
// empty; the page hides them until they're filled in.
// ============================================================

export const hero = {
  // Short line under the "Decode. Create. Inspire." lettering.
  sub: 'A student-led animation club and studio at KNUST, turning stories into motion.',

  // Demo reel for the "Watch demo reel" button.
  // Paste a YouTube link (https://youtu.be/... or https://www.youtube.com/watch?v=...)
  // or a path to a video file in /public (e.g. '/video/reel.mp4').
  // Leave empty until the reel exists — the button then shows a "coming soon" note.
  reelUrl: '',
};

// ── Trust bar + About zone (directly under the hero) ─────────
export const zone = {
  trust: {
    affiliation: { value: 'KNUST', label: 'Dept. of Communication Design' },
    founded: { value: '2025', label: 'Founded' },
    // The member count is read live from the database (published members only).
  },

  about: {
    label: 'About 24fps',
    title: 'A creative home for',
    titleAccent: 'storytellers.',
    body:
      "24fps is a student-led animation club and studio in KNUST's Department of Communication Design. " +
      'We give students hands-on experience in a production environment that mirrors the real industry: ' +
      'making original films together and building the skills to work in it.',
    cta: { label: 'Learn more', href: '/about' },
  },

  // The three pillars (same wording as the member ID-badge concept).
  pillars: [
    { key: 'decode',  title: 'Decode.',  text: 'We explore stories.', more: 'We break down how great animation works, from script and storyboard to the final frame.' },
    { key: 'create',  title: 'Create.',  text: 'We craft with purpose.', more: 'We make original films together, with every member owning a real role in production.' },
    { key: 'inspire', title: 'Inspire.', text: 'We grow together.', more: 'Mentorship and shared projects turn beginners into confident animators and storytellers.' },
  ],
};

// Featured works reel (the film-band carousel under the About card).
// Leave the list empty and the section does not appear at all. Add one entry per
// real film, using real stills from members:
//   {
//     still: '/images/featured/title.jpg',   // 16:9 image shown in the frame
//     video: '/video/title.mp4',             // optional short, muted clip that plays in the spotlight
//     hold: 7,                                // optional seconds in the spotlight (default 4.5, or 7 with a video)
//     color: 'pink',                          // pink | teal | yellow | purple
//     type: '2D Short', runtime: '2:45', year: '2026',
//     title: 'Film title', log: 'One line about the film.', credit: 'Directed by …',
//     href: '/work/film-slug',
//   }
export const featuredWorks = [];
