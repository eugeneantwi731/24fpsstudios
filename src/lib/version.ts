// Which release of Crew and Admin this is. The date and id are filled in when the site is built.
declare const __BUILT__: string;
declare const __BUILD_ID__: string;

const built = typeof __BUILT__ === 'string' ? __BUILT__ : new Date().toISOString();

export const RELEASE = {
  id: typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev',
  version: built.slice(0, 10).replaceAll('-', '.'),
  built,
  // What changed, in plain words. Rewrite these with each release worth telling people about.
  news: [
    'Emoji swipe sideways by category, and stickers can be animated.',
    'Unsent messages are kept as drafts, and you can reply privately from a group.',
    'Screens fit small phones better.',
    'About and update notices, so you know which version you have.',
    'Signs like *bold* fade as you type, and formatting no longer sticks.',
    'Forward sits on the left of your media, and loading screens show Crew or Admin.',
    'Share sends the picture itself, and the chat stays where you scroll it.',
    'Sign in with your username or email, with one password for Crew and the admin.',
    'The camera, photo sending, Members and New message work properly again.',
  ],
};

export const releaseScript = `window.RELEASE=${JSON.stringify(RELEASE).replace(/</g, '\\u003c')};`;
