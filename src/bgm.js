// 🎵 맵별 배경음악 (기획 24-5-2 · 제작자 확정 12/13) — 곡 파일 public/bgm/<id>.mp3
// - 맵·시간(밤)·겨울 시즌·가게(override)에 따라 곡을 고르고, 바뀌면 1.2초 페이드로 넘어감
// - 끊김 없는 반복: Web Audio 로 곡을 미리 풀어 두고, 끝나기 2.5초 전에 처음부터 하나 더 틀어 서로 겹쳐 넘김 (곡 끝 무음도 잘라 냄)
// - 내 방 = 그 방 주인 홈피 곡 (setRoomSong, home.js) — 다른 홈피 곡 끄기를 켠 손님은 기본 곡
// - 볼륨: ⚙️ 설정 › 소리 › 🎵 배경음 (0이면 끔). 효과음은 따로 🔔 효과음 (src/sfx.js)
// - 브라우저 규칙: 첫 터치/클릭 전에는 소리를 못 냄 → 첫 입력 때 시작
import { settings } from './settings.js';
import { isWinter } from './winter.js';

// null = 곡 없음(조용). 곡 후보 bgm-cand c0~c13 중 제작자 확정 (12/13)
export const MAP_BGM = {
  room: 'bgm_03', // 내 방 · 홈피 기본 (c0 'Y2K 갸루팝')
  plaza: 'map_plaza_day', // 마을 낮 — c1 통통 튀는 시티팝 (제작자 '무조건')
  plazaNight: 'map_plaza_night', // 마을 밤 — c3 네온 거리 + 썰매 방울
  plazaWinter: null, // 마을 밤·크리스마스 따로 곡 없음 → 밤 곡(c3 에 방울 소리가 있어 겨울에도 그대로)
  camp: 'map_camp', // 힐링캠프 — c6 우쿨렐레·칼림바
  shop: 'map_shop', // 가게 안(옷·소품·네일·메이크업 창) — c7 귀여운 J-pop EDM
};
const NIGHT_FROM = 18 * 60; // 게임 시각 18시부터 밤 곡
const FADE = 1.2; // 곡 바뀔 때 (초)
const XF = 2.5; // 반복 이음매 겹침 (초)

let roomSong = null;
// 방에서 나올 곡 (그 방 홈피의 곡 id, null = 기본 bgm_03)
export function setRoomSong(id) {
  roomSong = id || null;
  want = null; // 다음 updateBgm 때 다시 고름
}

export function pickBgm(mapId, gameMin = 12 * 60, override = null) {
  if (override && MAP_BGM[override] !== undefined) return MAP_BGM[override];
  if (mapId === 'room') return roomSong || MAP_BGM.room;
  if (mapId === 'plaza') {
    const night = gameMin >= NIGHT_FROM || gameMin < 6 * 60;
    if (night && isWinter() && MAP_BGM.plazaWinter) return MAP_BGM.plazaWinter;
    if (night && MAP_BGM.plazaNight) return MAP_BGM.plazaNight;
    return MAP_BGM.plaza;
  }
  return MAP_BGM[mapId] ?? null;
}

const vol = () => Math.max(0, Math.min(1, (settings.bgm ?? 70) / 100)) * 0.55;

