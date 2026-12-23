/* Experience: a hand-drawn red thread that draws itself as you scroll,
   running through every entry dot. */
(function () {
  'use strict';

  var trail = document.querySelector('[data-trail]');
  if (!trail) return;
  var svg = trail.querySelector('.trail__svg');
  var path = trail.querySelector('.trail__line');
  var dots = Array.prototype.slice.call(trail.querySelectorAll('.entry__dot'));
  if (!svg || !path || !dots.length) return;

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var total = 0, stops = [], current = 0, target = 0, ticking = false, anim = 0;

  // small deterministic "hand wobble" so the thread looks the same on every load
  function wobble(i) { return ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1; }

  function build() {
    var box = trail.getBoundingClientRect();
    // offset* ignores CSS transforms, so the scroll-reveal slide doesn't skew the positions
    var pts = dots.map(function (d) {
      var entry = d.offsetParent;
      return { x: entry.offsetLeft + d.offsetLeft + d.offsetWidth / 2, y: entry.offsetTop + d.offsetTop + d.offsetHeight / 2 };
    });
    var x0 = pts[0].x;
    svg.setAttribute('viewBox', '0 0 ' + box.width + ' ' + box.height);

    // start a little above the first dot, end with a loose curl below the last
    var startY = Math.max(0, pts[0].y - 70);
    var d = 'M' + x0 + ' ' + startY;
    var prev = { x: x0, y: startY };
    var all = [{ x: x0, y: startY }].concat(pts);

    for (var i = 1; i < all.length; i++) {
      var p = all[i], len = p.y - prev.y, sway = (wobble(i) * 8 + 6) * (i % 2 ? 1 : -1);
      d += ' C' + (prev.x + sway) + ' ' + (prev.y + len * 0.3) + ' ' + (p.x - sway * 0.9) + ' ' + (p.y - len * 0.3) + ' ' + p.x + ' ' + p.y;
      prev = p;
    }
    var last = pts[pts.length - 1], endY = Math.min(box.height - 6, last.y + 90);
    d += ' C' + (last.x + 14) + ' ' + (last.y + 30) + ' ' + (last.x - 16) + ' ' + (endY - 20) + ' ' + (last.x + 2) + ' ' + endY;
    d += ' c4 6 12 4 9 -4 c-3 -6 -12 -3 -9 3';   // tiny curl at the tail
    path.setAttribute('d', d);

    total = path.getTotalLength();
    path.style.strokeDasharray = total;

    // map each dot's y to a length along the path, by bisection
    stops = [{ y: startY, len: 0 }];
    pts.forEach(function (pt) { stops.push({ y: pt.y, len: lengthAtY(pt.y, total) }); });
    stops.push({ y: endY, len: total });
    update(true);
  }

  function lengthAtY(y, max) {
    var lo = 0, hi = max;
    for (var i = 0; i < 22; i++) {
      var mid = (lo + hi) / 2;
      if (path.getPointAtLength(mid).y < y) lo = mid; else hi = mid;
    }
    return hi;
  }

  function lenForTip(tipY) {
    if (tipY <= stops[0].y) return 0;
    for (var i = 1; i < stops.length; i++) {
      if (tipY <= stops[i].y) {
        var a = stops[i - 1], b = stops[i], u = (tipY - a.y) / (b.y - a.y || 1);
        return a.len + (b.len - a.len) * u;
      }
    }
    return total;
  }

  function measureTarget() {
    var box = trail.getBoundingClientRect();
    var tipY = window.innerHeight * 0.68 - box.top;      // the pen sits ~2/3 down the screen
    target = reduce.matches ? total : lenForTip(tipY);
  }

  function paint() {
    path.style.strokeDashoffset = total - current;
    dots.forEach(function (d, i) { d.classList.toggle('is-on', current >= stops[i + 1].len - 2); });
  }

  function update(snap) {
    measureTarget();
    if (snap || reduce.matches) { current = target; paint(); return; }
    if (!anim) anim = requestAnimationFrame(step);
  }

  function step() {
    anim = 0;
    current += (target - current) * 0.12;     // the pen eases after the scroll
    if (Math.abs(target - current) < 0.5) current = target; else anim = requestAnimationFrame(step);
    paint();
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; update(false); });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { build(); });
  if ('ResizeObserver' in window) new ResizeObserver(function () { build(); }).observe(trail);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
  if (reduce.addEventListener) reduce.addEventListener('change', function () { update(true); });
  build();
})();
