// Choosing which part of a photo to use: drag it, zoom it, then use the square.
(() => {
  /** Where the photo sits in a box `view` wide, and the square of the original that shows. */
  window.cropRect = (width, height, view, zoom, x, y) => {
    const scale = (view / Math.min(width, height)) * zoom;
    const keep = (at, size) => Math.min(0, Math.max(view - size * scale, at ?? (view - size * scale) / 2));
    const left = keep(x, width), top = keep(y, height);
    return { scale, x: left, y: top, sx: Math.abs(left / scale), sy: Math.abs(top / scale), side: view / scale };
  };

  window.cropPhoto = (file, done) => {
    const address = URL.createObjectURL(file);
    const photo = new Image();
    photo.onerror = () => alert('That file is not a photo we can read. Try a JPG or PNG.');
    photo.onload = () => {
      const view = Math.min(300, innerWidth - 80);
      const over = document.createElement('div');
      over.style.cssText = 'position:fixed;inset:0;z-index:1100;background:rgba(26,26,26,.7);display:flex;align-items:center;justify-content:center;padding:16px';
      over.innerHTML = `<div role="dialog" aria-label="Crop photo" style="background:#fff;border-radius:20px;padding:20px;display:grid;gap:14px;justify-items:center;max-width:100%">
        <b>Drag to move, slide to zoom</b>
        <div data-view style="position:relative;width:${view}px;height:${view}px;overflow:hidden;border-radius:14px;cursor:grab;touch-action:none;background:#ECEAF0">
          <img alt="" draggable="false" style="position:absolute;left:0;top:0;max-width:none;transform-origin:0 0;user-select:none">
          <span style="position:absolute;inset:0;border-radius:50%;box-shadow:0 0 0 999px rgba(255,255,255,.55);pointer-events:none"></span>
        </div>
        <input type="range" min="1" max="3" step="0.01" value="1" aria-label="Zoom" style="width:${view}px;accent-color:#E9295D">
        <div style="display:flex;gap:10px;justify-content:flex-end;width:100%"><button type="button" class="btn2 ghost" data-no>Cancel</button><button type="button" class="btn2 pink" data-yes>Use photo</button></div></div>`;
      const box = over.querySelector('[data-view]'), img = box.querySelector('img'), zoom = over.querySelector('input');
      img.src = address;
      let at = window.cropRect(photo.width, photo.height, view, 1, null, null);
      const draw = (next) => { at = next; img.style.transform = `translate(${at.x}px,${at.y}px) scale(${at.scale})`; };
      draw(at);
      // Zooming keeps whatever is in the middle where it is.
      zoom.addEventListener('input', () => {
        const scale = (view / Math.min(photo.width, photo.height)) * zoom.value;
        const move = (p) => view / 2 - ((view / 2 - p) / at.scale) * scale;
        draw(window.cropRect(photo.width, photo.height, view, Number(zoom.value), move(at.x), move(at.y)));
      });
      let from;
      box.addEventListener('pointerdown', (e) => { from = [e.clientX - at.x, e.clientY - at.y]; box.setPointerCapture(e.pointerId); });
      box.addEventListener('pointermove', (e) => { if (from) draw(window.cropRect(photo.width, photo.height, view, Number(zoom.value), e.clientX - from[0], e.clientY - from[1])); });
      box.addEventListener('pointerup', () => { from = null; });
      const close = () => { over.remove(); URL.revokeObjectURL(address); };
      over.querySelector('[data-no]').addEventListener('click', close);
      over.querySelector('[data-yes]').addEventListener('click', () => {
        const c = document.createElement('canvas');
        c.width = c.height = Math.round(Math.min(600, at.side));
        c.getContext('2d').drawImage(photo, at.sx, at.sy, at.side, at.side, 0, 0, c.width, c.height);
        close();
        done(c.toDataURL('image/jpeg', 0.86));
      });
      document.body.append(over);
    };
    photo.src = address;
  };
})();
