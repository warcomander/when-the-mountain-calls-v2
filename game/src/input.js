// Keyboard turns: arrows / HJKL move (bump to attack), . waits for focus,
// G settles the quest, 1-4 use the pack, Enter starts, R restarts, ? help.
const MOVES = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
  h: [-1, 0], l: [1, 0], k: [0, -1], j: [0, 1],
  a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1],
};
const PACK_KEYS = { 1: 'torch', 2: 'ration', 3: 'smoke', 4: 'stone' };

export function actionForKey(key) {
  if (MOVES[key]) return { type: 'move', dx: MOVES[key][0], dy: MOVES[key][1] };
  if (key === '.' || key === ' ') return { type: 'wait' };
  if (key === 'g' || key === 'G') return { type: 'interact' };
  if (PACK_KEYS[key]) return { type: 'use', id: PACK_KEYS[key] };
  if (key === 'Enter') return { type: 'start' };
  if (key === 'r' || key === 'R') return { type: 'restart' };
  if (key === '?') return { type: 'help' };
  return null;
}
