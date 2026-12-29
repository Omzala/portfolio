// How a phone is being held, for the parts of the page that answer to it: the scenes lean and the toolbelt's tiles
// slide. Most phones simply say; an iPhone keeps quiet until its owner has agreed, from a tap (`askTilt`).
//   x, y   -1 to 1: how far it is tipped from the way it is usually held. Held still, both drift back to 0.
//   down   which way is down across the screen: (0, 1) held upright, (0, 0) lying flat on a table.
//   live   true once a real reading has come in.
export const tilt = { x: 0, y: 0, down: { x: 0, y: 1 }, live: false };

const RAD = Math.PI / 180, clamp = value => Math.max(-1, Math.min(1, value));
const rest = { x: 0, y: 0 };
let last = 0;
const heard = new Set();

function read({ beta, gamma, timeStamp }) {
  if (beta === null || gamma === null) return;
  // Gravity as it falls across the glass, turned to match a phone held sideways.
  const right = Math.cos(beta * RAD) * Math.sin(gamma * RAD), below = Math.sin(beta * RAD), a = (screen.orientation?.angle ?? window.orientation ?? 0) * RAD;
  const x = right * Math.cos(a) + below * Math.sin(a), y = below * Math.cos(a) - right * Math.sin(a);
  if (!tilt.live) { rest.x = x; rest.y = y; tilt.live = true; heard.forEach(tell => tell()); heard.clear(); }
  // Nobody holds a phone at one angle for long, so the angle that counts as level follows along slowly.
  const ease = 1 - Math.exp(-Math.min(0.2, Math.max(0, timeStamp - last) / 1000) / 5);
  last = timeStamp;
  rest.x += (x - rest.x) * ease; rest.y += (y - rest.y) * ease;
  tilt.down.x = x; tilt.down.y = y;
  tilt.x = clamp((x - rest.x) * 2.6);
  tilt.y = clamp((rest.y - y) * 2.6);
}

const Sensor = window.DeviceOrientationEvent;
const phone = () => window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Starts listening. Calling it again does nothing.
export function startTilt() { if (phone() && Sensor) window.addEventListener('deviceorientation', read, { passive: true }); }
// Whether this phone can be asked. Phones that never need it have a way to be asked too, so it only counts while
// nothing has been heard: give a phone a second to speak up before offering.
export const tiltNeedsAsking = () => phone() && typeof Sensor?.requestPermission === 'function' && !tilt.live;
// Asks, from inside a tap. A yes shows in the first reading coming in (`onTilt`).
export async function askTilt() {
  try { await Sensor.requestPermission(); } catch { return; }
  // Listening anew, in case a listener from before the answer is never called.
  window.removeEventListener('deviceorientation', read);
  startTilt();
}
// Calls back once the first reading comes in. The function it returns calls that off.
export function onTilt(tell) {
  if (tilt.live) { tell(); return () => {}; }
  heard.add(tell);
  return () => heard.delete(tell);
}
