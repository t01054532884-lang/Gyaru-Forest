// 📸 스토어 미리보기 스크린샷 '보여주기 장면' (2팀 12/14) — test·admin 에서 ?shot=<이름> (켜기 조건: shotFlag.js)
//   ?shot=dm          갸루 폰 💬 DM: 미미와 갸루 말투 대화 + 오늘의 코디 사진 + 스티커
//   ?shot=story       👀 스토리 구경하기 [🎀 모임] 탭: 모임 친구들 스토리 목록
//   ?shot=story-view  모임 친구 스토리 한 장 크게 (1팀 보기 창)
//   ?shot=groups      갸루 폰 👭 친구·모임 [🎀 모임] 탭: 모임 목록 (모임 배지)
//   ?shot=group       모임 화면 한 장 (큰 모임 배지 + 멤버)
// 데이터는 shotData.js 가짜 데모 — 화면에만 (서버 전송·저장 없음). 튜토리얼·토스트·콕 가이드는 숨김
// 캡처 기준 402×874 (배율 3). 1팀 장면 이름(방·샵·에리카 테마)은 여기서 그냥 지나감
import { dollCanvas } from './avatarArt.js';
import { DEMO_LOOKS } from './shotData.js';
import { shotPhotos } from './dmApi.js';
import { SHOT_PHOTO } from './shotData.js';
import { openStoryBrowse } from './storyBrowse.js';

export const SHOTS_2 = ['dm', 'story', 'story-view', 'groups', 'group'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 15000) => {
  for (let t = 0; t < ms; t += 150) {
    if (fn()) return true;
    await wait(150);
  }
  return false;
};

const CSS = `
body.shot-mode #toasts, body.shot-mode #quest, body.shot-mode #kok-ring, body.shot-mode #kok-finger, body.shot-mode #kok-bubble,
body.shot-mode .tut-arrow, body.shot-mode .tut-bubble, body.shot-mode .tut-hint { display:none !important }
`;

// '오늘의 코디' 사진: 파스텔 배경 + 반짝이 + 갸루 코디 종이인형 (실제 사진·브랜드 없음)
async function drawOotd(game) {
  const W = 800, H = 1000;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#ffe1f0');
  g.addColorStop(0.55, '#ffc4e1');
  g.addColorStop(1, '#e8d2ff');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.globalAlpha = 0.55;
  c.fillStyle = '#fff';
  for (let i = 0; i < 26; i++) {
    const x = (i * 197) % W, y = (i * 331) % H, r = 6 + ((i * 7) % 14);
    c.beginPath();
    c.moveTo(x, y - r); c.lineTo(x + r * 0.3, y - r * 0.3); c.lineTo(x + r, y); c.lineTo(x + r * 0.3, y + r * 0.3);
    c.lineTo(x, y + r); c.lineTo(x - r * 0.3, y + r * 0.3); c.lineTo(x - r, y); c.lineTo(x - r * 0.3, y - r * 0.3);
    c.fill();
  }
  c.globalAlpha = 1;
  try {
    const doll = await dollCanvas(game.outfit?.() || DEMO_LOOKS.me); // 1팀 데모 저장 '갸루나나' 지금 차림 // 2팀 avatarArt 줄 서서 그리기 (얼굴 그림과 겹치지 않게)
    c.drawImage(doll, (W - 620) / 2, 70, 620, 930);
  } catch {}
  c.fillStyle = 'rgba(255,255,255,.85)';
  c.beginPath();
  c.roundRect(170, 36, 460, 76, 38);
  c.fill();
  c.font = 'bold 42px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#e0407f';
  c.fillText('오늘의 코디 ✨', W / 2, 75);
  return cv.toDataURL('image/jpeg', 0.88);
}

export async function runShot(game, name) {
  if (!SHOTS_2.includes(name)) return; // 1팀 장면
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
  document.body.classList.add('shot-mode');
  game.toast = () => {};
  game.tutPrompt = () => {};
  await until(() => game.mode === 'play' && !document.getElementById('splash')?.isConnected);
  await wait(600);
  game.ui?.closeDialog?.();
  if (game.mode !== 'play') return;
  if (name === 'dm') {
    shotPhotos.set(SHOT_PHOTO, await drawOotd(game));
    const ph = game.phone;
    ph.open();
    ph.unmountCur?.();
    ph.stack = [{ app: 'dm', arg: {} }];
    ph.go('dm', { thread: 't-mimi' });
    // 미미 '입력 중…' 한 줄 (화면만)
    await until(() => document.querySelector('.dm-typing'));
    await wait(800);
    const ty = document.querySelector('.dm-typing');
    if (ty) {
      ty.textContent = '미미가 입력 중…';
      ty.classList.add('on');
    }
    return;
  }
  if (name === 'groups' || name === 'group') {
    const ph = game.phone;
    ph.open();
    ph.unmountCur?.();
    ph.stack = [{ app: 'people', arg: { tab: 'groups' } }];
    ph.render();
    if (name === 'group') {
      await until(() => document.querySelector('.gp-tabs'));
      await wait(300);
      ph.go('people', { group: 'g-1' });
    }
    return;
  }
  await openStoryBrowse(game);
  await until(() => document.querySelector('#story-browse [data-t="group"]'));
  document.querySelector('#story-browse [data-t="group"]')?.click();
  if (name === 'story-view') {
    await wait(300);
    document.querySelector('#story-browse [data-u="m-hana"]')?.click();
  }
}
