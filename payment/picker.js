// SPDX-License-Identifier: AGPL-3.0-only
import { learnedFaces, newFaces, people, portraits } from './catalog.js';
import { drawThumbnail } from './portraits.js?v=3';

const get = id => document.getElementById(id);
const pageSize = 16;

export function setupPicker(onSelect) {
  const dialog = get('picker');
  const list = get('portraits');
  const section = get('section');
  const previous = get('previous');
  const next = get('next');
  const fresh = get('new-faces');
  const trained = get('trained-faces');
  const last = Math.ceil(learnedFaces.length / pageSize) - 1;
  let target, selected, page;

  // Reuse a single page of thumbnails on small devices.
  const tiles = Array.from({length:pageSize}, () => {
    const button = document.createElement('button');
    button.type = 'button';
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    button.append(canvas, label);
    button.addEventListener('click', () => {
      dialog.close();
      onSelect(target, button.value);
    });
    list.append(button);
    return {button, canvas, label};
  });
  for (let i = 0; i <= last; i++) {
    const from = i * pageSize + 1;
    const to = Math.min(learnedFaces.length, from + pageSize - 1);
    section.add(new Option(from + '~' + to + '번', String(i)));
  }

  function show(training, position = 0) {
    const group = training ? learnedFaces : newFaces;
    page = training ? Math.max(0, Math.min(last, position)) : 0;
    const offset = page * pageSize;
    fresh.setAttribute('aria-pressed', String(!training));
    trained.setAttribute('aria-pressed', String(training));
    get('pages').hidden = !training;
    previous.disabled = page === 0;
    next.disabled = page === last;
    section.value = String(page);
    get('picker-note').textContent = training
      ? 'AI가 학습에 사용한 얼굴이에요. ' + section.selectedOptions[0].text
      : 'AI가 학습할 때 보지 못한 얼굴이에요.';
    tiles.forEach(({button, canvas, label}, index) => {
      const id = group[offset + index];
      button.hidden = !id;
      if (!id) return;
      button.value = id;
      label.textContent = people[id];
      button.setAttribute('aria-pressed', String(selected === id));
      drawThumbnail(canvas, portraits[id]);
    });
    if (!dialog.open) dialog.scrollTop = 0;
  }

  fresh.addEventListener('click', () => show(false));
  trained.addEventListener('click', () => show(true));
  previous.addEventListener('click', () => show(true, page - 1));
  next.addEventListener('click', () => show(true, page + 1));
  section.addEventListener('change', () => show(true, Number(section.value)));
  get('dismiss').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });

  return function open(slot, current) {
    target = slot;
    selected = current;
    get('picker-title').textContent = slot === 'owner' ? '등록할 얼굴 고르기' : '결제 시도하는 얼굴 고르기';
    const index = learnedFaces.indexOf(current);
    show(index !== -1, Math.floor(index / pageSize));
    dialog.showModal();
  };
}
