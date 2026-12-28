// A refresh puts you back where you were: the same screen, tab, open item and
// scroll position. The screen name is already in the address; the rest is noted
// as the page is left and replayed by pressing the same tab and row again.
(function () {
  var KEY = 'fps-place';
  var view = function () { return document.querySelector('.view:not([hidden])'); };
  // A way to find the same button again once the screen has been drawn afresh.
  function find(el, root) {
    var data = Array.prototype.find.call(el.attributes, function (a) { return a.name.indexOf('data-') === 0; });
    if (!data) return null;
    var own = '[' + data.name + '="' + CSS.escape(data.value) + '"]';
    var box = el.parentElement.closest('[id]');
    return box && root.contains(box) && box !== root ? '#' + CSS.escape(box.id) + ' ' + own : own;
  }
  function scrolled(root) {
    var all = Array.prototype.slice.call(root.querySelectorAll('*'));
    return all.filter(function (el) { return el.scrollTop > 0; }).map(function (el) {
      var cls = el.classList[0], sel = el.id ? '#' + CSS.escape(el.id) : cls ? '.' + CSS.escape(cls) : null;
      return sel && { sel: sel, at: Array.prototype.indexOf.call(root.querySelectorAll(sel), el), top: el.scrollTop };
    }).filter(Boolean);
  }
  // What is still being put back. Leaving before it is done must not lose it.
  var pending = null;
  function save() {
    if (pending) { try { sessionStorage.setItem(KEY, JSON.stringify(pending)); } catch (e) {} return; }
    var root = view();
    if (!root) return;
    var pick = function (q) {
      return Array.prototype.map.call(root.querySelectorAll(q), function (el) { return find(el, root); }).filter(Boolean);
    };
    try {
      sessionStorage.setItem(KEY, JSON.stringify({
        path: location.pathname, hash: location.hash, y: window.scrollY,
        tabs: pick('[role="tab"][aria-selected="true"],.ap-tab[aria-selected="true"]'),
        row: pick('.ap-row[aria-current="true"]')[0] || null,
        detail: !!root.querySelector('.show-detail'),
        scroll: scrolled(root),
      }));
    } catch (e) {}
  }

  // The loading screen stays up until you are back where you were, so no other screen shows first.
  function shown() { window.__bootHold = false; if (window.__bootDone) window.__bootDone(); }

  function restore(was) {
    var pressed = false, tries = 0, moved = false;
    var end = function () { pending = null; shown(); };
    pending = was;
    // Choosing something yourself ends it; scrolling only leaves the scroll where you put it.
    var stop = function (e) { if (e.isTrusted && !(e.target.closest && e.target.closest('#boot'))) end(); };
    var scroll = function (e) { if (e.isTrusted) moved = true; };
    ['click', 'keydown'].forEach(function (n) { window.addEventListener(n, stop, { capture: true, passive: true }); });
    ['wheel', 'touchmove'].forEach(function (n) { window.addEventListener(n, scroll, { capture: true, passive: true }); });
    // Chats and lists come from the server after the page, slowly on a weak connection.
    (function step() {
      if (!pending) return;
      var root = view(), waiting = false;
      if (!root || location.hash !== was.hash) return end();
      var tab = was.tabs.map(function (q) { var el = root.querySelector(q); if (!el) waiting = true; return el; })
        .find(function (el) { return el && el.getAttribute('aria-selected') !== 'true'; });
      if (tab) { tab.click(); waiting = true; }
      else if (was.row && !pressed) {
        var row = root.querySelector(was.row);
        if (!row) waiting = true;
        else if (row.getAttribute('aria-current') !== 'true' || (was.detail && !root.querySelector('.show-detail'))) {
          row.click();
          pressed = true;
          // Choosing a row opens it on a phone; put the list back if that is what was showing.
          if (!was.detail) Array.prototype.forEach.call(root.querySelectorAll('.show-detail'), function (el) { el.classList.remove('show-detail'); });
          waiting = true;
        }
      }
      if (waiting && ++tries < 150) return setTimeout(step, 200);
      pending = null;
      if (moved) return shown();
      was.scroll.forEach(function (s) { var el = root.querySelectorAll(s.sel)[s.at]; if (el) el.scrollTop = s.top; });
      window.scrollTo(0, was.y);
      shown();
    })();
  }

  window.addEventListener('pagehide', save);
  window.addEventListener('DOMContentLoaded', function () {
    var was = null;
    try { was = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); } catch (e) {}
    var nav = performance.getEntriesByType('navigation')[0];
    if (!was || !nav || nav.type !== 'reload' || was.path !== location.pathname) return;
    window.__bootHold = true;
    // The screens sort out the address first, then the rest is put back.
    setTimeout(function () {
      if (was.hash !== location.hash) return shown();
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
      restore(was);
    }, 100);
  });
})();
