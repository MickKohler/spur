// Record, play, waveform. The example sounds are made from filtered noise.
import { audioCache, loadAudio } from './storage.js';
import { toast } from './dom.js';
import { t } from './i18n.js';

const MAX_SECONDS = 60;
const MAX_BYTES = 190000; // A database entry holds 256 KiB, and Base64 needs a third more.
const PEAKS = 44;

let context;
const audio = () => {
  context ??= new (globalThis.AudioContext || globalThis.webkitAudioContext)();
  // Stays pending until somebody has tapped the page, and fails if they leave before.
  context.resume().catch(() => {});
  return context;
};
export const clock = (s) => Math.floor(s / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0');

export const toBase64 = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
};
const fromBase64 = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt()).buffer;

const synth = (kind, seconds) => {
  const rate = audio().sampleRate;
  const buffer = audio().createBuffer(1, rate * seconds, rate);
  const out = buffer.getChannelData(0);
  let low = 0;
  let mid = 0;
  for (let i = 0; i < out.length; i++) {
    const s = i / rate;
    const noise = Math.random() * 2 - 1;
    low += (noise - low) * 0.04;
    mid += (noise - mid) * 0.35;
    const fade = Math.min(1, s * 2, (seconds - s) * 1.5);
    if (kind === 'waves') {
      const swell = Math.pow(0.5 + 0.5 * Math.sin(s * 1.05 - 1.4), 3);
      out[i] = fade * (low * 2.6 * (0.25 + swell) + mid * 0.32 * swell);
    } else if (kind === 'rain') {
      out[i] = fade * (mid * 0.2 + low * 0.35 + (Math.random() < 0.0009 ? noise * 0.55 : 0));
    } else {
      const beat = s % 1.15;
      const hit = (x) => (beat > x && beat < x + 0.09 ? Math.exp(-(beat - x) * 45) : 0);
      out[i] = fade * (low * 1.5 + (hit(0) + hit(0.16) * 0.8) * (low * 7 + Math.sin(s * 520) * 0.22));
    }
  }
  return buffer;
};

let playing = null;
export const hush = () => {
  if (!playing) return;
  const p = playing;
  playing = null;
  cancelAnimationFrame(p.frame);
  p.button.querySelector('.on').style.clipPath = '';
  try {
    p.node.stop();
  } catch {}
};
/** Plays the recording of a moment; `button` is its waveform. */
export const playVoice = async (m, button) => {
  const again = playing?.button === button;
  hush();
  if (again) return;
  let buffer;
  try {
    buffer = m.voice.gen ? synth(m.voice.gen, m.voice.dur) : await audio().decodeAudioData(fromBase64(await loadAudio(m)));
  } catch {
    return toast(t('playBad'));
  }
  if (!button.isConnected) return;
  const node = audio().createBufferSource();
  node.buffer = buffer;
  node.connect(audio().destination);
  node.start();
  const start = audio().currentTime;
  const me = (playing = { button, node, frame: 0 });
  const bar = button.querySelector('.on');
  const step = () => {
    if (playing !== me) return;
    const f = (audio().currentTime - start) / buffer.duration;
    bar.style.clipPath = `inset(0 ${Math.max(0, 100 - f * 100)}% 0 0)`;
    if (f >= 1) return hush();
    me.frame = requestAnimationFrame(step);
  };
  step();
};

/** The waveform as one continuous shape, which is also the play button. */
export const waveform = ({ peaks, dur }) => {
  const n = peaks.length - 1;
  const x = (i) => ((i / n) * 100).toFixed(2);
  let top = 'M0 50';
  let bottom = '';
  peaks.forEach((p, i) => {
    const q = i ? x(i - 0.5) : 0;
    top += `C${q} ${(50 - (peaks[i - 1] || 0) * 47).toFixed(1)} ${q} ${(50 - p * 47).toFixed(1)} ${x(i)} ${(50 - p * 47).toFixed(1)}`;
  });
  for (let i = n; i >= 0; i--) {
    const y = (50 + peaks[i] * 47).toFixed(1);
    bottom += i === n ? `L${x(i)} ${y}` : `C${x(i + 0.5)} ${(50 + peaks[i + 1] * 47).toFixed(1)} ${x(i + 0.5)} ${y} ${x(i)} ${y}`;
  }
  const svg = (cls) =>
    `<svg class="${cls}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${top}${bottom}Z"/></svg>`;
  return `<button type="button" class="wave" aria-label="${t('listenLabel', clock(dur))}">${svg('')}${svg('on')}</button>`;
};

const condense = (levels) => {
  const top = Math.max(0.01, ...levels);
  return Array.from({ length: PEAKS }, (_, i) => {
    const part = levels.slice(Math.floor((i * levels.length) / PEAKS), Math.floor(((i + 1) * levels.length) / PEAKS) + 1);
    return +Math.max(0.05, Math.max(0, ...part) / top).toFixed(2);
  });
};
const keep = (bytes, dur, levels) => {
  if (bytes.length > MAX_BYTES) throw Error('size');
  const id = 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  audioCache.set(id, toBase64(bytes));
  return { id, dur: Math.max(1, Math.round(dur)), peaks: condense(levels) };
};

/** Takes over a voice note from a chat export. */
export const voiceFromFile = async (bytes) => {
  const buffer = await audio().decodeAudioData(bytes.slice().buffer);
  const data = buffer.getChannelData(0);
  const size = Math.max(1, Math.floor(data.length / PEAKS));
  const levels = Array.from({ length: PEAKS }, (_, i) => {
    let m = 0;
    for (let j = i * size; j < (i + 1) * size; j += 16) m = Math.max(m, Math.abs(data[j] || 0));
    return m;
  });
  return keep(bytes, buffer.duration, levels);
};

/** Starts a recording. onLevel(levels, seconds) runs along; the outcome arrives as a promise in `result`. */
export const startRecording = async (onLevel) => {
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    toast(t('micOff'), { ms: 6000 });
    return null;
  }
  hush();
  const analyser = audio().createAnalyser();
  analyser.fftSize = 1024;
  audio().createMediaStreamSource(stream).connect(analyser);
  const wave = new Float32Array(1024);
  const levels = [];
  const chunks = [];
  const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 20000 });
  const start = performance.now();
  const seconds = () => (performance.now() - start) / 1000;
  const stop = () => recorder.state === 'recording' && recorder.stop();
  const meter = setInterval(() => {
    analyser.getFloatTimeDomainData(wave);
    levels.push(Math.min(1, wave.reduce((m, x) => Math.max(m, Math.abs(x)), 0) * 1.7));
    onLevel(levels, seconds());
    if (seconds() >= MAX_SECONDS) stop();
  }, 90);
  recorder.ondataavailable = (e) => chunks.push(e.data);
  const result = new Promise((resolve) => {
    recorder.onstop = async () => {
      clearInterval(meter);
      stream.getTracks().forEach((track) => track.stop());
      try {
        resolve(keep(new Uint8Array(await new Blob(chunks).arrayBuffer()), seconds(), levels));
      } catch {
        toast(t('recTooLong'));
        resolve(null);
      }
    };
  });
  recorder.start();
  return { stop, result };
};
