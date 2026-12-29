// What the page tells the 3D world, read once per frame. Plain fields rather than React state, so a scroll
// or a hover never re-renders anything.
export const live = {
  origin: null,       // called every frame on the way down to Vadodara, to place the labels (see sections/Origin.jsx)
  climb: null,        // called every frame of the climb, with the chapter (see components/Climb.jsx)
  chapter: 0,         // where the journey is right now (see src/lib/journey.js)
  // The stack beside the About text (see sections/About.jsx).
  about: {
    progress: 0,      // 0 = still in pieces, 1 = the first layer in place... 4 = whole
    layer: -1,        // the layer being talked about, or -1
    top: Infinity,    // px from the top of the screen to the top of the stage
    band: null,       // [from, to] in px down the stage: the room above the words on phones, or null when they sit side by side
    measure: null,    // re-reads the stage's position, so the model never trails the page by a frame
    drag: 0,          // radians the visitor has added by dragging since the last frame
  },
  // The chat card Bandit looks over the top of (see components/Terminal.jsx).
  perch: { measure: null, x: 0, y: Infinity, size: 0, mood: 'idle' },
  // The island at sunrise (see sections/Arrival.jsx).
  arrival: { measure: null, top: Infinity, drag: 0 },
  work: {
    ids: [],          // projects on show, in order
    progress: 0,      // 0 = first project, 1 = second...
    top: Infinity,    // px from the top of the screen to the top of the stage
    band: null,       // as for the stack
    ring: null,       // { x, y, wide } in px: where all the projects circle before the first one takes the stage
    feature: -1,      // the feature being pointed out, or -1
    measure: null,
    drag: 0,
    swirl: 0,         // the same, for the ring
    aiming: false,    // whether the pointer is over the ring, which then waits to be picked from
    pick: null,       // which project in the ring is at a point on the screen
  },
};
