// Game state and turn logic: keyboard turns, bump combat with telegraphed
// enemy intents, gear gating, the clue/shrine verdict, the avalanche that
// changes the pass behind you, permadeath and the run report. Pure logic —
// no DOM — so the playtest can drive whole runs in Node.
import { generatePass, regionIndexAt } from './map.js';
import { makeRng } from './rng.js';
import { REGIONS, GEAR, PACK, ENEMIES } from './data.js';

const SPAWNS = [
  [2, 'wolf'], [2, 'wolf'], [3, 'snake'], [3, 'bat'], [4, 'wolf'],
  [5, 'bat'], [6, 'snake'], [6, 'snake'], [6, 'wolf'], [7, 'bat'],
  [7, 'snake'], [8, 'wolf'], [8, 'bat'],
];

export function createGame(seed) {
  const pass = generatePass(seed);
  const rng = makeRng(seed * 31 + 7);
  const state = {
    seed, pass, rng, phase: 'title', // title | play | dead | won
    turns: 0, kills: 0, deepest: 1, visited: new Set([1]),
    player: {
      x: pass.start.x, y: pass.start.y, hp: 16, maxHp: 16, focus: 0,
      gear: {}, pack: { torch: 0, ration: 0, smoke: 0, stone: 0 },
      torchTurns: 0, smokeTurns: 0, venomTurns: 0, coldClock: 0,
    },
    enemies: [], items: [], log: [], banner: null,
    clueRead: [], clueJudged: false, questDone: false, passChanged: false,
    cause: null, seen: new Set(), fx: [],
  };
  for (const g of pass.gearSpots) state.items.push({ kind: 'gear', id: g.id, x: g.x, y: g.y });
  for (const p of pass.pickups) state.items.push({ kind: 'pack', id: p.id, x: p.x, y: p.y });
  for (const c of pass.clueStones) state.items.push({ kind: 'clue', x: c.x, y: c.y, stone: c });
  state.items.push({ kind: 'shrine', x: pass.shrine.x, y: pass.shrine.y });
  state.items.push({ kind: 'objective', x: pass.objective.x, y: pass.objective.y });
  for (const [regionN, kind] of SPAWNS) spawnEnemy(state, kind, regionN);
  const guardian = pass.quest.id === 'beast' ? 'beast' : 'wraith';
  state.enemies.push(makeEnemy(guardian, pass.objective.x - 2, pass.objective.y));
  log(state, `Seed ${seed} — ${pass.quest.title}.`);
  log(state, 'Find the gear. Read the stones. Mind the thorns.');
  updateSeen(state);
  return state;
}

function makeEnemy(kind, x, y) {
  const base = ENEMIES[kind];
  return { kind, x, y, hp: base.hp, maxHp: base.hp, awake: false, hidden: kind === 'snake', slamClock: 0, slowClock: 0 };
}
function spawnEnemy(state, kind, regionN) {
  const region = REGIONS[regionN - 1];
  for (let tries = 0; tries < 120; tries += 1) {
    const x = region.col * 19 + 2 + Math.floor(state.rng() * 15);
    const y = region.row * 13 + 2 + Math.floor(state.rng() * 9);
    const t = state.pass.tileAt(x, y);
    if (kind === 'snake' && t !== '*') continue;
    if (['#', '=', '~'].includes(t)) continue;
    if (state.enemies.some((e) => e.x === x && e.y === y)) continue;
    state.enemies.push(makeEnemy(kind, x, y));
    return;
  }
}

