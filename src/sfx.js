// 🔔 효과음 (기획 24-4·5-2): 파일 없이 WebAudio 로 만든 주변 소리 — 설정 '효과음' 볼륨을 따름
//   ambient('fire')  : 장작 타닥타닥 (불멍)
//   ambient('water') : 온천 물소리 (보글보글 + 졸졸)
//   ambient(null)    : 끔
// 효과음 파일(무료 라이브러리·생성)이 오면 같은 이름으로 파일 재생으로 바꾸면 됨
import { settings } from './settings.js';

let ctx = null, gain = null, cur = null, timer = 0;
const vol = () => Math.max(0, Math.min(1, (settings.sfx ?? 80) / 100));

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  gain = ctx.createGain();
  gain.connect(ctx.destination);
  return ctx;
}

// 짧은 잡음 터짐 하나 (장작 튀는 소리 · 물방울)
function burst(dur, freq, q, peak) {
  const n = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.value = peak;
  src.connect(f).connect(g).connect(gain);
  src.start();
}

// 바탕 소리 (불: 낮은 웅웅 / 물: 졸졸)
let bed = null;
function startBed(kind) {
  const n = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < n; i++) { last = last * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = last * 6; } // 갈색 잡음
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = kind === 'fire' ? 'lowpass' : 'bandpass';
  f.frequency.value = kind === 'fire' ? 380 : 900;
  const g = ctx.createGain();
  g.gain.value = kind === 'fire' ? 0.35 : 0.22;
  src.connect(f).connect(g).connect(gain);
  src.start();
  bed = src;
}

function tick() {
  if (!cur || !ctx) return;
  gain.gain.value = vol() * 0.6;
  if (cur === 'fire') {
    const k = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < k; i++) setTimeout(() => cur === 'fire' && burst(0.02 + Math.random() * 0.05, 1800 + Math.random() * 2600, 1.2, 0.5 + Math.random() * 0.8), Math.random() * 120);
    timer = setTimeout(tick, 90 + Math.random() * 420);
  } else {
    burst(0.05 + Math.random() * 0.06, 500 + Math.random() * 900, 6, 0.6);
    timer = setTimeout(tick, 160 + Math.random() * 500);
  }
}

export function ambient(kind) {
  if (kind === cur) return;
  clearTimeout(timer);
  try { bed?.stop(); } catch { /* 이미 멈춤 */ }
  bed = null;
  cur = kind || null;
  if (!cur || vol() <= 0 || !ensure()) return;
  if (ctx.state === 'suspended') ctx.resume();
  startBed(cur);
  tick();
}
