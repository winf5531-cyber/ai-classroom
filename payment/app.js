// SPDX-License-Identifier: AGPL-3.0-only
import { checkout, customer, moods, preview, products, roles, selectPerson, start } from './simulation.js?v=4';
import { people } from './catalog.js';
import { setupPicker } from './picker.js';

const byId = id => document.getElementById(id);
const owner = byId('owner');
const payer = byId('payer');
const item = byId('item');
const expression = byId('expression');
const threshold = byId('threshold');
const pay = byId('pay');
const roleButtons = document.querySelectorAll('[data-who]');
const amounts = new Intl.NumberFormat('ko-KR');
const points = n => amounts.format(n) + ' P';
const titles = {
  paid: ['승인 예상', '결제 승인'],
  rejected: ['거절 예상', '결제 거절'],
  insufficient: ['포인트 부족', '포인트 부족으로 결제 실패']
};
let analyze, score;
let state = start();
let showingReceipt = false;

function describe(attempt, completed) {
  const { approved, mistake, outcome, price, owner } = attempt;
  let message;
  if (approved) {
    if (mistake) {
      message = completed ? '친구가 본인으로 잘못 인증됐어요.' : '친구의 얼굴도 인증 기준을 통과할 수 있어요.';
    } else {
      message = '본인의 유사도가 인증 기준을 충족했어요.';
    }
  } else {
    message = mistake ? '기준이 높아서 본인도 인증을 통과하지 못했어요.' : '친구의 유사도가 인증 기준보다 낮아요.';
  }
  if (outcome === 'insufficient') return message + ' 잔액이 부족해요. 상품을 바꾸거나 처음부터 다시 시작해 보세요.';
  if (!completed) return message;
  return message + (approved ? ' ' + people[owner] + '의 지갑에서 ' + amounts.format(price) + '포인트를 썼어요.' : ' 포인트는 그대로예요.');
}

function history() {
  const panel = byId('receipts');
  panel.hidden = state.history.length === 0;
  if (panel.hidden) panel.open = false;
  panel.querySelector('summary').textContent = '최근 결제 기록 (' + state.history.length + '건)';
  byId('history').replaceChildren(...state.history.map(attempt => {
    const { owner, person, who, mood, item, threshold, score, outcome, price, mistake } = attempt;
    const entry = document.createElement('li');
    const context = document.createElement('div');
    const comparison = document.createElement('span');
    const result = document.createElement('strong');
    context.textContent = people[owner] + '의 지갑으로 ' + products[item] + ' 결제 시도';
    comparison.textContent = people[person] + ' (' + roles[who] + ', ' + moods[mood] + '), 유사도 ' +
      score + '점, 인증 기준 ' + threshold + '점';
    context.append(comparison);
    result.textContent = titles[outcome][1] + (outcome === 'paid' ? '  −' + points(price) : '  0 P');
    entry.dataset.warning = String(mistake || outcome === 'insufficient');
    entry.append(context, result);
    return entry;
  }));
}

function render() {
  // Keep the last decision visible even if that purchase spent the remaining points.
  const attempt = showingReceipt ? state.history[0] : preview(state, score);
  const { price, mistake, outcome } = attempt;
  const name = people[customer(state)];
  byId('owner-name').textContent = people[state.owner];
  byId('payer-name').textContent = name;
  owner.setAttribute('aria-label', '등록할 얼굴 고르기, 현재 ' + people[state.owner]);
  payer.setAttribute('aria-label', '결제할 얼굴 고르기, 현재 ' + name + ' (' + roles[state.who] + ')');
  item.value = state.item;
  threshold.value = String(state.threshold);
  expression.value = state.mood;
  for (const role of roleButtons) role.setAttribute('aria-pressed', String(role.dataset.who === state.who));
  byId('wallet-name').textContent = people[state.owner];
  byId('balance').textContent = points(state.balances[state.owner]);
  byId('product-image').setAttribute('href', '#item-' + state.item);
  byId('price').textContent = points(price);
  byId('score').textContent = attempt.score + '점';
  byId('cut').value = state.threshold + '점 이상';
  threshold.setAttribute('aria-valuetext', byId('cut').value);
  byId('decision').dataset.warning = String(mistake || outcome === 'insufficient');
  byId('outcome').textContent = titles[outcome][showingReceipt ? 1 : 0];
  byId('reason').textContent = describe(attempt, showingReceipt);
  pay.dataset.done = String(showingReceipt);
  pay.textContent = showingReceipt ? '다시 실험하기' : '모의 결제하기';
}

function fail() {
  score = undefined;
  byId('loading').hidden = byId('experiment').hidden = byId('questions').hidden = true;
  byId('restart').hidden = true;
  byId('unavailable').hidden = false;
  pay.disabled = true;
}

function change(options) {
  state = { ...state, ...options };
  showingReceipt = false;
  if ('owner' in options || 'friend' in options || 'who' in options || 'mood' in options) {
    try {
      score = analyze(state);
    } catch {
      return fail();
    }
  }
  render();
}

function reset() {
  change(start());
  history();
  byId('answer').open = false;
  byId('principle').open = false;
}

async function setup() {
  byId('loading').hidden = false;
  ({ analyze } = await import('./analysis.js?v=4'));
  const openPicker = setupPicker((slot, id) => change(selectPerson(state, slot, id)));
  for (const [id, name] of Object.entries(products)) item.add(new Option(name, id));
  for (const role of roleButtons) role.addEventListener('click', () => change({ who: role.dataset.who }));
  owner.addEventListener('click', () => openPicker('owner', state.owner));
  payer.addEventListener('click', () => openPicker('payer', customer(state)));
  expression.addEventListener('change', () => change({ mood: expression.value }));
  item.addEventListener('change', () => change({ item: item.value }));
  threshold.addEventListener('input', () => change({ threshold: threshold.valueAsNumber }));
  pay.addEventListener('click', () => {
    if (!showingReceipt) {
      state = checkout(state, score);
      history();
    }
    showingReceipt = !showingReceipt;
    render();
  });
  byId('restart').addEventListener('click', reset);
  window.addEventListener('pageshow', event => { if (event.persisted) reset(); });
  reset();
  if (score === undefined) return;
  byId('loading').hidden = true;
  for (const id of ['experiment','questions','restart']) byId(id).hidden = false;
}

setup().catch(fail);
