/**
 * Mic gate used while the agent is speaking. Without headphones the agent's own voice can leak into the mic,
 * so quiet frames become silence. A caller who actually speaks (two loud frames in a row) opens the gate,
 * the frames just before are replayed (pre-roll) so the first syllable isn't lost, and it stays open
 * briefly (hold) so normal speech isn't chopped between words.
 */
export interface BargeInGateOptions {
  threshold?: number;
  openAfterFrames?: number;
  holdFrames?: number;
  prerollFrames?: number;
}

export function createBargeInGate(silence: ArrayBuffer, { threshold = 0.02, openAfterFrames = 2, holdFrames = 20, prerollFrames = 4 }: BargeInGateOptions = {}) {
  let loudRun = 0;
  let hold = 0;
  const preroll: ArrayBuffer[] = [];

  return function gate(frame: ArrayBuffer, rms: number, agentSpeaking: boolean): ArrayBuffer[] {
    if (!agentSpeaking && hold === 0) {
      loudRun = 0;
      preroll.length = 0;
      return [frame];
    }
    if (rms >= threshold) {
      loudRun++;
    } else {
      loudRun = 0;
    }
    if (hold > 0 || loudRun >= openAfterFrames) {
      const out = hold > 0 ? [frame] : [...preroll, frame];
      preroll.length = 0;
      hold = loudRun > 0 ? holdFrames : hold - 1;
      return out;
    }
    preroll.push(frame);
    if (preroll.length > prerollFrames) preroll.shift();
    return [silence];
  };
}
