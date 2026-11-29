// 휴대폰 문제 진단: 오류·입력 이벤트를 서버(/log)로 보낸다. 입력한 글자 내용은 보내지 않는다(글자 수만).
(function () {
  var SERVER = 'https://gyaru-forest-plaza.choose-c.workers.dev/log';
  var q = [];
  var sid = Math.random().toString(36).slice(2, 8);
  function log(type, data) {
    q.push({ t: Math.round(performance.now()), type: type, data: data });
    if (q.length > 40) q.shift();
  }
  function flush() {
    if (!q.length) return;
    var body = JSON.stringify({ sid: sid, w: innerWidth, h: innerHeight, dpr: devicePixelRatio, ev: q });
    q = [];
    try {
      navigator.sendBeacon ? navigator.sendBeacon(SERVER, body) : fetch(SERVER, { method: 'POST', body: body, keepalive: true });
    } catch (e) {}
  }
  setInterval(flush, 3000);
  addEventListener('pagehide', flush);
  addEventListener('visibilitychange', function () {
    if (document.hidden) flush();
  });
  addEventListener('error', function (e) {
    log('error', String(e.message || e.type).slice(0, 200) + ' @' + String(e.filename || '').split('/').pop() + ':' + e.lineno);
  });
  addEventListener('unhandledrejection', function (e) {
    log('reject', String(e.reason && (e.reason.message || e.reason)).slice(0, 200));
  });
  var gl = 'no';
  try {
    var c = document.createElement('canvas');
    gl = c.getContext('webgl2') ? 'webgl2' : c.getContext('webgl') ? 'webgl1' : 'none';
  } catch (e) {}
  log('boot', { gl: gl, kakao: /KAKAOTALK/i.test(navigator.userAgent) });
  addEventListener('DOMContentLoaded', function () {
    var inp = document.getElementById('start-name');
    if (!inp) return log('no-input', '');
    ['focus', 'blur', 'compositionstart', 'compositionend', 'touchstart', 'click'].forEach(function (ev) {
      inp.addEventListener(ev, function () {
        log('name-' + ev, inp.value.length);
      });
    });
    inp.addEventListener('input', function () {
      log('name-input', inp.value.length);
    });
    inp.addEventListener('keydown', function (e) {
      log('name-keydown', e.keyCode + (e.defaultPrevented ? ' prevented' : ''));
    });
    // 입력칸을 눌렀는데 다른 게 위에 덮여 있는지
    document.addEventListener(
      'touchstart',
      function (e) {
        var t = e.target;
        var start = document.getElementById('start');
        if (start && !start.classList.contains('hidden')) log('touch', (t.id || t.tagName) + '');
      },
      { passive: true, capture: true }
    );
    setTimeout(function () {
      var s = document.getElementById('start');
      var r = inp.getBoundingClientRect();
      var top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      log('start-state', { shown: s && !s.classList.contains('hidden'), top: top && (top.id || top.tagName), us: getComputedStyle(inp).webkitUserSelect || getComputedStyle(inp).userSelect });
      flush();
    }, 2500);
  });
})();
