// 갸루 원탭 룩 4개 (기획 48 5장 · 제작자 12/18 확정) — 누르면 무료로 입혀 보기, [결제] 때 지금 규칙대로 칸마다 값 (잠긴 모양·색은 해금 값)
// ⚠️ 데이터 담당 = 3팀 (관리자팀 12/18). 1팀은 화면만 — 값은 3팀이 그림 시트(A1)와 맞춰 바꿔 주세요
//   칸 이름·값은 face.js MAKEUP_CATS 그대로 (팔레트 안의 색만). 여기 없는 칸(렌즈·눈썹·스티커 등)은 지금 화장 그대로 둠
//   섀도 '눈 아래' 칸(under)은 3팀 face.js 가 생기면 shadow.under 로 넣으면 됨 (지금은 위 칸만)
//   icon = public/icons/look-<id>.webp (그림 세션 A3) — 없으면 글자만
export const GAL_LOOKS = [
  {
    id: 'gyaru', name: '갸루 기본',
    makeup: {
      liner: { shape: 'gyaru', color: '#2b2230', weight: 'mid' },
      shadow: { shape: 'grad3', color: '#c98a5e', amount: 70, dir: 'lid', pearl: 'nopearl' },
      aegyo: { shape: 'line', amount: 80 },
      lashes: { shape: 'gyarufull', lower: 'drawn' },
      blush: { shape: 'yopparai', color: '#ff9ec4', amount: 70, area: 'm' },
      lip: { shape: 'gradient', color: '#d9a08a', amount: 90, over: 'o1', inner: 'same', gloss: 'nogloss' },
    },
  },
  {
    id: 'ageha', name: '아게하',
    makeup: {
      liner: { shape: 'puppy', color: '#2b2230', weight: 'bold' },
      shadow: { shape: 'deep', color: '#4a3a4a', amount: 85, dir: 'lid', pearl: 'nopearl' },
      aegyo: { shape: 'deep', amount: 90 },
      lashes: { shape: 'cluster', lower: 'drawn' },
      blush: { shape: 'nose', color: '#ff9ec4', amount: 60, area: 'm' },
      lip: { shape: 'glossy', color: '#d9a08a', amount: 90, over: 'o0', inner: 'same', gloss: 'clear' },
    },
  },
  {
    id: 'onee', name: '오네갸루',
    makeup: {
      liner: { shape: 'cat', color: '#6b4a3a', weight: 'mid' },
      shadow: { shape: 'soft', color: '#ffd54a', amount: 60, dir: 'tail', pearl: 'nopearl' },
      aegyo: { shape: 'soft', amount: 60 },
      lashes: { shape: 'fox', lower: 'nolower' },
      blush: { shape: 'slant', color: '#ff8a7a', amount: 60, area: 'm' },
      lip: { shape: 'matte', color: '#c87a6a', amount: 90, over: 'o0', inner: 'same', gloss: 'nogloss' },
    },
  },
  {
    id: 'hime', name: '히메갸루',
    makeup: {
      liner: { shape: 'puppy', color: '#2b2230', weight: 'mid' },
      shadow: { shape: 'grad3', color: '#ff9ec4', amount: 70, dir: 'lid', pearl: 'nopearl' },
      aegyo: { shape: 'line', amount: 80 },
      lashes: { shape: 'doll', lower: 'drawn' },
      blush: { shape: 'round', color: '#ff9ec4', amount: 70, area: 'm' },
      lip: { shape: 'glossy', color: '#ff6fb5', amount: 90, over: 'o0', inner: 'same', gloss: 'clear' },
    },
  },
];
