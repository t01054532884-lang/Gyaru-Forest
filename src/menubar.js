// 하단 메뉴 바 (리본룸, 참고 이미지 01): 내 방 · 방 구경 · 옷장 · 소품함 · 다이어리 · 친구
// 없는 기능은 '준비 중'. 내 방 안에서는 첫 칸이 [🏘️ 마을]로 바뀌고, 위쪽에 [🎀 꾸미기] 버튼
// 📱 기능 스위치 phone 이 켜지면 (기획 11·19번, 관리자팀 확정) 5칸: 🏠 내 홈피 · 🌷 가든 · 🏘️ 빌리지 · ➕ 스토리 · 📱 폰 (개발 2팀)
//   🌷 가든(12/6 제작자: '내 홈피 옆에'): 내 방 정원(gardenUI) — 남의 방·마을이면 내 방으로 간 뒤 엶
//   마을·이웃 둘러보기 → 🏘️ 빌리지 시트 · 옷장·소품함 → 내 방 툴바(visit.js RoomBar) · 다이어리 → 📱 📔 하루로그 · 친구 → 📱 👭 친구·모임
//   단축키: H 내 홈피 · G 가든 · V 빌리지 · P 폰 · J 하루로그 · C·B 옷장(가방) · F 친구 창 그대로
import { on } from './features.js';
import { gi } from './icons.js'; // 🖼️ 14번 화면 아이콘
import { openVillageSheet, openStorySheet } from './barSheets.js';

export class MenuBar {
  constructor(game) {
    this.game = game;
    const bar = document.createElement('div');
    bar.id = 'menubar';
    this.four = on('phone');
    const items = this.four ? [
      ['home', '🏠', '내 홈피', 'H', '', 'ui-home'],
      ['garden', '🌷', '가든', 'G', '내 가든', 'ui-garden'],
      ['village', '🏘️', '빌리지', 'V', '빌리지 (이웃 둘러보기)', 'ui-village'],
      ['story', '➕', '스토리', '', '스토리 올리기', 'ui-story'],
      ['phone', '📱', '폰', 'P', '갸루 폰 (DM·하루로그·친구·모임)', 'ui-phone'],
    ] : [
      ['home', '🏠', '내 방', 'H', '', 'ui-home'],
      ['visit', '💞', '이웃 구경', 'V', '이웃 둘러보기', 'ui-visit'], // 바에는 짧게 (낮은 창에서 두 줄로 꺾이지 않게), 풀 이름은 툴팁·창 제목
      ['closet', '👗', '옷장', 'C', '', 'ui-closet'],
      ['trinkets', '🎁', '소품함', 'I', '', 'ui-bag'],
      ['diary', '📔', '다이어리', 'J'],
      ['friends', '👭', '친구', 'F', '', 'ui-friends'],
    ];
    bar.innerHTML = items.map(([id, ic, nm, key, full, img]) => `<button data-m="${id}" data-tut="bar.${id}" title="${full || nm}${key ? ` (${key})` : ''}"><span class="ic">${gi(img, ic)}</span><span class="nm">${nm}</span></button>`).join('');
    bar.onclick = (e) => {
      const id = e.target.closest('[data-m]')?.dataset.m;
      if (id) this.press(id);
    };
    document.body.appendChild(bar);
    this.bar = bar;
    const decor = document.createElement('button');
    decor.id = 'btn-decor';
    decor.className = 'hidden';
    decor.innerHTML = '🎀 꾸미기';
    decor.onclick = () => game.openDecor();
    document.body.appendChild(decor);
    this.decorBtn = decor;
    document.body.classList.add('ribbon'); // 씨앗 핫바 숨김 (자리는 메뉴 바가 씀)
    if (this.four) {
      bar.classList.add('four');
      // G = 🌷 가든 (main.js 단축키 표는 안 건드림)
      addEventListener('keydown', (e) => {
        const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
        if (e.code === 'KeyG' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && game.mode === 'play') this.press('garden');
      });
    }
  }

  // 🌷 내 가든: 내 방이면 바로, 아니면 내 방으로 가서 (화면 바뀜이 끝나면) 엶
  openGarden() {
    const g = this.game;
    if (g.needNick || !g.net?.opts) return g.gardenUI.open(); // 닉네임·서버 안내는 gardenUI 가 함
    if (g.mapId === 'room' && !g.roomOwner) return g.gardenUI.open();
    g.goRoom();
    const until = Date.now() + 6000;
    const wait = setInterval(() => {
      if (g.mapId === 'room' && !g.roomOwner && g.mode === 'play') {
        clearInterval(wait);
        g.gardenUI.open();
      } else if (Date.now() > until) clearInterval(wait);
    }, 200);
  }

  // 지금 맵에 맞게 첫 칸·꾸미기 버튼 바꾸기
  update(mapId) {
    const inRoom = mapId === 'room' && !this.game.roomOwner; // 내 방
    document.body.classList.toggle('in-other-room', mapId === 'room' && !!this.game.roomOwner);
    document.body.classList.toggle('in-room', inRoom);
    const home = this.bar.querySelector('[data-m=home]');
    if (this.four) return this.decorBtn.classList.add('hidden');
    home.querySelector('.ic').innerHTML = inRoom ? gi('ui-village', '🏘️') : gi('ui-home', '🏠');
    home.querySelector('.nm').textContent = inRoom ? '마을' : '내 방';
    this.decorBtn.classList.add('hidden'); // 꾸미기는 방 툴바(visit.js RoomBar)로 옮김
  }

  press(id) {
    const g = this.game;
    if (id === 'phone') return g.phone?.toggle();
    if (g.mode === 'phone') g.phone?.close(); // 폰이 열린 채로 다른 칸을 누르면 폰 닫고 이동
    if (g.mode !== 'play') return;
    if (this.four) {
      // 옛 단축키(V 방 구경 · J 다이어리 · I 소품함)도 새 칸으로
      if (id === 'visit') id = 'village';
      if (id === 'diary') return g.phone?.open('haru');
      if (id === 'home') return g.mapId === 'room' && !g.roomOwner ? g.toast('🏠 여기가 내 홈피예요') : g.goRoom();
      if (id === 'garden') return this.openGarden();
      if (id === 'village') return openVillageSheet(g);
      if (id === 'story') return openStorySheet(g);
      if (id === 'trinkets') return g.mapId === 'room' && !g.roomOwner ? g.openDecor() : g.toast('📦 소품함은 내 방 [🎀 꾸미기·소품함]에 있어요'); // 1팀 12/11
    }
    if (id === 'home') return g.mapId === 'room' && !g.roomOwner ? g.goVillage() : g.goRoom();
    if ((id === 'visit' || id === 'friends') && g.needNick) return g.nickUI.open();
    if (id === 'closet' && g.state.lookChosen === false) return g.openCloset('first'); // 새 흐름: 아직 내 모습을 안 골랐으면 무료 첫 꾸미기
    if (id === 'visit') return g.openVisit();
    if (id === 'closet') return g.toggleBag(true);
    if (id === 'friends') {
      if (g.friends?.ready) return g.friends.open();
      return g.toast('💗 친구는 서버에 연결되면 열려요');
    }
    const name = { visit: '이웃 둘러보기', trinkets: '소품함', diary: '다이어리' }[id];
    g.toast(`🎀 ${name}은(는) 준비 중이에요`);
  }
}
