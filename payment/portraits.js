// SPDX-License-Identifier: AGPL-3.0-only
import { side } from './network.js';

// These two classroom drawings are excluded from the training and test generators.
export const portraits = {
  haneul: { hair: 0, ink: '#39302b', shirt: '#327a6b', paper: '#dcefe3',
    radius: 30, width: 62, eyeY: 59, spacing: 14, eyeW: 3, eyeH: 4, mouthY: 74, smile: 7 },
  bori: { hair: 1, ink: '#634331', shirt: '#a55b30', paper: '#f3e6d8',
    radius: 26, width: 64, eyeY: 57, spacing: 15, eyeW: 3.4, eyeH: 3.6, mouthY: 75, smile: 6 }
};

const fringe = [
  'M27 55Q16 13 57 12Q98 10 93 55L78 38L78 48L60 34L61 44L48 35Z',
  'M26 56Q19 14 56 13Q100 8 94 56Q85 53 73 33Q58 51 26 56Z',
  'M26 55Q19 12 61 13Q99 13 94 57L85 44H38L36 34L34 44Z',
  'M26 57Q15 19 42 19Q45 8 62 14Q100 10 94 55Q61 49 48 32Q39 50 26 57Z',
  'M25 56Q19 24 37 24Q45 6 60 16Q84 7 85 22Q101 23 94 56L82 38Q71 51 60 38Q47 51 38 39Z'
];

function paintHead(ctx, face, glasses, expression) {
  const { ink, width, radius, eyeY, eyeW, eyeH, spacing, mouthY, smile } = face;
  function fill(path, color) {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(path));
  }
  function oval(x, y, rx, ry, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  fill('M25 64Q14 12 60 14Q102 8 95 64Z', ink);
  ctx.fillStyle = '#ffd4af';
  ctx.beginPath();
  ctx.roundRect(60 - width / 2, 22, width, 70, radius);
  ctx.fill();
  for (const sign of [-1, 1]) {
    oval(60 + sign * width / 2, 62, 9, 9, '#ffd4af');
    oval(60 + sign * spacing, eyeY, eyeW, expression === 'happy' ? eyeH * .55 : eyeH, '#382e2a');
  }
  fill(fringe[face.hair], ink);
  ctx.lineCap = 'round';
  if (expression === 'surprise') {
    oval(60, mouthY + 1, 4.8, 6, '#914c3a');
  } else {
    const r = expression === 'happy' ? smile + 3 : smile;
    ctx.strokeStyle = '#914c3a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(60 - r, mouthY);
    ctx.quadraticCurveTo(60, mouthY + (expression === 'happy' ? 13 : 6), 60 + r, mouthY);
    ctx.stroke();
  }
  if (glasses) {
    ctx.strokeStyle = '#223b41';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (const x of [32, 62]) ctx.roundRect(x, eyeY - 8, 26, 17, 7);
    for (const [a, b] of [[26,32], [58,62], [88,94]]) {
      ctx.moveTo(a, eyeY - 2);
      ctx.lineTo(b, eyeY - 2);
    }
    ctx.stroke();
  }
}

// Read the central 80 × 80 design units before painting the clothes or background.
// Area averaging gives a fixed image size at every browser zoom and screen density.
function grayscale(ctx) {
  const size = 160;
  const step = size / side;
  const { data } = ctx.getImageData(40, 24, size, size);
  const result = new Uint8Array(side * side);
  for (let row = 0; row < side; row++) {
    for (let col = 0; col < side; col++) {
      let sum = 0;
      for (let dy = 0; dy < step; dy++) {
        let i = 4 * ((row * step + dy) * size + col * step);
        for (let dx = 0; dx < step; dx++, i += 4) {
          const luminance = (.299 * data[i] + .587 * data[i+1] + .114 * data[i+2]);
          sum += 255 + (luminance - 255) * data[i+3] / 255;
        }
      }
      result[row * side + col] = Math.round(sum / (step * step));
    }
  }
  return result;
}

// Only vector shapes authored here are drawn. No photo, video or user file input.
export function drawPortrait(canvas, face, glasses = false, expression = 'normal') {
  canvas.width = canvas.height = 240;
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  ctx.scale(2, 2);
  paintHead(ctx, face, glasses, expression);
  const pixels = grayscale(ctx);
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = '#efb895';
  ctx.fill(new Path2D('M47 81h26v15q-13 14-26 0Z'));
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#fff4dc';
  ctx.stroke(new Path2D('M42 98l18 14 18-14'));
  ctx.fillStyle = face.shirt;
  ctx.fill(new Path2D('M20 120q4-30 40-30t40 30'));
  ctx.fillStyle = face.paper;
  ctx.fillRect(0, 0, 120, 120);
  ctx.globalCompositeOperation = 'source-over';
  return pixels;
}
