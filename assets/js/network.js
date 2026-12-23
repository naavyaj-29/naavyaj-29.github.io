/* Hero: a loose network of ink dots that drifts slowly, leans away from the
   cursor, and every so often a small "outbreak" spreads along the lines
   (ink = susceptible, tomato = infected, moss = recovered). */
(function () {
  'use strict';

  var canvas = document.getElementById('net');
  if (!canvas || !canvas.getContext) return;
  var hero = canvas.parentElement;
  var ctx = canvas.getContext('2d');
  var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  var INK = [43, 38, 32], TOMATO = [212, 67, 43], MOSS = [90, 107, 58];
  var S = 0, I = 1, R = 2;

  var w = 0, h = 0, dpr = 1, link = 130;
  var nodes = [], edges = [], spreads = [], rings = [];
  var pointer = { x: -9999, y: -9999, on: false };
  var running = false, visible = true, raf = 0, last = 0;
  var clock = 0, nextOutbreak = 1.2, spreadTimer = 0, outbreakCount = 0, outbreakCap = 0;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rgba(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')'; }

  function makeNode() {
    var a = Math.random() * Math.PI * 2, sp = rand(5, 13);
    return { x: rand(0, w), y: rand(0, h), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, ox: 0, oy: 0,
             r: rand(2.2, 3.8), state: S, t: 0, recoverAt: 0 };
  }

  function resize() {
    var rect = hero.getBoundingClientRect();
    var nw = Math.max(1, rect.width), nh = Math.max(1, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(nw * dpr);
    canvas.height = Math.round(nh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var count = Math.max(22, Math.min(64, Math.round((nw * nh) / 15500)));
    link = Math.max(95, Math.min(150, nw / 7));
    if (!nodes.length) {
      w = nw; h = nh;
      for (var i = 0; i < count; i++) nodes.push(makeNode());
    } else {
      var sx = nw / w, sy = nh / h;
      nodes.forEach(function (n) { n.x *= sx; n.y *= sy; });
      w = nw; h = nh;
      while (nodes.length < count) nodes.push(makeNode());
      if (nodes.length > count) nodes.length = count;
    }
    if (!running) draw();
  }

  function buildEdges() {
    edges.length = 0;
    var L2 = link * link;
    for (var i = 0; i < nodes.length; i++) {
      for (var j = i + 1; j < nodes.length; j++) {
        var dx = nodes[i].x - nodes[j].x, dy = nodes[i].y - nodes[j].y, d2 = dx * dx + dy * dy;
        if (d2 < L2) edges.push([i, j, Math.sqrt(d2)]);
      }
    }
  }

  function neighbours(i) {
    var out = [];
    for (var k = 0; k < edges.length; k++) {
      if (edges[k][0] === i) out.push(edges[k][1]);
      else if (edges[k][1] === i) out.push(edges[k][0]);
    }
    return out;
  }

  function infect(n) {
    if (n.state !== S) return;
    n.state = I; n.t = clock; n.recoverAt = clock + rand(4.5, 6.5);
    rings.push({ x: n.x, y: n.y, t: clock });
  }

  function startOutbreak() {
    var pool = [];
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].state === S && neighbours(i).length >= 2) pool.push(nodes[i]);
    }
    if (!pool.length) return;
    infect(pool[(Math.random() * pool.length) | 0]);
    outbreakCount = 1; outbreakCap = 7 + ((Math.random() * 4) | 0);
  }

  function anyActive() {
    for (var i = 0; i < nodes.length; i++) if (nodes[i].state === I) return true;
    return spreads.length > 0;
  }

  function spreadStep() {
    if (outbreakCount >= outbreakCap) return;
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.state !== I || clock - n.t < 0.8) continue;
      var nb = neighbours(i);
      for (var k = 0; k < nb.length; k++) {
        var m = nodes[nb[k]];
        if (m.state !== S || m.pending || outbreakCount >= outbreakCap) continue;
        if (Math.random() < 0.38) {
          m.pending = true; outbreakCount++;
          spreads.push({ a: i, b: nb[k], t: 0, dur: 0.9 });
        }
      }
    }
  }

  function update(dt) {
    clock += dt;

    nodes.forEach(function (n) {
      // gentle wander
      var a = Math.atan2(n.vy, n.vx) + rand(-0.6, 0.6) * dt, sp = Math.hypot(n.vx, n.vy);
      n.vx = Math.cos(a) * sp; n.vy = Math.sin(a) * sp;

      // lean away from the pointer
      if (pointer.on) {
        var dx = n.x - pointer.x, dy = n.y - pointer.y, d = Math.hypot(dx, dy), R0 = 150;
        if (d < R0 && d > 0.1) {
          var f = (1 - d / R0) * 90;
          n.ox += (dx / d) * f * dt; n.oy += (dy / d) * f * dt;
        }
      }
      var damp = Math.exp(-dt * 1.6);
      n.ox *= damp; n.oy *= damp;

      n.x += (n.vx + n.ox) * dt; n.y += (n.vy + n.oy) * dt;
      if (n.x < 0) { n.x = 0; n.vx = Math.abs(n.vx); } else if (n.x > w) { n.x = w; n.vx = -Math.abs(n.vx); }
      if (n.y < 0) { n.y = 0; n.vy = Math.abs(n.vy); } else if (n.y > h) { n.y = h; n.vy = -Math.abs(n.vy); }

      // infected nodes recover (moss), then slowly fade back to ink
      if (n.state === I && clock >= n.recoverAt) { n.state = R; n.t = clock; }
      else if (n.state === R && clock - n.t > 4) { n.state = S; n.pending = false; }
    });

    buildEdges();

    // travelling infection along a line
    for (var s = spreads.length - 1; s >= 0; s--) {
      var sp2 = spreads[s];
      sp2.t += dt;
      var A = nodes[sp2.a], B = nodes[sp2.b];
      if (Math.hypot(A.x - B.x, A.y - B.y) > link * 1.25 || A.state !== I) {
        B.pending = false; outbreakCount--; spreads.splice(s, 1); continue;
      }
      if (sp2.t >= sp2.dur) { B.pending = false; infect(B); spreads.splice(s, 1); }
    }

    spreadTimer += dt;
    if (spreadTimer > 0.7) { spreadTimer = 0; spreadStep(); }

    if (!anyActive()) {
      if (clock >= nextOutbreak) { startOutbreak(); nextOutbreak = clock + rand(5, 9); }
    } else {
      nextOutbreak = Math.max(nextOutbreak, clock + 4);
    }

    for (var r = rings.length - 1; r >= 0; r--) if (clock - rings[r].t > 1.6) rings.splice(r, 1);
  }

  function nodeColour(n) {
    if (n.state === I) return TOMATO;
    if (n.state === R) return mix(MOSS, INK, Math.min(1, Math.max(0, (clock - n.t) / 4)));
    return INK;
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round';

    // lines between close dots
    for (var k = 0; k < edges.length; k++) {
      var e = edges[k], a = nodes[e[0]], b = nodes[e[1]];
      var fade = 1 - e[2] / link;
      var hot = a.state === I || b.state === I;
      ctx.strokeStyle = hot ? rgba(TOMATO, 0.1 + fade * 0.35) : rgba(INK, 0.05 + fade * 0.2);
      ctx.lineWidth = hot ? 1.4 : 1;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }

    // lines from the pointer to nearby dots
    if (pointer.on) {
      for (var p = 0; p < nodes.length; p++) {
        var d = Math.hypot(nodes[p].x - pointer.x, nodes[p].y - pointer.y);
        if (d < link * 1.15) {
          ctx.strokeStyle = rgba(INK, 0.35 * (1 - d / (link * 1.15)));
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(pointer.x, pointer.y); ctx.lineTo(nodes[p].x, nodes[p].y); ctx.stroke();
        }
      }
    }

    // infection in transit
    ctx.strokeStyle = rgba(TOMATO, 0.9); ctx.lineWidth = 1.8;
    spreads.forEach(function (s) {
      var A = nodes[s.a], B = nodes[s.b], u = Math.min(1, s.t / s.dur);
      u = u * u * (3 - 2 * u);
      ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(A.x + (B.x - A.x) * u, A.y + (B.y - A.y) * u); ctx.stroke();
    });

    // expanding rings where someone just got infected
    rings.forEach(function (r) {
      var u = (clock - r.t) / 1.6;
      ctx.strokeStyle = rgba(TOMATO, 0.5 * (1 - u)); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(r.x, r.y, 5 + u * 20, 0, Math.PI * 2); ctx.stroke();
    });

    // dots
    nodes.forEach(function (n) {
      var c = nodeColour(n), alpha = n.state === S ? 0.55 : 0.95, rad = n.r;
      if (n.state === I) rad += 1.6 + Math.sin((clock - n.t) * 3) * 0.3;
      ctx.fillStyle = rgba(c, alpha);
      ctx.beginPath(); ctx.arc(n.x, n.y, rad, 0, Math.PI * 2); ctx.fill();
    });
  }

  function frame(now) {
    if (!running) return;
    var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    update(dt);
    draw();
    raf = requestAnimationFrame(frame);
  }

  function start() {
    if (running || motionQuery.matches || !visible || document.hidden) return;
    running = true; last = performance.now(); raf = requestAnimationFrame(frame);
  }
  function stop() { running = false; cancelAnimationFrame(raf); }

  // reduced motion: a single still frame with a small, frozen outbreak
  function stillFrame() {
    buildEdges();
    var seed = nodes.filter(function (n, i) { return neighbours(i).length >= 3; })[0] || nodes[0];
    clock = 5; infect(seed);
    var nb = neighbours(nodes.indexOf(seed));
    nb.slice(0, 3).forEach(function (j, idx) { if (idx < 2) { nodes[j].state = I; nodes[j].t = 4; nodes[j].recoverAt = 99; } else { nodes[j].state = R; nodes[j].t = 3; } });
    rings.length = 0;
    draw();
  }

  function applyMotionPref() {
    stop();
    if (motionQuery.matches) { nodes.forEach(function (n) { n.state = S; }); stillFrame(); }
    else start();
  }

  function setPointer(e) {
    var rect = hero.getBoundingClientRect();
    pointer.x = e.clientX - rect.left; pointer.y = e.clientY - rect.top; pointer.on = true;
  }
  hero.addEventListener('pointermove', setPointer, { passive: true });
  hero.addEventListener('pointerdown', function (e) {
    setPointer(e);
    if (e.target.closest && e.target.closest('a')) return;
    // tap / click near a dot to start an outbreak there
    var best = null, bd = 60;
    nodes.forEach(function (n) { var d = Math.hypot(n.x - pointer.x, n.y - pointer.y); if (d < bd) { bd = d; best = n; } });
    if (best && !motionQuery.matches) { best.state = S; infect(best); outbreakCount = 1; outbreakCap = 7 + ((Math.random() * 4) | 0); }
  }, { passive: true });
  hero.addEventListener('pointerleave', function () { pointer.on = false; });
  hero.addEventListener('pointerup', function (e) { if (e.pointerType === 'touch') pointer.on = false; });
  hero.addEventListener('pointercancel', function () { pointer.on = false; });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      visible ? start() : stop();
    }).observe(hero);
  }
  document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
  if (motionQuery.addEventListener) motionQuery.addEventListener('change', applyMotionPref);

  var resizeTimer;
  if ('ResizeObserver' in window) {
    new ResizeObserver(function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(function () { resize(); if (motionQuery.matches) stillFrame(); }, 80); }).observe(hero);
  } else window.addEventListener('resize', resize);

  resize();
  applyMotionPref();
})();
