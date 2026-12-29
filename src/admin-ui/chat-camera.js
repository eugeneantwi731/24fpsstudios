// The camera in Crew chat and Admin chat, and the editor photos and videos pass through before
// they are sent: several at once, each with its own crop, text, drawing, trim and caption.
document.addEventListener('DOMContentLoaded', function () {
  var chat = typeof CHAT !== 'undefined' ? CHAT : typeof TCHAT !== 'undefined' ? TCHAT : null;
  if (!chat || !chat.cfg) return;
  var root = chat.cfg.root;

  // The chat takes up to 10 MB a file, so recordings are kept short enough to fit.
  var LIMIT = 10 * 1048576, LONGEST = 45, GIF_LONGEST = 6, NOTE_LONGEST = 45;
  var canShoot = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  var canRecord = !!window.MediaRecorder;
  var TYPES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  var videoType = function () { return TYPES.filter(function (t) { return window.MediaRecorder && MediaRecorder.isTypeSupported(t); })[0] || ''; };

  var el = function (tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  var svg = function (name) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[name] + '</svg>'; };
  var button = function (cls, icon, label, run) {
    var b = el('button', cls);
    b.type = 'button';
    if (icon) b.innerHTML = svg(icon);
    b.setAttribute('aria-label', label);
    b.title = label;
    if (run) b.addEventListener('click', run);
    return b;
  };
  var word = function (cls, text, run) {
    var b = el('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', run);
    return b;
  };
  var ICON = {
    camera: '<path d="M4 8h3l1.7-2.6h6.6L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.2" r="3.6"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    flip: '<path d="M19.5 10.5A7.7 7.7 0 0 0 5.6 8M4.500 13.500A7.7 7.7 0 0 0 18.400 16"/><path d="M2.300 11.300L4.600 14l2.800-2.300zM16.600 12.700L19.400 10l2.300 2.700z" fill="currentColor"/>',
    flash: '<path d="M13.500 2.500L5 14h5.500L9.500 21.500 19 9.500h-6z" fill="currentColor"/>',
    noflash: '<path d="M13.500 2.500L5 14h5.500L9.500 21.500 19 9.500h-6z"/><path d="M4 4l16 16"/>',
    gallery: '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M6 4h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zm2.500 3.500a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600zM5 17.500h14l-4.500-5.500-3.500 4-2-2z"/>',
    addpic: '<path d="M13 5H6a2.500 2.500 0 0 0-2.500 2.500v10A2.500 2.500 0 0 0 6 20h10a2.500 2.500 0 0 0 2.500-2.500V12M4 17l4.500-4.500 4 4 2.500-2.500 3.500 3.500M18 2.500v6M15 5.500h6"/>',
    filters: '<path d="M10.500 10.500L20 20M9.500 2.500v3M9.500 14v2.500M2.500 9.500h3M13.500 9.500h3M4.500 4.500l2 2M14.500 4.500l-2 2M4.500 14.500l2-2"/>',
    crop: '<path d="M7.500 6v10.500H18M6 7.500h10.500V18M3.500 7.500H6M16.500 18v2.500"/><path d="M12 2.800h2.500a6 6 0 0 1 6 6v1M12 21.200H9.500a6 6 0 0 1-6-6v-1"/><path d="M13.800 1l-2 1.800 2 1.800M10.200 23l2-1.800-2-1.800"/>',
    turn: '<path d="M4.500 12a7.500 7.500 0 1 0 2.400-5.500"/><path d="M4.500 3.500v4.200h4.200"/>',
    draw: '<path d="M4 20l1-4.500L16 4.500a2.100 2.100 0 0 1 3 3L8 18.500zM14 6.500l3 3"/>',
    sticker: '<path d="M8 3.500h8A4.500 4.500 0 0 1 20.500 8v5L13 20.500H8A4.500 4.500 0 0 1 3.500 16V8A4.500 4.500 0 0 1 8 3.500z"/><path d="M20.500 13H17a4 4 0 0 0-4 4v3.500"/>',
    save: '<path d="M8.500 8H7a2.500 2.500 0 0 0-2.500 2.500v7A2.500 2.500 0 0 0 7 20h10a2.500 2.500 0 0 0 2.500-2.500v-7A2.500 2.500 0 0 0 17 8h-1.500M12 3v11.500M8.500 11.500L12 15l3.500-3.500"/>',
    hd: '<rect x="2.500" y="5" width="19" height="14" rx="4"/><path d="M6.500 9v6M10.500 9v6M6.500 12h4M13.500 9v6h1.200a3 3 0 0 0 0-6z" stroke-width="1.700"/>',
    sound: '<path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z" fill="currentColor"/><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/>',
    mute: '<path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z" fill="currentColor"/><path d="M15.500 9.500l5 5M20.500 9.500l-5 5"/>',
    video: '<path fill="currentColor" stroke="none" d="M5 6.500h8a2.500 2.500 0 0 1 2.500 2.500v6a2.500 2.500 0 0 1-2.500 2.500H5A2.500 2.500 0 0 1 2.500 15V9A2.500 2.500 0 0 1 5 6.500zM16.500 11l4-3.200c.4-.3 1-.1 1 .5v7.400c0 .6-.6.800-1 .5l-4-3.200z"/>',
    play: '<path d="M8 5v14l11.500-7z" fill="currentColor" stroke="none"/>',
    send: '<path fill="currentColor" stroke="none" d="M3.500 4.300c-.2-.8.500-1.400 1.300-1.100l16.300 7.700c.9.400.9 1.800 0 2.200L4.800 20.800c-.8.3-1.500-.3-1.300-1.100L5.200 13l8.300-1-8.300-1z"/>',
    undo: '<path d="M9 7L4 12l5 5M4 12h10a5.500 5.500 0 0 1 0 11"/>',
    check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
    trash: '<path d="M5 7h14M9.500 7V4.500h5V7M7 7l1 13h8l1-13M10.500 11v5M13.500 11v5"/>',
    up: '<path d="M6 15l6-6 6 6"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.500V12l3.200 2"/>',
    whole: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'
  };
  var FILTERS = [
    ['None'], ['Mono', 'saturation', '#808080'], ['Warm', 'soft-light', '#ff9a3c'], ['Cool', 'soft-light', '#3c8bff'],
    ['Bright', 'screen', 'rgba(255,255,255,.18)'], ['Deep', 'multiply', 'rgba(120,110,140,.45)'], ['Fade', 'source-over', 'rgba(255,255,255,.2)']
  ];
  var COLOURS = ['#ffffff', '#111111', '#E8386D', '#F2C14E', '#2FB6A8', '#3C8BFF', '#8A5CF6'];
  // Every emoji the device can draw, by group. Ranges are hexadecimal code points.
  var GROUPS = [
    ['😀', 'Faces', '1F600-1F644 1F910-1F917 1F920-1F92F 1F970-1F976 1F978-1F97A 1F9D0 1FAE0-1FAE9 2639 263A 1F479-1F480 1F47B 1F47D-1F47F 1F4A9'],
    ['👋', 'People', '1F440-1F450 1F464-1F487 1F48F 1F491 1F4AA 1F574-1F575 1F57A 1F590 1F595-1F596 1F645-1F64F 1F90C-1F90F 1F918-1F91F 1F926 1F930-1F93E 1F977 1F9B5-1F9BB 1F9CD-1F9CF 1F9D1-1F9DF 1FAC0-1FAC6 1FAF0-1FAF8 261D 270A-270D'],
    ['🐶', 'Nature', '1F300-1F321 1F324-1F32C 1F330-1F344 1F400-1F43F 1F980-1F9AE 1FAB0-1FABF 1FACE-1FACF 2600-2604 26A1 26C4-26C8 2744 2B50'],
    ['🍔', 'Food', '1F32D-1F32F 1F345-1F37F 1F950-1F96F 1F9C0-1F9CB 1FAD0-1FADC 2615'],
    ['⚽', 'Activities', '1F380-1F3D3 1F93F-1F94F 26BD-26BE 265F 2660-2668 1F3F5-1F3F7 1FA80-1FA8F 1F9E7-1F9E9'],
    ['🚗', 'Travel', '1F30D-1F310 1F3D4-1F3F0 1F5FA-1F5FF 1F680-1F6FF 2693 26EA-26FD 2708'],
    ['💡', 'Objects', '1F488-1F4FF 1F526-1F52F 1F56F-1F5F3 1F9AF 1F9BC-1F9BF 1F9E0-1F9FF 1FA70-1FA7F 1FA90-1FAAF 2328 23F0-23F3 260E 2692-269C 2702 2709-2712'],
    ['❤️', 'Symbols', '']
  ];
  // An iPhone uses its own emoji; everything else gets Google's, loaded when first needed.
  var EMOJI = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';
  var emojiCache = null, emojiFont = false;
  // The ones used lately are kept on this device, newest first.
  var recent = function () { try { return JSON.parse(localStorage.getItem('cm-recent') || '[]').slice(0, 32); } catch (e) { return []; } };
  var used = function (s) { try { localStorage.setItem('cm-recent', JSON.stringify([s].concat(recent().filter(function (x) { return x !== s; })).slice(0, 32))); } catch (e) {} };
  function wantEmojiFont() {
    // Apple and Android devices draw these themselves. Fetching the artwork there only slows the panel down.
    if (emojiFont || /Android|iPhone|iPad|Macintosh/.test(navigator.userAgent)) return;
    emojiFont = true;
    var link = el('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Noto+Color+Emoji&display=swap';
    document.head.append(link);
  }
  function emojiSet() {
    if (emojiCache) return emojiCache;
    var isPicture = new RegExp('\\p{Extended_Pictographic}', 'u'), inColour = new RegExp('\\p{Emoji_Presentation}', 'u');
    var pen = el('canvas').getContext('2d');
    pen.font = '20px "Apple Color Emoji","Segoe UI Emoji",sans-serif';
    // A character the device lacks, or one it would draw as two, is not the width of an emoji.
    var usual = pen.measureText('\uD83D\uDE00').width, missing = pen.measureText(String.fromCodePoint(0x1FAFF)).width;
    var drawable = function (s) {
      var w = pen.measureText(s).width;
      return w > usual * 0.9 && w < usual * 1.1 && (Math.abs(missing - usual) < 0.5 || Math.abs(w - missing) > 0.5);
    };
    var ranges = GROUPS.map(function (g) {
      return g[2] ? g[2].split(' ').map(function (r) { var p = r.split('-'); return [parseInt(p[0], 16), parseInt(p[1] || p[0], 16)]; }) : [];
    });
    var out = GROUPS.map(function () { return []; });
    var take = function (from, to) {
      for (var cp = from; cp <= to; cp++) {
        var ch = String.fromCodePoint(cp);
        if (!isPicture.test(ch) || (cp >= 0x1F3FB && cp <= 0x1F3FF)) continue;
        var s = inColour.test(ch) ? ch : ch + '\uFE0F';
        if (!drawable(s)) continue;
        var at = -1, order = 0;
        for (var g = 0; g < ranges.length && at < 0; g++) for (var r = 0; r < ranges[g].length; r++) if (cp >= ranges[g][r][0] && cp <= ranges[g][r][1]) { at = g; order = r; break; }
        out[at < 0 ? out.length - 1 : at].push({ s: s, o: order * 1e6 + cp });
      }
    };
    take(0x2139, 0x2BFF);
    take(0x1F000, 0x1FAFF);
    // In each group, in the order its ranges are written, so the usual faces come first.
    var groups = GROUPS.map(function (g, i) { return { icon: g[0], name: g[1], list: out[i].sort(function (a, b) { return a.o - b.o; }).map(function (x) { return x.s; }) }; });
    // Smileys and people share a page, as on a phone's own keyboard.
    groups[0].list = groups[0].list.concat(groups.splice(1, 1)[0].list);
    // Flags are pairs of letters. Where a device shows the letters instead of a flag, they are left out.
    var flags = [], names = window.Intl && Intl.DisplayNames ? new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' }) : null;
    // Windows without the web font shows letters for flags, at twice the width.
    var flagOk = drawable('\uD83C\uDDEC\uD83C\uDDED');
    if (names && (flagOk || /Windows/.test(navigator.userAgent))) {
      for (var a = 0; a < 26; a++) for (var b = 0; b < 26; b++) {
        if (names.of(String.fromCharCode(65 + a, 65 + b))) flags.push(String.fromCodePoint(0x1F1E6 + a, 0x1F1E6 + b));
      }
    }
    if (flags.length) groups.push({ icon: flags[0], name: 'Flags', list: flags });
    return (emojiCache = groups.filter(function (g) { return g.list.length; }));
  }

  var SHAPES = [
    ['square', 'Square', 'M6 6H94V94H6Z', 100],
    ['rounded', 'Rounded square', 'M24 6H76Q94 6 94 24V76Q94 94 76 94H24Q6 94 6 76V24Q6 6 24 6Z', 100],
    ['rect', 'Rectangle', 'M6 6H94V56H6Z', 62],
    ['circle', 'Circle', 'M50 6A44 44 0 1 1 49.900 6Z', 100],
    ['oval', 'Oval', 'M50 6C74 6 94 17 94 31S74 56 50 56S6 45 6 31S26 6 50 6Z', 62],
    ['triangle', 'Triangle', 'M50 7L94 87H6Z', 94],
    ['corner', 'Right triangle', 'M8 8V92H92Z', 100],
    ['diamond', 'Diamond', 'M50 5L94 50L50 95L6 50Z', 100],
    ['pentagon', 'Pentagon', 'M50 6L94 39L77 91H23L6 39Z', 100],
    ['hexagon', 'Hexagon', 'M27 10H73L96 50L73 90H27L4 50Z', 100],
    ['star', 'Star', 'M50 5L61 37H95L68 58L78 91L50 71L22 91L32 58L5 37H39Z', 96],
    ['burst', 'Burst', 'M50 4L59 19L76 11L76 29L94 32L83 47L96 60L78 65L81 84L63 79L55 96L43 82L28 92L25 74L6 72L18 58L5 44L23 37L18 19L37 22Z', 100],
    ['heart', 'Heart', 'M50 90C20 68 5 50 5 32C5 18 16 8 29 8C38 8 46 13 50 21C54 13 62 8 71 8C84 8 95 18 95 32C95 50 80 68 50 90Z', 96],
    ['bubble', 'Speech bubble', 'M20 8H80Q94 8 94 22V56Q94 70 80 70H44L22 88L26 70H20Q6 70 6 56V22Q6 8 20 8Z', 94],
    ['cloud', 'Cloud', 'M27 64C13 64 5 56 5 45C5 35 13 28 23 28C26 15 37 7 50 7C63 7 73 15 76 27C87 27 95 35 95 45C95 56 86 64 74 64Z', 72],
    ['arrow', 'Arrow', 'M8 30H92M70 10L92 30L70 50', 60, false, true],
    ['both', 'Two-way arrow', 'M8 30H92M30 10L8 30L30 50M70 10L92 30L70 50', 60, false, true],
    ['elbow', 'Bent arrow', 'M12 88V40Q12 26 26 26H88M70 8L88 26L70 44', 96, false, true],
    ['curve', 'Curved arrow', 'M10 76C16 34 46 16 84 24M68 9L86 25L69 42', 84, false, true],
    ['line', 'Line', 'M6 10H94', 20, false, true],
    ['tick', 'Tick', 'M8 46L36 72L92 12', 84, false, true],
    ['cross', 'Cross', 'M12 12L88 88M88 12L12 88', 100, false, true]
  ];
  var shapeNamed = function (n) { return SHAPES.filter(function (s) { return s[0] === n; })[0]; };
  // Pen tips, as a share of the picture's smaller side.
  var TIPS = [0.006, 0.012, 0.024, 0.045];

  var css = el('style');
  var glass = 'background:rgba(58,58,62,.66);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)';
  css.textContent = '.cm{position:fixed;inset:0;width:100%;height:100%;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#000;color:#fff;overflow:hidden}.cm [hidden]{display:none!important}'
    + '.cm button{font:inherit;color:inherit;cursor:pointer;border:0;background:none;padding:0}.cm button:focus-visible,.cm input:focus-visible{outline:3px solid var(--pink,#E8386D);outline-offset:2px}.cm :not(.cm-styles button)>svg{width:25px;height:25px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.cm ::-webkit-scrollbar{display:none}'
    + '.cm-page{position:relative;display:flex;flex-direction:column;height:100%;width:100%;max-width:520px;margin:0 auto;background:#0a0a0a;padding-top:max(10px,env(safe-area-inset-top));box-sizing:border-box}'
    + '.cm .cm-round{flex:none;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;' + glass + ';font-weight:700;font-size:17px}.cm .cm-round[aria-pressed="true"]{background:#fff;color:#111}.cm .cm-round:disabled{opacity:.3}'
    + '.cm-top{display:flex;align-items:center;gap:min(8px,1.8vw);padding:12px 12px 0}.cm-sp{flex:1}.cm .cm-top .cm-round{width:min(44px,11vw);height:min(44px,11vw)}'
    // camera
    + '.cm-screen{position:relative;flex:1;min-height:0;overflow:hidden}.cm-lens{position:absolute;inset:0;overflow:hidden}.cm-lens video{width:100%;height:100%;object-fit:cover}.cm-lens video.wide{object-fit:contain}'
    + '.cm-screen.note .cm-lens{inset:auto;left:50%;top:47%;width:min(90%,56vh);aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;background:#181818}.cm-screen.note video.wide{object-fit:cover}'
    + '.cm-say{position:absolute;left:0;right:0;top:40%;margin:0 auto;max-width:300px;padding:0 20px;text-align:center;font-weight:700;line-height:1.5;text-shadow:0 1px 6px #000}'
    + '.cm-over{position:absolute;left:0;right:0;z-index:3}.cm-over.up{top:0}.cm-over.down{bottom:0}'
    + '.cm-clock{padding:10px 18px;border-radius:14px;' + glass + ';font-size:17px;font-variant-numeric:tabular-nums}.cm-clock.on{background:#E8003A}'
    + '.cm .cm-handle{display:block;margin:0 auto;width:56px;height:26px}.cm-handle::after{content:"";display:block;width:44px;height:6px;margin:0 auto;border-radius:3px;background:#fff}'
    + '.cm-shots{display:flex;gap:4px;overflow-x:auto;padding:0 0 10px}.cm .cm-shots button{flex:none;width:82px;height:82px}.cm-shots img{width:100%;height:100%;object-fit:cover}'
    + '.cm-bar{display:grid;grid-template-columns:1fr 1fr auto 1fr 1fr;align-items:center;justify-items:center;padding:6px 12px 18px}.cm .cm-bar .cm-big{width:50px;height:50px}.cm-bar .cm-big svg{width:28px;height:28px}.cm .cm-zoom{font-size:14px;color:var(--pink,#E8386D)}'
    + '.cm .cm-go{width:78px;height:78px;border-radius:50%;border:4px solid #fff;display:grid;place-items:center;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}.cm-go::after{content:"";width:62px;height:62px;border-radius:50%;background:#fff;transition:all .18s}.cm-go.video::after{background:#E8003A}.cm-go.on::after{width:32px;height:32px;border-radius:8px;background:#E8003A}.cm .cm-go:disabled{opacity:.35}'
    + '.cm-modes{flex:none;background:#000;padding:8px 0 max(20px,env(safe-area-inset-bottom));min-height:62px}.cm-track{display:flex;justify-content:center;gap:clamp(20px,8vw,34px)}.cm .cm-track button{padding:8px 0;font-size:15.5px;font-weight:600;white-space:nowrap}.cm .cm-track button[aria-selected="true"]{color:var(--pink,#E8386D);font-weight:700}'
    + '.cm-white{position:absolute;inset:0;z-index:8;background:#fff}'
    // editor
    + '.cm-media{position:relative;flex:1;min-height:0;overflow:hidden}.cm-stage{position:absolute;inset:0;display:grid;place-items:center;touch-action:none}.cm-holder{position:relative;touch-action:none;user-select:none;-webkit-user-select:none}.cm-holder canvas{display:block;width:100%;height:100%}'
    + '.cm .cm-play{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:70px;height:70px;border-radius:50%;background:rgba(255,255,255,.86);color:#4a4a4a;display:grid;place-items:center}.cm .cm-play svg{width:34px;height:34px;margin-left:4px}'
    + '.cm-trim{position:relative;height:46px;margin:22px 20px 0;background:#000;border-radius:4px;touch-action:none}.cm-frames{position:absolute;inset:3px 14px;display:flex;overflow:hidden}.cm-frames img{flex:1;min-width:0;height:100%;object-fit:cover}.cm-sel{position:absolute;top:0;bottom:0;border-top:3px solid #000;border-bottom:3px solid #000}.cm .cm-grip{position:absolute;top:-3px;bottom:-3px;width:14px;background:#000;display:grid;place-items:center;touch-action:none;cursor:ew-resize}.cm .cm-grip svg{width:14px;height:22px;stroke-width:3}.cm-grip.a{left:0;border-radius:4px 0 0 4px}.cm-grip.b{right:0;border-radius:0 4px 4px 0}'
    + '.cm-vbar{display:flex;align-items:center;gap:9px;padding:20px 16px 0}.cm .cm-vbar .cm-mute{border-radius:13px;width:48px;height:36px}.cm-mute svg{width:21px;height:21px}.cm-info{padding:8px 11px;border-radius:11px;' + glass + ';font-size:14px;font-variant-numeric:tabular-nums;white-space:nowrap}'
    + '.cm-kind{margin-left:auto;display:flex;padding:3px;border-radius:999px;' + glass + '}.cm .cm-kind button{width:48px;height:30px;border-radius:999px;display:grid;place-items:center;font-size:13px;font-weight:800;letter-spacing:.03em}.cm-kind svg{width:21px;height:21px}.cm .cm-kind button[aria-pressed="true"]{background:rgba(255,255,255,.26)}'
    + '.cm-more{display:flex;flex-direction:column;align-items:center;padding-bottom:10px}.cm-more svg{width:20px;height:20px}.cm .cm-more button{display:flex;align-items:center;gap:8px;padding:9px 18px;border-radius:999px;' + glass + ';font-weight:700;font-size:14.5px}'
    + '.cm-strip{display:flex;gap:6px;overflow-x:auto;justify-content:safe center;padding:3px 14px 10px}.cm .cm-shot{position:relative;flex:none;width:48px;height:48px;border-radius:8px;overflow:hidden;background:#222}.cm-shot img{width:100%;height:100%;object-fit:cover}.cm .cm-shot[aria-current="true"]{box-shadow:inset 0 0 0 2px #fff}.cm-shot[aria-current="true"] img{padding:2px;box-sizing:border-box;border-radius:8px}.cm-shot span{position:absolute;inset:2px;display:grid;place-items:center;background:rgba(0,0,0,.45);border-radius:6px}'
    + '.cm-cap{display:flex;align-items:center;gap:4px;padding:3px 8px;border-radius:999px;background:#0b0b0b;box-shadow:inset 0 0 0 1px #3a3a3e}.cm-cap input{flex:1;min-width:0;height:46px;border:0;background:none;color:#fff;font:inherit;font-size:16px;outline:none}.cm-cap input::placeholder{color:#fff}.cm-cap button{width:40px;height:40px;flex:none;display:grid;place-items:center}'
    + '.cm-foot{flex:none;display:grid;grid-template-columns:minmax(0,1fr);gap:12px;padding:10px 16px max(16px,env(safe-area-inset-bottom));background:#000}.cm-row{display:flex;align-items:center;justify-content:space-between;gap:12px}.cm-to{padding:11px 18px;border-radius:999px;background:#242426;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cm .cm-send{position:relative;flex:none;width:52px;height:52px;border-radius:50%;background:var(--pink,#E8386D);display:grid;place-items:center}.cm-send b{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;border-radius:10px;background:#fff;color:#111;font-size:12px;line-height:20px}'
    // the tool open at the foot of the picture
    + '.cm-media.tool .cm-trim,.cm-media.tool .cm-vbar,.cm-media.tool .cm-more,.cm-media.tool .cm-strip,.cm-media.tool~.cm-foot{display:none}.cm-media.tool-crop .cm-stage{top:70px;bottom:84px}.cm-media.tool-sticker .cm-stage{top:70px;bottom:290px}'
    + '.cm-tray{display:flex;gap:10px;align-items:center;justify-content:safe center;overflow-x:auto;padding:12px 14px 18px}.cm .cm-dot{flex:none;width:28px;height:28px;border-radius:50%;box-shadow:inset 0 0 0 2px rgba(255,255,255,.85)}.cm .cm-dot[aria-pressed="true"]{transform:scale(1.25);box-shadow:inset 0 0 0 3px #fff,0 0 6px rgba(0,0,0,.6)}'
    + '.cm .cm-done{background:var(--pink,#E8386D)}.cm-ratio i{display:block;border:2px solid currentColor;border-radius:3px;height:20px}'
    + '.cm-mark i{z-index:2}.cm input.cm-words{position:absolute;transform:translate(-50%,-50%);margin:0;padding:0;border:0;outline:0;background:none;text-align:center;paint-order:stroke fill;touch-action:none}.cm-mark{position:absolute;border:1.5px dashed rgba(255,255,255,.85);border-radius:8px;pointer-events:none}.cm-mark i{position:absolute;right:-16px;bottom:-16px;width:32px;height:32px;border-radius:50%;background:#fff;color:#111;display:grid;place-items:center;pointer-events:auto;touch-action:none;cursor:grab}.cm .cm-mark i svg{width:18px;height:18px}'
    + '.cm-looks{display:flex;gap:6px;overflow-x:auto;justify-content:safe center;padding:10px 12px 4px}.cm .cm-look{flex:none;width:64px;display:grid;gap:5px;justify-items:center;font-size:11px;font-weight:700;text-shadow:0 1px 4px #000}.cm-look canvas{width:60px;height:80px;object-fit:cover;border-radius:8px;border:2px solid transparent}.cm .cm-look[aria-pressed="true"] canvas{border-color:#fff}'
    + '.cm-sheet{display:flex;flex-direction:column;border-radius:24px 24px 0 0;background:rgba(20,20,22,.97)}.cm-sheethead{display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:1px solid #2e2e31}.cm .cm-sheethead .cm-done{width:36px;height:36px}.cm-tabs{position:relative;flex:1;min-width:0;display:flex;gap:2px;overflow-x:auto}.cm .cm-tabs button{flex:none;font-family:"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif;font-size:19px;line-height:1;width:38px;height:36px;border-radius:10px;display:grid;place-items:center}.cm-tabs svg{width:20px;height:20px}.cm .cm-tabs button[aria-selected="true"]{background:#333337}.cm .cm-tabs .cm-own{width:auto;display:flex;align-items:center;gap:5px;padding:0 10px;font:inherit;font-size:13px;font-weight:800}.cm-own svg{width:19px;height:19px}'
    + '.cm-body{height:236px}.cm-emojis{position:relative;display:flex;gap:18px;height:100%;padding:0 12px;overflow-x:auto;overflow-y:hidden;touch-action:pan-x;scroll-behavior:smooth}.cm-emojis section{flex:none}.cm-emojis h3{margin:0;padding:8px 6px 4px;font-size:12.5px;color:#a8a8ad;white-space:nowrap}.cm-emojis section>div{display:grid;grid-auto-flow:column;grid-template-rows:repeat(4,48px);grid-auto-columns:48px}.cm .cm-emoji{font-family:"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif;font-size:31px;line-height:1;display:grid;place-items:center}'
    + '.cm-make{display:flex;flex-direction:column;gap:12px;padding:12px 0 0}.cm-make input{margin:0 14px;height:46px;padding:0 18px;border:0;border-radius:999px;background:#2a2a2e;color:#fff;font:inherit;font-size:17px;font-weight:700}.cm-styles{display:flex;gap:10px;overflow-x:auto;padding:0 14px}.cm .cm-styles button{flex:none;width:170px;height:140px;padding:8px;border-radius:18px;background:#2a2a2e;display:grid;place-items:center}.cm .cm-styles button svg{width:100%;height:100%;max-height:124px;fill:initial;stroke:initial;stroke-width:initial;stroke-linecap:initial;stroke-linejoin:initial}'
    + '.cm-mark{z-index:2}.cm-shapes{display:grid;grid-auto-flow:column;grid-template-rows:repeat(3,66px);grid-auto-columns:66px;gap:8px;align-content:center;height:100%;padding:0 14px;overflow-x:auto}.cm .cm-shapes button{border-radius:14px;background:#2a2a2e;display:grid;place-items:center}.cm .cm-shapes button>svg{width:44px;height:44px;stroke-width:4.5}'
    + '.cm-tips{gap:18px;padding-bottom:0}.cm .cm-tip{width:40px;height:40px;flex:none;border-radius:50%;display:grid;place-items:center}.cm-tip i{display:block;border-radius:50%;background:#fff}.cm .cm-tip[aria-pressed="true"]{background:#38383c;box-shadow:inset 0 0 0 2px var(--pink,#E8386D)}'
    + '.cm-logos>div{grid-auto-columns:96px!important}.cm-emoji img{width:40px;height:40px;object-fit:contain;pointer-events:none}.cm-logos img{width:86px}.cm-logos [data-s="logo:wordDark"] img{background:#fff;border-radius:8px;padding:2px 4px;box-sizing:border-box}.cm-tabs img{width:24px;height:24px;object-fit:contain}.cm-colours{gap:7px;flex-wrap:wrap;justify-content:center}'
    + '.cm .cm-shapes path.solid{fill:currentColor}'
    + '.cm-busy{position:absolute;inset:0;z-index:9;display:grid;place-content:center;gap:14px;text-align:center;background:rgba(0,0,0,.82);font-weight:800;padding:24px}'
    + '.cm-crop{position:absolute;border:2px solid #fff;box-shadow:0 0 0 999px rgba(0,0,0,.6);cursor:move;touch-action:none}.cm-crop i{position:absolute;width:30px;height:30px;touch-action:none}.cm-crop i::after{content:"";position:absolute;inset:8px;border-radius:50%;background:#fff}.cm-crop .nw{left:-15px;top:-15px;cursor:nwse-resize}.cm-crop .ne{right:-15px;top:-15px;cursor:nesw-resize}.cm-crop .sw{left:-15px;bottom:-15px;cursor:nesw-resize}.cm-crop .se{right:-15px;bottom:-15px;cursor:nwse-resize}'
    + '@media(prefers-reduced-motion:reduce){.cm-go::after{transition:none}}'
    + '.ch-msgs .cx-clip.cm-note{width:200px;height:200px;border-radius:50%;overflow:hidden}.ch-msgs .cx-clip.cm-note video{width:100%;height:100%;object-fit:cover}';
  document.head.append(css);

  // ── one photo or video waiting to be sent ──
  function item(file, more) {
    var it = { file: file, url: URL.createObjectURL(file), video: /^video\//.test(file.type) || /\.(mp4|mov|webm|m4v)$/i.test(file.name), rot: 0, crop: { x: 0, y: 0, w: 1, h: 1 }, filter: 0, marks: [], caption: '', hd: false, muted: false, gif: false, note: false, from: 0, to: 0, dur: 0, mirror: false, thumb: '' };
    for (var k in more) it[k] = more[k];
    return it;
  }
  var edited = function (it) {
    var c = it.crop;
    return it.rot || it.mirror || it.filter || it.marks.length || c.x > 0.001 || c.y > 0.001 || c.w < 0.999 || c.h < 0.999
      || (it.video && (it.muted || it.gif || it.from > 0.05 || (it.dur && it.to < it.dur - 0.05)));
  };

  // Loads the picture or the video behind an item, once.
  function load(it) {
    if (it.ready) return it.ready;
    it.ready = new Promise(function (ok, no) {
      var bad = function () { it.ready = null; no(new Error('That file could not be opened.')); };
      if (!it.video) {
        var img = new Image();
        img.onload = function () { it.src = img; it.sw = img.naturalWidth; it.sh = img.naturalHeight; it.thumb = it.url; ok(it); };
        img.onerror = bad;
        img.src = it.url;
        return;
      }
      var v = el('video');
      v.playsInline = true; v.preload = 'auto'; v.muted = true;
      v.onerror = bad;
      v.onloadeddata = function () {
        v.onloadeddata = null;
        length(v, it.dur).then(function (d) {
          it.src = v; it.sw = v.videoWidth; it.sh = v.videoHeight; it.dur = d;
          if (!it.to || it.to > d) it.to = d;
          return seek(v, 0.05);
        }).then(function () {
          var c = el('canvas');
          c.width = 96; c.height = 96;
          var side = Math.min(it.sw, it.sh);
          c.getContext('2d').drawImage(it.src, (it.sw - side) / 2, (it.sh - side) / 2, side, side, 0, 0, 96, 96);
          it.thumb = c.toDataURL('image/jpeg', 0.7);
          ok(it);
        }).catch(bad);
      };
      v.src = it.url;
      v.load();
    });
    return it.ready;
  }
  // A clip the browser recorded does not know how long it is until it has been sought to the end.
  function length(v, known) {
    if (isFinite(v.duration) && v.duration) return Promise.resolve(v.duration);
    if (known) return Promise.resolve(known);
    return new Promise(function (ok) {
      v.ondurationchange = function () { if (isFinite(v.duration)) { v.ondurationchange = null; ok(v.duration); } };
      v.currentTime = 1e9;
    });
  }
  function seek(v, t) {
    return new Promise(function (ok) {
      var done = function () { clearTimeout(timer); v.removeEventListener('seeked', done); ok(); };
      var timer = setTimeout(done, 1500);
      v.addEventListener('seeked', done);
      v.currentTime = t;
    });
  }

  // ── drawing an item: the same code makes the preview and what is sent ──
  var turned = function (it) { return it.rot % 2 ? { w: it.sh, h: it.sw } : { w: it.sw, h: it.sh }; };
  function paint(ctx, it, outW, outH, whole, skip) {
    var t = turned(it), c = whole ? { x: 0, y: 0, w: 1, h: 1 } : it.crop;
    var W = outW / c.w, H = outH / c.h;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, outW, outH);
    ctx.translate(-c.x * W, -c.y * H);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(it.rot * Math.PI / 2);
    if (it.mirror) ctx.scale(-1, 1);
    var w = it.sw * W / t.w, h = it.sh * H / t.h;
    ctx.drawImage(it.src, -w / 2, -h / 2, w, h);
    ctx.restore();
    var f = FILTERS[it.filter];
    if (f[1]) {
      ctx.globalCompositeOperation = f[1];
      ctx.fillStyle = f[2];
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
    var base = Math.min(W, H);
    it.marks.forEach(function (m) {
      if (m === skip) return;
      if (m.line) {
        ctx.strokeStyle = m.colour; ctx.lineWidth = m.size * base; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath();
        m.line.forEach(function (p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0] * W, p[1] * H); });
        if (m.line.length === 1) ctx.lineTo(m.line[0][0] * W + 0.1, m.line[0][1] * H);
        ctx.stroke();
        return;
      }
      if (m.img) {
        var sw = m.size * base, sh = sw * m.ratio;
        ctx.save();
        ctx.translate(m.x * W, m.y * H);
        ctx.rotate(m.angle || 0);
        ctx.drawImage(m.img, -sw / 2, -sh / 2, sw, sh);
        ctx.restore();
        m.halfW = sw / 2 / W; m.halfH = sh / 2 / H;
        return;
      }
      if (m.shape) {
        var sh_ = shapeNamed(m.shape), wd = m.size * base, ht = wd * m.ratio;
        ctx.save();
        ctx.translate(m.x * W, m.y * H);
        ctx.rotate(m.angle || 0);
        ctx.scale(wd / 100, wd / 100);
        ctx.translate(-50, -sh_[3] / 2);
        var path = new Path2D(sh_[2]);
        ctx.lineWidth = (m.weight || TIPS[1]) * base * 100 / wd; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.fillStyle = ctx.strokeStyle = m.colour;
        if (m.fill && !sh_[5]) ctx.fill(path);
        ctx.stroke(path);
        ctx.restore();
        m.halfW = wd / 2 / W; m.halfH = Math.max(ht / 2, 14) / H;
        return;
      }
      var px = m.size * base;
      ctx.font = m.sticker ? px + 'px ' + EMOJI : '800 ' + px + 'px system-ui,"Segoe UI",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = px / 7; ctx.lineJoin = 'round';
      ctx.strokeStyle = m.colour === '#111111' ? 'rgba(255,255,255,.75)' : 'rgba(0,0,0,.6)';
      ctx.save();
      ctx.translate(m.x * W, m.y * H);
      ctx.rotate(m.angle || 0);
      if (!m.sticker) ctx.strokeText(m.text, 0, 0);
      ctx.fillStyle = m.colour;
      ctx.fillText(m.text, 0, 0);
      ctx.restore();
      m.halfW = ctx.measureText(m.text).width / 2 / W; m.halfH = px * 0.65 / H;
    });
    ctx.restore();
  }
  function sizeFor(it, longest) {
    var t = turned(it), w = t.w * it.crop.w, h = t.h * it.crop.h, k = Math.min(1, longest / Math.max(w, h));
    // Video encoders want even sides.
    return { w: Math.max(2, Math.round(w * k / 2) * 2), h: Math.max(2, Math.round(h * k / 2) * 2) };
  }

  var stamp = function () {
    var at = new Date(), two = function (n) { return ('0' + n).slice(-2); };
    return at.getFullYear() + '-' + two(at.getMonth() + 1) + '-' + two(at.getDate()) + ' ' + two(at.getHours()) + '.' + two(at.getMinutes()) + '.' + two(at.getSeconds());
  };
  var named = function (it, type) {
    var end = /mp4/.test(type) ? 'mp4' : /webm/.test(type) ? 'webm' : /quicktime/.test(type) ? 'mov' : /png/.test(type) ? 'png' : /webp/.test(type) ? 'webp' : 'jpg';
    var kind = !it.video ? 'Photo' : it.gif ? 'GIF' : it.note ? 'Video note' : 'Video';
    return kind + ' ' + stamp() + '.' + end;
  };

  // The file to send for an item, with everything done to it.
  function build(it, progress) {
    return load(it).then(function () {
      if (!it.video) {
        if (!edited(it) && it.file.size <= (it.hd ? LIMIT : 2 * 1048576)) return new File([it.file], named(it, it.file.type), { type: it.file.type || 'image/jpeg' });
        var s = sizeFor(it, it.hd ? 2560 : 1600), canvas = el('canvas');
        canvas.width = s.w; canvas.height = s.h;
        paint(canvas.getContext('2d'), it, s.w, s.h);
        return new Promise(function (ok, no) {
          canvas.toBlob(function (blob) { if (blob) ok(new File([blob], named(it, 'image/jpeg'), { type: 'image/jpeg' })); else no(new Error('That photo could not be prepared.')); }, 'image/jpeg', it.hd ? 0.92 : 0.84);
        });
      }
      if (!edited(it) && it.file.size <= LIMIT) return new File([it.file], named(it, it.file.type), { type: it.file.type || 'video/mp4' });
      return record(it, progress);
    });
  }

  // An edited video is played through once and recorded again, so this takes as long as the clip.
  function record(it, progress) {
    var type = videoType();
    if (!type || !HTMLCanvasElement.prototype.captureStream) return Promise.reject(new Error('This browser cannot edit videos. Undo the changes to send it as it is.'));
    var v = it.src, s = sizeFor(it, it.gif ? 480 : it.hd ? 1280 : 854), canvas = el('canvas');
    canvas.width = s.w; canvas.height = s.h;
    var ctx = canvas.getContext('2d'), end = it.gif ? Math.min(it.to, it.from + GIF_LONGEST) : it.to;
    var seconds = end - it.from;
    // Aim under the limit whatever the length.
    var rate = Math.min(it.hd ? 3500000 : 1500000, Math.floor(LIMIT * 8 * 0.85 / Math.max(1, seconds)));
    var silent = it.muted || it.gif, sound = null;
    return seek(v, it.from).then(function () {
      paint(ctx, it, s.w, s.h);
      var stream = canvas.captureStream(30);
      if (!silent) {
        try {
          if (!it.ears) {
            var Sound = window.AudioContext || window.webkitAudioContext;
            it.ears = new Sound();
            it.wire = it.ears.createMediaElementSource(v);
          }
          sound = it.ears.createMediaStreamDestination();
          it.wire.disconnect();
          it.wire.connect(sound);
          it.ears.resume();
          sound.stream.getAudioTracks().forEach(function (t) { stream.addTrack(t); });
        } catch (e) { sound = null; }
      }
      var rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: rate, audioBitsPerSecond: 96000 }), parts = [];
      rec.ondataavailable = function (e) { if (e.data.size) parts.push(e.data); };
      return new Promise(function (ok, no) {
        rec.onstop = function () {
          v.pause(); v.muted = true;
          stream.getTracks().forEach(function (t) { t.stop(); });
          var blob = new Blob(parts, { type: type.split(';')[0] });
          if (!blob.size) return no(new Error('That video could not be prepared.'));
          ok(new File([blob], named(it, blob.type), { type: blob.type }));
        };
        rec.onerror = function () { no(new Error('That video could not be prepared.')); };
        // With no way to carry the sound apart, the video must stay muted or it plays out loud.
        v.muted = !sound;
        v.play().then(function () {
          rec.start(250);
          var tick = function () {
            if (rec.state === 'inactive') return;
            paint(ctx, it, s.w, s.h);
            if (progress) progress(Math.min(1, (v.currentTime - it.from) / seconds));
            if (v.currentTime >= end - 0.03 || v.ended) return rec.stop();
            setTimeout(tick, 33);
          };
          tick();
        }).catch(function () { no(new Error('That video could not be played.')); });
      });
    });
  }

  // ── the screen: the camera, then the editor ──
  var open = null;

  function start(convId, begin, files) {
    if (open) return;
    var box = el('dialog', 'cm'), items = [], at = 0;
    var cam = el('div'), ed = el('div');
    cam.style.cssText = ed.style.cssText = 'display:contents';
    box.append(cam, ed);
    var picker = el('input');
    picker.type = 'file'; picker.accept = 'image/*,video/*'; picker.multiple = true; picker.hidden = true;
    box.append(picker);
    picker.addEventListener('change', function () { add(Array.from(picker.files)); picker.value = ''; });

    var stream = null, facing = 'environment', mode = 'PHOTO', asked = 0, look = 0, zoom = 1, torch = false;
    var recorder = null, holdTimer = null, clockTimer = null, frame = 0, playing = false, tool = '', toolColour = '#ffffff', toolTip = TIPS[1], toolMark = null, busy = false;

    var shutStream = function () { asked++; if (recorder) stopRecording(false); if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; };
    var close = function () {
      shutStream();
      cancelAnimationFrame(frame);
      items.forEach(function (it) { if (it.video && it.src) it.src.pause(); if (it.ears) it.ears.close(); URL.revokeObjectURL(it.url); });
      box.close(); box.remove();
      open = null;
    };
    var leave = function () {
      if (busy) return;
      if (!items.length || confirm('Discard what you have not sent?')) close();
    };
    box.addEventListener('cancel', function (e) { e.preventDefault(); leave(); });

    function add(list, more) {
      var fresh = list.filter(function (f) { return /^(image|video)\//.test(f.type) || /\.(jpe?g|png|webp|mp4|mov|webm)$/i.test(f.name); }).slice(0, 10 - items.length);
      if (!fresh.length) return;
      var made = fresh.map(function (f) { return item(f, more); });
      Promise.all(made.map(function (it) { return load(it).then(function () { return it; }, function () { return null; }); })).then(function (all) {
        if (!open) return;
        all = all.filter(Boolean);
        if (!all.length) return alert('That file could not be opened.');
        at = items.length;
        items = items.concat(all);
        edit();
      });
    }

    // ── camera ──
    function camera() {
      cancelAnimationFrame(frame);
      items.forEach(function (it) { if (it.video && it.src) it.src.pause(); });
      ed.textContent = ''; cam.textContent = '';
      var page = el('div', 'cm-page'), screen = el('div', 'cm-screen'), lens = el('div', 'cm-lens');
      var video = el('video'), said = el('p', 'cm-say', 'Opening the camera…');
      video.muted = true; video.autoplay = true; video.playsInline = true; video.hidden = true;
      // A wide webcam picture is shown whole; a phone's tall one fills the screen.
      video.addEventListener('loadedmetadata', function () { video.classList.toggle('wide', video.videoWidth > video.videoHeight); });
      lens.append(video);
      var clock = el('span', 'cm-clock', '00:00');
      var hardZoom = false;
      // Asked each time: some phones only report the lamp a moment after the camera opens.
      var lamp = function () {
        var t = stream && stream.getVideoTracks()[0];
        return !!(t && t.getCapabilities && t.getCapabilities().torch);
      };
      // Tried even where no lamp is reported; a camera without one ignores it.
      var light = function (on) { if (stream) stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: on }] }).catch(function () {}); };
      var flash = button('cm-round', 'noflash', 'Flash', function () {
        torch = !torch;
        flash.innerHTML = svg(torch ? 'flash' : 'noflash');
        flash.setAttribute('aria-pressed', String(torch));
        light(torch);
        // The front camera has no lamp; its screen flashes as the photo is taken.
        if (torch && stream && !lamp() && !video.classList.contains('front')) {
          said.textContent = 'This browser cannot turn on the flashlight'; said.hidden = false;
          setTimeout(function () { if (stream) said.hidden = true; }, 2200);
        }
      });
      var top = el('div', 'cm-top');
      top.append(button('cm-round', 'close', 'Close the camera', leave), el('span', 'cm-sp'), clock, el('span', 'cm-sp'), flash);
      var up = el('div', 'cm-over up');
      up.append(top);

      var shots = el('div', 'cm-shots');
      items.forEach(function (it, i) {
        var b = button('', '', 'Edit item ' + (i + 1), function () { at = i; edit(); }), img = el('img');
        img.src = it.thumb; img.alt = '';
        b.append(img);
        shots.append(b);
      });
      shots.hidden = !items.length;
      var pick = function () { picker.click(); };
      var handle = button('cm-handle', '', 'Choose from this device', pick);
      var drawn = null;
      handle.addEventListener('pointerdown', function (e) { drawn = e.clientY; });
      handle.addEventListener('pointerup', function (e) { if (drawn !== null && drawn - e.clientY > 30) pick(); drawn = null; });

      var go = button('cm-go', '', 'Take a photo');
      go.disabled = true;
      var library = button('cm-round cm-big', 'gallery', 'Choose from this device', pick);
      var looks = button('cm-round', 'filters', 'Filters', function () {
        look = (look + 1) % FILTERS.length;
        tint(video);
        said.textContent = FILTERS[look][0]; said.hidden = false;
        clearTimeout(looks.timer);
        looks.timer = setTimeout(function () { if (stream) said.hidden = true; }, 900);
      });
      var near = word('cm-round cm-zoom', '1×', function () {
        zoom = zoom === 1 ? 2 : 1;
        near.textContent = zoom + '×';
        if (hardZoom) stream.getVideoTracks()[0].applyConstraints({ advanced: [{ zoom: zoom }] }).catch(function () {});
        aim();
      });
      var flip = button('cm-round cm-big', 'flip', 'Switch camera', function () { facing = facing === 'environment' ? 'user' : 'environment'; begin(); });
      var bar = el('div', 'cm-bar');
      [library, looks, go, near, flip].forEach(function (n) { var cell = el('div'); cell.append(n); bar.append(cell); });
      var down = el('div', 'cm-over down');
      down.append(handle, shots, bar);
      screen.append(lens, said, up, down);

      var modes = el('div', 'cm-motion'), track = el('div', 'cm-track');
      modes.setAttribute('role', 'tablist');
      (canRecord ? ['VIDEO', 'PHOTO', 'VIDEO NOTE'] : ['PHOTO']).forEach(function (m) {
        var b = word('', m, function () { if (!recorder) { mode = m; dress(); } });
        b.setAttribute('role', 'tab');
        track.append(b);
      });
      modes.append(track);
      function dress() {
        track.querySelectorAll('button').forEach(function (b) {
          b.setAttribute('aria-selected', String(b.textContent === mode));
        });
        go.classList.toggle('video', mode !== 'PHOTO');
        go.setAttribute('aria-label', mode === 'PHOTO' ? 'Take a photo, or hold for video' : 'Start recording');
        clock.style.visibility = mode === 'PHOTO' && !recorder ? 'hidden' : 'visible';
        screen.classList.toggle('note', mode === 'VIDEO NOTE');
        library.style.visibility = mode === 'VIDEO NOTE' ? 'hidden' : 'visible';
        handle.style.visibility = mode === 'VIDEO NOTE' || recorder ? 'hidden' : 'visible';
      }
      function tint(v) {
        v.style.filter = ['', 'grayscale(1)', 'sepia(.35) saturate(1.3)', 'hue-rotate(12deg) saturate(1.1) brightness(1.02)', 'brightness(1.15)', 'brightness(.8) contrast(1.15)', 'contrast(.85) brightness(1.1)'][look];
      }
      // Mirrors the front camera, and zooms the picture where the camera cannot.
      function aim() {
        var k = hardZoom ? 1 : zoom;
        video.style.transform = 'scale(' + (video.classList.contains('front') ? -k : k) + ',' + k + ')';
      }
      // The part of the camera's picture that is kept.
      function seen(square) {
        var w = video.videoWidth, h = video.videoHeight, k = hardZoom ? 1 : zoom;
        var cw = w / k, ch = h / k;
        if (square) cw = ch = Math.min(cw, ch);
        return { x: (w - cw) / 2, y: (h - ch) / 2, w: Math.round(cw / 2) * 2, h: Math.round(ch / 2) * 2 };
      }
      page.append(screen, modes);
      cam.append(page);
      dress();
      tint(video);

      function begin() {
        shutStream();
        var mine = asked;
        go.disabled = true;
        var want = { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } };
        // The microphone is asked for here, so a held button can start recording at once.
        navigator.mediaDevices.getUserMedia({ video: want, audio: canRecord }).catch(function () { return navigator.mediaDevices.getUserMedia({ video: want }); }).then(function (s) {
          // Closed or flipped while the browser was still asking.
          if (mine !== asked) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
          stream = s;
          video.srcObject = s;
          video.play().catch(function () {});
          var first = s.getVideoTracks()[0], settings = first.getSettings(), can = first.getCapabilities ? first.getCapabilities() : {};
          video.classList.toggle('front', settings.facingMode !== 'environment');
          video.hidden = false; said.hidden = true; go.disabled = false;
          if (torch) light(true);
          hardZoom = !!(can.zoom && can.zoom.max >= 2);
          zoom = 1; near.textContent = '1×';
          aim();
        }).catch(function (err) {
          if (mine !== asked) return;
          video.hidden = true; said.hidden = false;
          said.textContent = err && err.name === 'NotAllowedError' ? 'Allow the camera for this site, then open it again. You can still choose a photo or video below.' : 'No camera could be opened. You can still choose a photo or video below.';
        });
      }

      function grab() {
        var r = seen(false), canvas = el('canvas');
        canvas.width = r.w; canvas.height = r.h;
        canvas.getContext('2d').drawImage(video, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
        var mirror = video.classList.contains('front');
        canvas.toBlob(function (blob) {
          if (!blob) return;
          shutStream();
          add([new File([blob], 'photo.jpg', { type: 'image/jpeg' })], { filter: look, mirror: mirror });
        }, 'image/jpeg', 0.92);
      }
      function snap() {
        if (!video.videoWidth) return;
        if (!torch) return grab();
        // With no lamp on this camera, the screen lights the face instead.
        light(true);
        var white = lamp() ? null : el('div', 'cm-white');
        if (white) page.append(white);
        setTimeout(function () { grab(); if (white) white.remove(); }, 250);
      }

      function startRecording() {
        var type = videoType();
        if (recorder || !type || !video.videoWidth) return;
        var note = mode === 'VIDEO NOTE', mirror = video.classList.contains('front'), use = stream, draw = 0;
        // A video note is the middle square; a zoom the camera cannot do is cut the same way.
        if (note || (!hardZoom && zoom > 1)) {
          var r = seen(note), canvas = el('canvas');
          canvas.width = note ? 480 : r.w; canvas.height = note ? 480 : r.h;
          var ctx = canvas.getContext('2d');
          var step = function () { ctx.drawImage(video, r.x, r.y, r.w, r.h, 0, 0, canvas.width, canvas.height); draw = setTimeout(step, 33); };
          step();
          use = canvas.captureStream(30);
          stream.getAudioTracks().forEach(function (t) { use.addTrack(t); });
        }
        var parts = [], began = Date.now(), keep = true, most = note ? NOTE_LONGEST : LONGEST;
        var rec = new MediaRecorder(use, { mimeType: type, videoBitsPerSecond: note ? 900000 : 1500000, audioBitsPerSecond: 96000 });
        rec.ondataavailable = function (e) { if (e.data.size) parts.push(e.data); };
        rec.onstop = function () {
          clearInterval(clockTimer); clearTimeout(draw);
          var secs = (Date.now() - began) / 1000;
          recorder = null;
          go.classList.remove('on'); clock.classList.remove('on'); clock.textContent = '00:00';
          modes.style.visibility = shots.style.visibility = 'visible';
          dress();
          if (!keep || secs < 0.4 || !parts.length) return;
          var blob = new Blob(parts, { type: type.split(';')[0] });
          shutStream();
          add([new File([blob], 'video.' + (/mp4/.test(blob.type) ? 'mp4' : 'webm'), { type: blob.type })], { filter: look, mirror: mirror && !note, dur: secs, note: note });
        };
        recorder = { stop: function (k) { keep = k; if (rec.state !== 'inactive') rec.stop(); } };
        if (torch) light(true);
        rec.start(250);
        go.classList.add('on'); clock.classList.add('on'); clock.style.visibility = 'visible';
        modes.style.visibility = shots.style.visibility = 'hidden';
        handle.style.visibility = 'hidden';
        go.setAttribute('aria-label', 'Stop recording');
        clockTimer = setInterval(function () {
          var t = Math.floor((Date.now() - began) / 1000);
          clock.textContent = ('0' + Math.floor(t / 60)).slice(-2) + ':' + ('0' + t % 60).slice(-2);
          if (t >= most) stopRecording(true);
        }, 200);
      }

      // Tap for a photo; hold for video. In the video modes a tap starts and another stops.
      var held = false, pressed = false;
      var press = function () {
        if (go.disabled || pressed) return;
        pressed = true; held = false;
        if (recorder) return;
        if (canRecord) holdTimer = setTimeout(function () { held = true; startRecording(); }, 350);
      };
      var release = function () {
        if (!pressed) return;
        pressed = false;
        clearTimeout(holdTimer);
        if (held) return stopRecording(true);
        if (recorder) return stopRecording(true);
        if (mode === 'PHOTO') snap(); else startRecording();
      };
      go.addEventListener('pointerdown', function (e) { go.setPointerCapture(e.pointerId); press(); });
      go.addEventListener('pointerup', release);
      go.addEventListener('pointercancel', function () { pressed = false; clearTimeout(holdTimer); if (held) stopRecording(true); });
      go.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      go.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); press(); } });
      go.addEventListener('keyup', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); release(); } });

      if (canShoot) begin();
      else said.textContent = 'This browser cannot open a camera. You can still choose a photo or video below.';
    }
    function stopRecording(keep) { if (recorder) recorder.stop(keep); }

    // ── editor ──
    function edit() {
      shutStream();
      cancelAnimationFrame(frame);
      items.forEach(function (it) { if (it.video && it.src) it.src.pause(); });
      cam.textContent = ''; ed.textContent = '';
      playing = false; tool = ''; toolMark = null;
      if (window.requestIdleCallback) requestIdleCallback(emojiSet, { timeout: 3000 });
      var it = items[at];
      var page = el('div', 'cm-page'), media = el('div', 'cm-media'), up = el('div', 'cm-over up'), down = el('div', 'cm-over down');
      var stage = el('div', 'cm-stage'), holder = el('div', 'cm-holder'), canvas = el('canvas'), ctx = canvas.getContext('2d');
      holder.append(canvas);
      stage.append(holder);
      var tray = el('div');
      var tools = {};

      var top = el('div', 'cm-top');
      top.append(button('cm-round', 'close', 'Discard', leave), el('span', 'cm-sp'));
      top.append(button('cm-round', 'save', 'Save to this device', function () {
        working('Preparing…', function (say) {
          return build(it, say).then(function (file) {
            var a = el('a'), url = URL.createObjectURL(file);
            a.href = url; a.download = file.name;
            a.click();
            setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
          });
        });
      }));
      var hd = button('cm-round', 'hd', 'Send in high quality', function () { it.hd = !it.hd; hd.setAttribute('aria-pressed', String(it.hd)); info(); });
      hd.setAttribute('aria-pressed', String(it.hd));
      top.append(hd);
      [['crop', 'Crop and rotate'], ['sticker', 'Stickers'], ['text', 'Add text'], ['draw', 'Draw']].forEach(function (t) {
        tools[t[0]] = button('cm-round', t[0] === 'text' ? '' : t[0], t[1], function () { use(tool === t[0] ? '' : t[0]); });
        if (t[0] === 'text') tools.text.textContent = 'Aa';
        top.append(tools[t[0]]);
      });
      up.append(top);

      var label = null, grips = null;
      function info() {
        if (!label) return;
        var secs = Math.max(0, (it.gif ? Math.min(it.to, it.from + GIF_LONGEST) : it.to) - it.from);
        var bytes = edited(it) ? Math.min(it.hd ? 3500000 : 1500000, LIMIT * 8 * 0.85 / Math.max(1, secs)) / 8 * secs : it.file.size;
        label.textContent = Math.floor(secs / 60) + ':' + ('0' + Math.round(secs % 60)).slice(-2) + ' · ' + (bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB');
      }
      if (it.video) {
        var trim = el('div', 'cm-trim'), frames = el('div', 'cm-frames'), sel = el('div', 'cm-sel');
        var a = button('cm-grip a', '', 'Trim the start'), b = button('cm-grip b', '', 'Trim the end');
        a.innerHTML = '<svg viewBox="0 0 14 24"><path d="M9 5l-4 7 4 7"/></svg>';
        b.innerHTML = '<svg viewBox="0 0 14 24"><path d="M5 5l4 7-4 7"/></svg>';
        sel.append(a, b);
        trim.append(frames, sel);
        grips = function () { sel.style.left = it.from / it.dur * 100 + '%'; sel.style.right = (1 - it.to / it.dur) * 100 + '%'; info(); };
        var move = function (start_, value) {
          var min = Math.min(1, it.dur);
          if (start_) it.from = Math.max(0, Math.min(value, it.to - min));
          else it.to = Math.min(it.dur, Math.max(value, it.from + min));
          pause();
          it.src.currentTime = start_ ? it.from : it.to;
          grips();
        };
        [a, b].forEach(function (g, i) {
          g.addEventListener('pointerdown', function (e) { e.preventDefault(); g.setPointerCapture(e.pointerId); });
          g.addEventListener('pointermove', function (e) {
            if (!g.hasPointerCapture(e.pointerId)) return;
            var r = trim.getBoundingClientRect();
            move(!i, (e.clientX - r.left) / r.width * it.dur);
          });
          g.addEventListener('keydown', function (e) {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            e.preventDefault();
            move(!i, (i ? it.to : it.from) + (e.key === 'ArrowLeft' ? -0.2 : 0.2));
          });
        });
        strip(it, frames);
        var vbar = el('div', 'cm-vbar');
        var mute = button('cm-round cm-mute', it.muted ? 'mute' : 'sound', 'Mute the video', function () {
          it.muted = !it.muted;
          mute.innerHTML = svg(it.muted ? 'mute' : 'sound');
          mute.setAttribute('aria-pressed', String(it.muted));
          it.src.muted = it.muted || it.gif;
          info();
        });
        mute.setAttribute('aria-pressed', String(it.muted));
        label = el('span', 'cm-info');
        var kind = el('div', 'cm-kind');
        var asVideo = button('', 'video', 'Video', function () { as(false); }), asGif = word('', 'GIF', function () { as(true); });
        var as = function (gif) {
          it.gif = gif;
          if (gif) { it.note = false; if (it.to - it.from > GIF_LONGEST) it.to = it.from + GIF_LONGEST; }
          asVideo.setAttribute('aria-pressed', String(!gif)); asGif.setAttribute('aria-pressed', String(gif));
          mute.disabled = gif;
          it.src.muted = it.muted || gif;
          grips();
        };
        kind.append(asVideo, asGif);
        vbar.append(mute, label, kind);
        up.append(trim, vbar);
        as(it.gif);
      }

      // ── playing a video ──
      var play = button('cm-play', 'play', 'Play', function () { if (playing) pause(); else resume(); });
      function pause() { playing = false; if (it.video) it.src.pause(); play.style.opacity = '1'; }
      function resume() {
        var v = it.src;
        if (v.currentTime < it.from || v.currentTime >= it.to - 0.05) v.currentTime = it.from;
        v.muted = it.muted || it.gif;
        playing = true; play.style.opacity = '0';
        v.play().catch(pause);
      }
      if (it.video) holder.append(play);

      // ── fitting and repainting the canvas ──
      var cropping = null, typing = null, placing = null;
      function fit() {
        var t = turned(it), c = tool === 'crop' ? { w: 1, h: 1 } : it.crop;
        var ratio = (t.w * c.w) / (t.h * c.h), pad = tool === 'crop' ? 36 : 0;
        var W = stage.clientWidth - pad, H = stage.clientHeight - pad;
        if (!W || !H) return;
        var w = Math.min(W, H * ratio), h = w / ratio;
        holder.style.width = w + 'px'; holder.style.height = h + 'px';
        var k = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
        draw();
        if (cropping) cropping();
        if (placing) placing();
      }
      // Words being typed are shown by the typing line itself, not painted underneath it too.
      function draw() { paint(ctx, it, canvas.width, canvas.height, tool === 'crop', typing); }
      (function loop() {
        if (!open || items[at] !== it || !ed.contains(canvas)) return;
        if (it.video) {
          if (playing && (it.src.currentTime >= it.to - 0.03 || it.src.ended)) { it.src.currentTime = it.from; it.src.play().catch(function () {}); }
          if (!busy) draw();
        }
        frame = requestAnimationFrame(loop);
      })();

      // ── the tools ──
      function use(next, mark) {
        it.marks = it.marks.filter(function (m) { return m.line || m.sticker || m.text.trim(); });
        tool = next; toolMark = mark || null; cropping = null; typing = null; placing = null;
        holder.querySelectorAll('.cm-crop,.cm-words,.cm-mark').forEach(function (n) { n.remove(); });
        // Opening Aa starts a new line on the picture, high enough to stay above a keyboard.
        if (tool === 'text' && !toolMark) {
          toolMark = { text: '', x: it.crop.x + it.crop.w / 2, y: it.crop.y + it.crop.h * 0.4, size: 0.09, want: 0.09, colour: toolColour };
          it.marks.push(toolMark);
        }
        if (toolMark && !toolMark.sticker) toolColour = toolMark.colour;
        for (var k in tools) tools[k].setAttribute('aria-pressed', String(k === tool));
        media.className = 'cm-media' + (tool ? ' tool tool-' + tool : '');
        play.hidden = !!tool;
        holder.style.cursor = tool === 'draw' ? 'crosshair' : '';
        fill();
        fit();
        if (tool === 'crop') cropBox();
      }
      var done = function () { return button('cm-round cm-done', 'check', 'Done', function () { use(''); }); };
      function dots(pick) {
        var made = COLOURS.map(function (c) {
          var d = button('cm-dot', '', 'Colour', function () {
            toolColour = c;
            made.forEach(function (m) { m.setAttribute('aria-pressed', String(m === d)); });
            if (pick) pick(c);
          });
          d.style.background = c;
          d.setAttribute('aria-pressed', String(c === toolColour));
          return d;
        });
        return made;
      }
      tray.addEventListener('pointerdown', function (e) { if (typing) e.preventDefault(); });
      var fontOf = function (px) { return '800 ' + px + 'px system-ui,"Segoe UI",sans-serif'; };
      var ruler = el('canvas').getContext('2d');
      // How wide a mark's words are, for each pixel of their height.
      var widthOf = function (m) { ruler.font = m.sticker ? '100px ' + EMOJI : fontOf(100); return ruler.measureText(m.text).width / 100; };
      // The smaller side of the whole picture on screen, which sizes are measured against.
      var baseOf = function () { return Math.min(holder.clientWidth / it.crop.w, holder.clientHeight / it.crop.h); };
      var sized = function (m, size, angle) {
        m.size = m.want = Math.max(0.03, Math.min(m.img || m.shape ? 1.6 : 0.8, size));
        // Nearly level snaps to level.
        m.angle = Math.abs(angle) < 0.07 ? 0 : angle;
        if (placing) placing();
        draw();
      };

      // The chosen words or sticker: a frame with a corner to size and turn it, and,
      // for words, a line to type straight onto the picture, looking as it will be sent.
      function hold(m) {
        var frame_ = el('div', 'cm-mark'), knob = el('i'), field = null;
        knob.innerHTML = svg('turn');
        knob.setAttribute('aria-hidden', 'true');
        frame_.append(knob);
        if (!m.sticker) {
          field = el('input', 'cm-words');
          field.type = 'text'; field.maxLength = 80; field.value = m.text;
          field.autocomplete = 'off'; field.enterKeyHint = 'done';
          field.setAttribute('aria-label', 'Text on the picture');
          typing = m;
        }
        placing = function () {
          var c = it.crop, base = baseOf();
          if (!base) return;
          var boxed = m.img || m.shape, px = m.size * base, wide = boxed ? 1 : widthOf(m);
          var boxW = boxed ? px + 8 : wide * px + px * 0.6, boxH = boxed ? px * m.ratio + 8 : px * 1.3;
          var spot = { left: (m.x - c.x) / c.w * 100 + '%', top: (m.y - c.y) / c.h * 100 + '%', transform: 'translate(-50%,-50%) rotate(' + (m.angle || 0) + 'rad)', width: boxW + 'px', height: boxH + 'px' };
          Object.assign(frame_.style, spot);
          if (field) {
            Object.assign(field.style, spot);
            field.style.font = fontOf(px);
            field.style.color = m.colour;
            field.style.webkitTextStroke = px / 7 + 'px ' + (m.colour === '#111111' ? 'rgba(255,255,255,.75)' : 'rgba(0,0,0,.6)');
          }
          m.halfW = (boxed ? px : wide * px) / 2 / (holder.clientWidth / c.w); m.halfH = (boxed ? Math.max(px * m.ratio / 2, 14) : px * 0.65) / (holder.clientHeight / c.h);
        };

        var turning = null;
        knob.addEventListener('pointerdown', function (e) {
          e.preventDefault(); e.stopPropagation();
          knob.setPointerCapture(e.pointerId);
          var r = frame_.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          turning = { cx: cx, cy: cy, far: Math.hypot(e.clientX - cx, e.clientY - cy) || 1, at: Math.atan2(e.clientY - cy, e.clientX - cx), size: m.size, angle: m.angle || 0 };
        });
        knob.addEventListener('pointermove', function (e) {
          if (!turning) return;
          var x = e.clientX - turning.cx, y = e.clientY - turning.cy;
          sized(m, turning.size * Math.hypot(x, y) / turning.far, turning.angle + Math.atan2(y, x) - turning.at);
        });
        var free = function () { turning = null; };
        knob.addEventListener('pointerup', free);
        knob.addEventListener('pointercancel', free);

        if (field) {
          // Long lines shrink as they are typed, to stay on the picture.
          field.addEventListener('input', function () {
            m.text = field.value;
            var wide = widthOf(m), base = baseOf();
            m.size = wide && base ? Math.min(m.want || m.size, holder.clientWidth * 0.94 / wide / base) : m.want || m.size;
            placing(); info();
          });
          field.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); use(''); } });
          // It can be dragged while it is being typed.
          var held = null;
          field.addEventListener('pointerdown', function (e) { held = { x: e.clientX, y: e.clientY, mx: m.x, my: m.y }; field.setPointerCapture(e.pointerId); });
          field.addEventListener('pointermove', function (e) {
            if (!held || pinch) return;
            var dx = e.clientX - held.x, dy = e.clientY - held.y;
            if (Math.abs(dx) + Math.abs(dy) < 6) return;
            m.x = held.mx + dx / holder.clientWidth * it.crop.w;
            m.y = held.my + dy / holder.clientHeight * it.crop.h;
            placing();
          });
          var drop = function () { held = null; };
          field.addEventListener('pointerup', drop);
          field.addEventListener('pointercancel', drop);
          holder.append(frame_, field);
          placing();
          field.focus();
        } else {
          holder.append(frame_);
          placing();
        }
      }
      // Words lettered like the site's own stickers, with the same sticker maker the brand kit has.
      var makerHere = typeof skSvg === 'function' && typeof SK_PRESETS === 'object';
      var lettering = function (words, preset) {
        var lines = [], line = '';
        words.trim().split(/\s+/).forEach(function (w) {
          if (line && (line + ' ' + w).length > 12) { lines.push(line); line = w; } else line = line ? line + ' ' + w : w;
        });
        lines.push(line);
        return Object.assign({}, SK, SK_PRESETS[preset], { text: lines.slice(0, 3).join('\n'), seed: 7, bg: 'grid', anim: 'none', lanim: 'none', wobble: 'off', lw: 100, preset: preset });
      };
      var placeSticker = function (svgText) {
        var url = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml' }));
        return placePicture(url, 0.75).then(function () { URL.revokeObjectURL(url); });
      };
      var placePicture = function (url, size) {
        var drawn = new Image();
        drawn.src = url;
        // The lettering font inside the picture needs a moment after it loads.
        return drawn.decode().catch(function () {}).then(function () { return new Promise(function (ok) { setTimeout(ok, 150); }); }).then(function () {
          var c = el('canvas'), img = new Image();
          c.width = 1000; c.height = Math.max(1, Math.round(1000 * drawn.height / drawn.width));
          c.getContext('2d').drawImage(drawn, 0, 0, c.width, c.height);
          img.src = c.toDataURL('image/png');
          return img.decode().then(function () {
            var m = { sticker: true, text: '', img: img, ratio: c.height / c.width, x: it.crop.x + it.crop.w / 2, y: it.crop.y + it.crop.h / 2, size: size, angle: 0 };
            it.marks.push(m);
            if (items[at] === it && ed.contains(canvas)) { use('text', m); info(); }
          });
        });
      };
      var stickerWords = '';
      function stickerPanel() {
        var tabs = el('div', 'cm-tabs'), body = el('div', 'cm-body');
        var picked = function (b) {
          tabs.querySelectorAll('button').forEach(function (n) { n.setAttribute('aria-selected', String(n === b)); });
          if (b.offsetLeft < tabs.scrollLeft || b.offsetLeft + b.offsetWidth > tabs.scrollLeft + tabs.clientWidth) tabs.scrollLeft = b.offsetLeft - 40;
        };
        var tab = function (label, name, run) {
          var b = word('', label, run);
          b.setAttribute('aria-label', name);
          b.title = name;
          tabs.append(b);
          return b;
        };
        var logos = typeof BK_ASSET === 'object' ? Object.assign({}, BK_ASSET) : {};
        if (makerHere) logos.adminSticker = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(skSvg(lettering('Admin', 'admin'), true));
        var ours_ = Object.keys(logos).map(function (k) { return 'logo:' + k; });
        var lately = recent().filter(function (s) { return s.indexOf('logo:') !== 0 || logos[s.slice(5)]; });
        var groups = (lately.length ? [{ icon: '', name: 'Recent', list: lately }] : []).concat(ours_.length ? [{ icon: '', name: '24FPS', list: ours_ }] : [], emojiSet());
        var strip_ = null, sections = [], marks = [];
        // A group's emoji are put in as it comes near, so the panel opens at once.
        var near = function () {
          var from = strip_.scrollLeft, wide = strip_.clientWidth || 400, here = 0;
          sections.forEach(function (part, i) {
            if (part.offsetLeft <= from + 40) here = i;
            if (part.filled || part.offsetLeft > from + wide * 2 || part.offsetLeft + part.offsetWidth < from - wide) return;
            part.filled = true;
            groups[i].list.forEach(function (s) {
              var logo = s.indexOf('logo:') === 0 ? logos[s.slice(5)] : null;
              var b = el('button', 'cm-emoji', logo ? '' : s);
              b.type = 'button';
              b.dataset.s = s;
              if (logo) {
                var img = el('img');
                img.src = logo; img.alt = '24FPS ' + s.slice(5);
                b.append(img);
              }
              part.lastChild.append(b);
            });
          });
          if (marks[here]) picked(marks[here]);
        };
        // Every emoji in one sideways list, four to a column.
        var emojis = function () {
          if (strip_ && body.contains(strip_)) return;
          body.textContent = '';
          if (!strip_) {
            strip_ = el('div', 'cm-emojis');
            groups.forEach(function (g, i) {
              var part = el('section'), grid = el('div');
              var each = g.name === '24FPS' ? 96 : 48;
              if (each === 96) part.className = 'cm-logos';
              grid.style.width = Math.ceil(g.list.length / 4) * each + 'px';
              part.append(el('h3', null, g.name), grid);
              strip_.append(part);
              sections[i] = part;
            });
            strip_.addEventListener('scroll', near);
            strip_.addEventListener('click', function (e) {
              var hit = e.target.closest('.cm-emoji');
              if (!hit) return;
              var s = hit.dataset.s;
              used(s);
              if (s.indexOf('logo:') === 0) return placePicture(logos[s.slice(5)], 0.4);
              var m = { sticker: true, text: s, x: it.crop.x + it.crop.w / 2, y: it.crop.y + it.crop.h / 2, size: 0.2, colour: '#ffffff' };
              var put = function () { it.marks.push(m); use('text', m); };
              // The artwork is loaded before it is painted on the picture.
              if (document.fonts) document.fonts.load('64px "Noto Color Emoji"', m.text).then(put, put);
              else put();
            });
            // A mouse wheel moves it sideways.
            strip_.addEventListener('wheel', function (e) { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); strip_.scrollLeft += e.deltaY; } }, { passive: false });
          }
          body.append(strip_);
          near();
        };
        var mine = function () {
          body.textContent = '';
          var make = el('div', 'cm-make'), field = el('input'), row = el('div', 'cm-styles');
          field.type = 'text'; field.maxLength = 36; field.value = stickerWords;
          field.placeholder = 'Type your sticker';
          field.setAttribute('aria-label', 'Words for your sticker');
          var show = function () {
            row.textContent = '';
            Object.keys(SK_PRESETS).forEach(function (p) {
              var b = el('button');
              b.type = 'button';
              b.innerHTML = skSvg(lettering(stickerWords || 'Hello', p), false);
              b.setAttribute('aria-label', SK_PRESETS[p].n + ' style');
              b.addEventListener('click', function () { placeSticker(skSvg(lettering(stickerWords || 'Hello', p), true)); });
              row.append(b);
            });
          };
          field.addEventListener('input', function () { stickerWords = field.value; show(); });
          field.addEventListener('keydown', function (e) { if (e.key === 'Enter') field.blur(); });
          make.append(field, row);
          body.append(make);
          show();
        };
        if (makerHere) {
          var own = tab('', 'Make your own sticker', function () { picked(own); mine(); });
          own.className = 'cm-own';
          own.innerHTML = svg('sticker') + '<span>Make</span>';
        }
        var shapes = tab('', 'Shapes', function () {
          picked(shapes);
          body.textContent = '';
          var row = el('div', 'cm-shapes');
          // Every closed shape comes filled and as an outline; arrows and marks are lines only.
          var closed = SHAPES.filter(function (s) { return !s[5]; });
          closed.map(function (s) { return [s, true]; })
            .concat(closed.map(function (s) { return [s, false]; }), SHAPES.filter(function (s) { return s[5]; }).map(function (s) { return [s, false]; }))
            .forEach(function (pair) {
            var s = pair[0], filled = pair[1], name = filled ? 'Filled ' + s[1].toLowerCase() : s[1];
            var b = el('button');
            b.type = 'button';
            b.setAttribute('aria-label', name);
            b.title = name;
            b.innerHTML = '<svg viewBox="-2 ' + (s[3] / 2 - 52) + ' 104 104"><path d="' + s[2] + '"' + (filled ? ' class="solid"' : '') + '/></svg>';
            b.addEventListener('click', function () {
              var m = { sticker: true, shape: s[0], text: '', ratio: s[3] / 100, fill: filled, weight: TIPS[1], colour: toolColour, x: it.crop.x + it.crop.w / 2, y: it.crop.y + it.crop.h / 2, size: 0.4, angle: 0 };
              it.marks.push(m);
              use('text', m);
              info();
            });
            row.append(b);
          });
          body.append(row);
        });
        shapes.innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 3l5 8H2z"/><circle cx="17.500" cy="7" r="4"/><rect x="7" y="14" width="8" height="7" rx="1"/></svg>';
        groups.forEach(function (g, i) {
          marks[i] = tab(g.icon, g.name, function () { emojis(); strip_.style.scrollBehavior = 'auto'; strip_.scrollLeft = sections[i].offsetLeft; near(); picked(marks[i]); });
          if (g.name !== '24FPS') marks[i].innerHTML = lineIcon(g.name);
          if (g.name === '24FPS') { marks[i].textContent = ''; var mine_ = el('img'); mine_.src = logos.stacked || logos[ours_[0].slice(5)]; mine_.alt = ''; marks[i].append(mine_); }
        });
        var close = button('cm-round cm-done', 'check', 'Done', function () { use(''); });
        var head = el('div', 'cm-sheethead');
        head.append(tabs, close);
        tray.append(head, body);
        emojis();
      }
      function tipRow(current, pick) {
        var tips = el('div', 'cm-tray cm-tips');
        var nibs = TIPS.map(function (size, i) {
          var b = button('cm-tip', '', ['Fine', 'Medium', 'Thick', 'Very thick'][i], function () {
            pick(size);
            nibs.forEach(function (n) { n.setAttribute('aria-pressed', String(n === b)); });
          });
          var nib = el('i');
          nib.style.width = nib.style.height = [5, 9, 15, 23][i] + 'px';
          b.append(nib);
          b.setAttribute('aria-pressed', String(current === size));
          tips.append(b);
          return b;
        });
        return tips;
      }
      // Each filter is shown on the picture itself.
      function looksRow() {
        var row = el('div', 'cm-looks');
        FILTERS.forEach(function (f, i) {
          var b = button('cm-look', '', f[0], function () { it.filter = i; draw(); fill(); info(); });
          var small = el('canvas'), s = sizeFor(it, 160), was = it.filter;
          small.width = s.w; small.height = s.h;
          it.filter = i;
          paint(small.getContext('2d'), it, s.w, s.h);
          it.filter = was;
          b.append(small, el('span', '', f[0]));
          b.setAttribute('aria-pressed', String(was === i));
          row.append(b);
        });
        return row;
      }
      function fill() {
        tray.textContent = '';
        tray.className = '';
        tray.hidden = !tool;
        if (tool === 'filters') {
          var end = el('div', 'cm-tray');
          end.append(done());
          tray.append(looksRow(), end);
        } else if (tool === 'sticker') {
          wantEmojiFont();
          tray.className = 'cm-sheet';
          stickerPanel();
        } else if (tool === 'draw') {
          var pens = el('div', 'cm-tray');
          pens.append(button('cm-round', 'undo', 'Undo the last line', function () {
            for (var i = it.marks.length - 1; i >= 0; i--) if (it.marks[i].line) { it.marks.splice(i, 1); break; }
            draw(); info();
          }));
          dots().forEach(function (d) { pens.append(d); });
          pens.append(done());
          tray.append(tipRow(toolTip, function (size) { toolTip = size; }), pens);
        } else if (tool === 'text') {
          var mark = toolMark, colours = el('div', 'cm-tray cm-colours');
          colours.append(button('cm-round', 'trash', 'Remove', function () {
            it.marks = it.marks.filter(function (m) { return m !== mark; });
            use('');
            info();
          }));
          var solid = null;
          if (mark.shape && !shapeNamed(mark.shape)[5]) {
            solid = button('cm-round', '', 'Filled', function () {
              mark.fill = !mark.fill;
              solid.setAttribute('aria-pressed', String(mark.fill));
              draw(); info();
            });
            solid.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg>';
            solid.setAttribute('aria-pressed', String(!!mark.fill));
          }
          if (!mark.sticker || mark.shape) dots(function (c) { mark.colour = c; if (placing) placing(); draw(); }).forEach(function (d) { colours.append(d); });
          colours.append(done());
          if (mark.shape) {
            var thick = tipRow(mark.weight, function (size) { mark.weight = size; draw(); info(); });
            if (solid) thick.prepend(solid);
            tray.append(thick);
          }
          tray.append(colours);
          hold(mark);
        } else if (tool === 'crop') {
          var shapes = el('div', 'cm-tray');
          shapes.append(button('cm-round', 'turn', 'Rotate', turn));
          [['Whole picture', 0], ['Square', 1], ['4 by 5', 4 / 5], ['16 by 9', 16 / 9]].forEach(function (r) {
            var b = button('cm-round cm-ratio', r[1] ? '' : 'whole', r[0], function () {
              var t = turned(it), w = 1, h = 1;
              if (r[1]) { if (t.w / t.h > r[1]) w = t.h * r[1] / t.w; else h = t.w / r[1] / t.h; }
              it.crop = { x: (1 - w) / 2, y: (1 - h) / 2, w: w, h: h };
              cropping(); info();
            });
            if (r[1]) { var box_ = el('i'); box_.style.width = Math.min(28, 20 * r[1]) + 'px'; if (r[1] > 1.4) box_.style.height = 28 / r[1] + 'px'; b.append(box_); }
            shapes.append(b);
          });
          shapes.append(done());
          tray.append(shapes);
        }
      }
      // Rotating keeps the crop, the text and the drawing on the same spots of the picture.
      function turn() {
        var spin = function (p) { return [1 - p[1], p[0]]; }, c = it.crop;
        it.crop = { x: 1 - c.y - c.h, y: c.x, w: c.h, h: c.w };
        it.marks.forEach(function (m) {
          if (m.line) m.line = m.line.map(spin);
          else { var p = spin([m.x, m.y]); m.x = p[0]; m.y = p[1]; }
        });
        it.rot = (it.rot + 1) % 4;
        fit(); info();
      }
      function cropBox() {
        var frame_ = el('div', 'cm-crop');
        ['nw', 'ne', 'sw', 'se'].forEach(function (c) { var h = el('i', c); h.dataset.c = c; frame_.append(h); });
        holder.append(frame_);
        cropping = function () {
          var c = it.crop;
          frame_.style.left = c.x * 100 + '%'; frame_.style.top = c.y * 100 + '%';
          frame_.style.width = c.w * 100 + '%'; frame_.style.height = c.h * 100 + '%';
        };
        var from = null;
        frame_.addEventListener('pointerdown', function (e) {
          e.preventDefault(); e.stopPropagation();
          frame_.setPointerCapture(e.pointerId);
          from = { x: e.clientX, y: e.clientY, c: { x: it.crop.x, y: it.crop.y, w: it.crop.w, h: it.crop.h }, corner: e.target.dataset.c };
        });
        frame_.addEventListener('pointermove', function (e) {
          if (!from) return;
          var r = holder.getBoundingClientRect(), dx = (e.clientX - from.x) / r.width, dy = (e.clientY - from.y) / r.height, c = from.c;
          var x1 = c.x, y1 = c.y, x2 = c.x + c.w, y2 = c.y + c.h, k = from.corner;
          if (!k) {
            x1 = Math.max(0, Math.min(1 - c.w, c.x + dx)); y1 = Math.max(0, Math.min(1 - c.h, c.y + dy));
            x2 = x1 + c.w; y2 = y1 + c.h;
          } else {
            if (k[1] === 'w') x1 = Math.max(0, Math.min(x2 - 0.15, x1 + dx)); else x2 = Math.min(1, Math.max(x1 + 0.15, x2 + dx));
            if (k[0] === 'n') y1 = Math.max(0, Math.min(y2 - 0.15, y1 + dy)); else y2 = Math.min(1, Math.max(y1 + 0.15, y2 + dy));
          }
          it.crop = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
          cropping();
        });
        frame_.addEventListener('pointerup', function () { from = null; info(); });
        cropping();
      }

      var under = function (p) {
        var W = holder.clientWidth / it.crop.w, H = holder.clientHeight / it.crop.h, hit = null;
        it.marks.forEach(function (m) {
          if (m.line) return;
          var x = (p[0] - m.x) * W, y = (p[1] - m.y) * H, a = -(m.angle || 0);
          var u = x * Math.cos(a) - y * Math.sin(a), v = x * Math.sin(a) + y * Math.cos(a);
          if (Math.abs(u) <= Math.max(22, (m.halfW || 0.1) * W) && Math.abs(v) <= Math.max(22, (m.halfH || 0.06) * H)) hit = m;
        });
        return hit;
      };

      // Two fingers anywhere on the picture size and turn the words or sticker.
      var fingers = new Map(), pinch = null;
      var spread = function () {
        var p = Array.from(fingers.values()), x = p[1].x - p[0].x, y = p[1].y - p[0].y;
        return { far: Math.hypot(x, y) || 1, at: Math.atan2(y, x), mid: { clientX: (p[0].x + p[1].x) / 2, clientY: (p[0].y + p[1].y) / 2 } };
      };
      stage.addEventListener('pointerdown', function (e) {
        if (tool && tool !== 'text') return;
        fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (fingers.size !== 2) return;
        var now = spread(), marks = it.marks.filter(function (m) { return !m.line; });
        var m = toolMark || under(point(now.mid)) || marks[marks.length - 1];
        if (!m) return;
        e.preventDefault(); e.stopPropagation();
        drag = null;
        if (m !== toolMark) use('text', m);
        pinch = { m: m, far: now.far, at: now.at, size: m.size, angle: m.angle || 0 };
      }, true);
      stage.addEventListener('pointermove', function (e) {
        if (!fingers.has(e.pointerId)) return;
        fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (!pinch || fingers.size < 2) return;
        e.stopPropagation();
        var now = spread();
        sized(pinch.m, pinch.size * now.far / pinch.far, pinch.angle + now.at - pinch.at);
      }, true);
      var away = function (e) { fingers.delete(e.pointerId); if (fingers.size < 2) pinch = null; };
      stage.addEventListener('pointerup', away, true);
      stage.addEventListener('pointercancel', away, true);

      // Drawing with a finger, and dragging text and stickers about.
      var drag = null;
      var point = function (e) {
        var r = canvas.getBoundingClientRect(), c = it.crop;
        return [c.x + (e.clientX - r.left) / r.width * c.w, c.y + (e.clientY - r.top) / r.height * c.h];
      };
      canvas.addEventListener('pointerdown', function (e) {
        if (tool === 'crop') return;
        var p = point(e);
        if (tool === 'draw') {
          var line = { line: [p], colour: toolColour, size: toolTip };
          it.marks.push(line);
          drag = { line: line };
        } else {
          var hit = under(p);
          // A tap away from the words finishes them.
          if (!hit) { if (tool === 'text') use(''); else if (it.video && !tool) play.click(); return; }
          if (hit !== toolMark) use('text', hit);
          drag = { mark: hit, dx: hit.x - p[0], dy: hit.y - p[1] };
        }
        canvas.setPointerCapture(e.pointerId);
        draw();
      });
      canvas.addEventListener('pointermove', function (e) {
        if (!drag) return;
        var p = point(e);
        if (drag.line) drag.line.line.push(p);
        else { drag.mark.x = p[0] + drag.dx; drag.mark.y = p[1] + drag.dy; if (placing) placing(); }
        draw();
      });
      var lift = function () { if (drag) { drag = null; info(); } };
      canvas.addEventListener('pointerup', lift);
      canvas.addEventListener('pointercancel', lift);

      // ── filters, the others, the caption and Send ──
      var more = el('div', 'cm-more'), filters = word('', 'Filters', function () { use('filters'); });
      filters.insertAdjacentHTML('afterbegin', svg('filters'));
      more.insertAdjacentHTML('afterbegin', svg('up'));
      more.append(filters);
      // Swiping up on it opens the filters too.
      var from = null;
      more.addEventListener('pointerdown', function (e) { from = e.clientY; });
      more.addEventListener('pointerup', function (e) { if (from !== null && from - e.clientY > 24) use('filters'); from = null; });

      var list = el('div', 'cm-strip');
      items.forEach(function (other, i) {
        var t = button('cm-shot', '', i === at ? 'Remove this one' : 'Item ' + (i + 1), function () {
          if (i !== at) { at = i; return edit(); }
          URL.revokeObjectURL(it.url);
          items.splice(at, 1);
          at = Math.min(at, items.length - 1);
          edit();
        }), img = el('img');
        img.src = other.thumb; img.alt = '';
        t.append(img);
        t.setAttribute('aria-current', String(i === at));
        if (i === at) { var bin = el('span'); bin.innerHTML = svg('trash'); t.append(bin); }
        list.append(t);
      });
      list.hidden = items.length < 2;

      var cap = el('div', 'cm-cap'), words = el('input');
      words.type = 'text'; words.maxLength = 1000; words.value = it.caption;
      words.placeholder = 'Add a caption';
      words.setAttribute('aria-label', 'Caption');
      words.addEventListener('input', function () { it.caption = words.value; });
      words.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); send(); } });
      var add_ = button('', 'addpic', 'Add more from this device', function () { picker.click(); });
      add_.hidden = items.length >= 10;
      cap.append(button('', 'camera', 'Take another', camera), words, add_);

      var conv = chat.cfg.convs.find(function (c) { return c.id === convId; }) || {};
      var other = conv.kind === 'dm' && (conv.members || []).find(function (k) { return k !== chat.cfg.me; });
      var to = conv.kind === 'dm' ? (chat.cfg.people.find(function (p) { return p.k === other; }) || {}).name : conv.name;
      var foot = el('div', 'cm-foot'), go = button('cm-send', 'send', items.length > 1 ? 'Send all ' + items.length : 'Send', send);
      if (items.length > 1) go.append(el('b', '', String(items.length)));
      var row = el('div', 'cm-row');
      row.append(el('span', 'cm-to', to || 'This chat'), go);
      foot.append(cap, row);

      down.append(more, tray, list);
      media.append(stage, up, down);
      page.append(media, foot);
      ed.append(page);
      use('');
      info();
      new ResizeObserver(function () { if (ed.contains(stage)) fit(); }).observe(stage);
    }

    // Ten small pictures along the trim bar.
    function strip(it, into) {
      var put = function () { it.frames.forEach(function (src) { var img = el('img'); img.src = src; img.alt = ''; into.append(img); }); };
      if (it.frames) return put();
      var v = el('video'), c = el('canvas'), shots = [];
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = it.url;
      c.width = 60; c.height = 90;
      v.addEventListener('loadeddata', function () {
        var next = function (i) {
          if (i === 10) { it.frames = shots; return put(); }
          seek(v, Math.min(it.dur - 0.05, it.dur * (i + 0.5) / 10)).then(function () {
            var k = Math.max(60 / v.videoWidth, 90 / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k;
            c.getContext('2d').drawImage(v, (60 - w) / 2, (90 - h) / 2, w, h);
            shots.push(c.toDataURL('image/jpeg', 0.6));
            next(i + 1);
          });
        };
        next(0);
      }, { once: true });
      v.load();
    }

    function working(text, run) {
      if (busy) return Promise.resolve();
      busy = true;
      items.forEach(function (it) { if (it.video && it.src) it.src.pause(); });
      playing = false;
      var veil = el('div', 'cm-busy'), line = el('p', null, text);
      veil.setAttribute('role', 'status');
      veil.append(line);
      box.append(veil);
      return run(function (done) { line.textContent = text + ' ' + Math.round(done * 100) + '%'; }).then(function () {
        busy = false; veil.remove();
      }, function (err) {
        busy = false; veil.remove();
        alert(err && err.message || 'That did not work. Try again.');
      });
    }

    // Each one goes as its own message with its own caption.
    function send() {
      var files = [];
      working('Preparing…', function (say) {
        return items.reduce(function (chain, it, i) {
          return chain.then(function () {
            return build(it, function (done) { say((i + done) / items.length); }).then(function (file) {
              if (file.size > LIMIT) throw new Error((items.length > 1 ? 'Item ' + (i + 1) + ' is' : 'This is') + ' too big to send (the limit is 10 MB). Trim it shorter or turn HD off.');
              files.push({ file: file, caption: it.caption.trim() });
            });
          });
        }, Promise.resolve()).then(function () {
          close();
          return post(convId, files);
        });
      });
    }

    open = { close: close };
    document.body.append(box);
    box.showModal();
    if (files) { ed.textContent = ''; add(files); if (!items.length) camera(); }
    else if (begin === 'camera') camera();
  }

  // Puts each file into the message box of the chat, with its caption, and presses Send.
  var ours = false;
  function post(convId, list) {
    var k = 'c' + convId;
    var find = function (sel) { return root.querySelector(sel); };
    var wait = function (ready) {
      return new Promise(function (ok) {
        var tries = 0, look = function () { if (ready() || ++tries > 80) ok(); else setTimeout(look, 50); };
        setTimeout(look, 60);
      });
    };
    if (!find('[data-ch-comp="' + k + '"]')) chat.go(convId);
    var typed = null;
    return list.reduce(function (chain, one) {
      return chain.then(function () { return wait(function () { return find('[data-ch-comp="' + k + '"] [data-ch-file]'); }); }).then(function () {
        var input = find('[data-ch-comp="' + k + '"] [data-ch-file]');
        if (!input) return;
        var before = root.querySelectorAll('[data-ch-comp="' + k + '"] [data-ch-prm]').length;
        var box = new DataTransfer();
        box.items.add(one.file);
        input.files = box.files;
        ours = true;
        input.dispatchEvent(new Event('change', { bubbles: true }));
        ours = false;
        return wait(function () { return root.querySelectorAll('[data-ch-comp="' + k + '"] [data-ch-prm]').length > before; }).then(function () {
          var words = find('[data-ch-ed="' + k + '"]'), go = find('[data-ch-send="' + k + '"]');
          if (!words || !go) return;
          // What was half typed comes back once everything has gone.
          if (typed === null) typed = words.innerHTML;
          words.textContent = one.caption;
          go.click();
        });
      });
    }, Promise.resolve()).then(function () {
      var words = find('[data-ch-ed="' + k + '"]');
      if (words && typed) words.innerHTML = typed;
    });
  }

  // Photos and videos picked with the paperclip go through the editor too.
  document.addEventListener('change', function (e) {
    var input = e.target;
    if (ours || !input.matches || !input.matches('[data-ch-file]') || !root.contains(input) || !input.files.length) return;
    var files = Array.from(input.files);
    if (!files.every(function (f) { return /^(image\/(jpeg|png|webp)|video\/)/.test(f.type); })) return;
    e.stopPropagation();
    input.value = '';
    start(Number(input.closest('[data-ch-comp]').dataset.chComp.slice(1)), 'files', files);
  }, true);

  // Emoji and stickers, from the smiley in the message box.
  var tab = 'emoji', words = '', shade = '#E9295D', sought = '', moving = false, ticking = 0;
  var type = function (box, text) {
    var ed = box.querySelector('[data-ch-ed]'), sel = getSelection();
    if (document.activeElement === ed && sel.rangeCount && ed.contains(sel.anchorNode)) {
      var range = sel.getRangeAt(0), node = document.createTextNode(text);
      range.deleteContents(); range.insertNode(node);
      range.setStartAfter(node); range.collapse(true);
      sel.removeAllRanges(); sel.addRange(range);
    } else if (ed.chCaret && ed.contains(ed.chCaret.startContainer)) {
      // The panel is open and the keyboard away: put it where the cursor was, without calling the keyboard back.
      var spot = ed.chCaret, piece = document.createTextNode(text);
      spot.deleteContents(); spot.insertNode(piece);
      spot.setStartAfter(piece); spot.collapse(true);
    } else ed.append(text);
    ed.dispatchEvent(new Event('input', { bubbles: true }));
  };
  // Takes away the one character or emoji before the cursor, without calling the keyboard back.
  var erase = function (box) {
    var ed = box.querySelector('[data-ch-ed]'), spot = ed.chCaret && ed.contains(ed.chCaret.startContainer) ? ed.chCaret : null;
    var node = spot && spot.startContainer.nodeType === 3 ? spot.startContainer : null, end = node ? spot.startOffset : 0;
    if (!node || !end) {
      var walk = document.createTreeWalker(ed, 4), next;
      node = null;
      // The last piece of text before the cursor, or in the whole box.
      while ((next = walk.nextNode())) if (next.data.length && (!spot || spot.comparePoint(next, next.data.length) <= 0)) node = next;
      if (!node) return;
      end = node.data.length;
    }
    var before = node.data.slice(0, end), last = window.Intl && Intl.Segmenter ? Array.from(new Intl.Segmenter().segment(before)).pop().segment : Array.from(before).pop();
    node.deleteData(end - last.length, last.length);
    if (spot) { spot.setStart(node, end - last.length); spot.collapse(true); }
    ed.dispatchEvent(new Event('input', { bubbles: true }));
  };
  // A sticker is sent as a picture of itself.
  var sendSticker = function (id, src, backing) {
    var drawn = new Image();
    drawn.src = src;
    drawn.decode().catch(function () {}).then(function () { return new Promise(function (ok) { setTimeout(ok, 150); }); }).then(function () {
      var c = el('canvas');
      c.width = 512; c.height = Math.max(1, Math.round(512 * (drawn.height || 1) / (drawn.width || 1)));
      var pen = c.getContext('2d');
      // White lettering needs its dark card, or it would not be seen.
      if (backing) { pen.fillStyle = backing; pen.fillRect(0, 0, c.width, c.height); }
      pen.drawImage(drawn, 0, 0, c.width, c.height);
      c.toBlob(function (blob) { if (blob) post(id, [{ file: new File([blob], 'sticker.png', { type: 'image/png' }), caption: '' }]); }, 'image/png');
    });
  };
  // Hundreds of buttons at once stall the screen: the first screenful goes in now, the rest right after.
  function pour(into, groups) {
    var queue = [];
    groups.forEach(function (g) {
      var grid = el('div', 'cm-pickgrid');
      if (g.name) into.append(el('h4', '', g.name));
      into.append(grid);
      if (g.list.length) queue.push([grid, g.list.slice()]);
    });
    var add = function (room) {
      while (room > 0 && queue.length) {
        var next = queue[0], part = next[1].splice(0, room);
        room -= part.length;
        part.forEach(function (s) { var b = el('button', '', s); b.type = 'button'; b.dataset.emoji = s; next[0].append(b); });
        if (!next[1].length) queue.shift();
      }
    };
    // A new search clears the list, and what was still to come with it.
    var rest = function () {
      if (!queue.length || queue[0][0].parentNode !== into) return;
      add(160);
      setTimeout(rest, 30);
    };
    add(72);
    setTimeout(rest, 60);
  }

  // The categories are pictures, and each is a page: swipe sideways, or tap its picture.
  var LINE = {
    Recent: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3.2 2"/>',
    Faces: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14c.9 1.3 2.100 2 3.5 2s2.6-.7 3.5-2M9 9.5h.01M15 9.5h.01"/>',
    People: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-4 3-6 7-6s7 2 7 6"/>',
    Nature: '<circle cx="6.5" cy="10" r="1.8"/><circle cx="10" cy="6.5" r="1.8"/><circle cx="14" cy="6.5" r="1.8"/><circle cx="17.5" cy="10" r="1.8"/><path d="M12 11c-2.500 0-4.500 3-4.500 5 0 1.500 1 2.500 2.500 2.500 .8 0 1.300-.4 2-.4s1.200.4 2 .4c1.500 0 2.500-1 2.500-2.500 0-2-2-5-4.500-5z"/>',
    Food: '<path d="M12 8c-1.500-1.500-6.500-1.800-6.500 4 0 4 2.500 8.500 4.500 8.500 .8 0 1.200-.5 2-.5s1.200.5 2 .5c2 0 4.500-4.500 4.500-8.500 0-5.800-5-5.500-6.500-4zM12 8c0-2.500 1-4 3-4.500"/>',
    Activities: '<circle cx="12" cy="12" r="8.500"/><path d="M12 8.500l3.300 2.400-1.300 3.900h-4l-1.300-3.900zM12 8.500v-5M15.300 10.900l4.800-1.600M14 14.800l3 4.100M10 14.800l-3 4.100M8.700 10.900L3.900 9.300"/>',
    Travel: '<path d="M4 16v-4l2-5h12l2 5v4zM4 12h16M7 16v2M17 16v2M7.500 14h.01M16.500 14h.01"/>',
    Objects: '<path d="M9 17h6M10 20h4M12 3.500a5.500 5.500 0 0 0-3.300 9.900c.6.500 1 1.200 1 2V17h4.600v-1.600c0-.8.4-1.500 1-2A5.500 5.500 0 0 0 12 3.500z"/>',
    Symbols: '<path d="M12 19.500S4.500 15 4.500 9.500A3.800 3.800 0 0 1 12 7.800a3.800 3.800 0 0 1 7.500 1.700c0 5.5-7.500 10-7.500 10z"/>',
    Flags: '<path d="M6 21V4M6 5h11l-2 4 2 4H6"/>'
  };
  var lineIcon = function (name) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (LINE[name] || LINE.Symbols) + '</svg>'; };
  function emojiPages(groups) {
    var bar = el('div', 'cm-cats'), strip = el('div', 'cm-pages'), pages = [], here = -1;
    // Only the page in view and its neighbours are filled, so the panel opens at once.
    var fill = function (i) {
      if (pages[i] && !pages[i].filled) { pages[i].filled = true; pour(pages[i], [{ list: groups[i].list }]); }
    };
    var at = function (i) {
      if (i === here || !groups[i]) return;
      here = i;
      [i, i - 1, i + 1].forEach(fill);
      Array.prototype.forEach.call(bar.children, function (b, n) { b.setAttribute('aria-selected', String(n === i)); });
    };
    groups.forEach(function (g, i) {
      var b = el('button'), page = el('div', 'cm-epage');
      b.type = 'button'; b.title = g.name; b.setAttribute('aria-label', g.name); b.innerHTML = lineIcon(g.name);
      b.addEventListener('click', function () { at(i); strip.scrollTo({ left: i * strip.clientWidth, behavior: 'auto' }); });
      bar.append(b);
      page.setAttribute('role', 'group'); page.setAttribute('aria-label', g.name);
      pages.push(page); strip.append(page);
    });
    strip.addEventListener('scroll', function () { at(Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth))); }, { passive: true });
    at(0);
    return { bar: bar, strip: strip };
  }

  // Words for a sticker, broken into short lines, in one of the site's own styles.
  var MOVES = { site: 'hop', crew: 'wave', showcase: 'pop', admin: 'swing', bold: 'jelly', clean: 'drop' };
  var look = function (words, preset, moving) {
    var lines = [], line = '';
    words.trim().split(/\s+/).forEach(function (w) {
      if (line && (line + ' ' + w).length > 12) { lines.push(line); line = w; } else line = line ? line + ' ' + w : w;
    });
    lines.push(line);
    var style = Object.assign({}, SK, SK_PRESETS[preset], { text: lines.slice(0, 3).join('\n'), seed: 7, bg: 'grid', anim: 'none', lanim: 'none', wobble: 'off', speed: 1, lw: 100, preset: preset });
    // The animated ones have more stars, so there is more to sparkle.
    if (moving) { style.anim = MOVES[preset] || 'hop'; style.sparks = 'many'; }
    return style;
  };
  // An animated sticker is sent as a GIF of one turn of its movement.
  var gifOf = function (style) {
    var turn = skLoop(style), count = Math.max(8, Math.round(turn * 15)), c = el('canvas'), gif = GIFENC.GIFEncoder(), i = 0;
    var frame = function () {
      var drawn = new Image();
      drawn.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(skSvg(style, true, i * turn / count));
      return drawn.decode().catch(function () {}).then(function () {
        // The lettering font inside the picture needs a moment the first time.
        return i ? null : new Promise(function (ok) { setTimeout(ok, 150); });
      }).then(function () {
        if (!i) { c.width = 360; c.height = Math.max(1, Math.round(360 * (drawn.height || 1) / (drawn.width || 1))); }
        var pen = c.getContext('2d', { willReadFrequently: true });
        pen.clearRect(0, 0, c.width, c.height);
        pen.drawImage(drawn, 0, 0, c.width, c.height);
        var dots = pen.getImageData(0, 0, c.width, c.height).data;
        var colours = GIFENC.quantize(dots, 256, { format: 'rgba4444', oneBitAlpha: true });
        var clear = colours.findIndex(function (p) { return p[3] === 0; });
        gif.writeFrame(GIFENC.applyPalette(dots, colours, 'rgba4444'), c.width, c.height, { palette: colours, delay: turn * 1000 / count, transparent: clear >= 0, transparentIndex: Math.max(0, clear), dispose: clear >= 0 ? 2 : -1 });
        if (++i < count) return frame();
        gif.finish();
        return new Blob([gif.bytes()], { type: 'image/gif' });
      });
    };
    return frame();
  };

  // The + beside the reactions: every emoji there is.
  function allEmoji(msg) {
    var shade = el('div', 'cm-all'), sheet = el('div'), body = el('div', 'cm-pickbody');
    var shut = function () { shade.remove(); };
    var lately = recent().filter(function (s) { return s.indexOf('logo:') !== 0; });
    var all = emojiPages((lately.length ? [{ name: 'Recent', list: lately }] : []).concat(emojiSet()));
    body.append(all.strip, all.bar);
    sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'Choose a reaction');
    sheet.append(body); shade.append(sheet); document.body.append(shade);
    shade.addEventListener('click', function (e) {
      var hit = e.target.closest('[data-emoji]');
      if (hit) {
        used(hit.dataset.emoji);
        // The chat does the reacting, exactly as it does for the first six.
        var go = el('button'); go.dataset.chReact = msg; go.dataset.e = hit.dataset.emoji;
        root.appendChild(go); go.click(); go.remove();
      }
      if (hit || e.target === shade) shut();
    });
  }
  root.addEventListener('click', function (e) {
    var more = e.target.closest('[data-ch-allemo]');
    if (more) allEmoji(more.dataset.chAllemo);
  });
  function picker(box, id) {
    var panel = el('div', 'cm-pick'), tabs = el('div', 'cm-picktabs'), body = el('div', 'cm-pickbody');
    var show = function () {
      tabs.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === tab)); });
      body.textContent = '';
      clearInterval(ticking);
      if (tab === 'emoji') {
        var lately = recent().filter(function (s) { return s.indexOf('logo:') !== 0; });
        var groups = (lately.length ? [{ name: 'Recent', list: lately }] : []).concat(emojiSet());
        var search = el('input', 'cm-search'), found = el('div', 'cm-found'), all = emojiPages(groups);
        search.type = 'search'; search.value = sought;
        search.placeholder = 'Search emoji'; search.setAttribute('aria-label', 'Search emoji');
        var fill = function () {
          found.textContent = '';
          var wanted = sought.trim();
          foot.hidden = all.strip.hidden = !!wanted;
          found.hidden = !wanted;
          if (!wanted) return;
          var list = window.emojiFind([].concat.apply([], groups.map(function (g) { return g.list; })), wanted);
          pour(found, [{ list: list }]);
          if (!list.length) found.append(el('p', 'cm-none', 'No emoji found'));
        };
        search.addEventListener('input', function () { sought = search.value; found.scrollTop = 0; fill(); });
        search.addEventListener('keydown', function (e) { if (e.key === 'Enter') e.preventDefault(); });
        // Under the pages: back to the keyboard, the categories, and delete.
        var foot = el('div', 'cm-emfoot'), abc = el('button', 'cm-emabc', 'ABC'), wipe = el('button', 'cm-emdel');
        abc.type = wipe.type = 'button';
        abc.setAttribute('aria-label', 'Show the keyboard');
        abc.addEventListener('click', function () { var ed = box.querySelector('[data-ch-ed]'); window.chatPanelClose(); ed.focus(); });
        wipe.setAttribute('aria-label', 'Delete');
        wipe.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5h12v14H8l-5.500-7zM11 9l6 6M17 9l-6 6"/></svg>';
        wipe.addEventListener('click', function () { erase(box); });
        foot.append(abc, all.bar, wipe);
        body.append(search, all.strip, found, foot);
        fill();
        return;
      }
      var row = el('div', 'cm-pickstickers');
      var add = function (src, name, backing) {
        var b = el('button'), img = el('img');
        b.type = 'button'; b.setAttribute('aria-label', name); b.title = name;
        img.src = src; img.alt = '';
        if (backing) b.style.background = backing;
        b.append(img);
        b.addEventListener('click', function () { window.chatPanelClose(); sendSticker(id, src, backing); });
        row.append(b);
      };
      var svgSrc = function (text) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text); };
      var makerHere = typeof skSvg === 'function' && typeof SK_PRESETS === 'object';
      // Words lettered like the site's own stickers.
      var lettered = function (text, preset) { return svgSrc(skSvg(look(text, preset), true)); };
      if (tab === 'make' && makerHere) {
        var field = el('input'), modes = el('div', 'cm-motion');
        field.type = 'text'; field.maxLength = 24; field.value = words;
        field.placeholder = 'Type your sticker'; field.setAttribute('aria-label', 'Words for your sticker');
        var canMove = typeof GIFENC === 'object';
        // Drawn straight onto the screen, so the styles follow each letter as it is typed.
        var previews = function () {
          var t = moving && canMove ? performance.now() / 1000 : undefined;
          row.querySelectorAll('button').forEach(function (b) { b.innerHTML = skSvg(look(words || 'Hello', b.dataset.look, t !== undefined), false, t); });
        };
        Object.keys(SK_PRESETS).forEach(function (p) {
          var b = el('button');
          b.type = 'button'; b.dataset.look = p; b.setAttribute('aria-label', SK_PRESETS[p].n + (moving ? ' animated sticker' : ' sticker')); b.title = SK_PRESETS[p].n;
          b.addEventListener('click', function () {
            var style = look(words || 'Hello', p, moving && canMove);
            window.chatPanelClose();
            if (!(moving && canMove)) return sendSticker(id, svgSrc(skSvg(style, true)));
            gifOf(style).then(function (blob) { post(id, [{ file: new File([blob], 'sticker.gif', { type: 'image/gif' }), caption: '' }]); });
          });
          row.append(b);
        });
        field.addEventListener('input', function () { words = field.value.trim(); previews(); });
        field.addEventListener('keydown', function (e) { if (e.key === 'Enter') field.blur(); });
        if (canMove) [[false, 'Still'], [true, 'Animated']].forEach(function (m) {
          var b = el('button', '', m[1]);
          b.type = 'button'; b.setAttribute('aria-pressed', String(moving === m[0]));
          b.addEventListener('click', function () { moving = m[0]; show(); });
          modes.append(b);
        });
        body.append(field, modes, row);
        previews();
        if (moving && canMove) ticking = setInterval(function () { if (row.isConnected) previews(); else clearInterval(ticking); }, 70);
        return;
      }
      if (tab === 'shapes') {
        var dots = el('div', 'cm-pickdots');
        [['#E9295D', 'Pink'], ['#3FD3D5', 'Teal'], ['#F5C842', 'Yellow'], ['#9F6ACD', 'Purple'], ['#1A1A1A', 'Black']].forEach(function (c) {
          var b = el('button');
          b.type = 'button'; b.style.background = c[0]; b.title = c[1]; b.setAttribute('aria-label', c[1]);
          b.setAttribute('aria-pressed', String(shade === c[0]));
          b.addEventListener('click', function () { shade = c[0]; show(); });
          dots.append(b);
        });
        body.append(dots);
        // Every closed shape filled and as an outline; arrows and marks are lines only.
        var closed = SHAPES.filter(function (s) { return !s[5]; });
        closed.map(function (s) { return [s, true]; })
          .concat(closed.map(function (s) { return [s, false]; }), SHAPES.filter(function (s) { return s[5]; }).map(function (s) { return [s, false]; }))
          .forEach(function (pair) {
            var s = pair[0], filled = pair[1];
            add(svgSrc('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="-6 ' + (s[3] / 2 - 56) + ' 112 112"><path d="' + s[2] + '" fill="' + (filled ? shade : 'none') + '" stroke="' + shade + '" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>'), (filled ? 'Filled ' + s[1].toLowerCase() : s[1]));
          });
      }
      if (tab === 'ours') {
        var logos = typeof BK_ASSET === 'object' ? BK_ASSET : {};
        Object.keys(logos).forEach(function (k) { add(logos[k], '24FPS ' + k + ' sticker', /Dark$/.test(k) ? '#1A1A1A' : ''); });
        if (makerHere) add(lettered('Admin', 'admin'), 'Admin sticker');
      }
      body.append(row);
    };
    var smile = '<circle cx="12" cy="12" r="9"/><path d="M8.500 14.500q3.500 3 7 0M9 9.500h.010M15 9.500h.010"/>';
    [['emoji', 'Emoji', smile], ['make', 'Make your own sticker', ICON.sticker], ['shapes', 'Shapes', '<path d="M7 3l5 8H2z"/><circle cx="17.500" cy="7" r="4"/><rect x="7" y="14" width="8" height="7" rx="1"/>'], ['ours', '24FPS', '']].forEach(function (t) {
      var b = el('button');
      b.type = 'button'; b.dataset.tab = t[0]; b.title = t[1]; b.setAttribute('aria-label', t[1]);
      var mark = t[0] === 'ours' && typeof BK_ASSET === 'object' && (BK_ASSET.stacked || BK_ASSET[Object.keys(BK_ASSET)[0]]);
      b.innerHTML = t[2] ? '<svg viewBox="0 0 24 24" aria-hidden="true">' + t[2] + '</svg>' : mark ? '<img alt="" src="' + mark + '">' : '<b>24</b>';
      b.addEventListener('click', function () { tab = t[0]; show(); });
      tabs.append(b);
    });
    // Picking must not take the cursor out of the words.
    body.addEventListener('mousedown', function (e) { if (e.target.closest('button')) e.preventDefault(); });
    body.addEventListener('click', function (e) {
      var hit = e.target.closest('[data-emoji]');
      if (hit) { used(hit.dataset.emoji); type(box, hit.dataset.emoji); }
    });
    panel.append(tabs, body);
    wantEmojiFont();
    show();
    return panel;
  }
  // chat-panel.js decides when it is open and where it sits.
  window.chatPicker = picker;
  function smiley(att) {
    var b = el('button', 'cx-mic cm-smile');
    b.type = 'button'; b.title = 'Emoji and stickers'; b.setAttribute('aria-label', 'Emoji and stickers');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.500 14.500q3.500 3 7 0M9 9.500h.010M15 9.500h.010"/></svg>';
    b.setAttribute('data-ch-smile', '');
    b.setAttribute('aria-expanded', 'false');
    att.after(b);
  }

  // The camera and smiley buttons in the message box, and how GIFs and video notes look once sent.
  function dress() {
    root.querySelectorAll('.ch-comp .ch-att:not([data-cm])').forEach(function (att) {
      att.dataset.cm = '1';
      var id = Number(att.closest('[data-ch-comp]').dataset.chComp.slice(1));
      var b = button('cx-mic', 'camera', 'Camera', function () { start(id, 'camera'); });
      att.after(b);
      smiley(att);
    });
    root.querySelectorAll('.cx-clip:not([data-cm])').forEach(function (clip) {
      clip.dataset.cm = '1';
      var label = clip.getAttribute('aria-label') || '', v = clip.querySelector('video');
      if (/^Play GIF /.test(label) && v) {
        v.loop = true; v.autoplay = true; v.playsInline = true; v.preload = 'auto';
        v.play().catch(function () {});
        var mark = clip.querySelector('.cx-play');
        if (mark) mark.textContent = 'GIF';
      }
      if (/^Play Video note /.test(label)) clip.classList.add('cm-note');
    });
  }
  // Straight away, so the buttons in the message box never blink when the chat redraws.
  new MutationObserver(dress).observe(root, { childList: true, subtree: true });
  dress();
});
