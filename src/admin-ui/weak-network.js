// On a weak connection a request says what is wrong in plain words, and does not wait for ever.
(function () {
  var real = window.fetch.bind(window);
  var LONG = 60000;
  window.fetch = function (input, options) {
    var url = typeof input === 'string' ? input : (input && (input.url || input.href)) || '';
    var mine = url.indexOf('/api/') === 0 || url.indexOf(location.origin + '/api/') === 0;
    if (!mine || (options && options.signal)) return real(input, options);
    var stop = new AbortController(), late = false;
    var timer = setTimeout(function () { late = true; stop.abort(); }, LONG);
    return real(input, Object.assign({}, options, { signal: stop.signal })).then(function (answer) {
      clearTimeout(timer);
      return answer;
    }, function (error) {
      clearTimeout(timer);
      if (late) throw new Error('The network is taking too long. Check whether it went through before you try again.');
      if (error instanceof TypeError) throw new Error('No connection. Check your internet and try again.');
      throw error;
    });
  };
})();
