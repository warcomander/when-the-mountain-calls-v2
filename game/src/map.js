// Seeded pass generation: nine connected regions in a 3x3 snake, each with
// its own terrain, gates between neighbours, gear placed before the region
// it opens, three clue stones (one true) and the quest objective at the top.
import { makeRng, randInt, pick, shuffle } from './rng.js';
import { REGIONS, QUESTS } from './data.js';

export const MAP_W = 57;
export const MAP_H = 39;
export const REGION_W = 19;
export const REGION_H = 13;

export function regionOrigin(region) {
  return { x: region.col * REGION_W, y: region.row * REGION_H };
}
export function regionIndexAt(x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return -1;
  const col = Math.floor(x / REGION_W);
  const row = Math.floor(y / REGION_H);
  return REGIONS.findIndex((r) => r.col === col && r.row === row);
}

function blankGrid(fill) {
  return Array.from({ length: MAP_H }, () => Array(MAP_W).fill(fill));
}

// Gates sit on the shared border between consecutive snake regions.
function gateBetween(a, b) {
  const oa = regionOrigin(a); const ob = regionOrigin(b);
  if (a.row === b.row) {
    const x = Math.max(oa.x, ob.x) - 1;
    return { x, y: oa.y + Math.floor(REGION_H / 2) };
  }
  const y = Math.max(oa.y, ob.y) - 1;
  return { x: oa.x + Math.floor(REGION_W / 2), y };
}

export function generatePass(seed) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const pass = buildPass(seed, attempt);
    if (pass) return pass;
  }
  return buildPass(seed, 99, true);
}

