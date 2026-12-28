// SPDX-License-Identifier: AGPL-3.0-only
import { checkout, customer, moods, pairedScores, prices, products, roles, selectPerson, start, targetRange } from './simulation.js?v=5';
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
const titles = { paid:'결제 승인', rejected:'결제 거절', insufficient:'포인트 부족으로 결제 실패' };
let analysis, faces;
let state = start();
let showingReceipt = false;

function describe({ approved, mistake, outcome, price, owner }) {
  let message;
  if (approved) {
    message = mistake ? '친구가 본인으로 잘못 인증됐어요.' : '본인의 유사도가 인증 기준을 충족했어요.';
  } else {
    message = mistake ? '기준이 높아서 본인도 인증을 통과하지 못했어요.' : '친구의 유사도가 인증 기준보다 낮아요.';
  }
  if (outcome === 'insufficient') return message + ' 잔액이 부족해요. 상품을 바꾸거나 처음부터 다시 시작해 보세요.';
  return message + (approved ? ' ' + people[owner] + '의 지갑에서 ' + amounts.format(price) + '포인트를 썼어요.' : ' 포인트는 그대로예요.');
}

function explainRange({ friend, self }) {
  const range = targetRange(friend, self);
  const condition = moods[state.mood] + ' 표정에서 친구(' + people[state.friend] + ')는 ' + friend +
    '점, 안경 쓴 본인(' + people[state.owner] + ')은 ' + self + '점이에요. ';
  if (!range) return condition + '둘을 구분할 수 있는 인증 기준이 없어요. 다른 친구나 표정으로 비교해 보세요.';
  const [low, high] = range;
  return condition + (low === high ? low + '점으로 맞춰 보세요.' :
    '인증 기준을 ' + low + '점 이상 ' + high + '점 이하로 맞춰 보세요.');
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
    result.textContent = titles[outcome] + (outcome === 'paid' ? '  −' + points(price) : '  0 P');
    entry.dataset.warning = String(mistake || outcome === 'insufficient');
    entry.append(context, result);
    return entry;
  }));
}

function renderResult() {
  const attempt = showingReceipt ? state.history[0] : null;
  const scores = attempt && pairedScores(state);
  const decision = byId('decision');
  if (!attempt) {
    if (!byId('features').hidden) analysis.clearFeatures();
    byId('receipts').open = false;
    delete decision.dataset.warning;
  } else {
    decision.dataset.warning = String(attempt.mistake || attempt.outcome === 'insufficient');
  }
  byId('score').textContent = attempt ? attempt.score + '점' : '';
  byId('outcome').textContent = attempt ? titles[attempt.outcome] : '';
  byId('reason').textContent = attempt ? describe(attempt) : '';
  byId('range-explanation').textContent = scores ? explainRange(scores) : '';
  byId('range-explanation').hidden = !scores;
  byId('range-hint').hidden = Boolean(scores);
  byId('features').hidden = byId('score').hidden = decision.hidden = !showingReceipt;
  byId('prompt').hidden = byId('score-pending').hidden = showingReceipt;
  pay.dataset.done = String(showingReceipt);
  pay.textContent = showingReceipt ? '다시 실험하기' : '모의 결제하기';
}

function render() {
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
  byId('price').textContent = points(prices[state.item]);
  byId('cut').value = state.threshold + '점 이상';
  threshold.setAttribute('aria-valuetext', byId('cut').value);
  renderResult();
}

function fail() {
  faces = undefined;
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
      faces = analysis.drawFaces(state);
    } catch {
      return fail();
    }
  }
  render();
}

function submitPayment() {
  if (showingReceipt) {
    showingReceipt = false;
    renderResult();
    return;
  }
  try {
    state = checkout(state, analysis.analyze(faces));
  } catch {
    return fail();
  }
  showingReceipt = true;
  history();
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
  analysis = await import('./analysis.js?v=5');
  const openPicker = setupPicker((slot, id) => change(selectPerson(state, slot, id)));
  for (const [id, name] of Object.entries(products)) item.add(new Option(name, id));
  for (const role of roleButtons) role.addEventListener('click', () => change({ who: role.dataset.who }));
  owner.addEventListener('click', () => openPicker('owner', state.owner));
  payer.addEventListener('click', () => openPicker('payer', customer(state)));
  expression.addEventListener('change', () => change({ mood: expression.value }));
  item.addEventListener('change', () => change({ item: item.value }));
  threshold.addEventListener('input', () => change({ threshold: threshold.valueAsNumber }));
  pay.addEventListener('click', submitPayment);
  byId('restart').addEventListener('click', reset);
  window.addEventListener('pageshow', event => { if (event.persisted) reset(); });
  reset();
  if (!faces) return;
  byId('loading').hidden = true;
  for (const id of ['experiment','questions','restart']) byId(id).hidden = false;
}

setup().catch(fail);
