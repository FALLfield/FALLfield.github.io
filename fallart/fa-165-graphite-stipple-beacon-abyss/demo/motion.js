/* FallArt 约定：响应 prefers-reduced-motion。
   系统开启「减弱动效」时：demo 停在代表帧（data-reduced-motion-t，默认 6 秒）并暂停；未开启时不改变 demo 行为。
   做法与 seek.js 相同：接管 performance.now / requestAnimationFrame，用虚拟时钟从 0 快进到代表帧后冻结。
   若 URL 带 ?t=<秒>（seek.js 接管），本脚本不介入。 */
(function () {
  var q = new URLSearchParams(location.search);
  if (q.has('t') && (q.get('t') || '').trim() !== '') return;
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  if (!mq || !mq.matches) return;
  var attr = document.documentElement.getAttribute('data-reduced-motion-t');
  var target = parseFloat(attr);
  if (!isFinite(target) || target < 0) target = 6;
  var STEP = 1000 / 30, targetMs = target * 1000;
  var vnow = 0, cbs = new Map(), nextId = 1;
  performance.now = function () { return vnow; };
  window.requestAnimationFrame = function (cb) { var id = nextId++; cbs.set(id, cb); return id; };
  window.cancelAnimationFrame = function (id) { cbs.delete(id); };
  function runFrame() { var list = Array.from(cbs.values()); cbs.clear(); list.forEach(function (cb) { try { cb(vnow); } catch (e) { console.error(e); } }); }
  function markPausedUI() {
    // 统一把播放控件显示成暂停态（各 demo 的控件写法不同，这里按常见约定逐一设置）
    try {
      document.body.classList.add('paused');
      var btns = document.querySelectorAll('#play, #playback, .play-toggle');
      btns.forEach(function (b) {
        b.classList.add('paused');
        b.setAttribute('data-paused', 'true');
        var zh = /[\u4e00-\u9fff]/.test(b.getAttribute('aria-label') || '');
        var lab = zh ? '继续播放' : 'Play';
        b.setAttribute('aria-label', lab); b.title = lab;
      });
      document.querySelectorAll('#status, .status, #live-label, #play-label').forEach(function (el) {
        el.setAttribute('data-paused', '');
        var leaf = el.children.length ? el.lastElementChild : el;
        var t = (leaf.textContent || '').trim();
        if (/^(Playing|Live|PLAYING)$/i.test(t)) leaf.textContent = 'Paused';
        else if (/^(Pause|PAUSE)$/.test(t)) leaf.textContent = 'Still';
      });
    } catch (e) { console.error(e); }
  }
  function advance() {
    if (vnow >= targetMs) { runFrame(); document.documentElement.setAttribute('data-reduced-motion', 'frozen'); markPausedUI(); return; }
    vnow = Math.min(targetMs, vnow + STEP);
    runFrame();
    setTimeout(advance, 0);
  }
  function start() { setTimeout(advance, 0); }
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
})();
