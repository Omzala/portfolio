import * as THREE from 'three';
import { BRASS, INK, LEAF, MADDER, MIST, NIGHT, PERI, Part, ROSE, SALT, outline, plinth } from './kit.js';
import { BARE, SETS } from './sets.js';

// Nine small worlds, one per project (ids match src/data.js). Each is built from three props, and each prop
// stands for one line of that project's feature list, in the same order.
const { sin, cos, PI } = Math;
const range = (n, from = 0, step = 1) => Array.from({ length: n }, (_, i) => from + i * step);
const sway = (speed, amount, axis = 'z') => (group, t, focus) => { group.rotation[axis] = sin(t * speed) * amount * (1 + focus); };
const bob = (speed, amount, phase = 0) => (group, t, focus) => { group.position.y = group.userData.y + sin(t * speed + phase) * amount * (1 + focus * 0.6); };

const SCREEN = 0x1e2757;
const plant = (part, x, z, size, pot = SALT) => {
  part.can([0.09 * size, 0.12 * size, 0.2 * size], pot, [x, 0.1 * size, z]);
  range(7).forEach(i => part.plate([outline.leaf(0.1 * size, (0.5 + (i % 3) * 0.1) * size), 0.014 * size], i % 2 ? LEAF : 0x7aa886, [x, 0.17 * size, z], { rot: [0.35 + (i % 3) * 0.17, (i / 7) * PI * 2, 0], bevel: 0.004 }));
};
const page = (part, w, h, at, rot, tone) => {
  // A little page of layout: a header bar, a block and lines of text, drawn just proud of its surface.
  const place = (x, y, bw, bh, color) => { const e = new THREE.Vector3(x, y, 0.012).applyEuler(new THREE.Euler(...rot)); part.box([bw, bh, 0.012], color, [at[0] + e.x, at[1] + e.y, at[2] + e.z], { rot, r: 0.005 }); };
  place(0, h * 0.36, w * 0.8, h * 0.1, tone);
  place(-w * 0.2, h * 0.06, w * 0.4, h * 0.32, PERI);
  range(3).forEach(i => place(w * 0.22, h * (0.17 - i * 0.12), w * 0.32, h * 0.05, 0x59669f));
  place(0, -h * 0.28, w * 0.8, h * 0.16, 0x3b4788);
};