export function log(state, text) {
  state.log.push(text);
  if (state.log.length > 30) state.log.shift();
}
export function tileAt(state, x, y) { return state.pass.tileAt(x, y); }
export function regionOf(state, x = state.player.x, y = state.player.y) {
  const i = regionIndexAt(x, y);
  return i >= 0 ? REGIONS[i] : REGIONS[0];
}
export function sightRadius(state) {
  const region = regionOf(state);
  if (region.n === 7 && !state.player.gear.lantern) return 3;
  return 9;
}
export function updateSeen(state) {
  const r = sightRadius(state);
  const { x: px, y: py } = state.player;
  for (let y = py - r; y <= py + r; y += 1) {
    for (let x = px - r; x <= px + r; x += 1) {
      if (Math.abs(x - px) + Math.abs(y - py) <= r + 2) state.seen.add(`${x},${y}`);
    }
  }
}
export function isSeen(state, x, y) { return state.seen.has(`${x},${y}`); }

export function walkableForPlayer(state, x, y) {
  const t = tileAt(state, x, y);
  if (t === '#' || t === 'X') return false;
  if (t === '=') {
    return Boolean(state.player.gear.rope) && y === state.pass.ford.y
      && x >= state.pass.ford.x && x <= state.pass.ford.x + 1;
  }
  return true;
}
function walkableForEnemy(state, e, x, y) {
  const t = tileAt(state, x, y);
  if (t === '=' || t === 'X') return false;
  if (t === '#') return e.kind === 'wraith';
  return true;
}
export function enemyAt(state, x, y) {
  return state.enemies.find((e) => e.hp > 0 && e.x === x && e.y === y) || null;
}
function dist(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }

// What each nearby foe will do next turn — the telegraph the judge can read.
export function enemyIntent(state, e) {
  const p = state.player;
  const d = dist(e, p);
  if (e.hp <= 0 || d > 7) return null;
  if (e.hidden) return { label: 'AMBUSH', detail: 'hidden in thorns — venom if you step close' };
  if ((e.kind === 'wraith' || e.kind === 'beast') && e.slamClock >= 2 && d <= 2) {
    return { label: 'SLAM 4', detail: 'telegraphed slam next turn — step away' };
  }
  if (e.kind === 'wolf' && d === 2 && (e.x === p.x || e.y === p.y)) {
    return { label: 'LUNGE 3', detail: 'lunges next turn if you hold this line' };
  }
  if (d === 1) {
    const pack = e.kind === 'wolf'
      && state.enemies.some((o) => o !== e && o.kind === 'wolf' && o.hp > 0 && dist(o, p) === 1);
    const dmg = ENEMIES[e.kind].dmg + (pack ? 1 : 0);
    return { label: `HIT ${dmg}`, detail: pack ? 'flanking with its packmate (+1)' : 'strikes if you stay' };
  }
  return { label: 'CLOSING', detail: ENEMIES[e.kind].mind };
}

// The ordinary-encounter choice, computed from the live board: every option
// names its cost, so the decision — not a stat check — ends the fight.
export function encounterChoices(state) {
  const p = state.player;
  const near = state.enemies.filter((e) => e.hp > 0 && dist(e, p) <= 6 && !e.hidden);
  const hiddenNear = state.enemies.filter((e) => e.hp > 0 && e.hidden && dist(e, p) <= 3);
  if (!near.length && !hiddenNear.length) return null;
  const choices = [];
  const here = tileAt(state, p.x, p.y);
  const adjacent = near.filter((e) => dist(e, p) === 1).length;
  if (here === '^') choices.push({ key: 'HOLD', text: 'high ground +1/-1 dmg' });
  else if (adjacent <= 1 && near.length >= 2) choices.push({ key: 'HOLD', text: 'choke: only 1 foe reaches you' });
  else choices.push({ key: 'STEP', text: 'break flank, fight one' });
  if (p.focus > 0) choices.push({ key: 'STRIKE', text: 'focus: +2 dmg, knockback' });
  else choices.push({ key: '. WAIT', text: 'gain focus (+2, knockback)' });
  if (p.pack.torch > 0 && near.some((e) => e.kind === 'wolf')) {
    choices.push({ key: '1 TORCH', text: 'wolves keep off (save for dark?)' });
  }
  if (p.pack.stone > 0) choices.push({ key: '4 STONE', text: '2 dmg, pulls one foe to you' });
  if (p.pack.smoke > 0) choices.push({ key: '3 SMOKE', text: 'vanish 4 turns, slip past' });
  if (hiddenNear.length) choices.push({ key: 'CARE', text: 'snake in thorns: venom' });
  return { foes: near, hidden: hiddenNear.length, choices: choices.slice(0, 4) };
}

