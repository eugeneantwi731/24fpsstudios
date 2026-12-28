// Messages from the admin and Crew show in the app's own box, not the browser's.
window.alert = function (message) {
  var box = document.getElementById('app-notice');
  if (!box) {
    var style = document.createElement('style');
    style.textContent = '#app-notice{position:fixed;inset:0;margin:auto;height:fit-content;width:min(380px,calc(100vw - 32px));border:0;border-radius:20px;padding:22px;background:#fff;color:#1A1A1A;font:600 15px/1.55 "Raleway",sans-serif;box-shadow:0 24px 54px -18px rgba(26,26,26,.45)}'
      + '#app-notice::backdrop{background:rgba(26,26,26,.4)}#app-notice p{margin:0;white-space:pre-line;overflow-wrap:anywhere}#app-notice form{display:flex;justify-content:flex-end;margin:18px 0 0}'
      + '#app-notice button{height:40px;padding:0 24px;border:0;border-radius:99px;background:#1A1A1A;color:#fff;font:800 14px "Raleway",sans-serif;cursor:pointer}';
    document.head.appendChild(style);
    box = document.createElement('dialog');
    box.id = 'app-notice';
    box.innerHTML = '<p></p><form method="dialog"><button>OK</button></form>';
    // Clicks here stay here, so the screen behind does not treat them as "outside".
    ['click', 'pointerdown'].forEach(function (t) { box.addEventListener(t, function (e) { e.stopPropagation(); }); });
    document.body.appendChild(box);
  }
  box.querySelector('p').textContent = String(message);
  if (!box.open) box.showModal();
};

// "Sending…" while an email goes, then "Sent". A failure shows in the message box instead.
window.sendingNote = function (job) {
  var note = document.getElementById('app-sending');
  if (!note) {
    note = document.createElement('div');
    note.id = 'app-sending';
    note.setAttribute('role', 'status');
    note.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:600;padding:12px 20px;border-radius:14px;background:#1A1A1A;color:#fff;font:800 14px "Raleway",sans-serif;box-shadow:0 18px 40px -16px rgba(0,0,0,.5)';
    document.body.appendChild(note);
  }
  var button = document.activeElement && document.activeElement.matches('[data-ac-send]') ? document.activeElement : null;
  var label = button && button.textContent;
  if (button) { button.disabled = true; button.textContent = 'Sending…'; }
  clearTimeout(note.timer);
  note.textContent = 'Sending…';
  // A button that already says it is enough: one "Sending…" on screen, not two.
  note.hidden = [].some.call(document.querySelectorAll('button'), function (b) { return b.textContent.trim() === 'Sending…'; });
  return job.then(function (ok) {
    if (button) { button.disabled = false; button.textContent = label; }
    note.textContent = 'Sent';
    note.hidden = false;
    if (ok) note.timer = setTimeout(function () { note.hidden = true; }, 3000);
    else note.hidden = true;
    return ok;
  });
};

// Writing an email: a missing field is marked where it is, as in Gmail or Outlook. No pop-up.
(function () {
  function mark(field, words) {
    var at = field.closest('.ac-row') || field;
    var tip = document.createElement('p');
    tip.className = 'ac-miss';
    tip.setAttribute('role', 'alert');
    tip.textContent = words;
    tip.style.cssText = 'margin:6px 0 0;font-size:13px;font-weight:800;color:#C0184A';
    at.after(tip);
    field.setAttribute('aria-invalid', 'true');
    var clear = function () { tip.remove(); field.removeAttribute('aria-invalid'); field.removeEventListener('input', clear); };
    field.addEventListener('input', clear);
  }
  document.addEventListener('click', function (e) {
    var send = e.target.closest && e.target.closest('[data-ac-send]');
    if (!send) return;
    var box = send.parentElement;
    while (box && !box.querySelector('.ac-body')) box = box.parentElement;
    if (!box) return;
    box.querySelectorAll('.ac-miss').forEach(function (t) { t.remove(); });
    var missing = [];
    box.querySelectorAll('.ac-row input').forEach(function (field) {
      var value = field.value.trim();
      var to = /(^|-)to$/.test(field.id);
      if (to && !/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(value)) missing.push([field, value ? 'This email address does not look right.' : 'Add who it is for.']);
      else if (!to && !value) missing.push([field, 'Add a subject.']);
    });
    var body = box.querySelector('.ac-body');
    if (!body.textContent.trim()) missing.push([body, 'Write a message.']);
    if (!missing.length) return;
    // Nothing is sent, and the screen's own handler never runs.
    e.preventDefault();
    e.stopImmediatePropagation();
    missing.forEach(function (m) { mark(m[0], m[1]); });
    missing[0][0].focus();
  }, true);
})();

// "Are you sure?" inside the system, not a browser box. Resolves true only for Yes; Escape means no.
// A third choice, when given, resolves 'other'.
window.ask = function (question, yes, other) {
  return new Promise(function (resolve) {
    var d = document.createElement('dialog');
    d.id = 'app-ask';
    d.style.cssText = 'position:fixed;inset:0;margin:auto;height:fit-content;max-width:min(420px,calc(100vw - 32px));border:0;border-radius:18px;padding:22px;box-shadow:0 24px 60px -20px rgba(26,26,26,.5);font:600 15px/1.55 Raleway,Arial,sans-serif;color:#1A1A1A';
    var words = document.createElement('p');
    words.style.margin = '0';
    words.textContent = question;
    var row = document.createElement('div');
    row.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:flex-end;gap:10px;margin-top:18px';
    if (other) { row.style.flexDirection = 'column-reverse'; d.style.width = 'min(340px,calc(100vw - 32px))'; }
    var done = function (answer) { d.close(); d.remove(); resolve(answer); };
    var plain = 'background:#fff;color:#1A1A1A;box-shadow:inset 0 0 0 1.5px #E4E1E8';
    [['Cancel', false, plain]].concat(other ? [[other, 'other', plain]] : [], [[yes || 'Yes', true, 'background:#D92C62;color:#fff']]).forEach(function (b) {
      var button = document.createElement('button');
      button.type = 'button';
      button.textContent = b[0];
      button.style.cssText = 'border:0;border-radius:99px;padding:10px 20px;font:800 14px Raleway,Arial,sans-serif;cursor:pointer;' + b[2];
      button.addEventListener('click', function () { done(b[1]); });
      row.append(button);
    });
    d.addEventListener('cancel', function (e) { e.preventDefault(); done(false); });
    d.append(words, row);
    document.body.append(d);
    d.showModal();
  });
};