const MODELS = {
  // Anvee Interiors: a furnished corner, a pendant that swings, and the site framed at three sizes.
  anvee(part, tone) {
    const room = part(-1);
    room.box([2.12, 0.06, 1.72], 0xdfb98b, [0, 0.03, 0], { r: 0.02, cut: 10 });
    range(5, -0.6, 0.3).forEach(z => room.box([2.08, 0.003, 0.009], 0xbf9464, [0, 0.0605, z], { r: 0.001 }));
    const arch = new THREE.Path(); arch.moveTo(0.16, 0.42); arch.lineTo(0.76, 0.42); arch.lineTo(0.76, 0.98); arch.absarc(0.46, 0.98, 0.3, 0, PI, false); arch.lineTo(0.16, 0.42);
    room.plate([[[-1.06, 0], [1.06, 0], [1.06, 1.62], [-1.06, 1.62]], 0.09, [arch]], SALT, [0, 0.03, -0.86], { bevel: 0.012, curve: 14 });
    room.box([0.09, 1.62, 1.72], 0xe6e2ec, [-1.05, 0.84, 0], { r: 0.012, cut: 7 });
    room.box([0.66, 0.92, 0.02], 0xffe7c4, [0.46, 0.86, -0.92], { lit: 1 });
    room.box([0.022, 0.86, 0.03], SALT, [0.46, 0.86, -0.87], { r: 0.006 }).box([0.6, 0.022, 0.03], SALT, [0.46, 0.92, -0.87], { r: 0.006 }).box([0.74, 0.04, 0.16], SALT, [0.46, 0.43, -0.8], { r: 0.012 });
    room.box([0.035, 0.035, 1.0], INK, [-0.32, 1.6, -0.4], { r: 0.012 });
    const lounge = part(0);
    lounge.can([0.72, 0.72, 0.014], ROSE, [-0.12, 0.068, 0.12], { size: [1.15, 1, 0.82], r: 0.006, sides: 44 });
    lounge.box([1.02, 0.17, 0.44], 0xb97a4b, [-0.36, 0.23, -0.5], { r: 0.05, bend: 2 }).box([1.02, 0.4, 0.15], 0xb97a4b, [-0.36, 0.42, -0.69], { r: 0.06, bend: 2 });
    [-0.93, 0.21].forEach(x => lounge.box([0.14, 0.32, 0.5], 0xa96b3f, [x, 0.3, -0.5], { r: 0.055, bend: 2 }));
    [-0.6, -0.12].forEach(x => lounge.box([0.45, 0.12, 0.4], tone, [x, 0.35, -0.47], { r: 0.045, bend: 2 }));
    lounge.box([0.26, 0.26, 0.09], SALT, [-0.72, 0.52, -0.52], { rot: [-0.3, 0.2, 0.18], r: 0.04, bend: 2 }).box([0.24, 0.24, 0.09], INK, [0.02, 0.51, -0.52], { rot: [-0.3, -0.2, -0.12], r: 0.04, bend: 2 });
    [[-0.8, -0.32], [0.08, -0.32]].forEach(([x, z]) => lounge.can([0.018, 0.024, 0.1], INK, [x, 0.11, z], { sides: 12 }));
    lounge.can([0.27, 0.27, 0.04], SALT, [0.02, 0.3, 0.18], { gloss: 0.7 }).can([0.05, 0.05, 0.22], BRASS, [0.02, 0.18, 0.18], { sides: 16, gloss: 0.8 }).can([0.17, 0.17, 0.02], BRASS, [0.02, 0.078, 0.18], { r: 0.008, gloss: 0.8 });
    lounge.can([0.045, 0.055, 0.07], MADDER, [0.09, 0.355, 0.15], { sides: 16 }).box([0.17, 0.025, 0.12], PERI, [-0.08, 0.333, 0.2], { rot: [0, 0.4, 0], r: 0.008 });
    plant(lounge, 0.84, -0.6, 1.25);
    const lamp = part(1, [-0.32, 1.585, 0.02], sway(1.5, 0.09));
    lamp.can([0.007, 0.007, 0.42], INK, [0, -0.21, 0], { sides: 8 }).turned([[[0.04, 0], [0.05, -0.02], [0.11, -0.09], [0.215, -0.17], [0.205, -0.172], [0.1, -0.1], [0.03, -0.03]]], tone, [0, -0.4, 0], { gloss: 0.75 }).ball([0.062], 0xffefcf, [0, -0.53, 0], { lit: 1 });
    const frames = part(2, [-0.995, 0.98, 0.02], (group, t, focus) => { group.position.x = -0.995 + focus * 0.16; });
    [[0.56, 0.36, -0.36, 0.12], [0.24, 0.33, 0.16, 0.1], [0.14, 0.27, 0.44, 0.07]].forEach(([w, h, z, y]) => { frames.box([0.035, h, w], INK, [0, y, -z], { r: 0.014 }).box([0.02, h - 0.05, w - 0.05], SALT, [0.012, y, -z], { r: 0.008 }); page(frames, w - 0.06, h - 0.06, [0.017, y, -z], [0, PI / 2, 0], tone); });
  },

  // AgentVisit: an AI-written report, a pin on the map beside a calendar, and three tiers of access.
  agentvisit(part, tone) {
    const map = part(-1), lean = 0.11, w = 0.62;
    const fold = (i, u, y, v) => { const a = i % 2 ? -lean : lean, x = (i - 1) * w * cos(lean); return { at: [x + u * cos(a) - y * sin(a), 0.055 + u * sin(a) + y * cos(a), v + 0.22], rot: [0, 0, a] }; };
    range(3).forEach(i => {
      const p = fold(i, 0, 0, 0); map.box([w, 0.022, 1.3], i === 1 ? 0xe9e7ef : SALT, p.at, { rot: p.rot, r: 0.006, cut: 5 });
      const strip = (u, v, sw, sd, color, spin = 0) => { const q = fold(i, u, 0.0135, v); map.box([sw, 0.006, sd], color, q.at, { rot: [0, spin, q.rot[2]], r: 0.002 }); };
      strip(0, 0.18, w, 0.045, 0xb9c4e4); strip(i === 1 ? 0.1 : -0.14, 0, 0.045, 1.3, 0xb9c4e4);
      [[-0.16, -0.3], [0.17, -0.42], [0.18, 0.42]].forEach(([u, v], k) => strip(u + (i - 1) * 0.02, v, 0.17, 0.14 + k * 0.03, [0xcfe0d2, MIST, 0xf0d3ca][(i + k) % 3]));
    });
    range(9).forEach(i => { const a = i / 8; map.can([0.021, 0.021, 0.012], MADDER, [-0.66 + a * 0.76, 0.115 + 0.022 * sin(a * 9), 0.64 - sin(a * PI) * 0.18 - a * 0.36], { r: 0.004, sides: 12 }); });
    const report = part(0, [-0.62, 0, -0.62]);
    const rest = [-0.2, 0.32, 0];
    report.box([0.72, 0.98, 0.05], INK, [0, 0.52, 0], { rot: rest, r: 0.03, cut: 3 }).box([0.6, 0.82, 0.02], SALT, [0.012, 0.5, 0.038], { rot: rest, r: 0.008, cut: 3 }).box([0.24, 0.09, 0.05], BRASS, [-0.032, 0.97, -0.07], { rot: rest, r: 0.02, gloss: 0.8 });
    range(5).forEach(i => { const y = 0.24 - i * 0.12, e = new THREE.Vector3(i === 4 ? -0.1 : 0, y, 0.052).applyEuler(new THREE.Euler(...rest)); report.box([i === 4 ? 0.26 : 0.46, 0.035, 0.012], i ? PERI : tone, [0.012 + e.x, 0.5 + e.y, 0.03 + e.z - 0.03], { rot: rest, r: 0.005 }); });
    const spark = part(0, [-0.2, 1.22, -0.42], (group, t, focus) => { group.rotation.y = t * 0.9; group.position.y = 1.22 + sin(t * 1.7) * 0.04; group.scale.setScalar(1 + focus * 0.25); });
    spark.plate([outline.spark(0.24), 0.09], tone, [0, 0, 0], { bevel: 0.03, gloss: 0.7 }).plate([outline.spark(0.1), 0.05], ROSE, [0.24, 0.18, 0], { bevel: 0.016, gloss: 0.7 });
    const pin = part(1, [0.1, 0.16, 0.28], bob(2, 0.045));
    pin.turned([[[0, 0], [0.03, 0.05], [0.13, 0.27], [0.18, 0.4], [0.185, 0.47], [0.16, 0.56], [0.1, 0.62], [0, 0.64]]], MADDER, [0, 0, 0], { gloss: 0.75 }).can([0.085, 0.085, 0.05], SALT, [0, 0.455, 0.165], { rot: [PI / 2, 0, 0], sides: 24 });
    const calendar = part(1, [0.66, 0, -0.62]);
    calendar.box([0.58, 0.54, 0.1], SALT, [0, 0.31, 0], { rot: [-0.14, -0.3, 0], r: 0.035, cut: 2 }).box([0.585, 0.15, 0.11], INK, [0.01, 0.49, -0.024], { rot: [-0.14, -0.3, 0], r: 0.035 });
    range(12).forEach(i => { const e = new THREE.Vector3(-0.19 + (i % 4) * 0.127, 0.06 - Math.floor(i / 4) * 0.115, 0.055).applyEuler(new THREE.Euler(-0.14, -0.3, 0)); calendar.box([0.08, 0.07, 0.014], i === 6 ? tone : 0xc9cfe6, [e.x, 0.31 + e.y, e.z], { rot: [-0.14, -0.3, 0], r: 0.008 }); });
    [-0.14, 0.14].forEach(x => calendar.hoop([0.045, 0.012], BRASS, [x, 0.59, -0.04 + x * 0.3], { rot: [0, PI / 2 - 0.3, 0], sides: 18, gloss: 0.8 }));
    const tiers = part(2, [0.86, 0, 0.42]);
    [[-0.2, 0.12, tone], [0.02, 0.24, INK], [0.24, 0.36, MADDER]].forEach(([x, h, color]) => { tiers.box([0.215, h, 0.26], SALT, [x, h / 2, 0], { r: 0.014 }).turned([[[0, 0], [0.075, 0], [0.078, 0.02], [0.05, 0.05], [0.036, 0.13], [0.05, 0.15], [0, 0.15]]], color, [x, h, 0], { gloss: 0.6, sides: 20 }).ball([0.056], color, [x, h + 0.185, 0], { gloss: 0.6, detail: 16 }); });
  },

  // Junohub: a studio building for young companies, a rocket on its pad, and the stack that holds it up.
  junohub(part, tone) {
    const site = part(-1);
    site.box([2.0, 0.03, 0.42], MIST, [0.05, 0.015, 0.6], { r: 0.01, cut: 6 });
    range(6).forEach(i => site.box([0.16, 0.034, 0.03], SALT, [-0.75 + i * 0.31, 0.017, 0.6], { r: 0.006 }));
    [[-1.12, 0.02, 0.9], [-1.0, -0.72, 1.1]].forEach(([x, z, k]) => site.can([0.03 * k, 0.022 * k, 0.26 * k], 0x8a6a52, [x, 0.13 * k, z], { sides: 10 }).ball([0.17 * k], LEAF, [x, 0.38 * k, z], { size: [1, 1.15, 1], detail: 14 }));
    const studio = part(0, [-0.3, 0, -0.32]);
    studio.box([1.24, 0.62, 0.9], SALT, [0, 0.31, 0], { r: 0.025, cut: 3 }).box([0.92, 0.5, 0.78], 0xe2e0ec, [-0.1, 0.87, -0.04], { r: 0.025, cut: 3 }).box([1.28, 0.04, 0.94], INK, [0, 0.635, 0], { r: 0.012 }).box([0.96, 0.04, 0.82], INK, [-0.1, 1.135, -0.04], { r: 0.012 });
    range(3).forEach(i => studio.box([0.24, 0.32, 0.03], i === 1 ? 0xffd9a0 : 0x7f93d2, [-0.44 + i * 0.29, 0.34, 0.45], { r: 0.012, gloss: 0.9, lit: i === 1 ? 1 : 0 }));
    range(3).forEach(i => studio.box([0.21, 0.24, 0.03], i === 2 ? 0xffd9a0 : 0x7f93d2, [-0.4 + i * 0.29, 0.9, 0.35], { r: 0.012, gloss: 0.9, lit: i === 2 ? 1 : 0 }));
    [-0.22, 0.12].forEach(z => studio.box([0.03, 0.3, 0.24], 0x7f93d2, [0.62, 0.35, z], { r: 0.012, gloss: 0.9 }));
    studio.box([0.22, 0.42, 0.03], INK, [0.44, 0.21, 0.452], { r: 0.01 }).box([0.34, 0.03, 0.2], tone, [0.44, 0.48, 0.53], { rot: [0.22, 0, 0], r: 0.01 });
    studio.can([0.012, 0.012, 0.34], SALT, [0.5, 0.82, 0.18], { sides: 8 }).cone([0.24, 0.12], tone, [0.5, 0.99, 0.18], { sides: 24 }).can([0.1, 0.1, 0.02], SALT, [0.5, 0.72, 0.18], { sides: 20, r: 0.006 });
    site.can([0.27, 0.27, 0.07], INK, [0.86, 0.035, -0.12]).hoop([0.17, 0.012], tone, [0.86, 0.074, -0.12], { rot: [PI / 2, 0, 0] });
    const rocket = part(1, [0.86, 0.3, -0.12], (group, t, focus) => { group.position.y = 0.3 + sin(t * 1.6) * 0.03 + focus * 0.3; group.rotation.y = t * 0.35; });
    rocket.turned([[[0, 0], [0.1, 0], [0.13, 0.05], [0.158, 0.26], [0.15, 0.48], [0.1, 0.68], [0.045, 0.8], [0, 0.84]]], SALT, [0, 0, 0], { gloss: 0.7 }).turned([[[0.118, 0.63], [0.103, 0.685], [0.048, 0.805], [0, 0.86]]], tone, [0, 0, 0], { gloss: 0.7 }).hoop([0.156, 0.014], tone, [0, 0.2, 0], { rot: [PI / 2, 0, 0] });
    rocket.can([0.06, 0.06, 0.03], INK, [0, 0.44, 0.145], { rot: [PI / 2, 0, 0], sides: 20 }).can([0.043, 0.043, 0.034], 0x9fc4ee, [0, 0.44, 0.149], { rot: [PI / 2, 0, 0], sides: 20, gloss: 0.95 });
    range(3).forEach(i => rocket.plate([[[0.1, 0.02], [0.27, -0.12], [0.27, 0.06], [0.14, 0.28]], 0.034], MADDER, [0, 0, 0], { rot: [0, (i / 3) * PI * 2 + 0.5, 0], bevel: 0.01 }));
    rocket.cone([0.075, 0.24], 0xffb27a, [0, -0.13, 0], { rot: [PI, 0, 0], sides: 18, lit: 1 });
    range(4).forEach(i => part(2, [-0.62, 0.12 + i * 0.13, 0.86], (group, t, focus) => { group.position.y = 0.1 + i * (0.12 + focus * 0.06) + sin(t * 1.5 + i * 0.6) * 0.008; group.rotation.y = 0.4 + sin(t * 0.5 + i * 0.5) * 0.12; }).box([0.46, 0.075, 0.46], [INK, PERI, SALT, LEAF][i], [0, 0, 0], { r: 0.034, bend: 2 }).box([0.1, 0.012, 0.03], i === 2 ? PERI : SALT, [-0.12, 0.04, 0.17], { r: 0.004 }));
  },

  // AI Skill Events: the ticket in, the site on two screens, and a stopwatch for how fast it loads.
  events(part, tone) {
    const field = part(-1);
    [-1.08, 1.08].forEach(x => field.can([0.022, 0.022, 1.46], INK, [x, 0.73, -0.62], { sides: 12 }).ball([0.045], BRASS, [x, 1.48, -0.62], { gloss: 0.8, detail: 14 }));
    field.cord([[[-1.08, 1.42, -0.62], [-0.5, 1.2, -0.6], [0, 1.13, -0.6], [0.5, 1.2, -0.6], [1.08, 1.42, -0.62]], 0.008], INK);
    range(9).forEach(i => { const x = -0.88 + i * 0.22, y = 1.13 + 0.25 * (x / 1.08) ** 2; field.plate([[[-0.075, 0], [0.075, 0], [0, -0.17]], 0.014], [MADDER, SALT, tone, PERI][i % 4], [x, y, -0.6], { bevel: 0.003, rot: [0.1, 0, x * 0.35] }); });
    const ticket = part(0, [-0.12, 0, -0.18], (group, t, focus) => { group.rotation.y = 0.12 + sin(t * 0.8) * 0.07; group.position.y = focus * 0.1; });
    const cutout = new THREE.Shape(); cutout.moveTo(-0.62, -0.3); cutout.lineTo(0.18, -0.3); cutout.absarc(0.26, -0.3, 0.07, PI, 0, true); cutout.lineTo(0.62, -0.3); cutout.lineTo(0.62, 0.3); cutout.lineTo(0.33, 0.3); cutout.absarc(0.26, 0.3, 0.07, 0, PI, true); cutout.lineTo(-0.62, 0.3); cutout.closePath();
    const tip = [-0.16, 0, 0.1], onTicket = (x, y) => { const e = new THREE.Vector3(x, y, 0.036).applyEuler(new THREE.Euler(...tip)); return [e.x, 0.44 + e.y, e.z]; };
    ticket.plate([cutout, 0.06], tone, [0, 0.44, 0], { rot: tip, bevel: 0.016, curve: 12 });
    range(6).forEach(i => ticket.box([0.014, 0.045, 0.012], SALT, onTicket(0.26, -0.18 + i * 0.072), { rot: tip, r: 0.004 }));
    ticket.plate([outline.spark(0.15), 0.02], SALT, onTicket(-0.4, 0.02), { rot: tip, bevel: 0.006 });
    [[-0.02, 0.12, 0.34, 0.06, INK], [-0.05, 0, 0.28, 0.04, SALT], [-0.08, -0.1, 0.22, 0.04, SALT]].forEach(([x, y, w, h, color]) => ticket.box([w, h, 0.014], color, onTicket(x, y), { rot: tip, r: 0.006 }));
    range(5).forEach(i => ticket.box([0.022, 0.26 - (i % 2) * 0.05, 0.014], INK, onTicket(0.38 + i * 0.042, 0), { rot: tip, r: 0.004 }));
    const screens = part(1, [0.44, 0, 0.5]);
    screens.box([0.74, 0.04, 0.46], MIST, [0, 0.03, 0.06], { rot: [0, -0.28, 0], r: 0.018 }).box([0.62, 0.008, 0.2], 0x9aa3cc, [-0.02, 0.053, 0.0], { rot: [0, -0.28, 0], r: 0.003 }).box([0.74, 0.48, 0.035], INK, [0.075, 0.27, -0.2], { rot: [-0.2, -0.28, 0, 'YXZ'], r: 0.018 });
    page(screens, 0.66, 0.4, [0.066, 0.272, -0.186], [-0.2, -0.28, 0], tone);
    screens.box([0.17, 0.32, 0.03], INK, [-0.52, 0.19, 0.22], { rot: [-0.3, 0.3, 0], r: 0.02 });
    page(screens, 0.14, 0.28, [-0.517, 0.193, 0.231], [-0.3, 0.3, 0], tone);
    const watch = part(2, [-0.86, 0.4, 0.42]);
    watch.can([0.3, 0.3, 0.12], INK, [0, 0, 0], { rot: [PI / 2 - 0.12, 0, 0], r: 0.035, gloss: 0.6 }).can([0.245, 0.245, 0.03], SALT, [0, 0.006, 0.055], { rot: [PI / 2 - 0.12, 0, 0], r: 0.008 }).can([0.045, 0.045, 0.11], BRASS, [0, 0.34, -0.04], { sides: 18, gloss: 0.8 }).can([0.06, 0.06, 0.045], BRASS, [0, 0.405, -0.048], { sides: 18, gloss: 0.8 });
    range(12).forEach(i => { const a = (i / 12) * PI * 2; watch.box([0.014, i % 3 ? 0.028 : 0.05, 0.008], INK, [sin(a) * 0.205, 0.008 + cos(a) * 0.205, 0.073 - cos(a) * 0.024], { rot: [-0.12, 0, -a], r: 0.002 }); });
    watch.box([0.3, 0.05, 0.2], SALT, [0, -0.375, 0], { r: 0.02 });
    part(2, [-0.86, 0.406, 0.505], (group, t, focus) => { group.rotation.set(-0.12, 0, -t * (1.2 + focus * 4)); }).box([0.018, 0.2, 0.012], MADDER, [0, 0.075, 0], { r: 0.004 }).can([0.024, 0.024, 0.02], MADDER, [0, 0, 0], { rot: [PI / 2, 0, 0], sides: 14 });
  },

  // Travel CRM: the lead pipeline, a packed suitcase with its ticket, and flights circling a globe.
  travel(part, tone) {
    const board = part(0, [-0.28, 0, -0.6]);
    board.box([1.4, 0.92, 0.055], SALT, [0, 0.92, 0], { r: 0.03, cut: 4 });
    [-0.52, 0.52].forEach(x => board.box([0.045, 0.9, 0.045], INK, [x, 0.45, -0.06], { r: 0.012 }).box([0.06, 0.03, 0.36], INK, [x, 0.015, -0.02], { r: 0.01 }));
    [[-0.45, tone, 3], [0, BRASS, 2], [0.45, LEAF, 3]].forEach(([x, color, n], c) => { board.box([0.4, 0.07, 0.02], color, [x, 1.28, 0.03], { r: 0.01 }); range(n).forEach(i => board.box([0.38, 0.16, 0.026], (i + c) % 3 === 1 ? 0xf0d3ca : 0xdfe3f2, [x, 1.13 - i * 0.2, 0.036], { r: 0.012 }).box([0.2, 0.022, 0.01], 0x6a77b0, [x - 0.06, 1.155 - i * 0.2, 0.052], { r: 0.003 }).box([0.12, 0.018, 0.01], 0xa7b0d4, [x - 0.1, 1.11 - i * 0.2, 0.052], { r: 0.003 })); });
    const baggage = part(1, [-0.62, 0, 0.46]);
    baggage.box([0.74, 0.54, 0.3], MADDER, [0, 0.31, 0], { rot: [0, 0.3, 0], r: 0.06, bend: 2, cut: 2, gloss: 0.5 });
    [-0.2, 0, 0.2].forEach(y => baggage.box([0.75, 0.022, 0.31], 0xa82c21, [0, 0.31 + y, 0], { rot: [0, 0.3, 0], r: 0.01 }));
    [-0.2, 0.2].forEach(x => baggage.box([0.055, 0.55, 0.312], INK, [x * cos(0.3), 0.31, -x * sin(0.3)], { rot: [0, 0.3, 0], r: 0.016 }));
    baggage.hoop([0.11, 0.022, PI], INK, [0, 0.58, 0], { rot: [0, 0.3, 0], sides: 20 });
    baggage.box([0.52, 0.25, 0.022], SALT, [0.5, 0.17, 0.34], { rot: [-0.5, 0.1, 0.06], r: 0.012 }).box([0.13, 0.25, 0.024], tone, [0.315, 0.158, 0.356], { rot: [-0.5, 0.1, 0.06], r: 0.012 });
    range(2).forEach(i => baggage.box([0.24, 0.026, 0.01], 0x6a77b0, [0.55, 0.2 - i * 0.055, 0.349 + i * 0.032], { rot: [-0.5, 0.1, 0.06], r: 0.003 }));
    const globe = part(2, [0.76, 0.66, 0.02], (group, t) => { group.rotation.y = t * 0.25; });
    globe.ball([0.36], tone, [0, 0, 0], { gloss: 0.7, detail: 34 });
    [[0.4, 0.5, 0.17], [1.1, 0.1, 0.2], [2.2, 0.55, 0.22], [3.0, -0.35, 0.15], [4.1, 0.3, 0.21], [5.2, -0.15, 0.17], [5.6, 0.75, 0.13]].forEach(([lon, lat, r]) => { const n = new THREE.Vector3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon)), q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)); globe.ball([r], 0xf3ead9, n.clone().multiplyScalar(0.337).toArray(), { rot: [q.x, q.y, q.z], size: [1, 0.78, 0.2], detail: 16 }); });
    const stand = part(2, [0.76, 0, 0.02]);
    stand.can([0.22, 0.2, 0.05], INK, [0, 0.025, 0]).can([0.028, 0.028, 0.22], BRASS, [0, 0.16, 0], { sides: 14, gloss: 0.8 }).hoop([0.42, 0.016, PI], BRASS, [0, 0.66, 0], { rot: [0, 0.3, -PI / 2 - 0.35], gloss: 0.8 });
    const plane = part(2, [0.76, 0.66, 0.02], (group, t, focus) => { group.rotation.set(0.42, -t * (0.75 + focus * 0.8), 0, 'XYZ'); });
    const p = [0.56, 0, 0];
    plane.pill([0.042, 0.2], SALT, p, { rot: [PI / 2, 0, 0], gloss: 0.7 }).plate([[[0, 0.07], [0.19, -0.03], [0.19, -0.07], [0, -0.03], [-0.19, -0.07], [-0.19, -0.03]], 0.02], MADDER, [p[0], 0, 0.02], { rot: [-PI / 2, 0, PI], bevel: 0.005 }).plate([[[0, 0], [0.07, 0], [0.09, 0.1], [0.05, 0.1]], 0.016], MADDER, [p[0], 0.03, -0.1], { rot: [0, PI / 2, 0], bevel: 0.004 });
  },

  // Task Manager + MOM: a board with a card on the move, a meeting with its minutes, and a bell.
  tasks(part, tone) {
    const board = part(0, [-0.2, 0, -0.62]);
    board.box([1.5, 0.98, 0.07], INK, [0, 0.86, 0], { r: 0.045, bend: 2, cut: 3 });
    range(3).forEach(i => board.box([0.43, 0.86, 0.02], 0x35417f, [-0.48 + i * 0.48, 0.86, 0.036], { r: 0.02 }).box([0.16, 0.035, 0.012], [ROSE, tone, 0x8cc79d][i], [-0.6 + i * 0.48, 1.225, 0.05], { r: 0.008 }));
    [[0, 0, SALT], [0, 1, ROSE], [0, 2, SALT], [1, 0, tone], [2, 0, SALT], [2, 1, 0xcfe6d6]].forEach(([c, r, color]) => board.box([0.37, 0.18, 0.03], color, [-0.48 + c * 0.48, 1.07 - r * 0.225, 0.058], { r: 0.016 }).box([0.18, 0.022, 0.01], INK, [-0.54 + c * 0.48, 1.1 - r * 0.225, 0.076], { r: 0.003 }));
    [-0.6, 0.6].forEach(x => board.box([0.05, 0.42, 0.05], INK, [x, 0.21, 0], { r: 0.014 }).box([0.07, 0.03, 0.4], INK, [x, 0.015, 0.03], { r: 0.01 }));
    range(3).forEach(i => board.ball([0.06], [MADDER, SALT, tone][i], [-0.56 + i * 0.15, 1.42, 0], { detail: 16, gloss: 0.5 }));
    part(0, [-0.2, 0.845, -0.5], (group, t, focus) => { const s = (sin(t * 0.8) + 1) / 2, e = s * s * (3 - 2 * s); group.position.x = -0.2 + e * 0.48; group.position.z = -0.5 + sin(e * PI) * (0.14 + focus * 0.1); group.rotation.z = -sin(e * PI) * 0.12; }).box([0.37, 0.18, 0.035], SALT, [0, 0, 0], { r: 0.016 }).box([0.2, 0.022, 0.01], INK, [-0.05, 0.03, 0.022], { r: 0.003 }).can([0.028, 0.028, 0.012], MADDER, [0.13, -0.045, 0.02], { rot: [PI / 2, 0, 0], sides: 14 });
    const meeting = part(1, [-0.42, 0, 0.46]);
    meeting.can([0.42, 0.42, 0.045], SALT, [0, 0.32, 0], { gloss: 0.6 }).can([0.05, 0.05, 0.3], INK, [0, 0.16, 0], { sides: 16 }).can([0.2, 0.18, 0.03], INK, [0, 0.015, 0]);
    range(4).forEach(i => { const a = i * (PI / 2) + 0.5; meeting.can([0.11, 0.12, 0.06], [tone, MADDER, PERI, ROSE][i], [cos(a) * 0.62, 0.21, sin(a) * 0.56], { r: 0.025, sides: 22 }).can([0.02, 0.02, 0.18], INK, [cos(a) * 0.62, 0.09, sin(a) * 0.56], { sides: 10 }).can([0.08, 0.08, 0.015], INK, [cos(a) * 0.62, 0.008, sin(a) * 0.56], { r: 0.005, sides: 18 }); });
    meeting.box([0.24, 0.012, 0.32], 0xfbfafc, [-0.08, 0.349, 0.02], { rot: [0, 0.3, 0], r: 0.004 });
    range(4).forEach(i => meeting.box([0.16, 0.004, 0.014], 0x8b95c2, [-0.1 + i * 0.014, 0.3565, -0.06 + i * 0.046], { rot: [0, 0.3, 0], r: 0.001 }));
    meeting.can([0.035, 0.05, 0.05], MADDER, [0.17, 0.367, 0.06], { sides: 18 }).ball([0.035], MADDER, [0.17, 0.425, 0.06], { detail: 14 });
    const bubble = part(1, [-0.42, 0.78, 0.46], bob(1.6, 0.03));
    bubble.plate([outline.round(0.34, 0.21, 0.08), 0.07], tone, [-0.12, 0.02, 0], { bevel: 0.02 }).plate([[[0, 0], [0.08, 0], [0.0, -0.09]], 0.05], tone, [-0.2, -0.07, 0], { bevel: 0.01 }).plate([outline.round(0.28, 0.17, 0.07), 0.07], SALT, [0.14, 0.13, -0.09], { bevel: 0.02 });
    range(3).forEach(i => bubble.ball([0.02], INK, [-0.2 + i * 0.08, 0.02, 0.04], { detail: 10 }));
    const stand = part(2, [0.86, 0, 0.1]);
    stand.can([0.24, 0.22, 0.05], INK, [0, 0.025, 0]).cord([[[0.2, 0.04, 0], [0.25, 0.5, 0], [0.18, 0.94, 0], [0, 1.02, 0]], 0.026], INK);
    const bell = part(2, [0.86, 1.0, 0.1], (group, t, focus) => { group.rotation.z = sin(t * (5 + focus * 4)) * (0.07 + focus * 0.2) * (0.5 + 0.5 * sin(t * 0.9)); });
    bell.turned([[[0.05, -0.03], [0.1, -0.06], [0.15, -0.15], [0.17, -0.3], [0.235, -0.42], [0.25, -0.46], [0.23, -0.475], [0.15, -0.44], [0, -0.42]]], BRASS, [0, 0, 0], { gloss: 0.85 }).ball([0.055], INK, [0, -0.49, 0], { detail: 16 }).ball([0.035], BRASS, [0, -0.02, 0], { gloss: 0.85, detail: 14 }).ball([0.075], MADDER, [0.17, -0.12, 0.1], { gloss: 0.6, detail: 18 });
  },

  // Performance Management: four tiers of people, a goal with an arrow in it, and a chart that grows.
  pms(part, tone) {
    const tree = part(0, [-0.42, 0, -0.55]);
    const rows = [[0], [-0.3, 0.3], [-0.5, 0, 0.5], [-0.66, -0.22, 0.22, 0.66]], colors = [MADDER, tone, PERI, SALT], levelY = [1.5, 1.12, 0.74, 0.34];
    rows.forEach((row, level) => row.forEach((x, i) => {
      tree.ball([0.125 - level * 0.012], colors[level], [x, levelY[level], 0], { gloss: 0.6, detail: 22 }).ball([0.052], colors[level], [x, levelY[level] + 0.155 - level * 0.012, 0], { gloss: 0.6, detail: 12 });
      if (level < 3) rows[level + 1].forEach((nx, k) => { if (k === i || k === i + 1) tree.cord([[[x, levelY[level], -0.02], [(x + nx) / 2, (levelY[level] + levelY[level + 1]) / 2, -0.05], [nx, levelY[level + 1], -0.02]], 0.015], INK, [0, 0, 0], { steps: 8 }); });
    }));
    rows[3].forEach(x => tree.can([0.016, 0.016, 0.3], INK, [x, 0.15, 0], { sides: 8 }));
    tree.box([1.66, 0.05, 0.3], INK, [0, 0.025, 0], { r: 0.02 });
    const goal = part(1, [0.76, 0.52, -0.28], (group, t, focus) => { group.rotation.y = -0.35 + sin(t * 0.7) * 0.06 - focus * 0.15; });
    [[0.42, 0.09, SALT], [0.32, 0.1, MADDER], [0.21, 0.11, SALT], [0.1, 0.12, MADDER]].forEach(([r, h, color]) => goal.can([r, r, h], color, [0, 0, 0], { rot: [PI / 2, 0, 0], r: 0.014, gloss: 0.4 }));
    goal.can([0.013, 0.013, 0.55], BRASS, [0.1, 0.1, 0.27], { rot: [PI / 2 - 0.35, 0, -0.35], sides: 10, gloss: 0.8 });
    range(3).forEach(i => goal.plate([[[0, 0], [0.06, -0.05], [0.06, -0.16], [0, -0.1]], 0.008], tone, [0.19, 0.19, 0.51], { rot: [-PI / 2 - 0.35, 0.35, (i / 3) * PI * 2], bevel: 0.002 }));
    [-0.24, 0.24].forEach(x => goal.box([0.04, 0.62, 0.04], INK, [x, -0.24, -0.08], { rot: [0.1, 0, x * 0.5], r: 0.012 }));
    const chart = part(2, [0.1, 0, 0.62]);
    chart.box([1.2, 0.05, 0.36], INK, [0, 0.025, 0], { r: 0.02 });
    [0.22, 0.34, 0.3, 0.48, 0.62].forEach((h, i) => part(2, [0.1 - 0.44 + i * 0.22, 0.05, 0.62], (group, t, focus) => { group.scale.y = 0.86 + 0.14 * sin(t * 1.3 + i * 0.9) + focus * 0.16; }).box([0.15, h, 0.2], [PERI, tone, PERI, tone, MADDER][i], [0, h / 2, 0], { r: 0.02 }));
  },

  // AI Skill Academy: the course on screen, books with a pencil and a cap, and the same page on small screens.
  academy(part, tone) {
    const desk = part(-1);
    desk.box([1.5, 0.035, 0.7], MIST, [-0.1, 0.0175, -0.42], { r: 0.014, cut: 5 });
    const monitor = part(0, [-0.24, 0, -0.52]);
    monitor.box([1.36, 0.86, 0.07], INK, [0, 0.86, 0], { r: 0.045, bend: 2 }).box([1.26, 0.7, 0.02], SCREEN, [0, 0.9, 0.034], { r: 0.02, gloss: 0.85 }).box([0.14, 0.34, 0.07], MIST, [0, 0.3, -0.03], { r: 0.02 }).box([0.5, 0.035, 0.3], MIST, [0, 0.05, 0.02], { r: 0.016 });
    monitor.box([1.02, 0.026, 0.014], 0x4a578f, [0, 0.62, 0.05], { r: 0.006 }).box([0.46, 0.026, 0.018], tone, [-0.28, 0.62, 0.052], { r: 0.006 }).ball([0.032], SALT, [-0.05, 0.62, 0.056], { detail: 14 });
    part(0, [-0.24, 0.94, -0.45], (group, t, focus) => { group.scale.setScalar(1 + sin(t * 2) * 0.03 + focus * 0.16); }).can([0.17, 0.17, 0.045], tone, [0, 0, 0], { rot: [PI / 2, 0, 0], r: 0.016, gloss: 0.6 }).plate([[[-0.05, -0.08], [0.09, 0], [-0.05, 0.08]], 0.03], SALT, [0, 0, 0.032], { bevel: 0.008 });
    const books = part(1, [0.82, 0, 0.0]);
    [[0.62, 0.11, 0.44, MADDER, 0.12], [0.56, 0.09, 0.4, PERI, -0.14], [0.5, 0.1, 0.37, tone, 0.2]].reduce((y, [w, h, d, color, a]) => { books.box([w, h, d], color, [0, y + h / 2, 0], { rot: [0, a, 0], r: 0.018 }).box([w - 0.04, h - 0.035, d - 0.01], 0xf6f1e8, [0.026 * cos(a), y + h / 2, 0.012], { rot: [0, a, 0], r: 0.006 }); return y + h; }, 0);
    const cap = part(1, [0.82, 0.42, 0.0], (group, t, focus) => { group.position.y = 0.42 + focus * 0.14 + Math.max(0, sin(t * 1.4)) * 0.025; group.rotation.y = 0.3 + sin(t * 0.7) * 0.12; });
    cap.can([0.17, 0.19, 0.14], NIGHT, [0, -0.06, 0], { r: 0.02 }).box([0.56, 0.035, 0.56], NIGHT, [0, 0.03, 0], { r: 0.012, rot: [0, PI / 4, 0] }).ball([0.026], BRASS, [0, 0.056, 0], { detail: 12, gloss: 0.8 }).cord([[[0, 0.056, 0], [0.17, 0.056, 0.1], [0.25, 0.0, 0.17], [0.255, -0.12, 0.175]], 0.009], MADDER, [0, 0, 0], { steps: 12 }).can([0.028, 0.018, 0.1], MADDER, [0.255, -0.16, 0.175], { sides: 12 });
    const pencil = part(1, [0.36, 0, 0.42], sway(1.1, 0.025));
    pencil.can([0.05, 0.05, 0.66], tone, [0, 0.5, 0], { sides: 6, r: 0.004, rot: [0.1, 0, -0.14] }).cone([0.05, 0.14], 0xf0d9b4, [-0.055, 0.105, -0.04], { rot: [PI + 0.1, 0, -0.14], sides: 6 }).can([0.052, 0.052, 0.06], BRASS, [0.05, 0.85, 0.036], { sides: 18, rot: [0.1, 0, -0.14], gloss: 0.8 }).can([0.048, 0.048, 0.07], ROSE, [0.059, 0.91, 0.042], { sides: 18, rot: [0.1, 0, -0.14] });
    const small = part(2, [-0.62, 0, 0.44]);
    small.box([0.5, 0.66, 0.035], INK, [0, 0.33, 0], { rot: [-0.34, 0.22, 0], r: 0.03 });
    page(small, 0.44, 0.58, [0.004, 0.332, 0.016], [-0.34, 0.22, 0], tone);
    small.box([0.21, 0.4, 0.03], INK, [0.42, 0.21, 0.2], { rot: [-0.34, -0.1, 0], r: 0.026 });
    page(small, 0.17, 0.34, [0.42, 0.212, 0.214], [-0.34, -0.1, 0], tone);
  },

  // WealthWise: money in and out, spending as a ring, and the records kept in MongoDB.
  wealth(part, tone) {
    const money = part(0, [-0.68, 0, 0.3]);
    const coin = (x, y, z) => money.can([0.2, 0.2, 0.066], BRASS, [x, y, z], { r: 0.014, gloss: 0.85, sides: 32 });
    range(8).forEach(i => coin(-0.14 + sin(i * 2.1) * 0.012, 0.034 + i * 0.07, cos(i * 1.7) * 0.012));
    range(4).forEach(i => coin(0.33 + sin(i * 1.3) * 0.012, 0.034 + i * 0.07, 0.12 + cos(i * 2.3) * 0.012));
    money.can([0.2, 0.2, 0.066], BRASS, [0.13, 0.19, 0.42], { rot: [1.15, 0, 0.2], r: 0.014, gloss: 0.85, sides: 32 });
    const arrow = [[-0.045, -0.12], [0.045, -0.12], [0.045, 0.02], [0.115, 0.02], [0, 0.15], [-0.115, 0.02], [-0.045, 0.02]];
    part(0, [-0.82, 0.82, 0.3], bob(2, 0.035)).plate([arrow, 0.06], LEAF, [0, 0, 0], { bevel: 0.014, gloss: 0.5 });
    part(0, [-0.35, 0.52, 0.42], bob(2, 0.035, PI)).plate([arrow, 0.06], MADDER, [0, 0, 0], { rot: [0, 0, PI], bevel: 0.014, gloss: 0.5 });
    const ring = part(1, [-0.02, 0.92, -0.5], (group, t, focus) => { group.rotation.set(-0.1, -0.12 + sin(t * 0.6) * 0.16, t * 0.1); group.scale.setScalar(1 + focus * 0.07); });
    [[0, 0.42, tone, 0.2], [0.42, 0.67, PERI, 0.17], [0.67, 0.86, ROSE, 0.15], [0.86, 1, MADDER, 0.24]].forEach(([from, to, color, depth], i) => { const mid = (from + to) * PI, out = i === 3 ? 0.07 : 0; ring.plate([outline.arc(0.33, 0.66, from * PI * 2 + 0.03, to * PI * 2 - 0.03), depth], color, [cos(mid) * out, sin(mid) * out, 0], { bevel: 0.022, curve: 26, gloss: 0.5 }); });
    part(-1).can([0.06, 0.06, 0.3], INK, [-0.02, 0.16, -0.62], { sides: 16 }).can([0.3, 0.26, 0.05], INK, [-0.02, 0.025, -0.6]);
    const store = part(2, [0.76, 0, 0.16]);
    range(3).forEach(i => { store.can([0.33, 0.33, 0.2], i === 1 ? PERI : INK, [0, 0.11 + i * 0.225, 0], { r: 0.03, gloss: 0.6 }); range(2).forEach(k => store.ball([0.018], k ? 0x9ff0c4 : 0xffd9a0, [-0.06 + k * 0.07, 0.11 + i * 0.225, 0.325], { detail: 10, lit: 1 })); });
    part(2, [0.76, 0.69, 0.16], (group, t, focus) => { group.rotation.y = t * 0.7; group.position.y = 0.69 + focus * 0.1 + sin(t * 1.8) * 0.02; }).plate([outline.leaf(0.2, 0.52), 0.06], LEAF, [0, 0.02, 0], { bevel: 0.022, gloss: 0.5 }).box([0.014, 0.44, 0.075], 0xd8ecd9, [0, 0.24, 0], { r: 0.005 });
  },
};

