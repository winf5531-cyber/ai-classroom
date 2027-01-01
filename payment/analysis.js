// SPDX-License-Identifier: AGPL-3.0-only
import { compare, side } from './network.js';
import { model } from './portrait-weights.js';
import { drawPortrait } from './portraits.js?v=3';
import { portraits } from './catalog.js';
import { customer } from './simulation.js?v=8';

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
  g.fillStyle = '#b4c4df';
  g.fillRect(0, mid - 1, graph.width, 2);
  values.forEach((v, i) => {
    g.fillStyle = v >= 0 ? '#5948da' : '#b05826';
    g.fillRect(i * step, mid, step - 4, -v * mid);
  });
  const label = prefix === 'left' ? '등록한 얼굴' : '결제 시도하는 얼굴';
  graph.setAttribute('aria-label', label + '의 특징값 ' + Array.from(values, v => v.toFixed(2)).join(', '));
}

export function drawFaces(state) {
  const registered = drawPortrait(document.getElementById('registered'), portraits[state.owner]);
  const current = drawPortrait(document.getElementById('customer'), portraits[customer(state)],
    state.who === 'self', state.mood);
  return { registered, current };
}

// Compare only the two displayed faces and only when the learner submits payment.
export function analyze({ registered, current }) {
  const { left, right, score } = compare(registered, current, model);
  showFeatures('left', registered, left);
  showFeatures('right', current, right);
  return score;
}

export function clearFeatures() {
  for (const prefix of ['left','right']) {
    for (const type of ['image','graph']) {
      const canvas = document.getElementById(prefix + '-' + type);
      canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    }
    const label = prefix === 'left' ? '등록한 얼굴' : '결제 시도하는 얼굴';
    document.getElementById(prefix + '-graph').setAttribute('aria-label', label + '의 특징값');
  }
}
