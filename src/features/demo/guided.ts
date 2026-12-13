import { useEffect, useRef } from 'react';
import { create } from 'zustand';

/** Guided Demo: plays the full story with captions (spec §7, §10). Each step names the route to show; pages that
 *  have something to do in a step register it with useGuidedAction(stepId, fn) and call `next()` when done. */
export type StepId = 'intro' | 'voice' | 'accept' | 'mission' | 'report' | 'treatment' | 'safety' | 'history' | 'admin';
export const STEPS: { id: StepId; minMs: number; autoNext: boolean }[] = [
  { id: 'intro', minMs: 4500, autoNext: true },
  { id: 'voice', minMs: 0, autoNext: false },
  { id: 'accept', minMs: 3000, autoNext: false },
  { id: 'mission', minMs: 0, autoNext: false },
  { id: 'report', minMs: 0, autoNext: false },
  { id: 'treatment', minMs: 6000, autoNext: true },
  { id: 'safety', minMs: 0, autoNext: false },
  { id: 'history', minMs: 0, autoNext: false },
  { id: 'admin', minMs: 7000, autoNext: true },
];
interface G { running: boolean; paused: boolean; index: number; bookingId?: string; sprayId?: string; start: () => void; stop: () => void; next: () => void; togglePause: () => void; set: (p: Partial<G>) => void }
export const useGuided = create<G>((set, get) => ({
  running: false, paused: false, index: 0,
  start: () => set({ running: true, paused: false, index: 0, bookingId: undefined, sprayId: undefined }),
  stop: () => set({ running: false, paused: false, index: 0 }),
  next: () => { const i = get().index + 1; if (i >= STEPS.length) set({ running: false, index: 0 }); else set({ index: i }); },
  togglePause: () => set({ paused: !get().paused }),
  set: (p) => set(p),
}));
export const currentStep = () => { const g = useGuided.getState(); return g.running ? STEPS[g.index].id : null; };

/** Run `fn` once when the guided demo reaches `step` on this page. fn receives helpers; it must call done() when finished. */
export function useGuidedAction(step: StepId, fn: (h: { done: () => void; wait: (ms: number) => Promise<void>; alive: () => boolean }) => void | Promise<void>, ready = true) {
  const running = useGuided((s) => s.running);
  const index = useGuided((s) => s.index);
  const ran = useRef<string>('');
  const active = running && STEPS[index]?.id === step && ready;
  useEffect(() => {
    if (!active) return;
    const token = `${step}-${Date.now()}`;
    if (ran.current.startsWith(step)) return;
    ran.current = token;
    let alive = true;
    const isAlive = () => alive && useGuided.getState().running && STEPS[useGuided.getState().index]?.id === step;
    const wait = async (ms: number) => {
      let left = ms;
      while (left > 0) { await new Promise((r) => setTimeout(r, 100)); if (!useGuided.getState().paused) left -= 100; if (!isAlive()) return; }
    };
    void fn({ done: () => { if (isAlive()) useGuided.getState().next(); }, wait, alive: isAlive });
    return () => { alive = false; ran.current = ''; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
}
