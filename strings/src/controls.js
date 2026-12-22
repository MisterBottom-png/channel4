// The row at the bottom: finger buttons, "All", and the turn slider. The same
// things can be done on the hand itself. These are the easy way.
export function makeControls(root, pointer) {
  const buttons = [...root.querySelectorAll('button')], slider = root.querySelector('input');
  const pressed = new Map();                    // pointer id -> fingers it holds
  const fingersOf = (b) => (b.dataset.finger === 'all' ? [0, 1, 2, 3, 4] : [Number(b.dataset.finger)]);

  function press(id, b) {
    const set = pressed.get(id) ?? new Set();
    fingersOf(b).forEach((f) => set.add(f));
    pressed.set(id, set);
    pointer.hold(`button ${id}`, [0, 1, 2, 3, 4].map((f) => (set.has(f) ? 1 : 0)));
  }
  function release(id) {
    if (pressed.delete(id)) pointer.hold(`button ${id}`, null);
  }
  // Slide across the row to gather more fingers. Lift to let them all go.
  root.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('button');
    if (!b || e.button > 0) return;
    e.preventDefault();
    b.releasePointerCapture?.(e.pointerId);
    press(e.pointerId, b);
  });
  addEventListener('pointermove', (e) => {
    if (!pressed.has(e.pointerId)) return;
    const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('button');
    if (b && root.contains(b)) press(e.pointerId, b);
  });
  for (const name of ['pointerup', 'pointercancel']) addEventListener(name, (e) => release(e.pointerId));
  root.addEventListener('contextmenu', (e) => e.preventDefault());

  const keyOf = (e) => (e.key === ' ' ? 'all' : /^[1-5]$/.test(e.key) ? String(e.key - 1) : null);
  const focused = (e) => (e.key === ' ' || e.key === 'Enter') && e.target.closest?.('button');
  addEventListener('keydown', (e) => {
    if (focused(e) && !root.contains(e.target)) return;          // another button's own key
    const b = focused(e) || buttons.find((x) => x.dataset.finger === keyOf(e));
    if (!b || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (!e.repeat) press(`key ${e.key}`, b);
  });
  addEventListener('keyup', (e) => release(`key ${e.key}`));
  addEventListener('blur', () => [...pressed.keys()].forEach(release));

  slider.addEventListener('input', () => { pointer.pose.turn = Number(slider.value); });
  return function update() {
    if (document.activeElement !== slider || Math.abs(slider.value - pointer.pose.turn) > 0.02) slider.value = pointer.pose.turn;
    for (const b of buttons) b.classList.toggle('on', fingersOf(b).every((f) => pointer.pose.curls[f] > 0.3));
  };
}
