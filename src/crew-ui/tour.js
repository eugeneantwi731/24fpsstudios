// A short tour of Crew on someone's first visit: it lights up each part of the menu and says what it is for.
// Skipping or finishing is remembered on the account, and Settings can play it again.
document.addEventListener('DOMContentLoaded', function () {
  if (typeof CREW === 'undefined') return;
  var ALL = [
    ['', 'Welcome to Crew', 'This is where the 24fps team learns, makes things and talks. Here is a quick look round.'],
    ['home', 'Home', 'Announcements and what is waiting for you.'],
    ['classroom', 'Classroom', 'Lessons and challenges. You hand in your work here and get feedback.'],
    ['messages', 'Crew chat', 'Talk to the whole crew, a group or one person.'],
    ['productions', 'Productions', 'The films and projects we are making, and who is on them.'],
    ['dues', 'Dues', 'What you owe, what you have paid and your receipts.'],
    ['members', 'Members', 'Everyone on the team. Open a card to see who they are.'],
    ['profile', 'My profile', 'Your photo, bio and links, as others see them.'],
    ['brand', 'Brand kit', 'Logos, colours and the things we print.'],
    ['showcase', 'Showcase', 'Finished work from the crew.']
  ];
  var css = document.createElement('style');
  css.textContent = '.tour{position:fixed;inset:0;z-index:3000}.tour-hole{position:fixed;border-radius:12px;box-shadow:0 0 0 2px #fff,0 0 0 9999px rgba(20,18,24,.66);transition:top .25s,left .25s,width .25s,height .25s}.tour-card{position:fixed;width:min(320px,calc(100vw - 32px));background:#fff;color:#1a1a1a;border-radius:18px;padding:20px;box-shadow:0 18px 50px rgba(0,0,0,.28)}.tour-card h2{margin:0 0 6px;font-size:19px;font-weight:900}.tour-card p{margin:0;font-size:14px;line-height:1.55;color:#55515c}.tour-foot{display:flex;align-items:center;gap:8px;margin-top:18px}.tour-count{font-size:12px;font-weight:700;color:#77727f;margin-right:auto}.tour-foot button{border:0;border-radius:999px;font:inherit;font-size:13px;font-weight:800;padding:10px 16px;cursor:pointer}.tour-back{background:#f3f1f6;color:#1a1a1a}.tour-next{background:var(--pink,#D92C62);color:#fff}.tour-skip{position:absolute;top:14px;right:14px;border:0;background:none;font:inherit;font-size:12px;font-weight:800;color:#77727f;cursor:pointer}.tour-card h2{padding-right:44px}@media (prefers-reduced-motion:reduce){.tour-hole{transition:none}}';
  document.head.append(css);

  var link = function (route) { return document.querySelector('aside nav a[data-route="' + route + '"]'); };
  var shown = function (el) { return !!el && !el.hidden && getComputedStyle(el).display !== 'none'; };

  function start() {
    if (document.querySelector('.tour')) return;
    // Only the parts this person has in their menu.
    var steps = ALL.filter(function (s) { return !s[0] || shown(link(s[0])); });
    var at = 0;
    var box = document.createElement('div');
    box.className = 'tour';
    box.innerHTML = '<div class="tour-hole"></div><div class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-t"><button type="button" class="tour-skip">Skip</button><h2 id="tour-t"></h2><p></p><div class="tour-foot"><span class="tour-count"></span><button type="button" class="tour-back">Back</button><button type="button" class="tour-next"></button></div></div>';
    document.body.append(box);
    var hole = box.querySelector('.tour-hole'), card = box.querySelector('.tour-card'), next = box.querySelector('.tour-next');

    function place() {
      var el = steps[at][0] ? link(steps[at][0]) : null;
      var r = el && el.getBoundingClientRect();
      // On a phone the menu is tucked away, so the card explains on its own.
      var lit = r && r.right > 0 && r.width > 0 && window.innerWidth > 900;
      if (lit) el.scrollIntoView({ block: 'nearest' }), r = el.getBoundingClientRect();
      var s = hole.style;
      s.left = (lit ? r.left : window.innerWidth / 2) + 'px';
      s.top = (lit ? r.top : window.innerHeight / 2) + 'px';
      s.width = (lit ? r.width : 0) + 'px';
      s.height = (lit ? r.height : 0) + 'px';
      s.visibility = 'visible';
      var w = card.offsetWidth, h = card.offsetHeight;
      card.style.left = (lit ? r.right + 18 : (window.innerWidth - w) / 2) + 'px';
      card.style.top = Math.max(16, lit ? Math.min(r.top - 12, window.innerHeight - h - 16) : (window.innerHeight - h) / 2) + 'px';
    }
    function draw() {
      box.querySelector('h2').textContent = steps[at][1];
      box.querySelector('p').textContent = steps[at][2];
      box.querySelector('.tour-count').textContent = at ? at + ' of ' + (steps.length - 1) : '';
      box.querySelector('.tour-back').hidden = !at;
      next.textContent = at === 0 ? 'Show me' : at === steps.length - 1 ? 'Done' : 'Next';
      place();
      next.focus();
    }
    function end() {
      window.removeEventListener('resize', place);
      document.removeEventListener('keydown', key, true);
      box.remove();
      if (typeof obMark === 'function') obMark('tour');
    }
    function key(e) {
      if (e.key === 'Escape') { e.stopPropagation(); end(); }
    }
    next.addEventListener('click', function () { if (at === steps.length - 1) end(); else { at++; draw(); } });
    box.querySelector('.tour-back').addEventListener('click', function () { at--; draw(); });
    box.querySelector('.tour-skip').addEventListener('click', end);
    window.addEventListener('resize', place);
    document.addEventListener('keydown', key, true);
    draw();
  }

  var settings = document.querySelector('[data-view="settings"]');
  if (settings) {
    var again = document.createElement('button');
    again.type = 'button';
    again.className = 'btn2';
    again.textContent = 'Take the tour again';
    again.style.marginTop = '18px';
    again.addEventListener('click', function () { location.hash = '#home'; setTimeout(start, 250); });
    settings.append(again);
  }

  if (CREW.signedIn && !CREW.pickName && !CREW.newEmail && !CREW.emailGone && !(CREW.prefs && CREW.prefs.ob && CREW.prefs.ob.tour)) setTimeout(start, 600);
});
