// Every password box can be read back: a Show button beside any that does not already have one.
(function () {
  var css = document.createElement('style');
  css.textContent = '.pw-show{flex:none;padding:6px 0 6px 10px;border:0;background:none;font:800 12.5px Raleway,Arial,sans-serif;color:#77727f;cursor:pointer}';
  document.head.append(css);
  function dress() {
    document.querySelectorAll('input[type="password"]:not([data-pw])').forEach(function (input) {
      input.setAttribute('data-pw', '');
      var box = input.parentElement;
      if (!box || box.querySelector('.peek')) return;
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'pw-show';
      button.textContent = 'Show';
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', function (e) {
        e.preventDefault();
        var shown = input.type === 'password';
        input.type = shown ? 'text' : 'password';
        input.spellcheck = false;
        button.textContent = shown ? 'Hide' : 'Show';
        button.setAttribute('aria-pressed', String(shown));
      });
      input.after(button);
    });
  }
  function start() {
    dress();
    new MutationObserver(dress).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
