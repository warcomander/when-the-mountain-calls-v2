// Screenshot scenes (?shot=encounter|gear|return|end&seed=N): real game
// states staged on the seeded pass so each required thing — the ordinary
// encounter's choice, gear gating, the changed pass, the run's end — is
// readable in one frame. The cover is the encounter, not a title screen.
import { createGame, avalanche, log, updateSeen } from './world.js';
import { ENEMIES } from './data.js';

function foe(kind, x, y, hp, hidden = false) {
  return { kind, x, y, hp, maxHp: ENEMIES[kind].hp, awake: true, hidden, slamClock: 0, slowClock: 0 };
}
function base(seed) {
  const state = createGame(seed);
  state.phase = 'play';
  state.enemies = state.enemies.filter((e) => e.kind === 'wraith' || e.kind === 'beast');
  state.log = [];
  return state;
}
function kit(state, { gear = [], pack = {}, hp = 16, focus = 0, turns = 0, kills = 0, visited = [1] }) {
  for (const id of gear) state.player.gear[id] = true;
  Object.assign(state.player.pack, pack);
  state.player.hp = hp; state.player.focus = focus;
  state.turns = turns; state.kills = kills;
  state.visited = new Set(visited);
  state.deepest = Math.max(...visited);
  state.clueJudged = true;
  for (const item of state.items) {
    if (item.kind === 'gear' && gear.includes(item.id)) item.taken = true;
    if (item.kind === 'pack') item.taken = true;
  }
}
function finish(state) {
  state.seen = new Set();
  updateSeen(state);
  // Reveal a generous area around the staged scene for the frame.
  const { x, y } = state.player;
  for (let yy = y - 11; yy <= y + 11; yy += 1) {
    for (let xx = x - 15; xx <= x + 15; xx += 1) {
      if (Math.abs(xx - x) + Math.abs(yy - y) <= 13) state.seen.add(`${xx},${yy}`);
    }
  }
  return state;
}

export function shotScene(name, seed) {
  const state = base(seed);
  const grid = state.pass.grid;
  if (name === 'encounter') {
    // Region 2 choke by the gate to the Bent Stream: @ on high ground,
    // one wolf telegraphing a lunge, its packmate flanking, a snake
    // hidden in thorns, the stream at your back. Four real options.
    const p = { x: 34, y: 32 };
    grid[p.y][p.x] = '^';
    grid[34][33] = '*'; grid[34][34] = '*'; grid[33][33] = '*';
    grid[34][36] = '~'; grid[33][36] = '~'; grid[35][36] = '~';
    state.player.x = p.x; state.player.y = p.y;
    state.enemies.push(foe('wolf', 36, 32, 4));       // LUNGE telegraph
    state.enemies.push(foe('wolf', 37, 30, 3));       // packmate flank
    state.enemies.push(foe('snake', 33, 34, 3, true)); // thorn ambush
    kit(state, { gear: ['rope'], pack: { torch: 2, ration: 1, smoke: 1, stone: 2 },
      hp: 13, focus: 1, turns: 47, kills: 3, visited: [1, 2, 3] });
    log(state, 'Two wolves close in. One coils to LUNGE.');
    log(state, 'Thorns hide something. The stream slows foes.');
    log(state, 'Hold, torch, or stone one onto the thorns?');
  } else if (name === 'gear') {
    // Region 5 ford: the chasm is a wall until the Rope makes it a road.
    const ford = state.pass.ford;
    state.player.x = ford.x - 2; state.player.y = ford.y;
    state.enemies.push(foe('bat', ford.x + 5, ford.y - 3, 2));
    kit(state, { gear: ['rope', 'lantern'], pack: { torch: 1, ration: 2, smoke: 1, stone: 1 },
      hp: 14, turns: 121, kills: 6, visited: [1, 2, 3, 4, 5] });
    state.banner = { title: 'ROPE: THE CHASM IS CROSSABLE',
      sub: 'Without the Rope this ford is a wall — gear gates danger.' };
    log(state, 'Rope rigged across the ford. The far side is open.');
    log(state, 'Lantern ready for the Dark Hollow (7). Cloak still missing.');
  } else if (name === 'return') {
    // After the quest: avalanche buried the old gates, cracks opened,
    // fresh wolves hunt the regions you already cleared.
    state.questDone = true;
    avalanche(state);
    state.player.x = 12; state.player.y = 16;
    grid[16][12] = '.';
    state.enemies.push(foe('wolf', 15, 15, 4));
    state.enemies.push(foe('wolf', 16, 18, 4));
    state.enemies.push(foe('snake', 10, 18, 3, true));
    kit(state, { gear: ['rope', 'lantern', 'cloak'], pack: { torch: 1, ration: 1, smoke: 1, stone: 0 },
      hp: 9, turns: 268, kills: 10, visited: [1, 2, 3, 4, 5, 6, 7, 8, 9] });
    log(state, 'Quest done — the way home has changed.');
    log(state, 'A crack (c) is your new road down.');
  } else if (name === 'end') {
    state.questDone = true;
    state.passChanged = true;
    state.phase = 'won';
    state.player.x = state.pass.exit.x; state.player.y = state.pass.exit.y;
    kit(state, { gear: ['rope', 'lantern', 'cloak'], pack: { torch: 0, ration: 1, smoke: 0, stone: 0 },
      hp: 7, turns: 312, kills: 11, visited: [1, 2, 3, 4, 5, 6, 7, 8, 9] });
    log(state, 'THE PASS IS OPEN — quest done, home alive.');
  }
  return finish(state);
}
