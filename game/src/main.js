// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let whistled = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    whistled = false;
    sound.whistle();
    announce('Playing. Merapi Volcanoes against Jakarta Monsoon, two minutes.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    sound.whistle(true);
    const [h] = world.state.score;
    if (h > best) {
      best = h;
      saveBest(best);
    }
    const [home, away] = world.state.score;
    announce(`Full time. Merapi ${home}, Monsoon ${away}.`);
  }

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const axis = input.axis();
    const aim = input.aim();
    const human = {
      mx: axis.x,
      my: axis.y,
      sprint: input.sprint(),
      shoot: input.takeEdge('shoot'),
      aimFresh: aim.fresh,
      aimX: aim.x,
      aimY: aim.y,
      pass: input.takePass(),
    };
    if (input.takeEdge(ACTION_MUTE)) {
      const muted = sound.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (input.takeEdge(ACTION_RESTART) && screen !== SCREEN_TITLE) {
      startGame();
    } else if (input.takeEdge(ACTION_PAUSE)) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    } else if (input.takeEdge(ACTION_CONFIRM)) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    // A click anywhere starts the match from the title or full-time screens.
    if (human.pass !== null && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      human.pass = null;
    }

    if (screen === SCREEN_PLAY) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const events = world.step(STEP, human);
        if (events.kick) sound.kick();
        if (events.goal >= 0) {
          sound.goal();
          const team = events.goal === 0 ? 'Merapi Volcanoes' : 'Jakarta Monsoon';
          announce(`Goal for ${team}. ${world.state.score[0]} ${world.state.score[1]}.`);
        }
        if (events.over) {
          endGame();
          break;
        }
        human.shoot = false;
        human.pass = null;
      }
    }
    renderer.draw(world.state, screen, best);
    requestAnimationFrame(frame);
  }

  announce('Merapi Derby. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

// A shot-staging error must be visible to whoever loads the page: surface it
// in the document title so a headless screenshot run can see it.
window.addEventListener('error', (event) => {
  document.title = `ERROR: ${event.message}`;
});

if (shot !== null) runShot(shot);
else runGame();
