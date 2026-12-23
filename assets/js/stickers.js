/* Honors: draggable stickers (mouse, touch, pen, and arrow keys). */
(function () {
  'use strict';

  var board = document.querySelector('[data-board]');
  if (!board) return;
  var stickers = Array.prototype.slice.call(board.querySelectorAll('.sticker'));
  var topZ = 5;
  var state = new WeakMap();

  function get(el) {
    if (!state.has(el)) state.set(el, { dx: 0, dy: 0 });
    return state.get(el);
  }

  function place(el, dx, dy) {
    // keep the sticker inside the board
    var b = board.getBoundingClientRect(), r = el.getBoundingClientRect(), s = get(el);
    var baseLeft = r.left - s.dx, baseTop = r.top - s.dy;
    var minX = b.left - baseLeft + 4, maxX = b.right - baseLeft - r.width - 4;
    var minY = b.top - baseTop + 4, maxY = b.bottom - baseTop - r.height - 4;
    s.dx = Math.min(Math.max(dx, minX), Math.max(minX, maxX));
    s.dy = Math.min(Math.max(dy, minY), Math.max(minY, maxY));
    el.style.setProperty('--dx', s.dx + 'px');
    el.style.setProperty('--dy', s.dy + 'px');
  }

  stickers.forEach(function (el) {
    var drag = null;

    el.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      var s = get(el);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: s.dx, dy: s.dy };
      el.setPointerCapture(e.pointerId);
      el.classList.add('is-dragging');
      el.style.zIndex = ++topZ;
      e.preventDefault();
    });

    el.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      place(el, drag.dx + e.clientX - drag.x, drag.dy + e.clientY - drag.y);
    });

    function end(e) {
      if (!drag || e.pointerId !== drag.id) return;
      drag = null;
      el.classList.remove('is-dragging');
    }
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);

    el.addEventListener('keydown', function (e) {
      var step = e.shiftKey ? 48 : 16, s = get(el), moved = true;
      if (e.key === 'ArrowLeft') place(el, s.dx - step, s.dy);
      else if (e.key === 'ArrowRight') place(el, s.dx + step, s.dy);
      else if (e.key === 'ArrowUp') place(el, s.dx, s.dy - step);
      else if (e.key === 'ArrowDown') place(el, s.dx, s.dy + step);
      else moved = false;
      if (moved) { e.preventDefault(); el.style.zIndex = ++topZ; }
    });
  });

  // keep stickers on the board if the layout reflows (rotation, resize)
  window.addEventListener('resize', function () {
    stickers.forEach(function (el) { var s = get(el); place(el, s.dx, s.dy); });
  });
})();
