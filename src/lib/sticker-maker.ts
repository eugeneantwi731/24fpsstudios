// The sticker maker lives in the Crew screens (Brand kit). Admin chat's photo editor uses the same
// one, so its drawing code is lifted from there rather than kept twice. The helpers it leans on
// (lettering widths, sparks, the sticker font) are already in the admin screens.
import crew from '../crew-ui/crew.html?raw';

const from = crew.indexOf('const SK_PAL=');
const to = crew.indexOf('const skBgCol=');
// The brand kit's logo files go with it, for the editor's 24FPS group.
const logos = crew.match(/^const BK_ASSET=.*$/m)?.[0] ?? '';
// And the GIF writer, for sending an animated sticker.
const gif = crew.match(/^const GIFENC=.*$/m)?.[0] ?? '';
export const stickerMaker = (from >= 0 && to > from ? crew.slice(from, to) : '') + logos + '\n' + gif;
