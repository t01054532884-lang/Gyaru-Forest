// 🎵 맵별 배경음악 (기획 24-5-2) — 곡은 제작자 결정 ② 후 public/bgm/<id>.mp3 로 넣고 아래 표만 채우면 됨
// - 맵·시간(밤)·겨울 시즌·가게(override)에 따라 곡을 고르고, 바뀌면 1.2초 페이드로 넘어감
// - 볼륨: ⚙️ 설정 › 소리 › 🎵 배경음 (0이면 끔). 효과음은 따로 🔔 효과음 (src/sfx.js)
// - 브라우저 규칙: 첫 터치/클릭 전에는 소리를 못 냄 → 첫 입력 때 시작
// - 홈피 배경음악(home.js ▶)이 나오는 동안엔 맵 곡을 잠깐 멈춤 (pauseForHome)
import { settings } from './settings.js';
import { isWinter } from './winter.js';

// null = 곡 없음(조용). 지금 있는 곡은 bgm_03 'Y2K 갸루팝' 하나
export const MAP_BGM = {
  room: 'bgm_03', // 내 방 · 홈피 기본
  plaza: null, // 마을 낮 — 밝은 시티팝 (곡 준비 중)
  plazaNight: null, // 마을 밤 (곡 준비 중)
  plazaWinter: null, // 마을 밤·크리스마스 — 종소리 시티팝 (시즌 12/15~1/6)
  camp: null, // 힐링캠프 — 어쿠스틱 로파이 (곡 준비 중)
  shop: null, // 미나 샵·메이크업 — 갸루 EDM 루프 (곡 준비 중)
};
const NIGHT_FROM = 18 * 60; // 게임 시각 18시부터 밤 곡

export function pickBgm(mapId, gameMin = 12 * 60, override = null) {
  if (override && MAP_BGM[override] !== undefined) return MAP_BGM[override];
  if (mapId === 'plaza') {
    const night = gameMin >= NIGHT_FROM || gameMin < 6 * 60;
    if (night && isWinter() && MAP_BGM.plazaWinter) return MAP_BGM.plazaWinter;
    if (night && MAP_BGM.plazaNight) return MAP_BGM.plazaNight;
    return MAP_BGM.plaza;
  }
  return MAP_BGM[mapId] ?? null;
}

const vol = () => Math.max(0, Math.min(1, (settings.bgm ?? 70) / 100)) * 0.55;
let audio = null, curId = null, want = null, unlocked = false, homePause = false, fade = null;

function fadeTo(a, target, ms, done) {
  const from = a.volume, t0 = performance.now();
  const step = () => {
    const k = Math.min(1, (performance.now() - t0) / ms);
    a.volume = from + (target - from) * k;
    if (k < 1) fade = requestAnimationFrame(step);
    else done?.();
  };
  cancelAnimationFrame(fade);
  step();
}

function apply() {
  const id = homePause || vol() <= 0 ? null : want;
  if (id === curId) {
    if (audio) audio.volume = vol();
    return;
  }
  const old = audio;
  if (old) fadeTo(old, 0, 1200, () => old.pause());
  curId = id;
  audio = null;
  if (!id || !unlocked) return;
  const a = new Audio(`/bgm/${id}.mp3`);
  a.loop = true;
  a.volume = 0;
  audio = a;
  a.play().then(() => fadeTo(a, vol(), 1200)).catch(() => {
    if (audio === a) { audio = null; curId = null; } // 파일 없음·차단 → 조용히
  });
}

// 매 프레임 불러도 됨 (곡이 바뀔 때만 일함)
export function updateBgm(mapId, gameMin, override = null) {
  const id = pickBgm(mapId, gameMin, override);
  if (id === want) return;
  want = id;
  apply();
}
export function pauseForHome(on) {
  homePause = !!on;
  apply();
}
export const bgmVolume = vol;

if (typeof window !== 'undefined') {
  const unlock = () => {
    if (unlocked) return;
    unlocked = true;
    curId = null; // 다시 시작하게
    apply();
  };
  addEventListener('pointerdown', unlock, { once: true, capture: true });
  addEventListener('keydown', unlock, { once: true, capture: true });
  addEventListener('garu-volume', () => apply()); // 설정에서 볼륨 바꾸면 바로
}
