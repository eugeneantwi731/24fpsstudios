// Bold, italic, underline and lists, the same way in every writing box (chats, emails,
// articles, classwork, announcements, projects and forms):
//   - the words you selected stay selected when you press a button,
//   - a lit button means that format is on, and pressing it again turns it off,
//   - a screen that redraws itself while you write (a new message, someone typing)
//     puts your selection back where it was.
(function () {
  var NAMES = ['data-fmt', 'data-ch-fmt', 'data-wb-fmt', 'data-cw-fmt', 'data-cw-dfmt', 'data-an-fmt', 'data-pj-fmt', 'data-bk-fmt', 'data-fi-fmt'];
  var TOGGLES = ['bold', 'italic', 'underline', 'insertUnorderedList', 'insertOrderedList'];
  var BUTTONS = NAMES.map(function (n) { return 'button[' + n + ']'; }).join(',');
  var EDITOR = '[contenteditable="true"]';
  // Attributes that tell one writing box from another, so it can be found again after a redraw.
  var KEYS = ['data-ch-ed', 'data-an-ed', 'data-cw-dc', 'data-cw-rt', 'data-fi', 'data-wb-text', 'id'];

  var css = document.createElement('style');
  css.textContent = NAMES.map(function (n) { return 'button[' + n + '][aria-pressed="true"]'; }).join(',') +
    '{background:#FFE3EB!important;color:#D92C62!important}';
  document.head.append(css);

  function commandOf(button) {
    for (var i = 0; i < NAMES.length; i++) if (button.hasAttribute(NAMES[i])) return button.getAttribute(NAMES[i]);
  }
  // The writing box a toolbar belongs to: the nearest one around it.
  function editorOf(button) {
    for (var box = button.parentElement; box && box !== document.body; box = box.parentElement) {
      var found = box.querySelector(EDITOR);
      if (found) return found;
    }
    return null;
  }
  function editorAt(node) {
    var el = node && (node.nodeType === 1 ? node : node.parentElement);
    return el && el.closest(EDITOR);
  }
  function selectionIn(editor) {
    var s = getSelection();
    return s.rangeCount && editor.contains(s.anchorNode) && editor.contains(s.focusNode) ? s : null;
  }

  // Lights the buttons of the formats that are on where the cursor is.
  function show() {
    document.querySelectorAll(BUTTONS).forEach(function (button) {
      var command = commandOf(button);
      if (TOGGLES.indexOf(command) < 0) return;
      var editor = editorOf(button), on = false;
      if (editor && selectionIn(editor)) { try { on = document.queryCommandState(command); } catch (e) {} }
      if (button.getAttribute('aria-pressed') !== String(on)) button.setAttribute('aria-pressed', String(on));
    });
  }
  function showSoon() { setTimeout(show, 0); }

  // Where the selection is, counted in characters, so it survives the box being drawn again.
  function offsetOf(editor, node, at) {
    var r = document.createRange();
    r.selectNodeContents(editor);
    r.setEnd(node, at);
    return r.toString().length;
  }
  function pointAt(editor, offset) {
    var walk = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT), node, last = null;
    while ((node = walk.nextNode())) {
      if (offset <= node.length) return [node, offset];
      offset -= node.length;
      last = node;
    }
    return last ? [last, last.length] : [editor, 0];
  }
  var place = null;
  function note() {
    var s = getSelection();
    var editor = s.rangeCount && editorAt(s.anchorNode);
    if (!editor || !selectionIn(editor)) return;
    editor._fmtRange = s.getRangeAt(0).cloneRange();
    var key = KEYS.find(function (k) { return editor.hasAttribute(k); });
    if (!key) return;
    var on = {};
    TOGGLES.slice(0, 3).forEach(function (c) { on[c] = document.queryCommandState(c); });
    place = {
      editor: editor,
      find: '[' + key + '="' + CSS.escape(editor.getAttribute(key)) + '"]',
      text: editor.textContent,
      from: offsetOf(editor, s.anchorNode, s.anchorOffset),
      to: offsetOf(editor, s.focusNode, s.focusOffset),
      on: on,
    };
  }
  document.addEventListener('selectionchange', function () {
    // While a redraw is swapping the box out, what was noted before it must not be lost.
    if (!place || place.editor.isConnected) { note(); show(); }
  });
  // Choosing something else is not a redraw: forget the place.
  document.addEventListener('focusout', function (e) {
    var editor = place && place.editor;
    if (e.target !== editor) return;
    setTimeout(function () { if (place && place.editor === editor && editor.isConnected && document.activeElement !== editor) place = null; }, 0);
  });
  new MutationObserver(function () {
    if (!place || place.editor.isConnected) return;
    var was = place;
    var editor = document.querySelector(was.find);
    place = null;
    if (!editor || editor.textContent !== was.text) return;
    var elsewhere = document.activeElement;
    if (elsewhere && elsewhere !== editor && elsewhere !== document.body) return;
    editor.focus({ preventScroll: true });
    var a = pointAt(editor, was.from), b = pointAt(editor, was.to);
    getSelection().setBaseAndExtent(a[0], a[1], b[0], b[1]);
    // Bold or italic switched on for the next words stays on.
    if (was.from === was.to) Object.keys(was.on).forEach(function (c) {
      if (document.queryCommandState(c) !== was.on[c]) document.execCommand(c);
    });
    note();
    show();
  }).observe(document.documentElement, { childList: true, subtree: true });

  // Pressing a button must not take the selection away.
  document.addEventListener('mousedown', function (e) {
    if (e.target.closest && e.target.closest(BUTTONS)) e.preventDefault();
  }, true);
  // One handler for every toolbar. It leaves a selection that is already in the box alone:
  // putting it back again is what used to stop bold and italic from switching off.
  document.addEventListener('click', function (e) {
    var button = e.target.closest && e.target.closest(BUTTONS);
    if (!button) return;
    var command = commandOf(button);
    var editor = TOGGLES.indexOf(command) >= 0 && editorOf(button);
    if (!editor) { showSoon(); return; }
    e.preventDefault();
    e.stopPropagation();
    if (document.activeElement !== editor) editor.focus({ preventScroll: true });
    if (!selectionIn(editor)) {
      var range = editor._fmtRange;
      if (!range || !editor.contains(range.startContainer)) {
        range = document.createRange();
        range.selectNodeContents(editor);
        range.collapse(false);
      }
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    }
    document.execCommand(command);
    // Screens save what is written when they hear this.
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    note();
    show();
  }, true);
  document.addEventListener('keyup', showSoon);
})();
