// Building a round is a lot of work, and it happens while you are riding through the one before it. So it is done in small bites between the pictures:
// call the function this gives back often, and wait for what it says. It lets the page draw whenever ms milliseconds have gone by.
export const quiet = () => new Promise(f => requestAnimationFrame(() => setTimeout(f)));
export function rests(ms = 5) { let t = performance.now(); return () => performance.now() - t < ms ? null : quiet().then(() => { t = performance.now(); }); }
