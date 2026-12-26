import { useEffect, useRef, useState } from 'preact/hooks';
import { outingPaused } from '../../app/outings';
import { save } from '../../app/state';

/**
 * Runs a minigame: calls `step` every frame with the seconds that passed, and `end` once when the
 * time is up. Stands still while a popup is open. In relaxed mode the time never runs out.
 * Returns the seconds left, or null in relaxed mode.
 */
export function useClock(
  limit: number,
  step: ((seconds: number) => void) | null,
  end: () => void,
): number | null {
  const relaxed = save.value.settings.relaxed;
  const [left, setLeft] = useState(limit);
  const latest = useRef({ step, end, relaxed });
  latest.current = { step, end, relaxed };
  useEffect(() => {
    let time = limit;
    let last = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      // Long gaps (a slow frame, a hidden tab) count as a short one.
      const seconds = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!outingPaused.value) {
        latest.current.step?.(seconds);
        if (!latest.current.relaxed) {
          time -= seconds;
          setLeft(Math.max(0, Math.ceil(time)));
          if (time <= 0) {
            latest.current.end();
            return;
          }
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  return relaxed ? null : left;
}

/** Typing support for tablets with keyboards and desktop browsers. */
export function useTyping(onKey: (key: string) => void) {
  const latest = useRef(onKey);
  latest.current = onKey;
  useEffect(() => {
    const listen = (e: KeyboardEvent) => {
      if (outingPaused.value || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[a-zA-Z]$/.test(e.key)) latest.current(e.key.toLowerCase());
      else if (e.key === 'Enter' || e.key === 'Backspace') {
        // Otherwise Enter would also press whichever button has focus.
        e.preventDefault();
        latest.current(e.key);
      }
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);
}
