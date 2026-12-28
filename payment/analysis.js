// SPDX-License-Identifier: AGPL-3.0-only
import { compare, side } from './network.js';
import { model } from './portrait-weights.js';
import { drawPortrait } from './portraits.js?v=3';
import { portraits, people } from './catalog.js';
import { customer, moods, targetRange } from './simulation.js?v=3';

function showFeatures(prefix, pixels, values) {
  const image = document.getElementById(prefix + '-image').getContext('2d');
  const gray = image.createImageData(side, side);
  pixels.forEach((v, i) => gray.data.set([v, v, v, 255], i * 4));
  image.putImageData(gray, 0, 0);

  const graph = document.getElementById(prefix + '-graph');
  const g = graph.getContext('2d');
  const mid = graph.height / 2;
  const step = (graph.width + 4) / values.length;
  g.clearRect(0, 0, graph.width, graph.height);
  g.fillStyle = '#acc5bc';
  g.fillRect(0, mid - 1, graph.width, 2);
  values.forEach((v, i) => {
    g.fillStyle = v >= 0 ? '#187568' : '#b05826';
    g.fillRect(i * step, mid, step - 4, -v * mid);
  });
  const label = prefix === 'left' ? '등록한 얼굴' : '결제할 얼굴';
  graph.setAttribute('aria-label', label + '의 특징값 ' + Array.from(values, v => v.toFixed(2)).join(', '));
}

function drawCustomer(canvas, state) {
  return drawPortrait(canvas, portraits[customer(state)], state.who === 'self', state.mood);
}

export function analyze(state) {
  const { owner, who, mood } = state;
  const registered = drawPortrait(document.getElementById('registered'), portraits[owner]);
  const current = drawCustomer(document.getElementById('customer'), state);
  // Only the two rendered grayscale images and shared learned weights enter the network.
  const { left, right, score } = compare(registered, current, model);
  showFeatures('left', registered, left);
  showFeatures('right', current, right);

  // The lesson hint must follow the selected expression and the actual model too.
  const extra = document.createElement('canvas');
  function measure(role) {
    if (role === who) return score;
    const pixels = drawCustomer(extra, { ...state, who:role });
    return compare(registered, pixels, model).score;
  }
  const friend = measure('friend');
  const self = measure('self');
  const range = targetRange(friend, self);
  const condition = moods[mood] + ' 표정에서 친구(' + people[state.friend] + ')는 ' + friend +
    '점, 안경 쓴 본인(' + people[owner] + ')은 ' + self + '점이에요. ';
  let answer = '두 사람을 구분할 수 있는 인증 기준이 없어요. 다른 친구나 표정으로 비교해 보세요.';
  if (range) {
    const [low, high] = range;
    answer = low === high ? low + '점으로 맞춰 보세요.' : '인증 기준을 ' + low + '점 이상 ' + high + '점 이하로 맞춰 보세요.';
  }
  document.getElementById('range-explanation').textContent = condition + answer;
  return score;
}
