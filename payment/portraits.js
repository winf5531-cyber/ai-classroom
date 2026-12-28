// SPDX-License-Identifier: AGPL-3.0-only
import { side } from './network.js';

// Skin, shadow, eyes and mouth. The original drawing palette is the training default.
const palettes = [
  ['#ffd4af','#efb895','#382e2a','#914c3a'],
  ['#efbc92','#d59a73','#362b29','#8a4034'],
  ['#dc9769','#bf7553','#2f201b','#75382b'],
  ['#ad6a4d','#884931','#261916','#582c2b']
];

const fringe = [
  'M27 55Q16 13 57 12Q98 10 93 55L78 38L78 48L60 34L61 44L48 35Z',
  'M26 56Q19 14 56 13Q100 8 94 56Q85 53 73 33Q58 51 26 56Z',
  'M26 55Q19 12 61 13Q99 13 94 57L85 44H38L36 34L34 44Z',
  'M26 57Q15 19 42 19Q45 8 62 14Q100 10 94 55Q61 49 48 32Q39 50 26 57Z',
  'M25 56Q19 24 37 24Q45 6 60 16Q84 7 85 22Q101 23 94 56L82 38Q71 51 60 38Q47 51 38 39Z',
  'M25 56Q18 15 60 12Q102 13 95 56L83 38Q72 40 60 26Q47 41 35 37Z',
  'M25 59Q15 13 61 12Q102 15 95 56Q79 46 76 29Q63 50 25 59Z',
  'M25 54L22 24L33 28L36 14L47 21L60 8L68 18L85 13L86 23L98 21L94 54L81 37L69 45L57 36L43 43L35 36Z',
  'M26 54Q17 13 60 14Q104 14 94 55L85 37Q60 32 35 37Z',
  'M25 56Q18 16 60 13Q103 18 95 55L84 42L78 49L71 40L66 49L55 42L52 49L40 43L36 49L34 39Z',
  'M25 56Q17 14 62 12Q102 12 95 56Q77 30 60 30Q44 29 25 56Z',
  'M24 54Q15 17 50 18Q78 4 95 12L86 23Q99 29 94 54L78 34Q61 45 36 39Z',
  'M23 53Q19 14 59 13Q99 11 98 53L86 42H67L63 31L60 43H39L36 36L33 49Z',
  'M24 57Q17 14 60 13Q99 11 96 56Q78 54 61 28Q47 49 24 57Z',
  'M25 51Q15 25 33 25Q22 12 43 14Q55 0 63 13Q85 4 84 20Q103 16 94 52L82 40Q68 54 61 40Q50 49 40 39Z',
  'M25 55Q17 12 61 13Q101 13 95 55L83 40Q59 53 37 40L36 29L32 47Z'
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
  const [skin, , eyes, mouth] = palettes[face.tone ?? 0];
  if (face.back === 'bob') fill('M19 86Q12 10 60 12Q109 10 101 86Q62 99 19 86Z', ink);
  if (face.back === 'long') fill('M15 100Q20 72 18 49Q24 12 60 14Q101 10 102 55Q100 81 107 100Z', ink);
  if (face.back === 'bun') oval(60, 18, 20, 15, ink);
  for (const sign of [-1, 1]) {
    if (face.back === 'buns') oval(60 + sign * 34, 25, 16, 16, ink);
    if (face.back === 'tails') oval(60 + sign * 41, 71, 13, 26, ink);
    if (face.back === 'curls') {
      for (let i = 0; i < 4; i++) oval(60 + sign * (37 - i * i * 2.5), 46 - i * 9, 12, 13, ink);
    }
  }
  fill('M25 64Q14 12 60 14Q102 8 95 64Z', ink);
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.roundRect(60 - width / 2, 22, width, 70, radius);
  ctx.fill();
  for (const sign of [-1, 1]) {
    oval(60 + sign * width / 2, 62, 9, 9, skin);
    oval(60 + sign * spacing, eyeY, eyeW, expression === 'happy' ? eyeH * .55 : eyeH, eyes);
    if (face.freckles) {
      for (const [dx,dy] of [[12,8],[17,10],[21,7]]) oval(60 + sign * dx, eyeY + dy, 1.2, 1.2, mouth);
    }
  }
  fill(fringe[face.hair], ink);
  if (face.back === 'tails') {
    for (const sign of [-1,1]) oval(60 + sign * 37, 48, 5, 5, '#e58e66');
  }
  ctx.lineCap = 'round';
  if (expression === 'surprise') {
    oval(60, mouthY + 1, 4.8, 6, mouth);
  } else {
    const r = expression === 'happy' ? smile + 3 : smile;
    ctx.strokeStyle = mouth;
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
function render(canvas, face, glasses, expression, thumbnail) {
  const size = thumbnail ? 144 : 240;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  ctx.scale(size / 120, size / 120);
  paintHead(ctx, face, glasses, expression);
  const pixels = thumbnail ? null : grayscale(ctx);
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = palettes[face.tone ?? 0][1];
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

export function drawPortrait(canvas, face, glasses = false, expression = 'normal') {
  return render(canvas, face, glasses, expression, false);
}

export function drawThumbnail(canvas, face) {
  render(canvas, face, false, 'normal', true);
}
