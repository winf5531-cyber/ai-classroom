// SPDX-License-Identifier: AGPL-3.0-only
import { checkout, checkoutCamera, startCamera, customer, moods, nextFriend, pairedScores, prices, products, refillWallet, roles, selectPerson, start, targetRange } from './simulation.js?v=8';
import { prepareSound, playApproval, scatterConfetti } from './effects.js';
import { people, portraits } from './catalog.js';
import { drawThumbnail } from './portraits.js?v=3';
import { setupPicker } from './picker.js?v=2';

const byId = id => document.getElementById(id);
const owner = byId('owner');
const payer = byId('payer');
const item = byId('item');
const expression = byId('expression');
const threshold = byId('threshold');
const pay = byId('pay');
const terminal = byId('terminal');
const confirmPayment = byId('confirm-payment');
const sound = byId('sound');
const soundOn = () => sound.getAttribute('aria-pressed') === 'true';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const roleButtons = document.querySelectorAll('[data-who]');
const amounts = new Intl.NumberFormat('ko-KR');
const points = n => amounts.format(n) + ' P';
const titles = { paid:'결제 승인', rejected:'결제 거절', insufficient:'포인트 부족으로 결제 실패' };
const shortTitle = outcome => outcome === 'insufficient' ? '포인트 부족' : titles[outcome];
const outcomeIcons = {paid:'tick', rejected:'close', insufficient:'alert'};
// The terminal sees the match result. Only the lesson knows who actually tried to pay.
const terminalMessages = {
  paid:'얼굴 인증을 통과했어요.',
  rejected:'얼굴을 인증하지 못했어요.',
  insufficient:'얼굴 인증은 통과했어요.'
};
let analysis, faces, camera;
let state = start();
let showingReceipt = false;
let terminalTimer;

// All portrait names, including numbered examples ending in 번, end in a Hangul syllable.
function withParticle(id, closed, open) {
  const name = people[id];
  const final = (name.charCodeAt(name.length - 1) - 0xac00) % 28;
  const useOpen = final === 0 || (final === 8 && closed === '으로');
  return name + (useOpen ? open : closed);
}

function question() {
  const name = people[state.owner];
  if (state.who === 'friend') {
    return withParticle(state.friend, '이', '가') + ' ' + name + '의 지갑을 쓴다면?';
  }
  if (state.who === 'self') return '안경 쓴 ' + name + '도 통과할까요?';
  if (state.mood !== 'normal') return '표정이 달라도 ' + withParticle(state.owner, '을', '를') + ' 알아볼까요?';
  return name + ' 본인이 결제한다면?';
}

function describe({ approved, mistake, outcome, owner, person, threshold }) {
  if (outcome === 'insufficient') return '얼굴 인증은 통과했어요.';
  if (camera) return approved ? '유사도가 인증 기준 이상이에요.' : '유사도가 인증 기준보다 낮아요.';
  if (approved) return mistake
    ? 'AI가 ' + withParticle(person, '을', '를') + ' ' + withParticle(owner, '으로', '로') + ' 착각했어요.'
    : '본인의 유사도가 ' + threshold + '점 이상이에요.';
  return mistake ? '본인도 기준인 ' + threshold + '점에 못 미쳤어요.'
    : '친구의 유사도가 ' + threshold + '점보다 낮아요.';
}

const charge = attempt => attempt.outcome === 'paid' ? '−' + points(attempt.price) : '0 P';

function explainRange({ friend, self }) {
  const range = targetRange(friend, self);
  const condition = moods[state.mood] + ' 표정에서 친구(' + people[state.friend] + ')는 ' + friend +
    '점, 안경 쓴 본인(' + people[state.owner] + ')은 ' + self + '점이에요. ';
  if (!range) return condition + '둘을 구분할 수 있는 인증 기준이 없어요. 다른 친구나 표정으로 비교해 보세요.';
  const [low, high] = range;
  return condition + (low === high ? low + '점으로 맞춰 보세요.' :
    '인증 기준을 ' + low + '점 이상 ' + high + '점 이하로 맞춰 보세요.');
}

function comparison(attempt) {
  const content = byId('metrics').content.cloneNode(true);
  content.querySelector('.measured strong').textContent = attempt.score + '점';
  content.querySelector('.required strong').textContent = attempt.threshold + '점';
  content.querySelector('.relation').textContent = attempt.score === attempt.threshold ? '=' : attempt.approved ? '>' : '<';
  return content;
}

