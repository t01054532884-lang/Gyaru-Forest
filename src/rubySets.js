// 🎁 루비 세트 (기획 49 7-3 · 서버 catalog_meta 'ruby_sets' + ruby_shop 'set:<id>' = docs/supabase-schema-67-winter-fur.sql)
// 옷마다 몫(ruby) → 낼 값 = 아직 없는 옷의 몫 합 (같은 옷 + 같은 색 + 무늬 없음 = 가짐) · 다 가졌으면 살 수 없음
// 확인: node server/tools/check-ruby-sets.mjs (몫 합 = 세트 값 · 서버 SQL 과 같음)
// 📱 12/23 웹부터 켬 (앱은 다음 업데이트 때) · 끄려면 CLOTH_RUBY_READY = false · 개발 서버 ?rubybuy=1 은 꺼져 있을 때 미리 보기
export const CLOTH_RUBY_READY = true; // schema-67 B 적용 12/23 (관리자팀)
// 👀 루비 옷이 보이는지 (iOS = RUBY_SHOWN false → 늘 안 보임) · 개발 서버 ?rubybuy=1 로 미리 보기 — 꾸미기샵·갸루 상점 같이 씀
import { RUBY_SHOWN } from './platform.js';
const DEV_RUBY = import.meta.env?.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('rubybuy');
export const clothRubyShown = () => RUBY_SHOWN && (CLOTH_RUBY_READY || DEV_RUBY);
export const RUBY_SETS = {
  winter_fur: {
    name: '겨울 퍼 럭스 세트', icon: '/icons/set-winter_fur.webp', ruby: 30, gx: true, // gx = 갸루 윈터 줄(12/20~2/28)에만
    items: [
      { id: 'fur_warmer_lux', color: '#ffffff', ruby: 20 },
      { id: 'leopard_trapper', color: '#ffffff', ruby: 5 },
      { id: 'fur_clutch', color: '#8a5533', ruby: 5 },
    ],
  },
};
// has(id, color) → bool · 결과 { items:[{…, have}], missing, price }
export function setQuote(set, has) {
  const items = set.items.map((it) => ({ ...it, have: !!has(it.id, it.color) }));
  const missing = items.filter((it) => !it.have);
  return { items, missing: missing.length, skipped: items.length - missing.length, price: missing.reduce((n, it) => n + it.ruby, 0) };
}
