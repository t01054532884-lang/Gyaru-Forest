// 🌷 리본 가든 경제 시뮬레이션 (개발 3팀 · 2026-12-14 · 결과 문서: docs/plan/26-가든-경제-테스트.md)
// 실행: node scripts/garden-econ-sim.mjs            → 표(마크다운) 출력
//       node scripts/garden-econ-sim.mjs --json     → 30일 곡선 JSON
// 값은 전부 코드에서 읽음: src/garden.js (작물·규칙 = 서버 catalog_meta 'garden' 과 같음), docs/supabase-catalog.sql (가격표)
// 서버 규칙(docs/supabase-schema-08·25·33): 판매 상한 = 하루 '판매 금액' 500 (씨앗값 빼기 전), 반짝 5%는 값이 같아서 돈에 영향 없음,
//   물 주기 = 심을 때 남은 시간 ×0.7, 영양제 = −60분(칸당 2, 하루 10), 수확 10번마다 영양제 +1, ☀️ 상쾌한 아침 = 판매 +10%(상한 안에서)
// 다른 수입(서버 기준): 오늘 첫 활동 80 + 영양제 1 (주 5일째 +250·영양제 3, 출석 도장과 같은 칸이라 하루 1번) · 꿀잠 30 · 낚시 하루 300 상한
//   첫 경험 보상 합계 730 (한 번만) · 시작 코인 100
// ⚠️ 읽기 전용: 서버(Supabase)는 안 건드림. 게임 코드·가격도 안 바꿈.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GARDEN_CROPS, GARDEN_RULES } from '../src/garden.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DAY = 1440;

