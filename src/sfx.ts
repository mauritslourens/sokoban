let ctx: AudioContext | null = null;
let muted = false;

function audio(): AudioContext | null {
  if (!ctx) {
    try {
      ctx = new AudioContext();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, duration: number, opts: { type?: OscillatorType; volume?: number; delay?: number; slideTo?: number } = {}) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const { type = "square", volume = 0.06, delay = 0, slideTo } = opts;
  const start = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(ac.destination);
  osc.start(start);
  osc.stop(start + duration);
}

export const sfx = {
  unlock() {
    audio();
  },
  push() {
    tone(140, 0.09, { type: "triangle", volume: 0.12, slideTo: 80 });
  },
  goal() {
    tone(660, 0.1, { type: "sine", volume: 0.12 });
    tone(990, 0.16, { type: "sine", volume: 0.12, delay: 0.08 });
  },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, { type: "triangle", volume: 0.12, delay: i * 0.11 }));
  },
  lose() {
    tone(330, 0.5, { type: "sawtooth", volume: 0.08, slideTo: 90 });
  },
  toggleMute() {
    muted = !muted;
    return muted;
  },
  isMuted: () => muted,
};
