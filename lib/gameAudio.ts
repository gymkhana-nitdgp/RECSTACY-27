export type Gait = "walking" | "sprint";
export type Levels = { master: number; ambience: number; effects: number; muted: boolean };
export type Playback = "ready" | "active" | "paused" | "inspecting";

type Sample = { buffer: AudioBuffer; offset: number; level: number };

// Pick distinct impacts, ignoring the quiet lead-in and the tail of each step.
function impacts(buffer: AudioBuffer, gait: Gait): Sample[] {
  const data = buffer.getChannelData(0);
  const n = Math.round(buffer.sampleRate * 0.015);
  const blocks = [];
  for (let i = 0; i < data.length; i += n) {
    let sum = 0;
    for (let j = i; j < Math.min(data.length, i + n); j++) sum += data[j] * data[j];
    blocks.push({ at: i / buffer.sampleRate, rms: Math.sqrt(sum / n) });
  }
  blocks.sort((a, b) => b.rms - a.rms);
  const result: Sample[] = [];
  const separation = gait === "walking" ? 0.29 : 0.2;
  for (const { at, rms } of blocks) {
    if (result.length === 6 || rms < Math.max(0.0001, blocks[0].rms * 0.42)) break;
    const offset = Math.max(0, at - 0.045);
    if (
      buffer.duration - offset < 0.11 ||
      result.some((sample) => Math.abs(offset - sample.offset) < separation)
    )
      continue;
    result.push({ buffer, offset, level: Math.min(5, (gait === "walking" ? 0.115 : 0.14) / rms) });
  }
  return result;
}

function ramp(param: AudioParam, value: number, time: number, seconds: number) {
  // Anchor a new ramp at the current gain, including during rapid slider changes.
  const current = param.value;
  param.cancelScheduledValues(time);
  param.setValueAtTime(current, time);
  param.linearRampToValueAtTime(value, time + seconds);
}

export class GameAudio {
  private ctx = new AudioContext();
  private master = this.ctx.createGain();
  private ambience = this.ctx.createGain();
  private effects = this.ctx.createGain();
  private track = new Audio("/sounds/ambience.mp3");
  private samples: Record<Gait, Sample[]> = { walking: [], sprint: [] };
  private index = { walking: 0, sprint: 0 };
  private voice?: { sound: AudioBufferSourceNode; envelope: GainNode };
  private abort = new AbortController();
  private playback: Playback = "ready";
  private enabled = false;
  private side = 1;
  private lastStep = -Infinity;

  constructor() {
    this.master.gain.value = this.ambience.gain.value = this.effects.gain.value = 0;
    this.master.connect(this.ctx.destination);
    this.ambience.connect(this.master);
    this.effects.connect(this.master);
    this.track.loop = true;
    this.ctx.createMediaElementSource(this.track).connect(this.ambience);
    void this.load("walking");
    void this.load("sprint");
  }

  private async load(gait: Gait) {
    try {
      const response = await fetch("/sounds/" + gait + ".mp3", { signal: this.abort.signal });
      if (!response.ok) throw new Error(response.statusText);
      const buffer = await this.ctx.decodeAudioData(await response.arrayBuffer());
      if (!this.abort.signal.aborted) this.samples[gait] = impacts(buffer, gait);
    } catch (error) {
      if (!this.abort.signal.aborted) console.warn("Footstep unavailable", gait, error);
    }
  }

  unlock() {
    if (this.ctx.state !== "running") void this.ctx.resume().catch(() => {});
    if (this.track.paused) void this.track.play().catch(() => {});
  }

  mix(levels: Levels, mode: Playback, visible: boolean) {
    const now = this.ctx.currentTime;
    const volume = visible && !levels.muted ? levels.master : 0;
    const bed = { ready: 0, active: 1, paused: 0.25, inspecting: 0.55 }[mode];
    this.enabled = mode === "active" && volume * levels.effects > 0;
    if (!this.enabled) this.stopStep();
    ramp(this.master.gain, volume, now, 0.055);
    ramp(this.effects.gain, levels.effects, now, 0.035);
    ramp(
      this.ambience.gain,
      levels.ambience * bed,
      now,
      this.playback === mode ? 0.09 : mode === "active" ? 1.1 : 0.55,
    );
    this.playback = mode;
  }

  private stopStep() {
    if (!this.voice) return;
    const now = this.ctx.currentTime;
    ramp(this.voice.envelope.gain, 0, now, 0.012);
    this.voice.sound.stop(now + 0.013);
    this.voice = undefined;
  }

  step(gait: Gait | null) {
    if (!gait) {
      this.stopStep();
      return;
    }
    const now = this.ctx.currentTime;
    if (!this.enabled || this.ctx.state !== "running" || now - this.lastStep < 0.105) return;
    const bank = this.samples[gait].length ? this.samples[gait] : this.samples.walking;
    if (!bank.length) return;
    const sample = bank[this.index[gait]++ % bank.length];
    this.stopStep();
    this.lastStep = now;
    this.side *= -1;
    const sound = this.ctx.createBufferSource(),
      envelope = this.ctx.createGain();
    sound.buffer = sample.buffer;
    sound.playbackRate.value = 1 + this.side * 0.022;
    const length = Math.min(
      gait === "walking" ? 0.285 : 0.19,
      (sample.buffer.duration - sample.offset) / sound.playbackRate.value,
    );
    const level = sample.level * (1 + this.side * 0.035);
    envelope.gain
      .setValueAtTime(0, now)
      .linearRampToValueAtTime(level, now + 0.007)
      .setValueAtTime(level, now + 0.08)
      .exponentialRampToValueAtTime(0.0001, now + length);
    sound.connect(envelope).connect(this.effects);
    sound.onended = () => {
      if (this.voice?.sound === sound) this.voice = undefined;
      sound.disconnect();
      envelope.disconnect();
    };
    this.voice = { sound, envelope };
    sound.start(now, sample.offset);
    sound.stop(now + length);
  }

  dispose() {
    this.abort.abort();
    this.track.pause();
    this.track.removeAttribute("src");
    this.track.load();
    this.stopStep();
    void this.ctx.close();
  }
}
