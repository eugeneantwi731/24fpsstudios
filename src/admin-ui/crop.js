// Every picture chosen in the admin passes through here first: nothing over 5 MB,
// and a screen to drag, zoom and pick the shape. The screen that asked for the
// picture then gets the result, as if it had been chosen that way.
(() => {
  const LIMIT = 5 * 1024 * 1024;

  /** Where the photo sits in a frame, and the part of the original that shows. */
  window.cropRect = (width, height, vw, vh, zoom, x, y) => {
    const scale = Math.max(vw / width, vh / height) * zoom;
    const keep = (at, size, view) => Math.min(0, Math.max(view - size * scale, at ?? (view - size * scale) / 2));
    const left = keep(x, width, vw), top = keep(y, height, vh);
    return { scale, x: left, y: top, sx: Math.abs(left / scale), sy: Math.abs(top / scale), sw: vw / scale, sh: vh / scale };
  };

  /** A new file holding the chosen part, or null when cancelled. */
  function crop(file, profile) {
    return new Promise((done) => {
      const address = URL.createObjectURL(file);
      const photo = new Image();
      photo.onerror = () => { alert('That file is not a picture we can read. Try a JPG or PNG.'); done(null); };
      photo.onload = () => {
        const size = Math.min(320, innerWidth - 80);
        const shapes = profile ? [['Square', 1]] : [['Whole picture', photo.width / photo.height], ['Square', 1], ['Wide', 16 / 9], ['Tall', 4 / 5]];
        const over = document.createElement('div');
        over.style.cssText = 'position:fixed;inset:0;z-index:1100;background:rgba(26,26,26,.7);display:flex;align-items:center;justify-content:center;padding:16px';
        over.innerHTML = `<div role="dialog" aria-label="Crop picture" style="background:#fff;border-radius:20px;padding:20px;display:grid;gap:14px;justify-items:center;max-width:100%;max-height:100%;overflow:auto">
          <b>Drag to move, slide to zoom</b>
          <div data-shapes style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;max-width:${size}px"></div>
          <div data-view style="position:relative;overflow:hidden;border-radius:14px;cursor:grab;touch-action:none;background:#ECEAF0">
            <img alt="" draggable="false" style="position:absolute;left:0;top:0;max-width:none;transform-origin:0 0;user-select:none">
            ${profile ? '<span style="position:absolute;inset:0;border-radius:50%;box-shadow:0 0 0 999px rgba(255,255,255,.55);pointer-events:none"></span>' : ''}
          </div>
          <input type="range" min="1" max="3" step="0.01" value="1" aria-label="Zoom" style="width:${size}px;accent-color:#E9295D">
          <div style="display:flex;gap:10px;justify-content:flex-end;width:100%"><button type="button" class="btn2 ghost" data-no>Cancel</button><button type="button" class="btn2 pink" data-yes>Use picture</button></div></div>`;
        const box = over.querySelector('[data-view]'), img = box.querySelector('img'), zoom = over.querySelector('input');
        const chips = over.querySelector('[data-shapes]');
        img.src = address;
        let vw, vh, at;
        const draw = (x, y) => { at = window.cropRect(photo.width, photo.height, vw, vh, Number(zoom.value), x, y); img.style.transform = `translate(${at.x}px,${at.y}px) scale(${at.scale})`; };
        const shape = (ratio) => {
          vw = ratio >= 1 ? size : size * ratio; vh = ratio >= 1 ? size / ratio : size;
          box.style.width = `${vw}px`; box.style.height = `${vh}px`;
          zoom.value = 1; draw(null, null);
        };
        if (shapes.length > 1) shapes.forEach(([label, ratio], i) => {
          const b = document.createElement('button');
          b.type = 'button'; b.textContent = label;
          b.style.cssText = 'border:2px solid #ECEAF0;border-radius:999px;padding:6px 12px;font-weight:800;font-size:13px;background:#fff';
          b.addEventListener('click', () => { [...chips.children].forEach((c) => { c.style.borderColor = c === b ? '#E9295D' : '#ECEAF0'; }); shape(ratio); });
          if (!i) b.style.borderColor = '#E9295D';
          chips.append(b);
        });
        shape(shapes[0][1]);
        // Zooming keeps whatever is in the middle where it is.
        zoom.addEventListener('input', () => {
          const scale = Math.max(vw / photo.width, vh / photo.height) * zoom.value;
          const move = (p, view) => view / 2 - ((view / 2 - p) / at.scale) * scale;
          draw(move(at.x, vw), move(at.y, vh));
        });
        let from;
        box.addEventListener('pointerdown', (e) => { from = [e.clientX - at.x, e.clientY - at.y]; box.setPointerCapture(e.pointerId); });
        box.addEventListener('pointermove', (e) => { if (from) draw(e.clientX - from[0], e.clientY - from[1]); });
        box.addEventListener('pointerup', () => { from = null; });
        const close = (result) => { over.remove(); URL.revokeObjectURL(address); done(result); };
        over.querySelector('[data-no]').addEventListener('click', () => close(null));
        over.querySelector('[data-yes]').addEventListener('click', () => {
          const shrink = Math.min(1, (profile ? 600 : 1600) / Math.max(at.sw, at.sh));
          const c = document.createElement('canvas');
          c.width = Math.round(at.sw * shrink); c.height = Math.round(at.sh * shrink);
          const g = c.getContext('2d');
          g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
          g.drawImage(photo, at.sx, at.sy, at.sw, at.sh, 0, 0, c.width, c.height);
          c.toBlob((blob) => close(new File([blob], 'picture.jpg', { type: 'image/jpeg' })), 'image/jpeg', 0.86);
        });
        document.body.append(over);
      };
      photo.src = address;
    });
  }

  const ready = new WeakSet();
  const announce = (input) => { input.dispatchEvent(new Event('change', { bubbles: true })); input.value = ''; };
  // On window, before any screen hears of the choice.
  addEventListener('change', (e) => {
    const input = e.target;
    if (input?.type !== 'file' || ready.delete(input)) return;
    const files = [...(input.files ?? [])];
    if (!files.length || !files.every((f) => f.type.startsWith('image/'))) return;
    const small = files.filter((f) => f.size <= LIMIT);
    const tooBig = small.length < files.length;
    // Logos are kept as they were made, and a moving GIF would stop moving.
    const asIs = input.accept.includes('svg') || small.every((f) => f.type === 'image/gif');
    if (asIs && !tooBig) return;
    e.stopImmediatePropagation();
    if (tooBig) alert('Pictures must be under 5 MB. Choose a smaller one.');
    const profile = Boolean(input.closest('.photo, .tm-ph'));
    (async () => {
      const chosen = [];
      for (const file of small) {
        const result = asIs || file.type === 'image/gif' ? file : await crop(file, profile);
        if (result) chosen.push(result);
      }
      if (!chosen.length) { input.value = ''; return; }
      const list = new DataTransfer();
      chosen.forEach((f) => list.items.add(f));
      input.files = list.files;
      ready.add(input);
      announce(input);
    })();
  }, true);
})();
