// Formatting comes from what people type, as in a phone messenger:
// *bold*, _italic_, ~crossed out~, and lines starting "- " become a list.
window.typedFormat = function (html) {
  var mark = function (tag, sign) {
    var s = '\\' + sign;
    return [new RegExp('(^|[\\s(])' + s + '(?=\\S)([^' + s + '\\n]*[^\\s' + s + '])' + s + '(?=$|[\\s).,!?:;]|&nbsp;)', 'g'), '$1<' + tag + '>$2</' + tag + '>'];
  };
  var marks = [mark('b', '*'), mark('i', '_'), mark('s', '~')];
  var linked = 0;
  // The faded signs seen while typing are not part of the message.
  html = String(html).replace(/<span[^>]*\sdata-md=[^>]*>[^<]*<\/span>/g, '').replace(/\u200b/g, '');
  // Only words are changed: never tags, links or web addresses.
  var out = String(html).split(/(<[^>]*>)/).map(function (part, i) {
    if (i % 2) {
      if (/^<a[\s>]/i.test(part)) linked++;
      else if (/^<\/a>/i.test(part)) linked--;
      return part;
    }
    if (linked > 0) return part;
    return part.split(/(https?:\/\/\S+?(?=$|\s|&nbsp;))/).map(function (bit, j) {
      if (j % 2) return bit;
      return marks.reduce(function (text, m) { return text.replace(m[0], m[1]); }, bit);
    }).join('');
  }).join('');

  var item = /^\s*-(?:\s|&nbsp;)+/;
  var lines = out.replace(/<div><br><\/div>/g, '<br>').replace(/<div>/g, '<br>').replace(/<\/div>/g, '').split(/<br\s*\/?>/);
  if (!lines.some(function (l) { return item.test(l); })) return out;
  var made = '', list = false, words = false;
  lines.forEach(function (line) {
    if (item.test(line)) {
      made += (list ? '' : '<ul>') + '<li>' + line.replace(item, '') + '</li>';
      list = true;
      words = false;
    } else {
      made += (list ? '</ul>' : words ? '<br>' : '') + line;
      list = false;
      words = true;
    }
  });
  return made + (list ? '</ul>' : '');
};
