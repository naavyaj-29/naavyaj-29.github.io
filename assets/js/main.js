/* Scroll reveals, hand-drawn marks, tap-to-straighten cards, and the Sine wave. */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var hasIO = 'IntersectionObserver' in window;

  /* ---- Scroll reveals (staggered a little within each group) ---- */
  var reveals = Array.prototype.slice.call(document.querySelectorAll('.reveal, .reveal-soft'));
  if (!hasIO || reduce.matches) {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        revealIO.unobserve(e.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    reveals.forEach(function (el, i) {
      el.style.setProperty('--d', (i % 3) * 0.08 + 's');
      revealIO.observe(el);
    });
  }

  /* ---- Hand-drawn marks: draw when they scroll into view ---- */
  var marks = Array.prototype.slice.call(document.querySelectorAll('[data-draw]'));
  if (!hasIO || reduce.matches) {
    marks.forEach(function (el) { el.classList.add('is-drawn'); });
  } else {
    var markIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        setTimeout(function () { e.target.classList.add('is-drawn'); }, 350);
        markIO.unobserve(e.target);
      });
    }, { threshold: 0.9 });
    marks.forEach(function (el) { markIO.observe(el); });
  }
  // the underline under my name draws shortly after load
  var name = document.querySelector('[data-draw-on-load]');
  if (name) setTimeout(function () { name.classList.add('is-drawn'); }, reduce.matches ? 0 : 500);

  /* ---- Project notes: crumpled until you open them ----
     click / tap / Enter pins a note open (aria-expanded). A mouse hovering also peeks it open.
     Touch never "hovers", so nothing here depends on a hover-only state. */
  Array.prototype.slice.call(document.querySelectorAll('[data-card]')).forEach(function (card) {
    var btn = card.querySelector('.card__toggle');
    var noPeek = false;   // after folding a note up with the mouse still over it, don't re-peek until the mouse leaves

    function drawMarks() {
      Array.prototype.slice.call(card.querySelectorAll('[data-draw]')).forEach(function (m) {
        setTimeout(function () { m.classList.add('is-drawn'); }, reduce.matches ? 0 : 500);
      });
    }

    function setOpen(open) {
      card.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) {
        drawMarks();
        // make sure the unfolded note isn't left hanging off the bottom of the screen
        setTimeout(function () {
          var r = card.getBoundingClientRect();
          if (r.bottom > window.innerHeight - 12) {
            window.scrollBy({ top: r.bottom - window.innerHeight + 28, behavior: reduce.matches ? 'auto' : 'smooth' });
          }
        }, reduce.matches ? 0 : 450);
      }
    }

    btn.addEventListener('click', function () {
      if (card.classList.contains('is-open')) {
        setOpen(false);
        card.classList.remove('is-peek');
        noPeek = true;
      } else {
        setOpen(true);
      }
    });

    card.addEventListener('pointerenter', function (e) {
      if (e.pointerType === 'touch' || noPeek) return;
      card.classList.add('is-peek');
      drawMarks();
    });
    card.addEventListener('pointerleave', function () {
      card.classList.remove('is-peek');
      noPeek = false;
    });
  });

  /* ---- The sine wave on the Sine card ---- */
  var wave = document.getElementById('wave');
  if (wave && wave.getContext) {
    var ctx = wave.getContext('2d'), W = 0, H = 0, onScreen = false, rafId = 0, t0 = performance.now();
    var INK = 'rgba(43,38,32,0.35)', TOMATO = '#D4432B';

    var sizeWave = function () {
      var rect = wave.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = rect.width; H = rect.height;
      wave.width = Math.round(W * dpr); wave.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawWave((performance.now() - t0) / 1000);
    };

    var drawWave = function (t) {
      ctx.clearRect(0, 0, W, H);
      var mid = H / 2, amp = H * 0.34 * (0.8 + 0.2 * Math.sin(t * 0.35)), k = (Math.PI * 2) / (W / 2.2), phase = t * 0.9;

      ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.setLineDash([2, 5]);
      ctx.beginPath(); ctx.moveTo(0, mid); ctx.lineTo(W, mid); ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = TOMATO; ctx.lineWidth = 2.25; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      for (var x = 0; x <= W; x += 2) {
        var y = mid + Math.sin(x * k - phase) * amp;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();

      // a dot riding the wave
      var px = W * 0.82, py = mid + Math.sin(px * k - phase) * amp;
      ctx.fillStyle = '#2B2620';
      ctx.beginPath(); ctx.arc(px, py, 3.5, 0, Math.PI * 2); ctx.fill();
    };

    var loop = function (now) {
      if (!onScreen) { rafId = 0; return; }
      drawWave((now - t0) / 1000);
      rafId = requestAnimationFrame(loop);
    };

    sizeWave();
    window.addEventListener('resize', sizeWave);
    if (!reduce.matches && hasIO) {
      var inView = false;
      var sync = function () {
        onScreen = inView && !document.hidden;
        if (onScreen && !rafId) rafId = requestAnimationFrame(loop);
      };
      new IntersectionObserver(function (entries) { inView = entries[0].isIntersecting; sync(); }).observe(wave);
      document.addEventListener('visibilitychange', sync);
    }
  }
})();
