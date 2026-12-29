import { useRef } from 'react';

// Handlers for an area that turns a 3D model when dragged sideways: the distance goes to `target[key]` in radians,
// for the world to pick up on its next frame. `onTap` hears a press that never became a drag.
export function useTurn(target, key, rate, onTap) {
  const drag = useRef(null);
  const end = () => { drag.current = null; };
  return {
    onPointerDown: event => { drag.current = { x: event.clientX, moved: 0 }; event.currentTarget.setPointerCapture(event.pointerId); },
    onPointerMove: event => {
      if (!drag.current) return;
      const by = event.clientX - drag.current.x;
      target[key] += by * rate;
      drag.current = { x: event.clientX, moved: drag.current.moved + Math.abs(by) };
    },
    onPointerUp: event => { if (drag.current && drag.current.moved < 8) onTap?.(event); end(); },
    onPointerCancel: end,
  };
}
