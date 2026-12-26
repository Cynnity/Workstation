export const FOCUS_SOUNDS = [
  { id: "off", label: "No sound" },
  { id: "rain", label: "Rain" },
  { id: "waves", label: "Waves" },
  { id: "brown", label: "Deep noise" },
] as const;
export type FocusSoundId = (typeof FOCUS_SOUNDS)[number]["id"];

const LOOP_SECONDS = 10;
const FADE_SECONDS = 0.8;

let ctx: AudioContext | null = null;

/** Brown noise: soft and deep, and the base for every sound here. */
function brownNoise(audio: AudioContext): AudioBuffer {
  const length = audio.sampleRate * LOOP_SECONDS;
  const overlap = audio.sampleRate / 2;
  const raw = new Float32Array(length + overlap);
  let last = 0;
  for (let i = 0; i < raw.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    raw[i] = last * 3.5;
  }
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const out = buffer.getChannelData(0);
  out.set(raw.subarray(0, length));
  // The end is blended into the start, or every loop would click
  for (let i = 0; i < overlap; i++) {
    const mix = i / overlap;
    out[i] = raw[i] * Math.sqrt(mix) + raw[length + i] * Math.sqrt(1 - mix);
  }
  return buffer;
}

function whiteNoise(audio: AudioContext): AudioBuffer {
  const buffer = audio.createBuffer(1, audio.sampleRate * LOOP_SECONDS, audio.sampleRate);
  const out = buffer.getChannelData(0);
  for (let i = 0; i < out.length; i++) out[i] = Math.random() * 2 - 1;
  return buffer;
}

function filter(audio: AudioContext, type: BiquadFilterType, frequency: number) {
  const node = audio.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  return node;
}

/**
 * Plays a sound made on the spot, so it works offline. Returns a function that
 * fades it out. Must first run from a click, or browsers keep it silent.
 */
export function playFocusSound(id: FocusSoundId): () => void {
  if (id === "off" || typeof AudioContext === "undefined") return () => {};
  ctx ??= new AudioContext();
  const audio = ctx;
  void audio.resume();

  const volume = audio.createGain();
  volume.gain.setValueAtTime(0, audio.currentTime);
  volume.gain.linearRampToValueAtTime(1, audio.currentTime + FADE_SECONDS);
  volume.connect(audio.destination);

  const running: AudioScheduledSourceNode[] = [];
  const layer = (buffer: AudioBuffer, gain: number, ...filters: BiquadFilterNode[]) => {
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const level = audio.createGain();
    level.gain.value = gain;
    const chain: AudioNode[] = [source, ...filters, level, volume];
    chain.reduce((from, to) => from.connect(to));
    source.start();
    running.push(source);
    return level;
  };

  if (id === "rain") {
    layer(whiteNoise(audio), 0.05, filter(audio, "highpass", 1200), filter(audio, "lowpass", 7500));
    layer(brownNoise(audio), 0.18, filter(audio, "lowpass", 500));
  } else if (id === "waves") {
    const surf = layer(brownNoise(audio), 0.3, filter(audio, "lowpass", 900));
    const swell = audio.createOscillator();
    swell.frequency.value = 0.09;
    const depth = audio.createGain();
    depth.gain.value = 0.22;
    swell.connect(depth).connect(surf.gain);
    swell.start();
    running.push(swell);
  } else {
    layer(brownNoise(audio), 0.4, filter(audio, "lowpass", 400));
  }

  return () => {
    const end = audio.currentTime + FADE_SECONDS;
    volume.gain.cancelScheduledValues(audio.currentTime);
    volume.gain.setValueAtTime(volume.gain.value, audio.currentTime);
    volume.gain.linearRampToValueAtTime(0, end);
    for (const node of running) node.stop(end);
  };
}
