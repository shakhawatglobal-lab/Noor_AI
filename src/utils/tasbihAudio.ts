/**
 * Procedural Web Audio synthesizer for realistic, calming Tasbih bead-collision sound.
 * Zero external audio assets (100% offline-safe), initialized strictly inside user gestures.
 */

let sharedAudioCtx: AudioContext | null = null;
let noiseBufferCache: AudioBuffer | null = null;
let lastBeadClickAtMs = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume();
  }
  return sharedAudioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBufferCache && noiseBufferCache.sampleRate === ctx.sampleRate) {
    return noiseBufferCache;
  }
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.04));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    const env = Math.exp((-i / length) * 7.5);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  noiseBufferCache = buffer;
  return buffer;
}

/** Call inside pointerdown/click to ensure mobile Safari/Chrome unlocks audio cleanly. */
export function primeTasbihAudio(): void {
  try {
    getAudioContext();
  } catch {
    // ignore Web Audio restrictions
  }
}

/**
 * Plays a gentle, natural polished-stone/wood bead collision clack.
 * Includes a minimum cooldown guard so one completed drag never double-triggers audio.
 */
export function playBeadCollisionSound(isTargetHit: boolean): void {
  if (typeof window === 'undefined') return;
  const nowMs = performance.now();
  if (nowMs - lastBeadClickAtMs < 48) {
    return;
  }
  lastBeadClickAtMs = nowMs;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const t0 = ctx.currentTime;

    // 1. Crisp micro-contact impulse (filtered transient like two polished stones kissing)
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = getNoiseBuffer(ctx);
    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(2250 + (Math.random() - 0.5) * 240, t0);
    bandpass.Q.setValueAtTime(3.2, t0);

    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.0001, t0);
    clickGain.gain.linearRampToValueAtTime(0.11, t0 + 0.002);
    clickGain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.022);

    noiseSrc.connect(bandpass);
    bandpass.connect(clickGain);
    clickGain.connect(ctx.destination);
    noiseSrc.start(t0);
    noiseSrc.stop(t0 + 0.028);

    // 2. Warm bead body tap (short pitch drop simulating solid gemstone/wood density)
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    const baseFreq = 720 + (Math.random() - 0.5) * 45;
    bodyOsc.frequency.setValueAtTime(baseFreq * 1.45, t0);
    bodyOsc.frequency.exponentialRampToValueAtTime(baseFreq * 0.58, t0 + 0.032);

    bodyGain.gain.setValueAtTime(0.0001, t0);
    bodyGain.gain.linearRampToValueAtTime(0.085, t0 + 0.0025);
    bodyGain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.045);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    bodyOsc.start(t0);
    bodyOsc.stop(t0 + 0.052);

    // 3. Soft resonant undertone
    const warmOsc = ctx.createOscillator();
    const warmGain = ctx.createGain();
    warmOsc.type = 'sine';
    warmOsc.frequency.setValueAtTime(410, t0);
    warmOsc.frequency.exponentialRampToValueAtTime(310, t0 + 0.055);
    warmGain.gain.setValueAtTime(0.045, t0);
    warmGain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.06);

    warmOsc.connect(warmGain);
    warmGain.connect(ctx.destination);
    warmOsc.start(t0);
    warmOsc.stop(t0 + 0.065);

    // 4. Serene harmonic chime on cycle target completion
    if (isTargetHit) {
      const chimeStart = t0 + 0.045;
      const notes = [528, 792];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, chimeStart + idx * 0.065);
        gain.gain.setValueAtTime(0.0001, chimeStart + idx * 0.065);
        gain.gain.linearRampToValueAtTime(idx === 0 ? 0.065 : 0.048, chimeStart + idx * 0.065 + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.0008, chimeStart + idx * 0.065 + 0.34);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(chimeStart + idx * 0.065);
        osc.stop(chimeStart + idx * 0.065 + 0.36);
      });
    }
  } catch {
    // ignore Web Audio denial
  }
}
