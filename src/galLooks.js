// 갸루 원탭 룩 4개 (기획 48 5장 · 제작자 12/18 확정) — 누르면 무료로 입혀 보기, [결제] 때 지금 규칙대로 칸마다 값 (잠긴 모양·색은 해금 값)
// ⚠️ 데이터 담당 = 3팀 (관리자팀 12/18). 1팀은 화면만 — 값은 3팀이 그림 시트(A1)와 맞춰 바꿔 주세요
//   칸 이름·값은 face.js MAKEUP_CATS 그대로 (팔레트 안의 색만). 여기 없는 칸(렌즈·눈썹·스티커 등)은 지금 화장 그대로 둠
//   섀도 '눈 아래' = shadow.low ('low' 눈 밑도 · 같은 색·진하기 — 기획 48 확정 따로 값 없음) · 애굣살 색 = aegyo.tone (beige·champ·pink) · 펄 = aegyo.glow (pearl·nopearl) — 3팀 12/18
//   icon = public/icons/ui-look-<id>.webp (그림 세션 A3, 47234dc · 가로로 긴 그림 48px) — 없으면 글자만
export const GAL_LOOKS = [
  {
    id: 'gyaru', name: '갸루 기본',
    makeup: {
      liner: { shape: 'gyaru', color: '#2b2230', weight: 'mid' },
      shadow: { shape: 'grad3', color: '#c98a5e', amount: 70, dir: 'lid', pearl: 'nopearl', low: 'low' }, // 브라운 그라데이션 / 브라운 언더
      aegyo: { shape: 'line', amount: 80, tone: 'beige', glow: 'pearl' }, // 펄 · 라인
      lashes: { shape: 'gyarufull', lower: 'drawn' },
      blush: { shape: 'yopparai', color: '#ff9ec4', amount: 70, area: 'm' },
      lip: { shape: 'gradient', color: '#d9a08a', amount: 90, over: 'o1', inner: 'same', gloss: 'nogloss' },
    },
  },
  {
    id: 'ageha', name: '아게하',
    makeup: {
      liner: { shape: 'puppy', color: '#2b2230', weight: 'bold' },
      shadow: { shape: 'deep', color: '#4a3a4a', amount: 85, dir: 'lid', pearl: 'nopearl', low: 'low' }, // 진하게 / 스머지 언더
      aegyo: { shape: 'deep', amount: 90, tone: 'beige', glow: 'pearl' }, // 진하게 · 펄
      lashes: { shape: 'cluster', lower: 'drawn' },
      blush: { shape: 'nose', color: '#ff9ec4', amount: 60, area: 'm' },
      lip: { shape: 'glossy', color: '#d9a08a', amount: 90, over: 'o0', inner: 'same', gloss: 'clear' },
    },
  },
  {
    id: 'onee', name: '오네갸루',
    makeup: {
      liner: { shape: 'cat', color: '#6b4a3a', weight: 'mid' },
      shadow: { shape: 'soft', color: '#ffd54a', amount: 60, dir: 'tail', pearl: 'nopearl', low: 'nolow' }, // 골드 / 없음
      aegyo: { shape: 'soft', amount: 60, tone: 'champ', glow: 'nopearl' }, // 은은 (샴페인)
      lashes: { shape: 'fox', lower: 'nolower' },
      blush: { shape: 'slant', color: '#ff8a7a', amount: 60, area: 'm' },
      lip: { shape: 'matte', color: '#c87a6a', amount: 90, over: 'o0', inner: 'same', gloss: 'nogloss' },
    },
  },
  {
    id: 'hime', name: '히메갸루',
    makeup: {
      liner: { shape: 'puppy', color: '#2b2230', weight: 'mid' },
      shadow: { shape: 'grad3', color: '#ff9ec4', amount: 70, dir: 'lid', pearl: 'nopearl', low: 'low' }, // 핑크 그라데이션 / 핑크 언더
      aegyo: { shape: 'line', amount: 80, tone: 'pink', glow: 'pearl' }, // 펄 · 라인 (핑크)
      lashes: { shape: 'doll', lower: 'drawn' },
      blush: { shape: 'round', color: '#ff9ec4', amount: 70, area: 'm' },
      lip: { shape: 'glossy', color: '#ff6fb5', amount: 90, over: 'o0', inner: 'same', gloss: 'clear' },
    },
  },
];
