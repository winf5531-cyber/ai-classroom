// SPDX-License-Identifier: AGPL-3.0-only

// Resume audio during the payment gesture, before the scan begins.
let context;
export function prepareSound() {
  if (!window.AudioContext) return;
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') context.resume().catch(() => {});
  } catch {
    // A browser policy may disable audio in the classroom.
  }
}

export function playApproval() {
  if (!context || context.state === 'closed') return;
  const start = context.currentTime;
  for (const [offset, frequency] of [[0,740],[.12,1100]]) {
    const blip = context.createOscillator();
    const volume = context.createGain();
    const at = start + offset;
    blip.frequency.value = frequency;
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(.075, at + .012);
    volume.gain.exponentialRampToValueAtTime(.0001, at + .4);
    blip.connect(volume).connect(context.destination);
    blip.start(at);
    blip.stop(at + .41);
  }
}

export function scatterConfetti(layer, seal) {
  const rect = seal.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const reach = Math.min(innerWidth * .58, 510);
  const colors = ['#ffbd2f','#8d7bff','#33d6b0','#ff7595','#51bcff','#ffd970'];
  for (let i = 0; i < 56; i++) {
    const piece = document.createElement('i');
    const side = i % 2 ? 1 : -1;
    const travel = reach * (.32 + (i * 17 % 37) / 37);
    const lift = Math.min(900, y * 3.2) * (.4 + (i * 13 % 31) / 32);
    const drop = innerHeight * (.23 + (i * 7 % 19) / 36);
    piece.style.left = x + side * 28 + 'px';
    piece.style.top = y + 'px';
    piece.style.backgroundColor = colors[i % colors.length];
    layer.append(piece);

    const frames = Array.from({length:21}, (_, index) => {
      const t = index / 20;
      const dx = side * travel * (1 - (1 - t) ** 2);
      const dy = (drop + lift) * t ** 2 - lift * t;
      const rotation = i * 43 + side * 620 * t;
      return {
        transform:'translate(' + dx + 'px,' + dy + 'px) rotate(' + rotation + 'deg) rotateY(' + (i * 52 + 640 * t) + 'deg)',
        opacity:Math.min(1, t * 10, (1 - t) * 4)
      };
    });
    const flight = piece.animate(frames, {
      delay: (i % 7) * 36, duration:1400 + (i % 9) * 63, fill:'backwards'
    });
    flight.onfinish = () => piece.remove();
  }
}
