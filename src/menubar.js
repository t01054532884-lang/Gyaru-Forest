// 하단 메뉴 바 (리본룸, 참고 이미지 01): 내 방 · 방 구경 · 옷장 · 소품함 · 다이어리 · 친구
// 없는 기능은 '준비 중'. 내 방 안에서는 첫 칸이 [🏘️ 마을]로 바뀌고, 위쪽에 [🎀 꾸미기] 버튼
// 📱 기능 스위치 phone 이 켜지면 (기획 11·19번, 12/6 승인) 4칸: 🏠 내 홈피 · 🏘️ 빌리지 · ➕ 스토리 · 📱 폰 (개발 2팀)
//   하루로그·모임·DM·설정은 📱 갸루 폰 안으로. 튜토리얼 '옷장' 단계 동안만 👗 옷장 칸을 잠깐 보여 줌
import { on } from './features.js';
import { TUT_DONE } from './tutorial.js';

export class MenuBar {
  constructor(game) {
    this.game = game;
    const bar = document.createElement('div');
    bar.id = 'menubar';
    this.four = on('phone');
    const items = this.four ? [
      ['home', '🏠', '내 홈피', 'H'],
      ['village', '🏘️', '빌리지', 'V', '빌리지 (이웃 둘러보기)'],
      ['story', '➕', '스토리', '', '스토리 올리기'],
      ['phone', '📱', '폰', 'P', '갸루 폰 (DM·하루로그·친구·모임)'],
      ['closet', '👗', '옷장', 'C'],
    ] : [
      ['home', '🏠', '내 방', 'H'],
      ['visit', '💞', '이웃 구경', 'V', '이웃 둘러보기'], // 바에는 짧게 (낮은 창에서 두 줄로 꺾이지 않게), 풀 이름은 툴팁·창 제목
      ['closet', '👗', '옷장', 'C'],
      ['trinkets', '🎁', '소품함', 'I'],
      ['diary', '📔', '다이어리', 'J'],
      ['friends', '👭', '친구', 'F'],
    ];
    bar.innerHTML = items.map(([id, ic, nm, key, full]) => `<button data-m="${id}" title="${full || nm}${key ? ` (${key})` : ''}"><span class="ic">${ic}</span><span class="nm">${nm}</span></button>`).join('');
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
      this.syncCloset();
      setInterval(() => this.syncCloset(), 1500);
    }
  }

  // 4칸 바: 튜토리얼 옷장 단계(내 모습 고르기)일 때만 👗 칸
  syncCloset() {
    const s = this.game.state;
    const show = !!s && (s.lookChosen === false || s.tut === 1) && (s.tut ?? 0) < TUT_DONE;
    this.bar.querySelector('[data-m=closet]')?.classList.toggle('hidden', !show);
  }

  // 지금 맵에 맞게 첫 칸·꾸미기 버튼 바꾸기
  update(mapId) {
    const inRoom = mapId === 'room' && !this.game.roomOwner; // 내 방
    document.body.classList.toggle('in-other-room', mapId === 'room' && !!this.game.roomOwner);
    document.body.classList.toggle('in-room', inRoom);
    const home = this.bar.querySelector('[data-m=home]');
    if (this.four) return this.decorBtn.classList.add('hidden');
    home.querySelector('.ic').textContent = inRoom ? '🏘️' : '🏠';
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
      if (id === 'village') {
        if (g.needNick) return g.nickUI.open();
        return g.serverOn ? g.openVisit() : g.goVillage();
      }
      if (id === 'story') return g.phone?.open('story');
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