// ── Web Audio ──
let ac = null, master = null;
const buffers = new Map(); // id → Promise<{buf, a, b}> (a·b = 소리 시작·끝 초)
function ctx() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = vol();
    master.connect(ac.destination);
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  return ac;
}
// 곡 받아서 풀기 + 앞뒤 무음 자리 찾기
export function loadSong(id) {
  if (!buffers.has(id)) {
    const p = fetch(`/bgm/${id}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
      .then((ab) => new Promise((ok, no) => ctx().decodeAudioData(ab, ok, no)))
      .then((buf) => {
        const d = buf.getChannelData(0), sr = buf.sampleRate, TH = 0.004;
        let i = 0, j = d.length - 1;
        while (i < j && Math.abs(d[i]) < TH) i++;
        while (j > i && Math.abs(d[j]) < TH) j--;
        return { buf, a: i / sr, b: (j + 1) / sr };
      });
    p.catch(() => buffers.delete(id)); // 실패하면 다음에 다시
    buffers.set(id, p);
  }
  return buffers.get(id);
}

// 한 곡 반복 재생기: 끝나기 XF 초 전에 다음 바퀴를 겹쳐 틀어 이음매를 덮음
class Loop {
  constructor(song, out) {
    this.song = song;
    this.gain = ac.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(out);
    this.srcs = [];
    this.timer = 0;
    this.stopped = false;
    this.lap(ac.currentTime + 0.05, true);
  }
  lap(t0, first) {
    if (this.stopped) return;
    this.laps = (this.laps || 0) + 1;
    const { buf, a, b } = this.song;
    const len = b - a;
    const xf = Math.min(XF, len / 4);
    const s = ac.createBufferSource();
    const g = ac.createGain();
    s.buffer = buf;
    s.connect(g).connect(this.gain);
    // 바퀴마다: 앞 xf 초 서서히 커지고 (첫 바퀴는 바로), 끝 xf 초 서서히 작아짐 → 겹친 자리에서 소리 크기 일정
    g.gain.setValueAtTime(first ? 1 : 0, t0);
    if (!first) g.gain.linearRampToValueAtTime(1, t0 + xf);
    g.gain.setValueAtTime(1, t0 + len - xf);
    g.gain.linearRampToValueAtTime(0, t0 + len);
    s.start(t0, a, len);
    s.onended = () => (this.srcs = this.srcs.filter((x) => x !== s));
    this.srcs.push(s);
    const next = t0 + len - xf;
    // 다음 바퀴는 이 바퀴가 시작할 때 미리 걸어 둠 (Web Audio 가 정확한 시각에 틂 — 탭이 뒤로 가 타이머가 늦어도 안 끊김)
    this.timer = setTimeout(() => this.lap(next), Math.max(0, (t0 - ac.currentTime) * 1000) + 500);
  }
  fade(to, sec) {
    const p = this.gain.gain;
    p.cancelScheduledValues(ac.currentTime);
    p.setValueAtTime(p.value, ac.currentTime);
    p.linearRampToValueAtTime(to, ac.currentTime + sec);
  }
  stop(sec = FADE) {
    this.stopped = true;
    clearTimeout(this.timer);
    this.fade(0, sec);
    setTimeout(() => {
      for (const s of this.srcs) try { s.stop(); } catch { /* 이미 끝남 */ }
      this.gain.disconnect();
    }, sec * 1000 + 100);
  }
}

let loop = null, curId = null, want = null, unlocked = false, homePause = false, previewing = null;

async function apply() {
  if (master) master.gain.setTargetAtTime(vol(), ac.currentTime, 0.05);
  const id = homePause || previewing || vol() <= 0 || !unlocked ? null : want;
  if (id === curId) return;
  curId = id;
  if (loop) loop.stop();
  loop = null;
  if (!id || !ctx()) return;
  let song;
  try {
    song = await loadSong(id);
  } catch {
    if (curId === id) curId = null; // 파일 없음 → 조용히
    return;
  }
  if (curId !== id || loop) return; // 받는 사이 다른 곡으로
  loop = new Loop(song, master);
  loop.fade(1, FADE);
}

// 매 프레임 불러도 됨 (곡이 바뀔 때만 일함)
export function updateBgm(mapId, gameMin, override = null) {
  const id = pickBgm(mapId, gameMin, override);
  if (id === want) return;
  want = id;
  apply();
}
// 홈피 카드 ⏸: 이 방 곡 잠깐 끄기 / 다시
export function pauseForHome(on) {
  homePause = !!on;
  apply();
}
export const bgmPaused = () => homePause;
export const bgmVolume = vol;

// 🎧 미리 듣기 (곡 상점): 맵 곡을 잠깐 내리고 from 초부터 sec 초 → 끝나면 원래 곡. 다시 부르면 멈춤
let pv = null;
export async function previewSong(id, { from = 12, sec = 18, onEnd } = {}) {
  stopPreview();
  unlocked = true; // 미리 듣기 버튼 = 사용자 입력
  if (!ctx()) return false;
  previewing = id;
  apply();
  let song;
  try {
    song = await loadSong(id);
  } catch {
    previewing = null;
    apply();
    return false;
  }
  if (previewing !== id) return false;
  const { buf, a, b } = song;
  const t0 = ac.currentTime + 0.05, st = Math.min(a + from, Math.max(a, b - sec));
  const s = ac.createBufferSource(), g = ac.createGain();
  s.buffer = buf;
  s.connect(g).connect(master);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(1, t0 + 0.6);
  g.gain.setValueAtTime(1, t0 + sec - 1.5);
  g.gain.linearRampToValueAtTime(0, t0 + sec);
  s.start(t0, st, sec);
  pv = { id, s, onEnd };
  s.onended = () => {
    if (pv?.s !== s) return;
    pv = null;
    previewing = null;
    apply();
    onEnd?.();
  };
  return true;
}
export function stopPreview() {
  if (!pv) return;
  const { s, onEnd } = pv;
  pv = null;
  previewing = null;
  try { s.stop(); } catch { /* 이미 끝남 */ }
  apply();
  onEnd?.();
}
export const previewingId = () => pv?.id || null;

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
  // 탭을 숨기면 소리도 쉼 (폰 백그라운드)
  document.addEventListener('visibilitychange', () => {
    if (!ac) return;
    if (document.hidden) ac.suspend().catch(() => {});
    else ac.resume().catch(() => {});
  });
}
// 🧪 개발 서버에서만: 지금 곡 상태 보기
if (import.meta.env.DEV && typeof window !== 'undefined') window.__bgm = () => ({ curId, want, unlocked, homePause, previewing, ac: ac?.state, loaded: [...buffers.keys()], loop: !!loop, laps: loop?.laps || 0, t: ac?.currentTime });
