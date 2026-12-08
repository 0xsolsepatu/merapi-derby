// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world, both teams driven by the same AI
// (the human's slot included), so the frame is what a real match looks like
// and the same seed always gives the same frame.
import { MATCH_SECONDS, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;
const GOAL_LIMIT_SECONDS = 150;
const SAMPLE = STEP;

/** Simulate `seconds` of match time, both teams on autopilot. */
function simulate(world, seconds) {
  let over = false;
  let goal = false;
  for (let t = 0; t < seconds; t += SAMPLE) {
    const events = world.step(SAMPLE, null);
    if (events.goal >= 0) goal = true;
    if (events.over) {
      over = true;
      break;
    }
  }
  return { over, goal };
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. `goal` runs until someone scores, then stops
 * mid-celebration; `end` plays the whole match out.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    simulate(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'goal') {
    for (let t = 0; t < GOAL_LIMIT_SECONDS; t += SAMPLE) {
      const events = world.step(SAMPLE, null);
      if (events.goal >= 0) {
        // Halfway through the celebration banner.
        for (let i = 0; i < 1.1 / SAMPLE; i += 1) world.step(SAMPLE, null);
        return { screen: SCREEN_PLAY, best: 0 };
      }
      if (events.over) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    simulate(world, END_LIMIT_SECONDS);
    return { screen: SCREEN_OVER, best: world.state.score[0] };
  }
  simulate(world, START_SECONDS);
  return { screen: SCREEN_TITLE, best: 0 };
}

export { MATCH_SECONDS };