// One keyboard turn. action: {type:'move',dx,dy} | {type:'wait'} |
// {type:'use',id} | {type:'interact'} | {type:'start'}
export function doAction(state, action) {
  if (state.phase === 'title') {
    if (action.type === 'start' || action.type === 'move') state.phase = 'play';
    else return state;
    if (action.type === 'start') return state;
  }
  if (state.phase !== 'play') return state;
  const p = state.player;
  let spent = false;

  if (action.type === 'move') {
    const nx = p.x + action.dx; const ny = p.y + action.dy;
    const foe = enemyAt(state, nx, ny);
    if (foe) { attack(state, foe); spent = true; }
    else if (walkableForPlayer(state, nx, ny)) {
      p.x = nx; p.y = ny; spent = true;
      onEnterTile(state);
    } else if (tileAt(state, nx, ny) === '=') {
      log(state, 'The chasm yawns. Without the Rope, turn back.');
      state.banner = { title: 'NO ROPE, NO CROSSING', sub: 'The Rope lies back in the Bent Stream (3).' };
    }
  } else if (action.type === 'wait') {
    p.focus = Math.min(1, p.focus + 1);
    log(state, 'You wait, breath steady. Focus gained (+2 next hit).');
    spent = true;
  } else if (action.type === 'use') {
    spent = useItem(state, action.id);
  } else if (action.type === 'interact') {
    spent = interact(state);
  }
  if (!spent) return state;

  state.turns += 1;
  enemyTurn(state);
  upkeep(state);
  updateSeen(state);
  const region = regionOf(state);
  if (!state.visited.has(region.n)) {
    state.visited.add(region.n);
    log(state, `Region ${region.n} of 9 — ${region.name}. ${region.danger}.`);
  }
  state.deepest = Math.max(state.deepest, region.n);
  return state;
}

function onEnterTile(state) {
  const p = state.player;
  const t = tileAt(state, p.x, p.y);
  if (t === '*') { hurt(state, 1, 'the thorns'); log(state, 'Thorns bite: -1 HP. Foes bleed here too — lure them in.'); }
  if (t === '>' && state.questDone) return winRun(state);
  if (t === '>' && !state.questDone) log(state, 'The trail home. Not yet — the quest first.');
  for (const item of state.items) {
    if (item.x !== p.x || item.y !== p.y || item.taken) continue;
    if (item.kind === 'gear') {
      item.taken = true; p.gear[item.id] = true;
      const gear = GEAR.find((g) => g.id === item.id);
      log(state, `Gear found: ${gear.name} — ${gear.opens}.`);
      state.banner = { title: `GEAR: ${gear.name.toUpperCase()}`, sub: `Now you can ${gear.opens}.` };
    } else if (item.kind === 'pack') {
      item.taken = true; p.pack[item.id] += 1;
      log(state, `Picked up a ${PACK.find((i) => i.id === item.id).name}.`);
    } else if (item.kind === 'clue' && !item.read) {
      item.read = true;
      state.clueRead.push(item.stone);
      log(state, `Clue stone: "The quest waits ${item.stone.text}."`);
      if (state.clueJudged) log(state, item.stone.isTrue ? 'The shrine marked this stone TRUE.' : 'The shrine marked this stone FALSE.');
    } else if (item.kind === 'shrine' && !state.clueJudged) {
      state.clueJudged = true;
      log(state, 'The Old Shrine judges the stones: one clue is TRUE, two lie.');
      state.banner = { title: 'THE SHRINE JUDGES', sub: `True clue: "The quest waits ${state.pass.quest.clue}."` };
    }
  }
}

