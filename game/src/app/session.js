// The session: which contract is in hand, what has been cleared, and the phase the
// game is in. Pure bookkeeping — it touches no canvas and no world.

import { CONTRACTS } from '../levels/contracts.js';
import { medalRank } from '../levels/objectives.js';

/** A new day at the works: nothing cleared, sitting on the title screen. */
export function createSession() {
  return {
    phase: 'title',
    index: 0,
    total: CONTRACTS.length,
    medals: {},
    scores: {},
    clock: 0,
    lastResult: null,
  };
}

/** Move the title screen's selection. */
export function moveSelection(session, step) {
  session.index = (session.index + step + CONTRACTS.length) % CONTRACTS.length;
  return CONTRACTS[session.index];
}

/** The contract in hand. */
export function currentContract(session) {
  return CONTRACTS[session.index];
}

/** Record a cleared contract, keeping the best medal and score. */
export function recordResult(session, contract, result) {
  session.lastResult = result;
  if (!result.won) return session;
  const bestScore = session.scores[contract.id] ?? 0;
  if (result.total > bestScore) session.scores[contract.id] = result.total;
  const best = session.medals[contract.id];
  if (!best || medalRank(result.medal) > medalRank(best)) session.medals[contract.id] = result.medal;
  return session;
}

/** True once every scored contract has a medal: the day is done. */
export function dayComplete(session) {
  return CONTRACTS
    .filter((contract) => contract.goal.type !== 'free')
    .every((contract) => Boolean(session.medals[contract.id]));
}

/** The next contract to offer after one is cleared, or null when the day is over. */
export function nextContract(session) {
  const scored = CONTRACTS.filter((contract) => contract.goal.type !== 'free');
  const pending = scored.findIndex((contract) => !session.medals[contract.id]);
  if (pending === -1) return null;
  return CONTRACTS.indexOf(scored[pending]);
}

/** Total points across the day. */
export function dayScore(session) {
  return Object.values(session.scores).reduce((sum, value) => sum + value, 0);
}
