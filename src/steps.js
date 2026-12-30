// Five steps, counted in this browser only. They are for whoever sits here, nobody else ever sees them unless they are sent by hand.
const KEY = 'spur-steps';
export const STEPS = ['example', 'read', 'keep', 'send', 'again'];

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
};
/** { start, example: time, read: time, ... } */
export const steps = load;
/** Notes the first time something happened. */
export const step = (name) => {
  const done = load();
  if (done[name]) return;
  done[name] = Date.now();
  try {
    localStorage.setItem(KEY, JSON.stringify(done));
  } catch {}
};
/** Called once per visit: the first one starts the clock, one on a later day counts as coming back. */
export const arrive = () => {
  const { start } = load();
  if (!start) return step('start');
  if (new Date(start).toDateString() !== new Date().toDateString()) step('again');
};
