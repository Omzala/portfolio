// What the page tells the 3D world, read once per frame. Plain fields rather than React state, so a scroll
// or a hover never re-renders anything.
export const live = {
  origin: null,       // called every frame on the way down to Vadodara, to place the labels (see sections/Origin.jsx)
  chapter: 0,         // where the journey is right now (see src/lib/journey.js)
  work: {
    ids: [],          // projects on show, in order
    progress: 0,      // 0 = first project, 1 = second...
    top: Infinity,    // px from the top of the screen to the top of the stage
    band: null,       // [from, to] in px down the stage: the room above the story on phones, or null when they sit side by side
    feature: -1,      // the feature being pointed out, or -1
    measure: null,    // re-reads the stage's position, so the miniature never trails the page by a frame
    drag: 0,          // radians the visitor has added by dragging since the last frame
  },
};
