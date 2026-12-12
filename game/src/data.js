// Static design data: the nine regions, the three quests, gear, pack
// items and enemy kinds. No logic lives here — world.js reads these tables.

// The pass is a 3x3 snake: region 1 bottom-left (trailhead) winding up to
// region 9 top-right (summit). col/row are the region's cell in that grid.
export const REGIONS = [
  { n: 1, name: 'Trailhead Meadow', col: 0, row: 2, danger: 'safe — the way home' },
  { n: 2, name: 'Pine Switchbacks', col: 1, row: 2, danger: 'wolves hunt in pairs' },
  { n: 3, name: 'Bent Stream', col: 2, row: 2, danger: 'thorns bite, water slows' },
  { n: 4, name: 'Old Shrine', col: 2, row: 1, danger: 'the shrine judges clues' },
  { n: 5, name: 'Chasm Crossing', col: 1, row: 1, danger: 'no rope, no crossing' },
  { n: 6, name: 'Thorn Hollow', col: 0, row: 1, danger: 'snakes ambush from thorns' },
  { n: 7, name: 'Dark Hollow', col: 0, row: 0, danger: 'blind without a lantern' },
  { n: 8, name: 'Frost Shelf', col: 1, row: 0, danger: 'cold bites without a cloak' },
  { n: 9, name: 'The Summit', col: 2, row: 0, danger: 'the quest waits, guarded' },
];

export const QUESTS = {
  relic: {
    id: 'relic', title: 'RELIC: recover the Sunken Bell',
    short: 'Recover the Sunken Bell',
    detail: 'Take the Bell at the Summit (G), then carry it home.',
    objectiveGlyph: 'O', objectiveName: 'Sunken Bell',
    clue: 'where the stream bends below the shrine',
    doneLine: 'The Bell is yours. Now get home alive.',
  },
  curse: {
    id: 'curse', title: 'CURSE: break the Hollow Curse',
    short: 'Break the Hollow Curse',
    detail: 'Ring the curse-stone at the Summit (G), then get home.',
    objectiveGlyph: '&', objectiveName: 'Curse-Stone',
    clue: 'where the dark drinks the lamp-light',
    doneLine: 'The curse breaks like ice. Now get home alive.',
  },
  beast: {
    id: 'beast', title: 'BEAST: drive out the Grey Beast',
    short: 'Drive out the Grey Beast',
    detail: 'Face the Beast at the Summit, then get home.',
    objectiveGlyph: 'B', objectiveName: 'Grey Beast',
    clue: 'where the cold bites through wool',
    doneLine: 'The Beast flees the pass. Now get home alive.',
  },
};

// Gear gates danger: each piece is found before the region it opens.
export const GEAR = [
  { id: 'rope', glyph: '/', name: 'Rope', opens: 'cross chasm (5)' },
  { id: 'lantern', glyph: '(', name: 'Lantern', opens: 'see in Dark Hollow (7)' },
  { id: 'cloak', glyph: ']', name: 'Warm Cloak', opens: 'survive Frost Shelf (8)' },
];

export const PACK = [
  { id: 'torch', glyph: 't', name: 'Torch', use: 'wolves will not close in (8 turns)' },
  { id: 'ration', glyph: '%', name: 'Ration', use: 'eat: +6 HP' },
  { id: 'smoke', glyph: '!', name: 'Smoke Bomb', use: 'foes lose you (4 turns)' },
  { id: 'stone', glyph: '*', name: 'Throwing Stone', use: '2 dmg to nearest foe, pulls it' },
];

// Enemy kinds. intent is what the telegraph badge warns about next turn.
export const ENEMIES = {
  wolf: { glyph: 'w', name: 'Wolf', hp: 4, dmg: 2, color: '#ff7a6b',
    mind: 'chases; flanks (+1 dmg beside a packmate); lunges from 2 tiles' },
  snake: { glyph: 's', name: 'Snake', hp: 3, dmg: 1, color: '#b6e36b',
    mind: 'waits hidden in thorns; venom 1/turn for 3 turns' },
  bat: { glyph: 'b', name: 'Bat', hp: 2, dmg: 1, color: '#c9a7ff',
    mind: 'erratic flight; hard to pin, easy to ignore' },
  wraith: { glyph: 'W', name: 'Wraith', hp: 10, dmg: 3, color: '#8fd8ff',
    mind: 'drifts through rock; telegraphed slam every 3rd turn' },
  beast: { glyph: 'B', name: 'Grey Beast', hp: 12, dmg: 3, color: '#ffb35c',
    mind: 'the quest itself; telegraphed slam every 3rd turn' },
};

export const TERRAIN = {
  '#': { name: 'rock wall', bg: '#232a38', fg: '#5b6b84' },
  '.': { name: 'path', bg: '#141a24', fg: '#3d4a5f' },
  '"': { name: 'grass', bg: '#12241a', fg: '#4d8a5f' },
  ',': { name: 'scree', bg: '#1c1a16', fg: '#8a7a55' },
  '~': { name: 'stream — slows foes', bg: '#0e2a3d', fg: '#4db3e8' },
  '=': { name: 'chasm — needs Rope', bg: '#05070c', fg: '#e8b34d' },
  '*': { name: 'thorns — 1 dmg to step in', bg: '#241a10', fg: '#d98a4d' },
  '^': { name: 'high ground — +1 dmg, -1 taken', bg: '#2a2416', fg: '#ffd76b' },
  '+': { name: 'gate', bg: '#2a2013', fg: '#e8b34d' },
  '>': { name: 'trail home', bg: '#123524', fg: '#6be89a' },
  'X': { name: 'rockfall', bg: '#2e2a26', fg: '#a89a86' },
  'c': { name: 'crack shortcut', bg: '#1a2a24', fg: '#6be8c9' },
};
