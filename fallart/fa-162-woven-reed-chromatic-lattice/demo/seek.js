/* FallArt 约定：URL 参数 ?t=<秒> 跳到该时间点并暂停；?t= 不带值或没有该参数时正常播放。
   做法：接管 performance.now 与 requestAnimationFrame，用虚拟时钟从 0 快进到 t（不改 demo 自身逻辑）。 */
(function () {
  var q = new URLSearchParams(location.search);
  if (!q.has('t')) return;
  var raw = (q.get('t') || '').trim();
  if (raw === '') return;
  var target = parseFloat(raw);
  if (!isFinite(target) || target < 0) return;
  var STEP = 1000 / 30, targetMs = target * 1000;
  var vnow = 0, frozen = false, cbs = new Map(), nextId = 1;
  var nativeRAF = window.requestAnimationFrame.bind(window);
  performance.now = function () { return vnow; };
  if (window.Date) { var base = Date.now(); Date.now = function () { return base + vnow; }; }
  window.requestAnimationFrame = function (cb) { var id = nextId++; cbs.set(id, cb); return id; };
  window.cancelAnimationFrame = function (id) { cbs.delete(id); };
  function runFrame() { var list = Array.from(cbs.values()); cbs.clear(); list.forEach(function (cb) { try { cb(vnow); } catch (e) { console.error(e); } }); }
  function advance() {
    if (vnow >= targetMs) { frozen = true; runFrame(); return; }
    vnow = Math.min(targetMs, vnow + STEP);
    runFrame();
    setTimeout(advance, 0);
  }
  function start() { setTimeout(advance, 0); }
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
})();
