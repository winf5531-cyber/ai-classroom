// SPDX-License-Identifier: AGPL-3.0-only
import { newFaces, people } from './catalog.js';
export const products = {
  milk:'딸기 우유', bread:'크림빵', apple:'사과', rice:'삼각김밥', sandwich:'샌드위치',
  juice:'오렌지 주스', donut:'도넛', cookie:'초코 쿠키', icecream:'아이스크림', water:'생수'
};
export const prices = {
  milk:1200, bread:1500, apple:800, rice:1400, sandwich:2800,
  juice:1600, donut:1800, cookie:1000, icecream:2000, water:600
};
export const roles = { same:'본인', self:'안경 쓴 본인', friend:'친구' };
export const moods = { normal:'기본', happy:'웃음', surprise:'놀람' };
export const historyLimit = 6;
const startingBalance = 10000;

export function start() {
  return {
    owner: 'saebom',
    friend: 'narae',
    who: 'friend',
    mood: 'normal',
    item: 'milk',
    threshold: 80,
    balances: Object.fromEntries(Object.keys(people).map(id => [id, startingBalance])),
    history: []
  };
}

export function customer({owner, friend, who}) {
  return who === 'friend' ? friend : owner;
}

// Keep the other face when possible. If the old friend becomes the wallet owner,
// the previous owner is now the friend, so the two roles cannot silently coincide.
export function selectPerson(state, slot, id) {
  if (!Object.hasOwn(people, id)) throw Error('Unknown classroom portrait');
  if (slot === 'owner') {
    return { ...state, owner:id, friend:id === state.friend ? state.owner : state.friend };
  }
  if (slot !== 'payer') throw Error('Unknown portrait position');
  if (id === state.owner) return { ...state, who:'same' };
  return { ...state, friend:id, who:'friend' };
}

export function nextFriend(state) {
  const others = newFaces.filter(id => id !== state.owner);
  const next = (others.indexOf(state.friend) + 1) % others.length;
  return selectPerson(state, 'payer', others[next]);
}

export function refillWallet(state) {
  return { ...state, balances:{ ...state.balances, [state.owner]:startingBalance } };
}

// A hint can compare only scores the learner has already seen for this pair and expression.
export function pairedScores({ owner, friend, mood, history }) {
  const recent = history.filter(attempt => attempt.owner === owner && attempt.mood === mood);
  const other = recent.find(attempt => attempt.who === 'friend' && attempt.person === friend);
  const self = recent.find(attempt => attempt.who === 'self');
  return other && self ? { friend:other.score, self:self.score } : null;
}

// The slider uses integer thresholds, but a model score may have a fractional part.
export function targetRange(friend, self) {
  const first = Math.floor(friend) + 1;
  const last = Math.min(100, Math.floor(self));
  return first <= last ? [first, last] : null;
}

// Only the independently measured similarity and the threshold control the match.
function payment({ item, threshold }, score, balance) {
  if (!Number.isFinite(score) || score < 0 || score > 100) throw Error('Missing or invalid similarity');
  const price = prices[item];
  const approved = score >= threshold;
  const outcome = !approved ? 'rejected' : balance < price ? 'insufficient' : 'paid';
  return { item, price, score, threshold, approved, outcome };
}

export function startCamera() {
  return {item:'milk', threshold:90, balance:startingBalance, history:[]};
}

export function checkoutCamera(state, score) {
  const attempt = payment(state, score, state.balance);
  return {
    ...state,
    balance:state.balance - (attempt.outcome === 'paid' ? attempt.price : 0),
    history:[attempt, ...state.history].slice(0, historyLimit)
  };
}

export function preview(state, score) {
  const { owner, who, mood, balances } = state;
  const person = customer(state);
  const attempt = payment(state, score, balances[owner]);
  return { owner, person, who, mood, ...attempt, mistake:attempt.approved !== (owner === person) };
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
