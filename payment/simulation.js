// These are teaching examples, not scores from an inference model.
export const people = { haneul: '하늘', bori: '보리' };
export const products = { milk: '딸기 우유', bread: '크림빵', apple: '사과' };
export const prices = { milk: 1200, bread: 1500, apple: 800 };
export const scores = { self: 88, friend: 76 };
export const historyLimit = 6;

export function start() {
  return {
    owner: 'haneul',
    who: 'friend',
    item: 'milk',
    threshold: 80,
    balances: { haneul: 10000, bori: 10000 },
    history: []
  };
}

// A successful match and a successful payment are two distinct decisions.
export function preview({ owner, who, item, threshold, balances }) {
  const person = who === 'self' ? owner : owner === 'haneul' ? 'bori' : 'haneul';
  const score = scores[who];
  const price = prices[item];
  const approved = score >= threshold;
  const outcome = !approved ? 'rejected' : balances[owner] < price ? 'insufficient' : 'paid';
  return {
    owner, person, who, item, price, score, threshold, approved, outcome,
    mistake: approved !== (who === 'self')
  };
}

export function checkout(state) {
  const attempt = preview(state);
  const { owner, outcome, price } = attempt;
  const balance = state.balances[owner] - (outcome === 'paid' ? price : 0);
  return {
    ...state,
    balances: { ...state.balances, [owner]: balance },
    history: [{ ...attempt, balance }, ...state.history].slice(0, historyLimit)
  };
}