function addReceipt(attempt) {
  const { owner, person, who, mood, item, outcome, mistake } = attempt;
  const entry = byId('receipt').content.firstElementChild.cloneNode(true);
  entry.dataset.outcome = outcome;
  entry.dataset.warning = String(mistake || outcome === 'insufficient');
  const field = selector => entry.querySelector(selector);

  if (camera) {
    entry.querySelectorAll('.role-label, .name-badge, .receipt-look').forEach(el => el.remove());
  } else {
    // Snapshot the two drawings at checkout, before either face can change.
    for (const [badge, id, source] of [['.holder',owner,'registered'], ['.buyer',person,'customer']]) {
      field(badge + ' b').textContent = people[id];
      const portrait = field(badge + ' canvas');
      portrait.getContext('2d').drawImage(byId(source), 0, 0, portrait.width, portrait.height);
    }
    field('.relationship').textContent = roles[who];
    field('.mood').textContent = moods[mood] + (mood === 'normal' ? ' 표정' : '');
  }
  field('.receipt-product use').setAttribute('href', '#item-' + item);
  field('.receipt-product span').textContent = products[item];
  field('.comparison').append(comparison(attempt));
  field('.verdict use').setAttribute('href', '#' + outcomeIcons[outcome]);
  field('.verdict span').textContent = shortTitle(outcome);
  field('.charge-amount').textContent = charge(attempt);

  const list = byId('history');
  list.prepend(entry);
  if (list.childElementCount > state.history.length) list.lastElementChild.remove();
  byId('receipt-count').textContent = state.history.length + '건';
  byId('receipts').hidden = false;
}

function renderResult() {
  const attempt = showingReceipt ? state.history[0] : null;
  const scores = !camera && attempt && pairedScores(state);
  const decision = byId('decision');
  if (!attempt) {
    if (!byId('features').hidden) analysis.clearFeatures();
    byId('receipts').open = false;
    delete decision.dataset.warning;
    delete decision.dataset.outcome;
    byId('question').textContent = camera
      ? camera.enrolled ? '웹캠으로 내 얼굴을 확인해 볼까요?' : '먼저 내 얼굴을 등록하세요.'
      : question();
    byId('rule').textContent = '유사도 ' + state.threshold + '점 이상이면 통과해요.';
  } else {
    decision.dataset.warning = String(attempt.mistake || attempt.outcome === 'insufficient');
    decision.dataset.outcome = attempt.outcome;
  }
  if (camera) {
    byId('live-score').textContent = attempt ? '얼굴 유사도 ' + attempt.score + '점' : '';
    byId('live-score').hidden = !showingReceipt;
    byId('register-status').hidden = showingReceipt;
  } else {
    byId('score').textContent = attempt ? attempt.score + '점' : '';
    byId('score').hidden = !showingReceipt;
    byId('score-pending').hidden = showingReceipt;
  }
  byId('outcome').textContent = attempt ? titles[attempt.outcome] : '';
  byId('charge').textContent = attempt ? charge(attempt) : '';
  byId('reason').textContent = attempt ? describe(attempt) : '';
  byId('range-explanation').textContent = scores ? explainRange(scores) : '';
  byId('range-explanation').hidden = !scores;
  byId('range-hint').hidden = Boolean(scores);
  byId('features').hidden = Boolean(camera) || !showingReceipt;
  decision.hidden = !showingReceipt;
  byId('prompt').hidden = showingReceipt;
  const refill = attempt?.outcome === 'insufficient';
  pay.disabled = Boolean(camera && !camera.enrolled);
  pay.dataset.done = String(showingReceipt && (!camera || refill));
  byId('pay-label').textContent = refill ? '포인트 채우기' : camera ? '웹캠으로 결제하기' :
    attempt ? '다른 친구로 바꾸기' : '모의 결제하기';
}

