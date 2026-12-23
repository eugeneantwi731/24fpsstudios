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
//     href: '/projects/film-slug',
//   }
// PLACEHOLDER films from the design preview. Swap each one for a real member film (and its still) when ready.
export const featuredWorks = [
  { still: "/images/featured/sunset-drive.jpg", color: "purple", type: "2D Short", runtime: "2:45", year: "2026",
    title: "Sunset Drive", log: "A boy, a rooftop and the last bus out of Kumasi.", credit: "Directed by Ama Owusu with a crew of 6", href: '/projects' },
  { still: "/images/featured/circuit.jpg", color: "teal", type: "3D Short", runtime: "3:12", year: "2026",
    title: "Circuit", log: "A repair bot learns that some things should stay broken.", credit: "Directed by Kojo Mensah", href: '/projects' },
  { still: "/images/featured/kiko-and-the-sparks.jpg", color: "yellow", type: "Pilot", runtime: "11:00", year: "2026",
    title: "Kiko &amp; The Sparks", log: "Ten-year-old Kiko starts a band with three runaway sparks.", credit: "A 24fps group project", href: '/projects' },
  { still: "/images/featured/beyond-the-baobab.jpg", color: "pink", type: "Grad Film", runtime: "6:33", year: "2025",
    title: "Beyond the Baobab", log: "Two brothers chase a spirit across the savanna to bring their father home.", credit: "Directed by Efua Asante", href: '/projects' },
];

// What's on corkboard. PLACEHOLDER content from the design preview: replace with the real next
// event, upcoming events, notice and a recent past event. Leave a key out (or set it to null /
// []) and that piece of the board is simply not shown. The two polaroids are the latest published
// posts from the feed; `fallbackPosts` only show when the feed has none yet.
export const whatsOn = {
  poster: {
    href: '/feed', image: '/images/whats-on/poster.jpg',
    weekday: 'FRI', day: '09', month: 'JAN',
    kind: 'Screening', tag: 'FREE ENTRY', title: 'Student Shorts Night',
    info: 'Five new shorts from the crew, then a Q&A with the directors.',
    time: '6:00 PM', venue: '3D Studio, Faculty of Art, KNUST', cta: 'SAVE A SEAT',
    chalk: 'this Friday!',
  },
  tickets: [
    { href: '/feed', day: '14', month: 'JAN', kind: 'Workshop', title: 'Blender Basics: Your First Walk Cycle', time: 'Wed, 4:00 PM', venue: 'Lab 2', cta: 'RSVP' },
  ],
  notice: { href: '/join', text: 'Crew applications close <u>31 Jan</u>! Tell a friend who draws in the margins.', cta: 'APPLY' },
  past: { href: '/feed', day: '12', month: 'DEC', kind: 'Past screening', title: 'December Showcase', time: 'Sat, 5:00 PM', venue: '3D Studio', note: 'full house! see the recap →' },
  fallbackPosts: [
    { href: '/feed', image: '/images/whats-on/post-storyboard.jpg', title: 'how we storyboarded Sunset Drive in one weekend', ago: '3 DAYS AGO' },
    { href: '/feed', image: '/images/whats-on/post-lighting.jpg', title: 'lighting a robot: notes from our 3D jam', ago: '2 WEEKS AGO' },
  ],
};
