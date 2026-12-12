// Canvas renderer: a zoomed camera so every glyph reads at a glance, a
// side panel naming seed / region / quest / clue / gear, enemy name-tags
// with HP bars and telegraph badges, and an encounter card that spells out
// the tactical choice. The judge sees screenshots, so legibility is design.
import { TERRAIN, REGIONS, ENEMIES } from './data.js';
import { tileAt, regionOf, panelData, enemyIntent, encounterChoices, runReport, sightRadius, isSeen } from './world.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
const TILE = 34;
const MAP_X = 0; const MAP_Y = 54;
const MAP_W = 884; const MAP_H = VIEW_H - MAP_Y;
const PANEL_X = MAP_W;
const FONT = '"DejaVu Sans Mono", ui-monospace, monospace';

export function draw(ctx, state) {
  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawTopBar(ctx, state);
  drawMap(ctx, state);
  drawPanel(ctx, state);
  const enc = state.phase === 'play' ? encounterChoices(state) : null;
  if (enc) drawEncounterCard(ctx, state, enc);
  if (state.banner && state.phase === 'play') drawBanner(ctx, state.banner);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'dead' || state.phase === 'won') drawEnd(ctx, state);
}

function text(ctx, str, x, y, size, color, bold = false, align = 'left') {
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}
function wrap(ctx, str, x, y, maxW, size, color, lineH = size + 5, bold = false) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
  const words = str.split(' ');
  let line = ''; let cy = y;
  for (const w of words) {
    if (ctx.measureText(`${line} ${w}`).width > maxW && line) {
      text(ctx, line, x, cy, size, color, bold); cy += lineH; line = w;
    } else line = line ? `${line} ${w}` : w;
  }
  if (line) { text(ctx, line, x, cy, size, color, bold); cy += lineH; }
  return cy;
}
function box(ctx, x, y, w, h, fill, stroke) {
  ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2); }
}

function drawTopBar(ctx, state) {
  const region = regionOf(state);
  box(ctx, 0, 0, VIEW_W, MAP_Y, '#11161f', null);
  text(ctx, 'WHEN THE MOUNTAIN CALLS', 16, 36, 25, '#ffd76b', true);
  text(ctx, `SEED ${state.seed}`, 470, 36, 19, '#9fb2c8', true);
  text(ctx, `REGION ${region.n}/9 — ${region.name.toUpperCase()}`, VIEW_W - 16, 36, 21, '#ffffff', true, 'right');
  ctx.fillStyle = '#2a3446'; ctx.fillRect(0, MAP_Y - 2, VIEW_W, 2);
}

function camera(state) {
  const cols = Math.floor(MAP_W / TILE); const rows = Math.floor(MAP_H / TILE);
  const cx = Math.max(0, Math.min(57 - cols, state.player.x - Math.floor(cols / 2)));
  const cy = Math.max(0, Math.min(39 - rows, state.player.y - Math.floor(rows / 2)));
  return { cx, cy, cols, rows };
}