function render() {
  if (camera) {
    byId('live-balance').textContent = points(state.balance);
  } else {
    const name = people[customer(state)];
    byId('owner-name').textContent = people[state.owner];
    byId('payer-name').textContent = name;
    owner.setAttribute('aria-label', '등록할 얼굴 고르기, 현재 ' + people[state.owner]);
    payer.setAttribute('aria-label', '결제 시도하는 얼굴 고르기, 현재 ' + name + ' (' + roles[state.who] + ')');
    expression.value = state.mood;
    for (const role of roleButtons) role.setAttribute('aria-pressed', String(role.dataset.who === state.who));
    byId('wallet-name').textContent = people[state.owner];
    byId('balance').textContent = points(state.balances[state.owner]);
  }
  item.value = state.item;
  threshold.value = String(state.threshold);
  threshold.style.setProperty('--level', state.threshold + '%');
  byId('product-image').setAttribute('href', '#item-' + state.item);
  byId('price').textContent = points(prices[state.item]);
  byId('cut').value = state.threshold + '점 이상';
  threshold.setAttribute('aria-valuetext', byId('cut').value);
  renderResult();
}

function fail() {
  hideTerminal();
  faces = undefined;
  byId('loading').hidden = byId('experiment').hidden = byId('questions').hidden = true;
  sound.hidden = byId('restart').hidden = true;
  byId('unavailable').hidden = false;
  pay.disabled = true;
}

function change(options) {
  const previous = state;
  state = { ...state, ...options };
  showingReceipt = false;
  if (!camera && ('owner' in options || 'friend' in options || 'who' in options || 'mood' in options)) {
    try {
      faces = analysis.drawFaces(state);
    } catch {
      return fail();
    }
    if (matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      if (previous.owner !== state.owner) highlightFace('registered');
      if (customer(previous) !== customer(state) || previous.mood !== state.mood || previous.who !== state.who) {
        highlightFace('customer');
      }
    }
  }
  render();
}

function highlightFace(id) {
  const portrait = byId(id);
  portrait.getAnimations().forEach(animation => animation.cancel());
  portrait.animate(
    [{transform:'scale(.94)'}, {transform:'scale(1.045)'}, {transform:'scale(1)'}],
    {duration:230, easing:'ease-out'}
  );
}

function clearScan() {
  const image = byId('scan-face');
  image.getContext('2d').clearRect(0,0,image.width,image.height);
}

function hideTerminal() {
  clearScan();
  clearTimeout(terminalTimer);
  if (terminal.open) terminal.close();
  delete terminal.dataset.outcome;
  terminal.querySelector('.confetti').replaceChildren();
  terminal.querySelector('.comparison').replaceChildren();
  confirmPayment.hidden = true;
  for (const id of ['terminal-label','terminal-reason','terminal-charge']) {
    byId(id).textContent = '';
  }
}

function revealPayment(result) {
  clearScan();
  const attempt = result.history[0];
  const { outcome } = attempt;
  state = result;
  showingReceipt = true;
  addReceipt(attempt);
  render();

  byId('seal-icon').setAttribute('href', '#' + outcomeIcons[outcome]);
  byId('terminal-label').textContent = shortTitle(outcome);
  byId('terminal-reason').textContent = terminalMessages[outcome];
  terminal.querySelector('.comparison').replaceChildren(comparison(attempt));
  byId('terminal-charge').textContent = charge(attempt);
  terminal.dataset.outcome = outcome;
  confirmPayment.hidden = false;
  confirmPayment.focus({preventScroll:true});

  if (outcome === 'paid') {
    if (soundOn()) playApproval();
    if (!reducedMotion.matches) scatterConfetti(terminal.querySelector('.confetti'), terminal.querySelector('.seal'));
  }
}

function showTerminal(result) {
  const { item, price, outcome } = result.history[0];
  if (outcome === 'paid' && soundOn()) prepareSound();
  if (!camera) byId('scan-face').getContext('2d').drawImage(byId('customer'), 0, 0);
  byId('purchase-art').setAttribute('href', '#item-' + item);
  byId('purchase').textContent = products[item];
  byId('purchase-price').textContent = points(price);
  byId('terminal-label').textContent = '얼굴 확인 중';
  byId('terminal-reason').textContent = '등록된 얼굴과 비교하고 있어요.';
  terminal.showModal();
  terminal.scrollTop = 0;
  if (reducedMotion.matches) revealPayment(result);
  else terminalTimer = setTimeout(() => revealPayment(result), 2400);
}

function handleAction() {
  if (terminal.open) return;
  if (camera) {
    if (showingReceipt && state.history[0].outcome === 'insufficient') change({balance:startCamera().balance});
    else if (camera.enrolled) {
      change({});
      camera.pay();
    }
    return;
  }
  if (showingReceipt) {
    change(state.history[0].outcome === 'insufficient' ? refillWallet(state) : nextFriend(state));
    return;
  }
  try {
    showTerminal(checkout(state, analysis.analyze(faces)));
  } catch {
    fail();
  }
}

