// 하단 바 4칸의 🏘️ 빌리지 · ➕ 스토리 시트 (관리자팀 확정 12/6, 개발 2팀)
// 🏘️ 빌리지: 🚶 마을 가기 · 💞 이웃 둘러보기 · 📰 새 소식 · 🏆 이달의 룸 (기획 24-5-1, 1팀 feedUI.js — 서버 SQL 적용 전엔 '준비 중' 안내)
// ➕ 스토리: 😊 기분 · ✍️ 글 · 👀 구경하기(storyBrowse.js) · 📷 사진(photoUpload 스위치) → 1팀 스토리 창(game.openStory) · 📸 방 사진 찍기
import { esc } from './phoneKit.js';
import { on } from './features.js';
import { openStoryBrowse } from './storyBrowse.js'; // 👀 스토리 구경하기 (제작자 12/14)

// icon · it.img: 그림 아이콘 이름 (public/icons/<이름>.webp) — 있으면 이모지 대신 그림 (제작자 12/18)
const art = (n) => `<img class="bs-art" src="/icons/${n}.webp" alt="" draggable="false">`;
function openSheet(game, { title, items, note = '', icon = '' }) {
  document.querySelector('.bar-sheet-bg')?.remove();
  const el = document.createElement('div');
  el.className = 'bar-sheet-bg';
  el.innerHTML = `<div class="bar-sheet" role="dialog" aria-label="${esc(title)}"><div class="bar-sheet-title">${icon ? art(icon) : ''}${esc(title)}</div>
    <div class="bar-sheet-grid">${items.map((it, i) => `<button data-i="${i}"${it.tut ? ` data-tut="${it.tut}"` : ''} class="${it.soon ? 'soon' : ''}"><span class="ic">${it.img ? art(it.img) : it.ic}</span><b>${esc(it.label)}</b><small>${esc(it.sub || '')}</small></button>`).join('')}</div>
    ${note ? `<p class="bar-sheet-note">${esc(note)}</p>` : ''}<button class="bar-sheet-x">닫기</button></div>`;
  const close = () => {
    el.remove();
    removeEventListener('keydown', onKey, true);
  };
  const onKey = (e) => {
    if (e.code === 'Escape') {
      e.stopImmediatePropagation();
      close();
    }
  };
  addEventListener('keydown', onKey, true);
  el.onclick = (e) => {
    if (e.target === el || e.target.closest('.bar-sheet-x')) return close();
    const i = e.target.closest('[data-i]')?.dataset.i;
    if (i == null) return;
    const it = items[+i];
    if (it.soon) return game.toast(`🎀 ${it.label}은(는) 준비 중이에요`);
    close();
    it.fn();
  };
  document.body.appendChild(el);
  return close;
}

export function openVillageSheet(game) {
  const inVillage = game.mapId !== 'room';
  openSheet(game, {
    title: '빌리지',
    icon: 'ui-village',
    items: [
      { tut: 'village.go', img: 'ui-walk', ic: '🚶', label: '마을 가기', sub: inVillage ? '지금 마을에 있어요' : '갸루 빌리지 거리로', fn: () => (inVillage ? game.toast('지금 마을에 있어요') : game.goVillage()) },
      { tut: 'village.visit', img: 'ui-neighbors', ic: '💞', label: '이웃 둘러보기', sub: '이웃 방 구경 가기', fn: () => (game.needNick ? game.nickUI.open() : game.openVisit()) },
      { tut: 'village.feed', img: 'ui-news', ic: '📰', label: '새 소식', sub: '운영 소식·친구 소식', fn: () => game.feed.openFeed() },
      { tut: 'village.month', img: 'ui-monthroom', ic: '🏆', label: '이달의 룸', sub: '이번 달 인기 방', fn: () => game.feed.openMonthRoom() },
    ],
  });
}

export function openStorySheet(game) {
  const myRoom = game.mapId === 'room' && !game.roomOwner;
  // 1팀 스토리 창(home.js compose)으로: game.openStory(kind) — 'mood' | 'text' | 'photo'
  const story = (kind) => (game.openStory ? game.openStory(kind) : game.toast('🎀 스토리는 준비 중이에요'));
  openSheet(game, {
    title: '➕ 스토리',
    items: [
      { tut: 'story.mood', ic: '😊', label: '기분 올리기', sub: '오늘의 기분 한 줄', fn: () => story('mood') },
      { tut: 'story.text', ic: '✍️', label: '글 올리기', sub: '오늘 이야기 100자', fn: () => story('text') },
      { tut: 'story.view', ic: '👀', label: '스토리 구경하기', sub: '친구·모임 스토리 보기', fn: () => openStoryBrowse(game) },
      ...(on('photoUpload') ? [{ tut: 'story.photo', ic: '📷', label: '사진 올리기', sub: '위치 정보는 빼고 올려요', fn: () => story('photo') }] : []),
      {
        tut: 'story.roomshot',
        ic: '📸',
        label: '방 사진 찍기',
        sub: myRoom ? '지금 내 방을 찍어요' : '내 방으로 가서 찍어요',
        fn: () => {
          if (game.mapId === 'room') return game.openPhoto?.();
          game.goRoom();
          game.toast('📸 내 방에 오면 툴바의 [📸 사진]으로 찍어요');
        },
      },
    ],
    note: '스토리는 24시간 동안 친구·모임에게 보여요. 찍은 방 사진은 📱 폰 → 🖼️ 사진첩에도 모여요.',
  });
}
