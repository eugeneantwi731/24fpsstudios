// On a phone the back button closes what is open on top of a list (a chat, a person,
// a class) instead of leaving the screen. Opening one adds a step to go back to.
(function () {
  var phone = window.matchMedia('(max-width:900px)');
  var at = '', was = false;
  var ours = function () { return !!(history.state && history.state.fpsOpen); };
  function back() {
    if (!phone.matches) return null;
    var open = [].find.call(document.querySelectorAll('.show-detail'), function (el) {
      return !el.closest('[hidden]') && el.querySelector('.ad-back');
    });
    return open ? open.querySelector('.ad-back') : null;
  }
  function look() {
    var open = !!back();
    if (open === was) return;
    was = open;
    if (open) {
      at = location.hash;
      if (!ours()) history.pushState({ fpsOpen: 1 }, '');
    } else if (ours()) history.back(); // closed on screen: its step goes too
  }
  window.addEventListener('popstate', function () {
    // A different address means another screen was chosen, which is not our business.
    var button = !ours() && location.hash === at && back();
    if (button) button.click();
  });
  new MutationObserver(look).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  look();
})();