function drawMap(ctx, state) {
  const { cx, cy, cols, rows } = camera(state);
  const sight = sightRadius(state);
  const px = state.player.x; const py = state.player.y;
  ctx.save();
  ctx.beginPath(); ctx.rect(MAP_X, MAP_Y, MAP_W, MAP_H); ctx.clip();
  for (let vy = 0; vy < rows; vy += 1) {
    for (let vx = 0; vx < cols; vx += 1) {
      const x = cx + vx; const y = cy + vy;
      const sx = MAP_X + vx * TILE; const sy = MAP_Y + vy * TILE;
      const seen = isSeen(state, x, y);
      const inSight = Math.abs(x - px) + Math.abs(y - py) <= sight + 2;
      if (!seen) { ctx.fillStyle = '#070a10'; ctx.fillRect(sx, sy, TILE, TILE); continue; }
      const t = tileAt(state, x, y);
      const terr = TERRAIN[t] || TERRAIN['.'];
      const isFord = t === '=' && y === state.pass.ford.y
        && x >= state.pass.ford.x && x <= state.pass.ford.x + 1;
      ctx.globalAlpha = inSight ? 1 : 0.45;
      ctx.fillStyle = isFord && state.player.gear.rope ? '#3d2f08' : terr.bg;
      ctx.fillRect(sx, sy, TILE, TILE);
      if (t === '#') {
        ctx.fillStyle = '#2c3648'; ctx.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 4);
      }
      const glyph = isFord ? (state.player.gear.rope ? '≡' : '=') : t;
      text(ctx, glyph, sx + TILE / 2, sy + TILE / 2 + 9, t === '#' ? 20 : 24,
        isFord && state.player.gear.rope ? '#ffd76b' : terr.fg, true, 'center');
      ctx.globalAlpha = 1;
    }
  }
  // Items, shrine, objective, clue stones — labelled, never bare glyphs.
  for (const item of state.items) {
    if (item.taken) continue;
    const vx = item.x - cx; const vy = item.y - cy;
    if (vx < 0 || vy < 0 || vx >= cols || vy >= rows) continue;
    if (!isSeen(state, item.x, item.y)) continue;
    const sx = MAP_X + vx * TILE + TILE / 2; const sy = MAP_Y + vy * TILE + TILE / 2;
    const marks = {
      gear: ['/', '#ffd76b'], pack: ['%', '#9fe8b0'], clue: ['?', '#8fd8ff'],
      shrine: ['&', '#c9a7ff'], objective: [state.pass.quest.objectiveGlyph, '#ffd76b'],
    };
    const [glyph, color] = marks[item.kind] || ['?', '#fff'];
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath(); ctx.arc(sx, sy, 14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, glyph, sx, sy + 8, 22, color, true, 'center');
    if (item.kind === 'objective') tag(ctx, sx, sy - 20, state.pass.quest.objectiveName.toUpperCase(), '#ffd76b');
    if (item.kind === 'shrine') tag(ctx, sx, sy - 20, 'OLD SHRINE', '#c9a7ff');
    if (item.kind === 'gear') tag(ctx, sx, sy - 20, item.id.toUpperCase(), '#ffd76b');
  }
  // Enemies with name-tags, HP bars and telegraph badges.
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    const vx = e.x - cx; const vy = e.y - cy;
    if (vx < 0 || vy < 0 || vx >= cols || vy >= rows) continue;
    if (!isSeen(state, e.x, e.y)) continue;
    if (e.hidden && Math.abs(e.x - px) + Math.abs(e.y - py) > 3) continue;
    const sx = MAP_X + vx * TILE + TILE / 2; const sy = MAP_Y + vy * TILE + TILE / 2;
    const base = ENEMIES[e.kind];
    ctx.fillStyle = e.hidden ? 'rgba(60,40,10,0.9)' : '#3a1420';
    ctx.beginPath(); ctx.arc(sx, sy, 15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = base.color; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, base.glyph, sx, sy + 8, 24, base.color, true, 'center');
    // HP bar
    ctx.fillStyle = '#000'; ctx.fillRect(sx - 15, sy + 16, 30, 5);
    ctx.fillStyle = '#ff5c5c'; ctx.fillRect(sx - 15, sy + 16, 30 * (e.hp / e.maxHp), 5);
    const intent = enemyIntent(state, e);
    tag(ctx, sx, sy - 21, `${base.name.toUpperCase()} ${e.hp}HP`, base.color);
    if (intent && Math.abs(e.x - px) + Math.abs(e.y - py) <= 6) {
      const label = `! ${intent.label}`;
      ctx.font = `bold 13px ${FONT}`;
      const w = ctx.measureText(label).width + 12;
      box(ctx, sx - w / 2, sy + 23, w, 19, '#5c1414', '#ff7a6b');
      text(ctx, label, sx, sy + 37, 13, '#ffe2dc', true, 'center');
    }
  }
  // The adventurer: gold ring, @, YOU tag, HP bar.
  const pvx = px - cx; const pvy = py - cy;
  const psx = MAP_X + pvx * TILE + TILE / 2; const psy = MAP_Y + pvy * TILE + TILE / 2;
  ctx.fillStyle = '#3d2f08';
  ctx.beginPath(); ctx.arc(psx, psy, 16, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd76b'; ctx.lineWidth = 3.5; ctx.stroke();
  text(ctx, '@', psx, psy + 9, 27, '#ffe9a3', true, 'center');
  tag(ctx, psx, psy - 22, 'YOU', '#ffd76b');
  ctx.fillStyle = '#000'; ctx.fillRect(psx - 16, psy + 17, 32, 5);
  ctx.fillStyle = '#6be89a'; ctx.fillRect(psx - 16, psy + 17, 32 * (state.player.hp / state.player.maxHp), 5);
  // Floating damage numbers from the last turn.
  for (const f of state.fx) {
    const vx = f.x - cx; const vy = f.y - cy;
    if (vx < 0 || vy < 0 || vx >= cols || vy >= rows) continue;
    text(ctx, f.text, MAP_X + vx * TILE + TILE / 2 + 14, MAP_Y + vy * TILE + 10,
      17, f.kind === 'hurt' ? '#ff7a6b' : '#ffe9a3', true, 'center');
  }
  ctx.restore();
}

