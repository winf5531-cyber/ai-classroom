// SPDX-License-Identifier: AGPL-3.0-only
export const people = { haneul: '하늘', bori: '보리' };
export const products = { milk: '딸기 우유', bread: '크림빵', apple: '사과' };
export const prices = { milk: 1200, bread: 1500, apple: 800 };
export const roles = { same:'본인', self:'안경 쓴 본인', friend:'닮은 친구' };
export const moods = { normal:'기본', happy:'웃음', surprise:'놀람' };
export const historyLimit = 6;

export function start() {
  return {
    owner: 'haneul',
    who: 'friend',
    mood: 'normal',
    item: 'milk',
    threshold: 80,
    balances: { haneul: 10000, bori: 10000 },
    history: []
  };
}

export function customer(owner, who) {
  if (who === 'friend') return owner === 'haneul' ? 'bori' : 'haneul';
  return owner;
}

// The slider uses integer thresholds, but a model score may have a fractional part.
export function targetRange(friend, self) {
  const first = Math.max(50, Math.floor(friend) + 1);
  const last = Math.min(100, Math.floor(self));
  return first <= last ? [first, last] : null;
}

// Only the independently measured similarity and the threshold control the match.
export function preview({ owner, who, mood, item, threshold, balances }, score) {
  if (!Number.isFinite(score) || score < 0 || score > 100) throw Error('Missing or invalid similarity');
  const person = customer(owner, who);
  const price = prices[item];
  const approved = score >= threshold;
  const outcome = !approved ? 'rejected' : balances[owner] < price ? 'insufficient' : 'paid';
  return {
    owner, person, who, mood, item, price, score, threshold, approved, outcome,
    mistake: approved !== (owner === person)
  };
}

export function checkout(state, score) {
  const attempt = preview(state, score);
  const { owner, outcome, price } = attempt;
  const balance = state.balances[owner] - (outcome === 'paid' ? price : 0);
  return {
    ...state,
    balances: { ...state.balances, [owner]: balance },
    history: [{ ...attempt, balance }, ...state.history].slice(0, historyLimit)
  };
}