function buildPass(seed, attempt, bare = false) {
  const rng = makeRng(seed * 7919 + attempt * 104729 + 13);
  const grid = blankGrid('#');
  const questIds = Object.keys(QUESTS);
  const quest = QUESTS[questIds[Math.abs(seed) % questIds.length]];

  // Carve each region's interior and scatter its signature terrain.
  for (const region of REGIONS) {
    const o = regionOrigin(region);
    for (let y = o.y + 1; y < o.y + REGION_H - 1; y += 1) {
      for (let x = o.x + 1; x < o.x + REGION_W - 1; x += 1) grid[y][x] = '.';
    }
    if (bare) continue;
    const scatter = (glyph, count) => {
      for (let i = 0; i < count; i += 1) {
        const x = randInt(rng, o.x + 2, o.x + REGION_W - 3);
        const y = randInt(rng, o.y + 2, o.y + REGION_H - 3);
        if (grid[y][x] === '.') grid[y][x] = glyph;
      }
    };
    if (region.n === 1) { scatter('"', 26); scatter(',', 6); }
    if (region.n === 2) { scatter('"', 14); scatter('#', 7); scatter('^', 4); }
    if (region.n === 3) {
      // The stream bends: an L of water across the region.
      const bendX = o.x + randInt(rng, 7, 11);
      const bendY = o.y + randInt(rng, 4, 7);
      for (let x = o.x + 2; x <= bendX; x += 1) grid[bendY][x] = '~';
      for (let y = bendY; y < o.y + REGION_H - 2; y += 1) grid[y][bendX] = '~';
      scatter('*', 10); scatter('"', 8);
    }
    if (region.n === 4) { scatter(',', 10); scatter('^', 3); scatter('#', 4); }
    if (region.n === 5) {
      // A chasm strip splits the region; only the ford row can be roped.
      const cx = o.x + Math.floor(REGION_W / 2);
      for (let y = o.y + 1; y < o.y + REGION_H - 1; y += 1) {
        grid[y][cx] = '='; grid[y][cx + 1] = '=';
      }
      scatter(',', 8);
    }
    if (region.n === 6) { scatter('*', 18); scatter('"', 8); scatter('#', 4); }
    if (region.n === 7) { scatter('#', 9); scatter(',', 6); }
    if (region.n === 8) { scatter(',', 14); scatter('^', 5); scatter('#', 5); }
    if (region.n === 9) { scatter('^', 6); scatter(',', 8); scatter('#', 4); }
  }

  // Gates between consecutive regions, with a short carved approach.
  const gates = [];
  for (let i = 0; i < REGIONS.length - 1; i += 1) {
    const g = gateBetween(REGIONS[i], REGIONS[i + 1]);
    gates.push(g);
    grid[g.y][g.x] = '+';
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = g.x + dx; const y = g.y + dy;
      if (grid[y] && grid[y][x] === '#') grid[y][x] = '.';
    }
  }
  // The chasm ford: the middle row of region 5 stays '=' (rope crossing).
  const fordY = regionOrigin(REGIONS[4]).y + Math.floor(REGION_H / 2);
  const fordX = regionOrigin(REGIONS[4]).x + Math.floor(REGION_W / 2);

  // Key spots: start, exit, shrine, objective.
  const start = { x: regionOrigin(REGIONS[0]).x + 3, y: regionOrigin(REGIONS[0]).y + 6 };
  const exit = { x: start.x - 1, y: start.y };
  grid[exit.y][exit.x] = '>';
  const shrine = { x: regionOrigin(REGIONS[3]).x + 9, y: regionOrigin(REGIONS[3]).y + 6 };
  const objective = { x: regionOrigin(REGIONS[8]).x + 13, y: regionOrigin(REGIONS[8]).y + 6 };
  for (const p of [start, shrine, objective]) grid[p.y][p.x] = '.';

  const freeTile = (regionN, avoid = []) => {
    const o = regionOrigin(REGIONS[regionN - 1]);
    for (let tries = 0; tries < 200; tries += 1) {
      const x = randInt(rng, o.x + 2, o.x + REGION_W - 3);
      const y = randInt(rng, o.y + 2, o.y + REGION_H - 3);
      if (!['.', '"', ','].includes(grid[y][x])) continue;
      if (avoid.some((p) => Math.abs(p.x - x) + Math.abs(p.y - y) < 3)) continue;
      return { x, y };
    }
    return { x: o.x + 3, y: o.y + 3 };
  };

  // Gear before its gate: rope in 3, lantern in 6, cloak in 6/7 edge.
  const gearSpots = [
    { id: 'rope', ...freeTile(3, [start]) },
    { id: 'lantern', ...freeTile(6) },
    { id: 'cloak', ...freeTile(7) },
  ];
  // Three clue stones, exactly one true; the shrine (region 4) judges them.
  const clueRegions = shuffle(rng, [2, 3, 6]);
  const falseClues = [
    'where the pines lean over the switchbacks',
    'where the thorns keep their counsel',
    'where the scree slides at noon',
  ].filter((c) => c !== quest.clue);
  const clueStones = clueRegions.map((regionN, i) => ({
    ...freeTile(regionN), region: regionN, isTrue: i === 0,
    text: i === 0 ? quest.clue : falseClues[i - 1],
  }));
  // Pack pickups scattered along the way.
  const pickups = [];
  const packPlan = [[1, 'ration'], [2, 'torch'], [2, 'stone'], [3, 'smoke'],
    [4, 'ration'], [6, 'torch'], [6, 'stone'], [7, 'smoke'], [8, 'ration']];
  for (const [regionN, id] of packPlan) pickups.push({ id, ...freeTile(regionN) });

  const pass = {
    seed, quest, grid, gates, start, exit, shrine, objective,
    ford: { x: fordX, y: fordY }, gearSpots, clueStones, pickups,
    regionIndexAt,
    tileAt(x, y) {
      if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return '#';
      return grid[y][x];
    },
  };
  if (bare || reachable(pass)) return pass;
  return null;
}

// Every region reachable from the start when the chasm ford counts as open
// (the rope is found in region 3, before the chasm in region 5).
function reachable(pass) {
  const seen = new Set([`${pass.start.x},${pass.start.y}`]);
  const queue = [pass.start];
  while (queue.length) {
    const { x, y } = queue.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx; const ny = y + dy;
      const k = `${nx},${ny}`;
      if (seen.has(k)) continue;
      const t = pass.tileAt(nx, ny);
      if (t === '#') continue;
      if (t === '=' && !(ny === pass.ford.y && nx >= pass.ford.x && nx <= pass.ford.x + 1)) continue;
      seen.add(k); queue.push({ x: nx, y: ny });
    }
  }
  const regions = new Set();
  for (const k of seen) {
    const [x, y] = k.split(',').map(Number);
    const r = regionIndexAt(x, y);
    if (r >= 0) regions.add(r);
  }
  return regions.size === 9;
}

export { pick };