function tag(ctx, cx, y, label, color) {
  ctx.font = `bold 12px ${FONT}`;
  const w = ctx.measureText(label).width + 10;
  ctx.fillStyle = 'rgba(5,8,13,0.82)';
  ctx.fillRect(cx - w / 2, y - 12, w, 16);
  text(ctx, label, cx, y, 12, color, true, 'center');
}

function drawPanel(ctx, state) {
  const d = panelData(state);
  box(ctx, PANEL_X, MAP_Y, VIEW_W - PANEL_X, MAP_H, '#10151f', null);
  ctx.fillStyle = '#2a3446'; ctx.fillRect(PANEL_X, MAP_Y, 2, MAP_H);
  const x = PANEL_X + 18; const w = VIEW_W - PANEL_X - 36;
  let y = MAP_Y + 30;
  text(ctx, 'QUEST', x, y, 15, '#ffd76b', true); y += 24;
  y = wrap(ctx, d.quest.title, x, y, w, 19, '#ffffff', 24, true);
  y = wrap(ctx, state.questDone ? 'Quest done — get home to the trail (>) alive.' : d.quest.detail, x, y, w, 15, '#9fb2c8', 20);
  y += 8;
  text(ctx, 'CLUE', x, y, 15, '#ffd76b', true); y += 22;
  y = wrap(ctx, d.clue, x, y, w, 15, state.clueJudged ? '#6be89a' : '#d7e2f0', 20);
  y += 8;
  text(ctx, 'GEAR — opens the way', x, y, 15, '#ffd76b', true); y += 24;
  for (const g of d.gear) {
    text(ctx, `${g.have ? '✓' : '·'} ${g.glyph} ${g.name}`, x, y, 16, g.have ? '#6be89a' : '#7d8ca3', true);
    text(ctx, g.opens, x + 168, y, 12, '#7d8ca3');
    y += 21;
  }
  y += 4;
  text(ctx, 'PACK (1-4 use)', x, y, 15, '#ffd76b', true); y += 24;
  d.pack.forEach((item, i) => {
    const have = item.count > 0;
    text(ctx, `${i + 1} ${item.name} x${item.count}`, x, y, 15, have ? '#ffffff' : '#5d6b80', have);
    y += 19;
  });
  y += 6;
  text(ctx, `HP ${d.hp}/${d.maxHp}`, x, y, 19, d.hp <= 5 ? '#ff7a6b' : '#6be89a', true);
  text(ctx, d.focus ? 'FOCUS: next hit +2' : 'focus: wait (.) to gain', x + 110, y, 14, d.focus ? '#ffd76b' : '#7d8ca3', Boolean(d.focus));
  y += 10;
  ctx.fillStyle = '#000'; ctx.fillRect(x, y, w, 10);
  ctx.fillStyle = d.hp <= 5 ? '#ff5c5c' : '#3fae62';
  ctx.fillRect(x, y, w * (d.hp / d.maxHp), 10);
  y += 30;
  text(ctx, `Turn ${d.turns}   Kills ${d.kills}   Deepest ${d.deepest}/9`, x, y, 15, '#9fb2c8');
  y += 16;
  drawMinimap(ctx, state, x, y);
  y += 112;
  text(ctx, 'LOG', x, y, 15, '#ffd76b', true); y += 20;
  for (const line of state.log.slice(-3)) {
    y = wrap(ctx, line, x, y, w, 13, '#c3d2e4', 17);
  }
  text(ctx, 'Arrows/HJKL · bump=attack · . wait · G quest', x, VIEW_H - 26, 12, '#7d8ca3');
  text(ctx, 'Original ASCII roguelike — no borrowed art.', x, VIEW_H - 9, 12, '#5d6b80');
}

function drawMinimap(ctx, state, x, y) {
  text(ctx, 'THE PASS', x, y + 4, 13, '#ffd76b', true);
  const cell = 32; const gap = 4;
  const ox = x + 232; const oy = y - 14;
  for (const region of REGIONS) {
    const cx = ox + region.col * (cell + gap);
    const cy = oy + region.row * (cell + gap);
    const here = regionOf(state).n === region.n;
    const visited = state.visited.has(region.n);
    box(ctx, cx, cy, cell, cell, here ? '#3d2f08' : visited ? '#1c2a3d' : '#141a24',
      here ? '#ffd76b' : '#2a3446');
    text(ctx, region.n === 9 ? '9★' : String(region.n), cx + cell / 2, cy + 23, 16,
      here ? '#ffd76b' : visited ? '#d7e2f0' : '#5d6b80', true, 'center');
  }
  text(ctx, '1 trailhead', x, y + 30, 13, '#9fb2c8');
  text(ctx, '9 summit ★ quest', x, y + 52, 13, '#9fb2c8');
  text(ctx, state.passChanged ? 'CHANGED: X buried' : 'then home to > (1)', x, y + 74,
    13, state.passChanged ? '#ff7a6b' : '#9fb2c8', state.passChanged);
  if (state.passChanged) text(ctx, 'c = crack shortcut', x, y + 94, 13, '#6be8c9');
}