// ── 가격표 읽기 ──
function readCatalog() {
  const sql = readFileSync(ROOT + 'docs/supabase-catalog.sql', 'utf8');
  const rows = [...sql.matchAll(/\('([a-z_]+):([^']+)', '([a-z_]+)', (\d+)\)/g)].map((m) => ({ group: m[1], id: m[2], kind: m[3], price: +m[4] }));
  return rows.filter((r) => r.kind !== 'sell' && r.price > 0);
}

// ── 접속 패턴 (하루 중 들르는 시각, 분) ──
const H = (h, m = 0) => h * 60 + m;
export const PATTERNS = {
  light: { name: '가볍게 (하루 2번: 아침·자기 전)', visits: [H(8), H(22)] },
  normal: { name: '보통 (하루 3번: 아침·퇴근·자기 전)', visits: [H(8), H(18), H(23)] },
  busy: { name: '부지런히 (하루 5번)', visits: [H(8), H(11), H(14), H(18), H(23)] },
  always: { name: '계속 켜 둠 (8~24시, 15분마다)', visits: Array.from({ length: 64 }, (_, i) => H(8) + i * 15) },
};

const cropList = Object.entries(GARDEN_CROPS).map(([id, c]) => ({ id, ...c, profit: c.sell - c.seed }));

/**
 * 한 명을 days 일 동안 돌림.
 * opt.slots: 고정 칸 수(없으면 6에서 시작해 살 수 있을 때 넓힘) · opt.cap: 하루 판매 상한 · opt.unlockAll: 작물 전부 열고 시작
 * opt.fresh: 꿀잠 보너스(+30·판매 +10%) · opt.fish: 낚시 300 · opt.expand: [칸 단계], opt.expandCost: [비용]
 */
export function simulate(pattern, opt = {}) {
  const R = GARDEN_RULES;
  const days = opt.days ?? 30;
  const cap = opt.cap ?? R.sellCapPerDay;
  const slotSteps = opt.slotSteps ?? R.slots;
  const expandCost = opt.expandCost ?? R.expand;
  let lv = 0;
  let slots = opt.slots ?? slotSteps[0];
  const s = { coins: opt.startCoins ?? 100, hv: opt.unlockAll ? 999 : 0, boosts: 1, bag: {}, plots: [] };
  const log = [];
  // 모든 접속 시각(절대 분)
  const all = [];
  for (let d = 0; d < days + 1; d++) for (const v of pattern.visits) all.push(d * DAY + v);
  let firstClaimsPaid = false;
  let day = -1, rec = null, soldToday = 0, boostUsedToday = 0, weekDays = 0, fresh = false;

  const nextVisitAt = (t) => all.find((v) => v >= t) ?? Infinity;
  const sellValue = (id) => GARDEN_CROPS[id].sell;

  for (let vi = 0; vi < all.length; vi++) {
    const now = all[vi];
    const d = Math.floor(now / DAY);
    if (d >= days) break;
    if (d !== day) {
      // 새 날: 하루 기록·하루 횟수 초기화
      if (rec) log.push(rec);
      day = d; soldToday = 0; boostUsedToday = 0;
      if (d % 7 === 0) weekDays = 0;
      rec = { day: d + 1, gross: 0, seeds: 0, expand: 0, daily: 0, sleep: 0, fish: 0, first: 0, harvests: 0, slots: 0, coins: 0 };
      // 오늘 첫 활동 (수확·방 저장·스토리 중 하나 — 매일 한다고 봄)
      weekDays++;
      let amt = 80, b = 1;
      if (weekDays === 5) { amt += 250; b += 3; }
      s.coins += amt; s.boosts += b; rec.daily += amt;
      fresh = !!opt.fresh;
      if (opt.fresh) { s.coins += 30; rec.sleep += 30; }
      if (opt.fish) { s.coins += 300; rec.fish += 300; }
      if (!firstClaimsPaid && opt.firstClaims !== false) { s.coins += 730; rec.first += 730; firstClaimsPaid = true; }
    }
    // 1) 수확
    s.plots = s.plots.filter((p) => {
      if (p.ready > now) return true;
      s.bag[p.id] = (s.bag[p.id] || 0) + 1;
      s.hv++; rec.harvests++;
      if (s.hv % R.boostEveryHarvest === 0) s.boosts++;
      return false;
    });
    // 2) 납품: 비싼 것부터, 하루 판매 금액 상한까지
    const mult = fresh ? 1.1 : 1;
    for (const id of Object.keys(s.bag).sort((a, b) => sellValue(b) - sellValue(a))) {
      let n = s.bag[id];
      while (n > 0) {
        const gain = Math.ceil(sellValue(id) * n * mult);
        if (soldToday + gain <= cap) break;
        n--;
      }
      if (n <= 0) continue;
      const gain = Math.ceil(sellValue(id) * n * mult);
      s.bag[id] -= n; soldToday += gain; s.coins += gain; rec.gross += gain;
    }
    // 3) 넓히기 (고정 칸이 아니면: 씨앗값 남기고 살 수 있으면 바로)
    if (opt.slots == null && opt.noExpand !== true) {
      while (lv < expandCost.length && s.coins >= expandCost[lv] + slots * 15) {
        s.coins -= expandCost[lv]; rec.expand += expandCost[lv]; lv++; slots = slotSteps[lv];
      }
    }
    // 4) 심기: 빈 칸마다 '다음에 들러서 딸 수 있는 시각까지 분당 이익'이 가장 큰 작물 (물은 항상 줌, 영양제는 앞당겨질 때만)
    const unlocked = cropList.filter((c) => c.unlock <= s.hv);
    const capLeftToday = cap - soldToday;
    for (let plot = 0; plot < slots; plot++) {
      if (s.plots.some((p) => p.plot === plot)) continue;
      // 상한에 막힐 만큼 쌓였으면 안 심음 (씨앗값 낭비 방지: 가방 + 자라는 것 ≥ 오늘 남은 상한 + 내일 상한)
      const pending = Object.entries(s.bag).reduce((a, [id, n]) => a + sellValue(id) * n, 0) + s.plots.reduce((a, p) => a + sellValue(p.id), 0);
      if (pending >= capLeftToday + cap) break;
      let best = null;
      for (const c of unlocked) {
        if (s.coins < c.seed) continue;
        const kMax = Math.min(R.boostPerPlot, s.boosts, R.boostPerDay - boostUsedToday);
        for (let k = 0; k <= kMax; k++) {
          const grow = Math.max(0, c.min * R.water - R.boostMin * k);
          const pick = nextVisitAt(now + grow);
          const val = c.profit / Math.max(1, pick - now) - k * 1e-4;
          if (!best || val > best.val) best = { c, k, ready: now + grow, val };
        }
      }
      if (!best) break;
      s.coins -= best.c.seed; rec.seeds += best.c.seed;
      s.boosts -= best.k; boostUsedToday += best.k;
      s.plots.push({ plot, id: best.c.id, ready: best.ready });
    }
    rec.slots = slots; rec.coins = s.coins;
  }
  if (rec) log.push(rec);
  for (const r of log) {
    r.gardenNet = r.gross - r.seeds;
    r.total = r.gardenNet + r.daily + r.sleep + r.fish + r.first;
  }
  return log;
}

const avg = (log, from = 7) => {
  const xs = log.slice(from);
  const k = (f) => Math.round(xs.reduce((a, r) => a + f(r), 0) / xs.length);
  return { gross: k((r) => r.gross), seeds: k((r) => r.seeds), gardenNet: k((r) => r.gardenNet), daily: k((r) => r.daily), total: k((r) => r.total - r.first) };
};

// ── 출력 ──
function main() {
  const json = process.argv.includes('--json');
  const out = [];
  const P = (t = '') => out.push(t);
  const curves = {};

  // A. 작물 표
  P('## A. 작물 (src/garden.js = 서버 catalog_meta)');
  P('| 작물 | 시간 | 물 준 뒤 | 씨앗 | 판매 | 순이익 | 분당(물 줌) | 판매당 순이익률 | 열림 |');
  P('|---|---|---|---|---|---|---|---|---|');
  for (const c of cropList) P(`| ${c.icon} ${c.name} | ${c.min}분 | ${Math.round(c.min * GARDEN_RULES.water)}분 | ${c.seed} | ${c.sell} | ${c.profit} | ${(c.profit / (c.min * GARDEN_RULES.water)).toFixed(3)} | ${Math.round((c.profit / c.sell) * 100)}% | 수확 ${c.unlock} |`);
  P();

  // B. 30일 (새 계정, 6칸에서 시작해 넓힘, 상한 500)
  P('## B. 새 계정 30일 (6칸 시작·살 수 있으면 넓힘·상한 500·꿀잠 보너스 켬·낚시 뺌)');
  P('| 패턴 | 1주 합계 | 30일 누적 | 20칸 된 날 | 8~30일 하루 평균: 판매 | 씨앗 | 가든 순수입 | + 오늘 첫 활동·꿀잠 = 하루 |');
  P('|---|---|---|---|---|---|---|---|');
  for (const [key, pat] of Object.entries(PATTERNS)) {
    const log = simulate(pat, { fresh: true });
    curves[key] = log;
    const cum = (n) => log.slice(0, n).reduce((a, r) => a + r.total - r.expand, 0);
    const full = log.find((r) => r.slots >= 20);
    const a = avg(log);
    P(`| ${pat.name} | ${cum(7)} | ${cum(30)} | ${full ? full.day + '일' : '—'} | ${a.gross} | ${a.seeds} | **${a.gardenNet}** | **${a.total}** |`);
  }
  P('- 30일 누적 = 넓히기에 쓴 돈을 뺀 순수 모은 코인 (첫 경험 보상 730 포함, 시작 100 제외)');
  P();

  // C. 칸 수별 가든 순수입 (작물 전부 열림, 상한 500 / 상한 없음)
  P('## C. 칸 수별 하루 가든 순수입 (작물 다 열림 · 꿀잠 +10% 없음 · 8~30일 평균)');
  P('| 패턴 | ' + [6, 10, 15, 20, 25, 30].map((n) => `${n}칸`).join(' | ') + ' | 20칸·상한 없음 | 30칸·상한 없음 |');
  P('|---|' + '---|'.repeat(8));
  for (const [, pat] of Object.entries(PATTERNS)) {
    const cells = [6, 10, 15, 20, 25, 30].map((n) => avg(simulate(pat, { slots: n, unlockAll: true })).gardenNet);
    const nc20 = avg(simulate(pat, { slots: 20, unlockAll: true, cap: 1e9 })).gardenNet;
    const nc30 = avg(simulate(pat, { slots: 30, unlockAll: true, cap: 1e9 })).gardenNet;
    P(`| ${pat.name} | ${cells.join(' | ')} | ${nc20} | ${nc30} |`);
  }
  P();

  // D. 가격표
  const cat = readCatalog();
  const groups = {};
  for (const r of cat) (groups[r.group] ||= []).push(r.price);
  P('## D. 가격표 (docs/supabase-catalog.sql)');
  P('| 종류 | 개수 | 최저 | 중간 | 최고 | 전부 합계 |');
  P('|---|---|---|---|---|---|');
  let sumAll = 0;
  for (const [g, ps] of Object.entries(groups)) {
    ps.sort((a, b) => a - b);
    const sum = ps.reduce((a, b) => a + b, 0);
    sumAll += sum;
    P(`| ${g} | ${ps.length} | ${ps[0]} | ${ps[Math.floor(ps.length / 2)]} | ${ps.at(-1)} | ${sum.toLocaleString()} |`);
  }
  P(`| **코인 상품 전부** | ${cat.length} | | | | **${sumAll.toLocaleString()}** |`);
  P();

  // E. 며칠 걸리나 (가든 + 오늘 첫 활동 + 꿀잠, 30일 곡선에서 그 금액을 처음 넘는 날 / 그 뒤는 평균으로)
  const targets = [
    ['일반 테마', 2000], ['고급 테마 (💎20)', 20000], ['방 넓히기 1단계 (💎49)', 49000], ['방 넓히기 2단계 (💎99)', 99000],
    ['옷 1벌 (중간값)', groups.cloth ? groups.cloth[Math.floor(groups.cloth.length / 2)] : 130],
    ['방 가구·소품 1개 (중간값)', groups.room ? groups.room[Math.floor(groups.room.length / 2)] : 200],
    ['코인 상품 전부', sumAll + 49000 + 99000 + 3 * 20000],
  ];
  P('## E. 무료 유저가 며칠이면 사나 (다른 것 안 사고 모으기만 · 넓히기 비용 뺀 뒤)');
  P('| 상품 | 코인 | ' + Object.values(PATTERNS).map((p) => p.name.split(' (')[0]).join(' | ') + ' | 낚시 300 더하면 (부지런히) |');
  P('|---|---|' + '---|'.repeat(Object.keys(PATTERNS).length + 1));
  const fishLog = simulate(PATTERNS.busy, { fresh: true, fish: true });
  const daysTo = (log, amount) => {
    let c = 100;
    for (const r of log) { c += r.total - r.expand; if (c >= amount) return r.day; }
    const a = avg(log).total + (log.at(-1).fish || 0);
    return Math.ceil(log.length + (amount - c) / a);
  };
  for (const [name, amount] of targets) {
    P(`| ${name} | ${amount.toLocaleString()} | ` + Object.keys(PATTERNS).map((k) => daysTo(curves[k], amount) + '일').join(' | ') + ` | ${daysTo(fishLog, amount)}일 |`);
  }
  P();

  if (json) {
    console.log(JSON.stringify(Object.fromEntries(Object.entries(curves).map(([k, log]) => [k, log])), null, 1));
  } else console.log(out.join('\n'));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
