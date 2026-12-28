// SPDX-License-Identifier: AGPL-3.0-only
// Shared by the offline trainer and the classroom. The input is a grayscale image.
export const side = 20;
export const inputSize = side * side;
export const hiddenSize = 32;
export const embeddingSize = 16;

export function normalize(pixels) {
  if (!(pixels instanceof Uint8Array) || pixels.length !== inputSize) throw Error('Invalid portrait size');
  const input = new Float64Array(inputSize);
  let sum = 0;
  for (const value of pixels) sum += value;
  const mean = sum / inputSize;
  let variance = 0;
  for (let i = 0; i < inputSize; i++) {
    input[i] = pixels[i] - mean;
    variance += input[i] * input[i];
  }
  const spread = Math.sqrt(variance / inputSize);
  if (spread < 1) throw Error('Blank portrait');
  for (let i = 0; i < inputSize; i++) input[i] /= spread;
  return input;
}

// Row-major dense layer. The final weight in each row is the bias.
function dense(input, weights, size) {
  const n = input.length;
  if (weights.length !== (n + 1) * size) throw Error('Invalid portrait model');
  const output = new Float64Array(size);
  for (let row = 0, base = 0; row < size; row++, base += n + 1) {
    let x = weights[base + n];
    for (let i = 0; i < n; i++) x += input[i] * weights[base + i];
    output[row] = x;
  }
  return output;
}

export function forward(input, model) {
  const hidden = dense(input, model.first, hiddenSize);
  for (let i = 0; i < hiddenSize; i++) hidden[i] = Math.tanh(hidden[i]);
  const features = dense(hidden, model.second, embeddingSize);
  const norm = Math.hypot(...features);
  if (!Number.isFinite(norm) || norm < 1e-8) throw Error('Missing portrait features');
  for (let i = 0; i < embeddingSize; i++) features[i] /= norm;
  return { input, hidden, features, norm };
}

export function dot(a, b) {
  let value = 0;
  for (let i = 0; i < a.length; i++) value += a[i] * b[i];
  return value;
}

// Both inputs have unit length. Linearly map cosine [-1, 1] to [0, 100].
export function similarity(a, b) {
  const cosine = dot(a, b);
  if (!Number.isFinite(cosine) || a.length === 0 || a.length !== b.length) throw Error('Invalid features');
  return Math.round(500 * (1 + Math.max(-1, Math.min(1, cosine)))) / 10;
}

export function compare(first, second, model) {
  const left = forward(normalize(first), model).features;
  const right = forward(normalize(second), model).features;
  return { left, right, score: similarity(left, right) };
}
