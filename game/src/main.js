// Entry point: wires the canvas, keyboard turns and screenshot scenes to
// the pure game logic in world.js. No network, no library, ASCII only.
import { createGame, doAction, log, panelData } from './world.js';
import { draw, VIEW_W, VIEW_H } from './render.js';
import { actionForKey } from './input.js';
import { shotScene } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || (1 + Math.floor(Math.random() * 9999));
const shot = params.get('shot');
let state = shot ? shotScene(shot, seed) : createGame(seed);

function frame() {
  draw(ctx, state);
  const d = panelData(state);
  status.textContent = `Region ${d.region.n} of 9, ${d.region.name}. HP ${d.hp} of ${d.maxHp}. ${state.log[state.log.length - 1] || ''}`;
}
frame();

addEventListener('keydown', (event) => {
  const action = actionForKey(event.key);
  if (!action) return;
  event.preventDefault();
  state.fx = [];
  if (action.type === 'restart') {
    if (state.phase === 'dead' || state.phase === 'won' || state.phase === 'play') {
      state = createGame(1 + Math.floor(Math.random() * 9999));
    }
  } else if (action.type === 'help') {
    log(state, 'Arrows/HJKL move, bump attacks. . wait = focus. G settles the quest.');
    log(state, '1 torch, 2 ration, 3 smoke, 4 stone. Thorns and streams are weapons.');
  } else {
    doAction(state, action);
  }
  frame();
});
canvas.addEventListener('click', () => {
  if (state.phase === 'title') { doAction(state, { type: 'start' }); frame(); }
});
