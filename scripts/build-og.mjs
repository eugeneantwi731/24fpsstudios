// Share pictures for each page, made from the Join picture so they all match it.
// Run: node scripts/build-og.mjs
import sharp from 'sharp';

const base = 'public/images/join-form-og.png';
const stroke = 'fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"';
// icons sit in the pink circle, drawn around 0,0
const icons = {
  about: `<path ${stroke} d="M0 40C-26 22-46 4-46-18c0-15 11-26 24-26 10 0 18 6 22 14 4-8 12-14 22-14 13 0 24 11 24 26 0 22-20 40-46 58z"/>`,
  team: `<g ${stroke}><circle cx="-16" cy="-18" r="17"/><path d="M-46 36c0-19 13-30 30-30s30 11 30 30"/><circle cx="27" cy="-13" r="12"/><path d="M29 12c12 1 20 10 20 23"/></g>`,
  projects: `<path fill="#fff" stroke="#fff" stroke-width="12" stroke-linejoin="round" d="M-22-36 38 0-22 36z"/>`,
  feed: `<path ${stroke} d="M-40 40l6-26L18-38a14 14 0 0 1 20 20L-14 34zM6-26l20 20"/>`,
  resources: `<path ${stroke} d="M0-42V16M-24-6 0 18 24-6M-40 24v16h80V24"/>`,
  form: `<path ${stroke} d="M-38 2-12 28 40-26"/>`,
  crew: `<path ${stroke} d="M-42-30h84v54H-8l-22 20V24h-12z"/>`,
  admin: `<g ${stroke}><rect x="-32" y="-6" width="64" height="48" rx="8"/><path d="M-19-6v-14a19 19 0 0 1 38 0v14"/></g>`,
};
const pages = { about: 'ABOUT US', team: 'MEET THE TEAM', projects: 'OUR PROJECTS', feed: 'THE FRAME FEED', resources: 'RESOURCES', form: 'FILL THE FORM', crew: 'CREW APP', admin: 'ADMIN' };

const { data, info } = await sharp(base).raw().toBuffer({ resolveWithObject: true });
const at = (x, y) => { const i = (y * info.width + x) * info.channels; return `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`; };
const yellow = at(445, 522);

// Crew and Admin carry their sign-in sticker instead of the yellow strip. The strip is painted out first:
// the background, then the bottom of the two-colour blob that was hidden behind it.
// Every pixel of the strip is replaced outright, so no edge of it is left behind.
const strip = [[401,492],[466,474],[548,474],[590,466],[700,459],[830,452],[838,528],[854,531],[854,548],[700,570],[560,582],[401,571]];
// the bottom of the blob, left to right
const edge = [[390,519],[401,523.5],[408,527],[440,540],[480,549],[520,552],[560,551],[620,545],[680,534],[740,522],[800,498],[830,478],[846,466],[860,448]];
const bottom = (x) => { const i = Math.max(1, edge.findIndex((p) => p[0] >= x)); const [x0, y0] = edge[i - 1], [x1, y1] = edge[i]; return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0); };
const inside = (x, y) => strip.reduce((odd, [x0, y0], i) => { const [x1, y1] = strip[(i + 1) % strip.length]; return (y0 > y) !== (y1 > y) && x < x0 + ((x1 - x0) * (y - y0)) / (y1 - y0) ? !odd : odd; }, false);
const rgb = (x, y) => { const i = (y * info.width + x) * info.channels; return [data[i], data[i + 1], data[i + 2]]; };
const purple = rgb(380, 420), cyan = rgb(870, 330);
const clean = Buffer.from(data);
for (let y = 450; y < 584; y++) for (let x = 400; x < 856; x++) {
  if (!inside(x + 0.5, y + 0.5)) continue;
  const was = rgb(x, y), blob = x < 562 ? purple : cyan, paper = rgb(x, 592);
  let cover = 0;
  for (let k = 0; k < 4; k++) if (y + (k + 0.5) / 4 < bottom(x + 0.5)) cover += 0.25;
  // near the top the logo and the zigzag stay as they are
  if (y < 494 && (x < 640 || x > 780) && !(blob === cyan ? was[0] > 10 : was[0] + was[1] + was[2] > 270)) continue;
  for (let c = 0; c < 3; c++) clean[(y * info.width + x) * info.channels + c] = Math.round(blob[c] * cover + paper[c] * (1 - cover));
}
const bare = await sharp(clean, { raw: info }).png().toBuffer();

for (const [name, label] of Object.entries(pages)) {
  const app = name === 'crew' || name === 'admin';
  const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    ${app ? '' : `<g transform="rotate(-2.6 624 507)">
      <rect x="440" y="478" width="368" height="58" fill="${yellow}"/>
      <text x="624" y="523" text-anchor="middle" font-family="Raleway" font-weight="700" font-size="44" fill="#141414" style="font-variant-numeric:lining-nums">${label}</text>
    </g>`}
    <g transform="translate(807 144)"><circle r="100" fill="#FB2C66"/>${icons[name]}</g>
  </svg>`;
  const layers = [{ input: Buffer.from(overlay) }];
  if (app) {
    const sticker = await sharp(`scripts/og-${name}-sticker.png`).resize({ width: name === 'crew' ? 340 : 390 }).toBuffer({ resolveWithObject: true });
    layers.push({ input: sticker.data, left: Math.round(624 - sticker.info.width / 2), top: Math.round(532 - sticker.info.height / 2) });
  }
  await sharp(app ? bare : base).composite(layers).png({ quality: 90, compressionLevel: 9 }).toFile(`public/images/og/${name}.png`);
}
// one sheet to look at them together
const names = Object.keys(pages);
await sharp({ create: { width: 1224, height: Math.ceil(names.length / 2) * 323 + 8, channels: 3, background: '#333' } })
  .composite(await Promise.all(names.map(async (n, i) => ({ input: await sharp(`public/images/og/${n}.png`).resize(600, 315).toBuffer(), left: 8 + (i % 2) * 608, top: 8 + Math.floor(i / 2) * 323 }))))
  .png().toFile(process.argv[2] ?? 'og-sheet.png');