const ALL = { ...MODELS, ...SETS };
export const MINIATURES = Object.keys(ALL);

// Builds one miniature as a list of parts, each with its merged geometry. The chunk of ground comes first.
export function buildMiniature(id, tone) {
  const parts = [], part = (feature, pivot, move) => { const next = new Part(feature, pivot, move); parts.push(next); return next; };
  if (!BARE.has(id)) part(-1).raw(plinth(MINIATURES.indexOf(id) * 13 + 5), SALT, 0.12);
  ALL[id](part, tone);
  return parts.map(built => ({ feature: built.feature, pivot: built.pivot, move: built.move, geometry: built.geometry() }));
}

// Puts the baked shading on a model's parts. The file starts with a vertex count per miniature and goes on with one
// byte per vertex; shading whose count no longer matches its model is left off.
export function applyShading(id, parts, file) {
  if (!file) return;
  const counts = new Uint32Array(file.slice(0, MINIATURES.length * 4)), shades = new Uint8Array(file, MINIATURES.length * 4), index = MINIATURES.indexOf(id);
  if (counts[index] !== parts.reduce((sum, part) => sum + part.geometry.attributes.position.count, 0)) return;
  let offset = counts.slice(0, index).reduce((sum, count) => sum + count, 0);
  for (const { geometry: { attributes: { aFinish } } } of parts) { for (let i = 0; i < aFinish.count; i++) aFinish.setY(i, shades[offset + i] / 255); offset += aFinish.count; }
}
