// SPDX-License-Identifier: AGPL-3.0-only
// A classroom score, not a probability or an identity decision.
export function similarity(a, b) {
  if (a.length !== 128 || b.length !== 128) throw new Error('Invalid descriptor length');
  let aa = 0, bb = 0, ab = 0;
  for (let i = 0; i < a.length; i++) {
    aa += a[i] ** 2;
    bb += b[i] ** 2;
    ab += a[i] * b[i];
  }
  const cosine = ab / Math.sqrt(aa * bb);
  if (!Number.isFinite(cosine)) throw new Error('Invalid face features');
  return Math.round(1000 * Math.min(1, Math.max(0, cosine))) / 10;
}

let ready;
async function setupNetworks() {
  const [_, {models}] = await Promise.all([
    import('./face-model/face-api.min.js'), import('./face-model/weights.js')
  ]);
  const api = window.faceapi;
  for (const [id, specs, encoded] of models) {
    const binary = atob(encoded);
    const raw = new Uint8Array(binary.length);
    for (let i = 0; i < raw.length; i++) raw[i] = binary.charCodeAt(i);
    api.nets[id].loadFromWeightMap(api.tf.io.decodeWeights(raw.buffer, specs));
  }
  return api;
}

export function prepareNetworks() {
  ready ??= setupNetworks();
  return ready;
}

export function frameOf(source) {
  const width = source.videoWidth || source.width;
  const height = source.videoHeight || source.height;
  if (!width || !height) throw new Error('Missing frame');
  const scale = Math.min(1, 800 / Math.max(width, height));
  const frame = document.createElement('canvas');
  frame.width = Math.round(width * scale);
  frame.height = Math.round(height * scale);
  frame.getContext('2d', {alpha:false}).drawImage(source, 0, 0, frame.width, frame.height);
  return frame;
}

export function forget(canvas) {
  canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
}

// Detect before extracting a descriptor so a group picture is never enrolled.
export async function readFace(frame) {
  const api = await prepareNetworks();
  const options = new api.TinyFaceDetectorOptions({inputSize:320, scoreThreshold:.45});
  const found = await api.detectAllFaces(frame, options);
  if (found.length > 1) return {error:'여러 얼굴이 보여요. 혼자 나온 사진으로 다시 시도하세요.'};
  if (!found.length) return {error:'얼굴을 찾지 못했어요. 밝은 곳에서 정면을 바라봐 주세요.'};
  const {box} = found[0];
  if (Math.min(box.width,box.height) < 64) return {error:'얼굴이 너무 작아요. 조금 더 가까이에서 촬영해 주세요.'};
  const face = await api.detectSingleFace(frame, options).withFaceLandmarks(true).withFaceDescriptor();
  if (!face || face.descriptor.length !== 128 || !face.descriptor.every(Number.isFinite)) {
    return {error:'얼굴을 확인하지 못했어요. 정면에서 다시 시도하세요.'};
  }
  return { descriptor:face.descriptor, box };
}

export function drawCrop(source, box, target) {
  const size = Math.min(source.width,source.height,Math.max(box.width,box.height) * 1.42);
  const x = Math.max(0,Math.min(source.width - size, box.x + (box.width-size)/2));
  const y = Math.max(0,Math.min(source.height - size, box.y + (box.height-size)/2));
  target.getContext('2d').drawImage(source,x,y,size,size,0,0,target.width,target.height);
}