function setupVideo() {
  const watch = byId('watch');
  const dialog = byId('lesson-video');
  const player = byId('player');
  watch.addEventListener('click', () => {
    // Keep the exercise independent of the video host until the learner opts in.
    const frame = document.createElement('iframe');
    frame.title = byId('video-title').textContent;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.allow = "camera 'none'; microphone 'none'; encrypted-media; picture-in-picture";
    frame.allowFullscreen = true;
    frame.src = 'https://www.youtube-nocookie.com/embed/LbXPrPzora8?playsinline=1&rel=0';
    player.replaceChildren(frame);
    dialog.showModal();
  });
  byId('close-video').addEventListener('click', () => {
    player.replaceChildren();
    dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (!dialog.open) player.replaceChildren();
  });
  watch.hidden = false;
}

function reset() {
  if (terminal.open && analysis) analysis.clearFeatures();
  hideTerminal();
  camera?.clear();
  change(camera ? startCamera() : start());
  byId('history').replaceChildren();
  byId('receipts').hidden = true;
  byId('answer').open = false;
  byId('principle').open = false;
}

async function setup(useWebcam) {
  byId('mode-picker').hidden = true;
  byId('loading').hidden = false;
  const back = document.querySelector('nav .active');
  back.textContent = '방식 변경';
  back.removeAttribute('aria-current');
  if (useWebcam) {
    const {createCamera} = await import('./camera.js?v=5');
    camera = createCamera({
      onReset:reset,
      onRegister:render,
      onPayment:score => showTerminal(checkoutCamera(state, score)),
      onGesture:() => { if (soundOn()) prepareSound(); }
    });
    byId('leave').addEventListener('click', () => {
      reset();
      location.reload();
    });
    window.addEventListener('pagehide', reset);
    byId('history').classList.add('camera-history');
    byId('private-info').hidden = byId('camera-guide').hidden = byId('leave').hidden = false;
  } else {
    analysis = await import('./analysis.js?v=10');
    const openPicker = setupPicker((slot, id) => change(selectPerson(state, slot, id)));
    for (const role of roleButtons) role.addEventListener('click', () => change({ who: role.dataset.who }));
    owner.addEventListener('click', () => openPicker('owner', state.owner));
    payer.addEventListener('click', () => openPicker('payer', customer(state)));
    expression.addEventListener('change', () => change({ mood: expression.value }));
    byId('mode-note').textContent = '카메라와 실제 돈을 사용하지 않아요. 그림은 이 브라우저에서만 분석해요.';
    byId('questions').hidden = false;
  }
  for (const [id, name] of Object.entries(products)) item.add(new Option(name, id));
  item.addEventListener('change', () => change({ item: item.value }));
  threshold.addEventListener('input', () => change({ threshold: threshold.valueAsNumber }));
  pay.addEventListener('click', handleAction);
  terminal.addEventListener('cancel', event => event.preventDefault());
  confirmPayment.addEventListener('click', () => {
    hideTerminal();
    pay.focus({preventScroll:true});
  });
  sound.hidden = !window.AudioContext;
  sound.addEventListener('click', () => {
    const enabled = !soundOn();
    sound.setAttribute('aria-pressed', String(enabled));
    sound.title = enabled ? '결제 효과음 끄기' : '결제 효과음 켜기';
    sound.querySelector('use').setAttribute('href', enabled ? '#sound-on' : '#sound-off');
  });
  byId('restart').addEventListener('click', reset);
  window.addEventListener('pageshow', event => { if (event.persisted) reset(); });
  reset();
  if (!camera && !faces) return;
  byId('loading').hidden = true;
  byId('experiment').hidden = byId('restart').hidden = false;
  byId('main').focus({preventScroll:true});
  window.scrollTo(0,0);
}

setupVideo();
drawThumbnail(byId('sample-owner'), portraits.saebom);
drawThumbnail(byId('sample-friend'), portraits.narae);
byId('draw-mode').addEventListener('click', () => setup(false).catch(fail));
byId('live-mode').addEventListener('click', () => setup(true).catch(fail));
byId('draw-mode').disabled = byId('live-mode').disabled = false;
