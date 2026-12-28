// Behind the scenes photos get the 24FPS logo stamped on them as they are added. It is part of the
// picture that is saved, so it shows on the About page and on any copy taken from there.
document.addEventListener('DOMContentLoaded', function () {
  var LONGEST = 1600;

  var load = function (src) {
    var img = new Image();
    img.src = src;
    return img.decode().then(function () { return img; });
  };

  function stamp(file) {
    var url = URL.createObjectURL(file);
    return Promise.all([load(url), load(BK_ASSET.stacked)]).then(function (got) {
      var photo = got[0], logo = got[1];
      var k = Math.min(1, LONGEST / Math.max(photo.naturalWidth, photo.naturalHeight));
      var canvas = document.createElement('canvas');
      canvas.width = Math.round(photo.naturalWidth * k);
      canvas.height = Math.round(photo.naturalHeight * k);
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
      // Tight in the top right corner. The About page slideshow crops from the other sides, so it stays.
      var side = Math.min(canvas.width, canvas.height), w = side * 0.12, h = w * logo.naturalHeight / logo.naturalWidth, edge = side * 0.03;
      ctx.globalAlpha = 0.9;
      ctx.drawImage(logo, canvas.width - w - edge, edge, w, h);
      URL.revokeObjectURL(url);
      return new Promise(function (ok, no) {
        canvas.toBlob(function (blob) { if (blob) ok(new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' })); else no(new Error('no picture')); }, 'image/jpeg', 0.88);
      });
    });
  }

  // Catches the chosen photo before the page reads it, and hands on the stamped one.
  var stamped = false;
  document.addEventListener('change', function (e) {
    var input = e.target;
    if (stamped || typeof BK_ASSET !== 'object' || !input.matches || !input.matches('#bt-detail input[type="file"]') || !input.files.length) return;
    var file = input.files[0];
    if (!/^image\//.test(file.type)) return;
    e.stopPropagation();
    var on = function (picked) {
      var box = new DataTransfer();
      box.items.add(picked);
      input.files = box.files;
      stamped = true;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      stamped = false;
    };
    // A photo the browser cannot redraw is added as it is.
    stamp(file).then(on, function () { on(file); });
  }, true);
});
