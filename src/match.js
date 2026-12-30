// Assigns chat messages to moments. Pure function, see tests/.
import { HOUR } from './geo.js';
import { score } from './chat.js';

const WINDOW = 18 * HOUR;
const isVoice = (name) => /\.(opus|m4a|ogg|mp3)$/i.test(name || '');

/**
 * messages: result of chat.parse, me: your own name, moments: [{ m, u }] with u = UTC in ms.
 * Each of your messages goes to the moment nearest in time. A moment keeps its eight best,
 * and the two strongest are ticked in advance.
 */
export const matchMessages = (messages, me, moments, shiftHours = 0) => {
  const groups = moments.map(({ m, u }) => ({ m, u, options: [] })).sort((a, b) => a.u - b.u);
  for (const x of messages) {
    if (x.who !== me || (!x.text && !isVoice(x.file))) continue;
    const u = x.u + shiftHours * HOUR;
    let group = null;
    let gap = WINDOW;
    for (const g of groups) {
      const d = Math.abs(g.u - u);
      if (d < gap) [group, gap] = [g, d];
    }
    if (!group) continue;
    const known = group.m.msg?.text === x.text || (group.m.chat || []).some((c) => c.text === x.text);
    const s = x.text ? score(x.text, group.m.place) - (gap / HOUR) * 0.06 : 2;
    if (known || s < -2) continue;
    group.options.push({
      text: x.text,
      file: x.file,
      u,
      s,
      on: false,
      w: new Date(u + group.m.o * HOUR).toISOString().slice(11, 16),
    });
  }
  for (const g of groups) {
    // A location shared in the chat is an entry in its own right.
    const spot = g.m.fresh ? [{ spot: true, on: true, u: g.u, w: g.m.t.slice(11, 16) }] : [];
    const texts = g.options
      .filter((o) => o.text)
      .sort((a, b) => b.s - a.s)
      .slice(0, 8);
    texts.slice(0, 2).forEach((o) => (o.on = o.s > 1.6));
    const voices = g.m.voice ? [] : g.options.filter((o) => !o.text).slice(0, 3);
    if (voices[0]) voices[0].on = true;
    g.options = [...spot, ...[...texts, ...voices].sort((a, b) => a.u - b.u)];
  }
  return groups.filter((g) => g.options.length);
};