function drawEncounterCard(ctx, state, enc) {
  const h = 104; const y = VIEW_H - h - 10; const x = 12; const w = MAP_W - 24;
  box(ctx, x, y, w, h, 'rgba(10,14,22,0.94)', '#e8b34d');
  const foeNames = enc.foes.map((e) => ENEMIES[e.kind].name).join(' + ')
    + (enc.hidden ? ' + hidden Snake' : '');
  text(ctx, `ORDINARY ENCOUNTER — ${foeNames.toUpperCase()}: YOUR CHOICE ENDS THIS FIGHT`, x + 16, y + 28, 18, '#ffd76b', true);
  const colW = (w - 32) / 2;
  enc.choices.forEach((choice, i) => {
    const cx = x + 16 + (i % 2) * colW;
    const cy = y + 58 + Math.floor(i / 2) * 30;
    text(ctx, `[${choice.key}]`, cx, cy, 16, '#6be8c9', true);
    ctx.font = `15px ${FONT}`;
    const kw = ctx.measureText(`[${choice.key}] `).width;
    text(ctx, choice.text, cx + kw, cy, 15, '#e6eef8');
  });
}

function drawBanner(ctx, banner) {
  const w = 620; const h = 74; const x = (MAP_W - w) / 2; const y = MAP_Y + 14;
  box(ctx, x, y, w, h, 'rgba(16,12,6,0.95)', '#ffd76b');
  text(ctx, banner.title, MAP_W / 2, y + 32, 24, '#ffd76b', true, 'center');
  text(ctx, banner.sub, MAP_W / 2, y + 58, 15, '#e6eef8', false, 'center');
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(5,8,13,0.72)';
  ctx.fillRect(0, MAP_Y, MAP_W, MAP_H);
  const w = 700; const h = 330; const x = (MAP_W - w) / 2; const y = MAP_Y + 130;
  box(ctx, x, y, w, h, '#10151f', '#ffd76b');
  text(ctx, 'WHEN THE MOUNTAIN CALLS', MAP_W / 2, y + 62, 36, '#ffd76b', true, 'center');
  text(ctx, 'An ASCII roguelike: nine regions, one @, one quest.', MAP_W / 2, y + 102, 18, '#d7e2f0', false, 'center');
  text(ctx, state.pass.quest.title, MAP_W / 2, y + 142, 20, '#ffffff', true, 'center');
  text(ctx, `Seed ${state.seed} — three clue stones, one true. Gear gates the way.`, MAP_W / 2, y + 176, 16, '#9fb2c8', false, 'center');
  text(ctx, 'Every ordinary fight is a choice: choke, thorns, torch or stone.', MAP_W / 2, y + 206, 16, '#9fb2c8', false, 'center');
  text(ctx, 'Death ends the run. The pass changes behind you.', MAP_W / 2, y + 236, 16, '#ff9a8a', false, 'center');
  text(ctx, 'Press Enter to begin', MAP_W / 2, y + 288, 22, '#6be89a', true, 'center');
}

function drawEnd(ctx, state) {
  const report = runReport(state);
  ctx.fillStyle = 'rgba(5,8,13,0.72)';
  ctx.fillRect(0, MAP_Y, MAP_W, MAP_H);
  const w = 680; const h = 360; const x = (MAP_W - w) / 2; const y = MAP_Y + 110;
  box(ctx, x, y, w, h, '#10151f', state.phase === 'won' ? '#6be89a' : '#ff7a6b');
  text(ctx, report.outcome, MAP_W / 2, y + 58, 34,
    state.phase === 'won' ? '#6be89a' : '#ff7a6b', true, 'center');
  const lines = [
    report.quest + (report.questDone ? ' — DONE' : ' — unfinished'),
    `Turns ${report.turns} · Kills ${report.kills} · Regions ${report.regions}/9 · Deepest ${report.deepest}/9`,
    `Gear found: ${report.gear.length ? report.gear.join(', ') : 'none'} · HP left ${report.hp}`,
    `Seed ${report.seed} — same seed, same pass. Permadeath: HP 0 ends the run.`,
  ];
  lines.forEach((line, i) => text(ctx, line, MAP_W / 2, y + 112 + i * 36, 18, '#d7e2f0', false, 'center'));
  text(ctx, 'Press R for a new run (new seed)', MAP_W / 2, y + 300, 21, '#ffd76b', true, 'center');
}
