// Scrolling past either end of a chat or a list stretches it, and it springs back.
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var LISTS = '.cm-epage,.cm-found,.ch-msgs,.ch-list,.ap-list,.cm-pickbody,.meet-list,.call-sheet,.ch-det';
  var LIMIT = 90;
  var css = document.createElement('style');
  // The contents move, not the box, so nothing slides over the header or the message box.
  css.textContent = LISTS + '{overscroll-behavior:none}'
    + '.bounce>*{transform:translateY(var(--pull,0px))}'
    + '.bounce.spring>*{transition:transform .5s cubic-bezier(.25,1.7,.45,1)}';
  document.head.append(css);

  var box = null, last = 0, raw = 0, touching = false, side = 0;
  var atTop = function (el) { return el.scrollTop <= 0; };
  var atEnd = function (el) { return el.scrollTop + el.clientHeight >= el.scrollHeight - 1; };
  // The further it is pulled, the harder it gets.
  var stretch = function (d) { return (d < 0 ? -1 : 1) * LIMIT * (1 - 1 / (1 + Math.abs(d) / (LIMIT * 2))); };
  // A list with its own scrolling inside one of these is left alone, or it could never be dragged.
  var inner = function (from, box) {
    for (var el = from; el && el !== box; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return true;
    }
    return false;
  };
  function pull(el, px) {
    el.classList.remove('spring');
    el.classList.add('bounce');
    el.style.setProperty('--pull', px.toFixed(1) + 'px');
  }
  function release(el) {
    if (!el.classList.contains('bounce')) return;
    el.classList.add('spring');
    el.style.setProperty('--pull', '0px');
    clearTimeout(el.bounced);
    el.bounced = setTimeout(function () { el.classList.remove('bounce', 'spring'); el.style.removeProperty('--pull'); }, 520);
  }

  document.addEventListener('touchstart', function (e) {
    touching = true;
    box = e.touches.length === 1 && e.target.closest ? e.target.closest(LISTS) : null;
    if (box && inner(e.target, box)) box = null;
    if (!box) return;
    last = e.touches[0].clientY;
    side = e.touches[0].clientX;
    raw = 0;
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!box || e.touches.length !== 1) return;
    var y = e.touches[0].clientY, step = y - last;
    last = y;
    // A sideways swipe, between emoji pages say, is not a pull.
    if (!raw && Math.abs(e.touches[0].clientX - side) > Math.abs(step)) { side = e.touches[0].clientX; box = null; return; }
    side = e.touches[0].clientX;
    if (!raw && !((step > 0 && atTop(box)) || (step < 0 && atEnd(box)))) return;
    var next = raw + step;
    // Dragged back to where it began: ordinary scrolling carries on.
    raw = raw && (next > 0) !== (raw > 0) ? 0 : next;
    if (e.cancelable) e.preventDefault();
    pull(box, stretch(raw));
  }, { passive: false });
  var done = function () { touching = false; if (box && raw) release(box); raw = 0; };
  document.addEventListener('touchend', done, { passive: true });
  document.addEventListener('touchcancel', done, { passive: true });

  // A flick that runs into an end bounces off it.
  var seen = new WeakMap();
  document.addEventListener('scroll', function (e) {
    var el = e.target;
    if (!el.matches || !el.matches(LISTS)) return;
    var now = performance.now(), was = seen.get(el);
    seen.set(el, { top: el.scrollTop, at: now });
    if (!was || touching || now - was.at > 80 || !navigator.maxTouchPoints) return;
    var speed = (el.scrollTop - was.top) / Math.max(1, now - was.at);
    if (Math.abs(speed) < 0.6 || !((speed < 0 && atTop(el)) || (speed > 0 && atEnd(el)))) return;
    pull(el, Math.max(-40, Math.min(40, -speed * 18)));
    requestAnimationFrame(function () { requestAnimationFrame(function () { release(el); }); });
  }, true);
})();
