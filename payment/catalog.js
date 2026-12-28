// SPDX-License-Identifier: AGPL-3.0-only
import { trainingProfiles } from './training-set.js';

// New illustrations, held out of model training and validation.
const classroom = {
  haneul: { name:'하늘', hair:0, ink:'#39302b', shirt:'#327a6b', paper:'#dcefe3',
    radius:30, width:62, eyeY:59, spacing:14, eyeW:3, eyeH:4, mouthY:74, smile:7 },
  bori: { name:'보리', hair:1, ink:'#634331', shirt:'#a55b30', paper:'#f3e6d8',
    radius:26, width:64, eyeY:57, spacing:15, eyeW:3.4, eyeH:3.6, mouthY:75, smile:6 },
  narae: { name:'나래', hair:2, back:'bob', ink:'#3d2f3e', shirt:'#b74775', paper:'#f9deeb',
    radius:28, width:61, eyeY:60, spacing:13, eyeW:3, eyeH:4.6, mouthY:75, smile:6.5 },
  dodam: { name:'도담', hair:4, back:'curls', ink:'#332622', shirt:'#356595', paper:'#d9ebfa', tone:3,
    radius:25, width:68, eyeY:58, spacing:16, eyeW:3.8, eyeH:4.1, mouthY:72, smile:9 },
  yeoul: { name:'여울', hair:5, back:'buns', ink:'#923f32', shirt:'#68549e', paper:'#ece5fa', freckles:true,
    radius:32, width:65, eyeY:56, spacing:13, eyeW:3, eyeH:4, mouthY:72, smile:5 },
  garam: { name:'가람', hair:3, ink:'#2e3c48', shirt:'#177c87', paper:'#d4efeb', tone:1,
    radius:22, width:58, eyeY:60, spacing:12, eyeW:3.6, eyeH:3.8, mouthY:77, smile:7.5 },
  daon: { name:'다온', hair:6, back:'long', ink:'#604129', shirt:'#b36b24', paper:'#fff0c7', tone:2,
    radius:29, width:61, eyeY:61, spacing:15, eyeW:3.4, eyeH:4.5, mouthY:76, smile:6.5 },
  nuri: { name:'누리', hair:7, ink:'#b66c35', shirt:'#4a7853', paper:'#dfefdb', freckles:true,
    radius:28, width:67, eyeY:55, spacing:16.5, eyeW:3, eyeH:4, mouthY:73, smile:8 },
  maru: { name:'마루', hair:8, ink:'#362c27', shirt:'#b25442', paper:'#ffe2d5', tone:2,
    radius:24, width:65, eyeY:60, spacing:17, eyeW:3.4, eyeH:3.2, mouthY:75, smile:8.5 },
  sori: { name:'소리', hair:9, back:'tails', ink:'#503234', shirt:'#665caa', paper:'#e1e5ff',
    radius:29, width:59, eyeY:58, spacing:12.5, eyeW:3.1, eyeH:4.8, mouthY:74, smile:5.6 },
  hanbyeol: { name:'한별', hair:10, back:'bun', ink:'#332123', shirt:'#298673', paper:'#d9f0e5', tone:3,
    radius:28, width:60, eyeY:55, spacing:14.5, eyeW:3.4, eyeH:3.8, mouthY:71, smile:7.8 },
  rowoon: { name:'로운', hair:11, ink:'#4b3a2e', shirt:'#946125', paper:'#feebc6', tone:1,
    radius:22, width:67, eyeY:62, spacing:13, eyeW:4, eyeH:4.3, mouthY:77, smile:9.4 },
  saebom: { name:'새봄', hair:12, back:'bob', ink:'#ad553b', shirt:'#397a9e', paper:'#dceefa', tone:1,
    radius:30, width:64, eyeY:58, spacing:16.5, eyeW:3, eyeH:4.2, mouthY:74, smile:5.9 },
  onyu: { name:'온유', hair:13, back:'long', ink:'#3e3043', shirt:'#bd526a', paper:'#fce1e5',
    radius:25, width:57, eyeY:55, spacing:11.5, eyeW:3.2, eyeH:3.7, mouthY:70, smile:6.8 },
  haesol: { name:'해솔', hair:14, ink:'#76522b', shirt:'#36776b', paper:'#dff1eb', tone:2, freckles:true,
    radius:32, width:67, eyeY:59, spacing:12, eyeW:3.9, eyeH:5, mouthY:73, smile:7.2 },
  eunha: { name:'은하', hair:15, back:'tails', ink:'#252c37', shirt:'#7656a5', paper:'#efe3fa', tone:1,
    radius:32, width:64, eyeY:58, spacing:15, eyeW:3.2, eyeH:4.6, mouthY:78, smile:8 }
};

export const newFaces = Object.keys(classroom);
export const learnedFaces = [];
export const portraits = {};
export const people = {};
for (const [id, { name, ...face }] of Object.entries(classroom)) {
  people[id] = name;
  portraits[id] = face;
}
trainingProfiles().forEach((face, i) => {
  const id = 'training-' + (i + 1);
  learnedFaces.push(id);
  portraits[id] = face;
  people[id] = '학습 ' + (i + 1) + '번';
});
