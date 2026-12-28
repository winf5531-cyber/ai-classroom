// SPDX-License-Identifier: AGPL-3.0-only
// One deterministic source for the original 256 training portraits and the picker.
export function generator(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function drawParameters(count, seed) {
  const next = generator(seed);
  const value = (min, max) => min + next() * (max - min);
  return Array.from({length:count}, () => ({
    hair: Math.floor(next() * 5),
    ink: ['#3e3129','#6a4a36','#493833','#31292a'][Math.floor(next() * 4)],
    shirt: '#327a6b', paper: '#dcefe3',
    width:value(55,69), radius:value(20,34), eyeY:value(54,63),
    spacing:value(10,18), eyeW:value(2.2,4.4), eyeH:value(3.1,5.3),
    mouthY:value(70,78), smile:value(4,10)
  }));
}

export function trainingProfiles() {
  return drawParameters(256, 32205);
}
