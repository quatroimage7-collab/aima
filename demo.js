(() => {
  'use strict';
  const grid = document.getElementById('demo-grid');
  const status = document.getElementById('demo-status');
  const reset = document.getElementById('demo-reset');
  const slots = [...grid.querySelectorAll('button.slot')];
  const cols = document.querySelectorAll('.times span').length - 1;
  const row = i => Math.floor(i / cols);
  const col = i => i % cols;
  const time = c => (10 + Math.floor(c / 2)) + (c % 2 ? ':30' : ':00');
  const range = (first, last) => time(first) + '–' + time(last + 1);
  const example = slots.map(slot => slot.getAttribute('aria-pressed') === 'true');
  let selected = example.slice();
  let drag = null;

  function render() {
    const days = new Set();
    let count = 0;
    slots.forEach((slot, i) => {
      const on = selected[i];
      const left = on && col(i) > 0 && selected[i - 1];
      const right = on && col(i) < cols - 1 && selected[i + 1];
      slot.setAttribute('aria-pressed', String(on));
      slot.classList.toggle('joined-start', left);
      slot.classList.toggle('joined-end', right);
      const caption = slot.firstElementChild;
      let label = '';
      if (on) {
        days.add(row(i));
        count++;
      }
      if (on && !left) {
        let end = i;
        while (col(end) < cols - 1 && selected[end + 1]) end++;
        slot.dataset.span = String(end - i + 1);
        label = range(col(i), col(end));
      } else {
        delete slot.dataset.span;
      }
      if (caption.textContent !== label) caption.textContent = label;
    });
    status.textContent = days.size + '日・' + count + '枠を選択中';
  }

  function focusSlot(i) {
    slots.forEach((slot, n) => { slot.tabIndex = n === i ? 0 : -1; });
    slots[i].focus({ preventScroll: true });
  }

  // Recompute from the starting snapshot, so reversing a drag restores the edges.
  function paint(i) {
    if (i === drag.end) return;
    drag.end = i;
    const { start, before } = drag;
    const top = Math.min(row(start), row(i));
    const bottom = Math.max(row(start), row(i));
    const left = Math.min(col(start), col(i));
    const right = Math.max(col(start), col(i));
    selected = before.slice();
    for (let r = top; r <= bottom; r++) {
      for (let c = left; c <= right; c++) selected[r * cols + c] = !before[start];
    }
    render();
  }

  function move(e) {
    if (!drag || drag.id !== e.pointerId) return;
    // The nearest slot remains well-defined in gutters and beyond the grid edges.
    let best = Infinity;
    let index = drag.start;
    drag.centers.forEach(({ x, y }, i) => {
      const distance = (x - e.clientX) ** 2 + (y - e.clientY) ** 2;
      if (distance < best) {
        best = distance;
        index = i;
      }
    });
    paint(index);
  }

  function finish(cancel) {
    if (!drag) return;
    const { id, start, before } = drag;
    drag = null;
    grid.classList.remove('is-drawing');
    if (slots[start].hasPointerCapture(id)) slots[start].releasePointerCapture(id);
    if (cancel) {
      selected = before;
      render();
    }
  }

  grid.addEventListener('pointerdown', e => {
    const start = slots.indexOf(e.target.closest('button.slot'));
    if (start < 0 || !e.isPrimary || e.button !== 0 || drag) return;
    e.preventDefault();
    focusSlot(start);
    slots[start].setPointerCapture(e.pointerId);
    const centers = slots.map(slot => {
      const rect = slot.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    });
    drag = { id: e.pointerId, start, before: selected, centers };
    grid.classList.add('is-drawing');
    paint(start);
  });
  grid.addEventListener('pointermove', move);
  grid.addEventListener('pointerup', e => {
    if (drag && drag.id === e.pointerId) {
      move(e);
      finish(false);
    }
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    grid.addEventListener(type, e => {
      if (drag && drag.id === e.pointerId) finish(true);
    });
  }
  window.addEventListener('blur', () => finish(true));
  grid.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      finish(true);
      return;
    }
    const i = slots.indexOf(e.target);
    if (i < 0 || drag) return;
    const next = {
      ArrowLeft: col(i) > 0 ? i - 1 : i,
      ArrowRight: col(i) < cols - 1 ? i + 1 : i,
      ArrowUp: i - cols, ArrowDown: i + cols,
      Home: i - col(i), End: i - col(i) + cols - 1
    }[e.key];
    if (typeof next === 'number') {
      e.preventDefault();
      if (slots[next]) focusSlot(next);
    }
  });
  grid.addEventListener('click', e => {
    // Native keyboard and assistive activation have no pointer click count.
    if (e.detail !== 0 || drag) return;
    const i = slots.indexOf(e.target.closest('button.slot'));
    if (i < 0) return;
    selected[i] = !selected[i];
    render();
  });
  reset.addEventListener('click', () => {
    finish(true);
    selected = example.slice();
    render();
  });
  slots.forEach((slot, i) => { slot.tabIndex = i === 0 ? 0 : -1; });
  render();
})();