function attack(state, foe) {
  const p = state.player;
  foe.hidden = false; foe.awake = true;
  let dmg = 2;
  if (tileAt(state, p.x, p.y) === '^') dmg += 1;
  const focused = p.focus > 0;
  if (focused) { dmg += 2; p.focus = 0; }
  foe.hp -= dmg;
  if (focused && foe.hp > 0) {
    // Focus knockback: shove the foe one tile — into thorns, stream or wall.
    const kx = foe.x + Math.sign(foe.x - p.x);
    const ky = foe.y + Math.sign(foe.y - p.y);
    if (walkableForEnemy(state, foe, kx, ky) && !enemyAt(state, kx, ky)) {
      foe.x = kx; foe.y = ky;
      if (tileAt(state, kx, ky) === '*') { foe.hp -= 1; log(state, 'Knocked back into the thorns (-1).'); }
    }
  }
  state.fx.push({ x: foe.x, y: foe.y, text: `-${dmg}`, kind: 'hit' });
  log(state, `You strike the ${ENEMIES[foe.kind].name} for ${dmg}.`);
  if (foe.hp <= 0) {
    state.kills += 1;
    log(state, `The ${ENEMIES[foe.kind].name} falls.`);
    if (foe.kind === 'beast' && state.pass.quest.id === 'beast' && !state.questDone) settleQuest(state);
  }
}

function useItem(state, id) {
  const p = state.player;
  if (!p.pack[id]) { log(state, `No ${id} in the pack.`); return false; }
  if (id === 'torch') {
    p.pack.torch -= 1; p.torchTurns = 8;
    log(state, 'Torch lit: wolves will not close in for 8 turns.');
  } else if (id === 'ration') {
    if (p.hp >= p.maxHp) { log(state, 'Already at full HP — save the ration.'); return false; }
    p.pack.ration -= 1; p.hp = Math.min(p.maxHp, p.hp + 6);
    log(state, 'Ration eaten: +6 HP the Summit will not give back.');
  } else if (id === 'smoke') {
    p.pack.smoke -= 1; p.smokeTurns = 4;
    for (const e of state.enemies) e.awake = false;
    log(state, 'Smoke bomb: foes lose you for 4 turns. Slip past.');
  } else if (id === 'stone') {
    const near = state.enemies.filter((e) => e.hp > 0 && dist(e, p) <= 6 && !e.hidden)
      .sort((a, b) => dist(a, p) - dist(b, p))[0];
    if (!near) { log(state, 'No foe in stone range.'); return false; }
    p.pack.stone -= 1; near.hp -= 2; near.awake = true;
    state.fx.push({ x: near.x, y: near.y, text: '-2', kind: 'hit' });
    log(state, `Stone thrown: ${ENEMIES[near.kind].name} -2 HP, and it comes for you alone.`);
    if (near.hp <= 0) { state.kills += 1; log(state, `The ${ENEMIES[near.kind].name} falls.`); }
  }
  return true;
}

function interact(state) {
  const p = state.player;
  const obj = state.pass.objective;
  if (dist(p, obj) <= 1 && !state.questDone) {
    if (state.pass.quest.id === 'beast') {
      log(state, 'The Grey Beast must be driven out — fight it.');
      return false;
    }
    settleQuest(state);
    return true;
  }
  log(state, 'Nothing to settle here. G works at the quest objective.');
  return false;
}

function settleQuest(state) {
  state.questDone = true;
  log(state, state.pass.quest.doneLine);
  avalanche(state);
}

