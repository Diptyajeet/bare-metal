import { firingFrequency } from '@bm/engine-sim';

/** A made-up engine note: three firings per turn and two softer overtones. Not a recording. Off until the visitor asks. */
export class EngineSound {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private osc: OscillatorNode[] = [];
  private filter: BiquadFilterNode | null = null;
  start() {
    if (this.ctx) return;
    const ctx = (this.ctx = new AudioContext());
    this.filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 400, Q: 0.6 });
    this.gain = new GainNode(ctx, { gain: 0 });
    this.filter.connect(this.gain).connect(ctx.destination);
    for (const [k, level] of [[0.5, 0.35], [1, 0.5], [1.5, 0.16]] as const) {
      const o = new OscillatorNode(ctx, { type: k === 1 ? 'sawtooth' : 'triangle', frequency: 60 * k });
      o.connect(new GainNode(ctx, { gain: level })).connect(this.filter);
      o.start();
      this.osc.push(o);
    }
  }
  set(rpm: number, throttle: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const f = firingFrequency(rpm);
    [0.5, 1, 1.5].forEach((k, i) => this.osc[i]?.frequency.setTargetAtTime(f * k, t, 0.12));
    this.filter!.frequency.setTargetAtTime(260 + f * 2 + throttle * 700, t, 0.1);
    this.gain!.gain.setTargetAtTime(0.05 + throttle * 0.05, t, 0.1);
  }
  stop() { void this.ctx?.close(); this.ctx = null; this.osc = []; }
}
