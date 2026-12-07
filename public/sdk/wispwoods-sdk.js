/* Wispwoods game bridge. Wispwoods adds this script to every game's index.html automatically.
   Games use window.Wispwoods: ready(), load(), save(data), submitScore(n), getScores(n).
   Calls go to the Wispwoods page around the game, which saves to the signed-in profile. */
(function () {
  if (window.Wispwoods || window.parent === window) return;
  var pending = {}, next = 0;
  function call(method, arg) {
    return new Promise(function (resolve, reject) {
      var id = ++next;
      pending[id] = { resolve: resolve, reject: reject };
      window.parent.postMessage({ wispwoods: 1, id: id, method: method, arg: arg }, '*');
      setTimeout(function () {
        if (pending[id]) { delete pending[id]; reject(new Error('Wispwoods did not answer')); }
      }, 15000);
    });
  }
  window.addEventListener('message', function (e) {
    if (e.source !== window.parent) return;
    var d = e.data;
    if (!d || d.wispwoods !== 1 || !pending[d.id]) return;
    var p = pending[d.id];
    delete pending[d.id];
    if (d.error) p.reject(new Error(d.error)); else p.resolve(d.result);
  });
  window.Wispwoods = {
    ready: function () { return call('ready'); },
    load: function () { return call('load'); },
    save: function (data) { return call('save', data); },
    submitScore: function (score) { return call('submitScore', score); },
    getScores: function (limit) { return call('getScores', limit); }
  };
})();