// The pass changes behind you: old gates collapse, cracks open shortcuts,
// fresh foes wake in cleared regions. The way home is a different map.
export function avalanche(state) {
  if (state.passChanged) return;
  state.passChanged = true;
  const { grid, gates } = state.pass;
  for (const i of [1, 4, 6]) {
    const g = gates[i];
    if (g) grid[g.y][g.x] = 'X';
  }
  // Cracks: vertical shortcuts between stacked regions (2-5, 3-4, 6-7).
  const cracks = [{ x: 28, y: 13 }, { x: 47, y: 26 }, { x: 9, y: 13 }];
  for (const c of cracks) {
    grid[c.y][c.x] = 'c';
    if (grid[c.y - 1][c.x] === '#') grid[c.y - 1][c.x] = '.';
    if (grid[c.y + 1][c.x] === '#') grid[c.y + 1][c.x] = '.';
  }
  spawnEnemy(state, 'wolf', 2);
  spawnEnemy(state, 'wolf', 3);
  spawnEnemy(state, 'snake', 6);
  state.banner = { title: 'THE PASS HAS CHANGED', sub: 'Old gates buried (X), cracks opened (c) — new way home.' };
  log(state, 'AVALANCHE. Old gates collapse; cracks open. The pass has changed.');
}

function enemyTurn(state) {
  const p = state.player;
  for (const e of state.enemies) {
    if (e.hp <= 0 || state.phase !== 'play') continue;
    const d = dist(e, p);
    if (e.hidden) {
      if (d <= 1) {
        e.hidden = false; e.awake = true;
        hurt(state, 1, 'a snake ambush'); p.venomTurns = 3;
        log(state, 'AMBUSH: a snake strikes from the thorns — venom!');
      }
      continue;
    }
    if (p.smokeTurns > 0) continue;
    if (d <= 7) e.awake = true;
    if (!e.awake) continue;
    if (tileAt(state, e.x, e.y) === '~') {
      e.slowClock += 1;
      if (e.slowClock % 2 === 1) { log(state, `The stream slows the ${ENEMIES[e.kind].name}.`); continue; }
    }
    const guardian = e.kind === 'wraith' || e.kind === 'beast';
    if (guardian) e.slamClock += 1;
    if (guardian && e.slamClock >= 3 && d <= 2) {
      e.slamClock = 0;
      hurt(state, tileAt(state, p.x, p.y) === '^' ? 3 : 4, `the ${ENEMIES[e.kind].name}'s slam`);
      log(state, `The ${ENEMIES[e.kind].name} SLAMS for 4. It telegraphed that — step away next time.`);
      continue;
    }
    if (e.kind === 'wolf' && d === 2 && (e.x === p.x || e.y === p.y) && p.torchTurns <= 0) {
      e.x += Math.sign(p.x - e.x); e.y += Math.sign(p.y - e.y);
      hurt(state, 3, 'a wolf lunge');
      log(state, 'The wolf LUNGES for 3 — it warned you with its stance.');
      continue;
    }
    if (d === 1) {
      const pack = e.kind === 'wolf'
        && state.enemies.some((o) => o !== e && o.kind === 'wolf' && o.hp > 0 && dist(o, p) === 1);
      let dmg = ENEMIES[e.kind].dmg + (pack ? 1 : 0);
      if (tileAt(state, p.x, p.y) === '^') dmg = Math.max(0, dmg - 1);
      hurt(state, dmg, `a ${ENEMIES[e.kind].name}`);
      if (e.kind === 'snake') p.venomTurns = 3;
      log(state, `The ${ENEMIES[e.kind].name} hits for ${dmg}${pack ? ' (flank +1)' : ''}.`);
      continue;
    }
    if (e.kind === 'wolf' && p.torchTurns > 0 && d <= 3) continue; // torch holds wolves off
    // Step toward the player (bat wanders), never stacking on another foe.
    const steps = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => ({ x: e.x + dx, y: e.y + dy }))
      .filter((s) => walkableForEnemy(state, e, s.x, s.y) && !enemyAt(state, s.x, s.y)
        && !(s.x === p.x && s.y === p.y));
    if (!steps.length) continue;
    let step;
    if (e.kind === 'bat' && state.rng() < 0.45) step = steps[Math.floor(state.rng() * steps.length)];
    else step = steps.sort((a, b) => dist(a, p) - dist(b, p))[0];
    if (dist(step, p) < d || e.kind === 'bat') {
      e.x = step.x; e.y = step.y;
      if (tileAt(state, e.x, e.y) === '*') {
        e.hp -= 1;
        log(state, `The ${ENEMIES[e.kind].name} bleeds on the thorns (-1).`);
        if (e.hp <= 0) { state.kills += 1; log(state, `The ${ENEMIES[e.kind].name} dies on the thorns.`); }
      }
    }
  }
}

function hurt(state, dmg, cause) {
  if (dmg <= 0 || state.phase !== 'play') return;
  state.player.hp -= dmg;
  state.fx.push({ x: state.player.x, y: state.player.y, text: `-${dmg}`, kind: 'hurt' });
  if (state.player.hp <= 0) {
    state.player.hp = 0;
    state.phase = 'dead';
    state.cause = cause;
    log(state, `Slain by ${cause}. Death ends the run.`);
  }
}

function upkeep(state) {
  const p = state.player;
  if (p.torchTurns > 0) p.torchTurns -= 1;
  if (p.smokeTurns > 0) p.smokeTurns -= 1;
  if (p.venomTurns > 0 && state.phase === 'play') {
    p.venomTurns -= 1;
    hurt(state, 1, 'snake venom');
    log(state, 'Venom burns: -1 HP.');
  }
  if (regionOf(state).n === 8 && !p.gear.cloak && state.phase === 'play') {
    p.coldClock += 1;
    if (p.coldClock % 5 === 0) { hurt(state, 1, 'the frost'); log(state, 'Frost bites: -1 HP. The Warm Cloak would stop this.'); }
  }
}

function winRun(state) {
  state.phase = 'won';
  log(state, 'THE PASS IS OPEN — quest done, home alive.');
}

export function runReport(state) {
  const gear = GEAR.filter((g) => state.player.gear[g.id]).map((g) => g.name);
  return {
    outcome: state.phase === 'won' ? 'THE PASS IS OPEN'
      : state.phase === 'dead' ? `SLAIN BY ${String(state.cause || 'the mountain').toUpperCase()}`
        : 'RUN IN PROGRESS',
    quest: state.pass.quest.title,
    questDone: state.questDone,
    turns: state.turns, kills: state.kills,
    regions: state.visited.size, deepest: state.deepest,
    gear, seed: state.seed, hp: state.player.hp,
  };
}

export function panelData(state) {
  const region = regionOf(state);
  const trueStone = state.clueRead.find((c) => c.isTrue);
  return {
    seed: state.seed, region, quest: state.pass.quest,
    clue: state.clueJudged
      ? `TRUE: "waits ${state.pass.quest.clue}"`
      : trueStone || state.clueRead.length
        ? `${state.clueRead.length} stone(s) read — the Old Shrine (4) judges which lies`
        : 'No stone read yet. Three stones stand in the pass; one lies twice over.',
    gear: GEAR.map((g) => ({ ...g, have: Boolean(state.player.gear[g.id]) })),
    pack: PACK.map((i) => ({ ...i, count: state.player.pack[i.id] })),
    hp: state.player.hp, maxHp: state.player.maxHp, focus: state.player.focus,
    turns: state.turns, kills: state.kills, deepest: state.deepest,
    questDone: state.questDone, passChanged: state.passChanged,
  };
}

export function hashState(state) {
  const p = state.player;
  return [state.seed, state.phase, state.turns, p.x, p.y, p.hp, state.kills,
    state.enemies.map((e) => `${e.kind}:${e.x},${e.y},${e.hp}`).join('|')].join('#');
}
