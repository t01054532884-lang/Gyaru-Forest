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
import { FISH, FISHING, FISH_RODS, FISH_SELL_TIERS, tierPay, tierRate } from '../src/items.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DAY = 1440;
const FISH_CAP = FISHING.dayCap ?? 300;

// ── 🎣 낚시 모델 (src/main.js startFishing·pullFish 와 같은 규칙) ──
// 한 번 = 던지기·당기기 손 시간 3초 + 찌 기다림(낚싯대 wait 평균) · 입질 1.3초 안에 당기면 성공(여기선 90%로 봄)
// 희귀(송어·금붕어) 확률 × 낚싯대 rare (달달 버프 ×1.5는 뺌)
export const FISH_BEFORE = { fish_minnow: 15, fish_carp: 25, fish_trout: 45, fish_gold: 80, can: 1 }; // 12/14 전 값
export function fishingStats(rod, prices = null, hit = 0.9) {
  const ids = Object.keys(FISH);
  const w = ids.map((id) => FISH[id].w * (FISH[id].rare ? rod.rare : 1));
  const tw = w.reduce((a, b) => a + b, 0);
  const ev = ids.reduce((a, id, i) => a + (w[i] / tw) * (prices ? prices[id] : FISH[id].sell), 0);
  const sec = 3 + (rod.wait[0] + rod.wait[1]) / 2;
  const casts = Math.ceil(FISH_CAP / (ev * hit));
  return { ev, sec, casts, min: (casts * sec) / 60, perMin: (ev * hit * 60) / sec };
}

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

// 하루 노는 시간별 유저 (26번 10장): 가든 접속 패턴 + 낚시 분
export const PLAYERS = [
  { key: 'm10', name: '하루 10분', pattern: 'light', fishMin: 4 },
  { key: 'm30', name: '하루 30분', pattern: 'normal', fishMin: 15 },
  { key: 'm60', name: '하루 1시간', pattern: 'busy', fishMin: 40 },
  { key: 'm120', name: '하루 2시간', pattern: 'always', fishMin: 90 },
];
// 27번 '오늘 할 일' 3개 다 보상 B안 (초반 크게): 1주차 200 · 2주차 120 · 3주차부터 60
export const TODO_B = (d) => (d < 7 ? 200 : d < 14 ? 120 : 60);
export const TIERED = { gardenTiers: GARDEN_RULES.sellTiers, fishTiers: FISH_SELL_TIERS, buyRods: true, todo: TODO_B, fresh: true };

const cropList = Object.entries(GARDEN_CROPS).map(([id, c]) => ({ id, ...c, profit: c.sell - c.seed }));

// ── 체감 구간 (schema-39): tiers = [[까지, 비율], …] — 까지는 '판매 기준값'(작물 판매가·물고기 값 그대로 더한 것) 누적
//   가든은 '까지'가 칸 단계 기준값 C 의 배수, 낚시는 코인 그대로. 마지막 '까지'를 넘으면 더 못 팖(하드 상한)
export { tierPay, tierRate };
export const tierEnd = (tiers, unit = 1) => tiers.at(-1)[0] * unit;

/**
 * 한 명을 days 일 동안 돌림.
 * opt.slots: 고정 칸 수(없으면 6에서 시작해 살 수 있을 때 넓힘) · opt.cap: 하루 판매 상한 · opt.unlockAll: 작물 전부 열고 시작
 * opt.fresh: 꿀잠 보너스(+30·판매 +10%) · opt.fish: 낚시 300 · opt.expand: [칸 단계], opt.expandCost: [비용]
 */
export function simulate(pattern, opt = {}) {
  const R = GARDEN_RULES;
  const days = opt.days ?? 30;
  const slotSteps = opt.slotSteps ?? R.slots;
  const expandCost = opt.expandCost ?? R.expand;
  // 하루 판매 상한: opt.cap(하나) > opt.sellCaps(단계별) > 서버 규칙 sellCaps(단계별, schema-38) — opt.before 면 옛 500 하나
  const caps = opt.sellCaps ?? (opt.before ? null : R.sellCaps);
  const capOf = (l) => opt.cap ?? (caps ? caps[Math.min(l, caps.length - 1)] : R.sellCapPerDay);
  let slots = opt.slots ?? slotSteps[0];
  let lv = opt.slots == null ? 0 : Math.max(0, slotSteps.filter((n) => n <= slots).length - 1);
  let cap = capOf(lv);
  const s = { coins: opt.startCoins ?? 100, hv: opt.unlockAll ? 999 : 0, boosts: 1, bag: {}, plots: [] };
  const log = [];
  // 모든 접속 시각(절대 분)
  const all = [];
  for (let d = 0; d < days + 1; d++) for (const v of pattern.visits) all.push(d * DAY + v);
  let firstClaimsPaid = false;
  let rodLv = 0;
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
      if (opt.fishMin != null) {
        // 낚싯대: opt.buyRods 면 (다음 낚싯대값 + 500)이 모이면 삼
        if (opt.buyRods) {
          const nx = FISH_RODS[rodLv + 1];
          if (nx && s.coins >= nx.price + 500) { s.coins -= nx.price; rec.expand += nx.price; rodLv++; }
        }
        // 낚시 분 → 판매 기준값 → 구간 비율로 코인 (구간 없으면 옛 상한 300)
        const fsx = fishingStats(opt.rod || FISH_RODS[rodLv]);
        const base = (fsx.ev * 0.9 * 60 / fsx.sec) * opt.fishMin;
        const got = opt.fishTiers ? Math.round(tierPay(0, base, opt.fishTiers).pay) : Math.min(FISH_CAP, Math.round(base));
        s.coins += got; rec.fish += got;
      } else if (opt.fish) { s.coins += FISH_CAP; rec.fish += FISH_CAP; }
      if (opt.todo) { const t = opt.todo(d); s.coins += t; rec.daily += t; }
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
    const GT = opt.gardenTiers;
    if (GT) {
      // 체감 구간: 판매 기준값 누적(baseToday)으로 비율을 정하고, 마지막 구간 끝까지 팖
      for (const id of Object.keys(s.bag).sort((a, b) => sellValue(b) - sellValue(a))) {
        let n = s.bag[id];
        let can = Math.min(n, Math.floor((tierEnd(GT, cap) - soldToday) / sellValue(id)));
        if (can <= 0) continue;
        const { pay } = tierPay(soldToday, sellValue(id) * can, GT, cap);
        const gain = Math.ceil(pay * mult);
        s.bag[id] -= can; soldToday += sellValue(id) * can; s.coins += gain; rec.gross += gain;
      }
    } else for (const id of Object.keys(s.bag).sort((a, b) => sellValue(b) - sellValue(a))) {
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
        s.coins -= expandCost[lv]; rec.expand += expandCost[lv]; lv++; slots = slotSteps[lv]; cap = capOf(lv);
      }
    }
    // 4) 심기: 빈 칸마다 '다음에 들러서 딸 수 있는 시각까지 분당 이익'이 가장 큰 작물 (물은 항상 줌, 영양제는 앞당겨질 때만)
    const unlocked = cropList.filter((c) => c.unlock <= s.hv);
    const capLeftToday = cap - soldToday;
    const bagValue = () => Object.entries(s.bag).reduce((a, [id, n]) => a + sellValue(id) * n, 0);
    // 체감 구간일 때: 그 작물이 다 자라는 날에 팔 때의 '판매 기준값 위치' (오늘이면 오늘 판 것 + 가방 + 오늘 자랄 것)
    const posAt = (t) => {
      const dd = Math.floor(t / DAY);
      const grow = s.plots.filter((p) => Math.floor(p.ready / DAY) === dd).reduce((a, p) => a + sellValue(p.id), 0);
      return dd === day ? soldToday + bagValue() + grow : grow;
    };
    for (let plot = 0; plot < slots; plot++) {
      if (s.plots.some((p) => p.plot === plot)) continue;
      // 상한에 막힐 만큼 쌓였으면 안 심음 (씨앗값 낭비 방지: 가방 + 자라는 것 ≥ 오늘 남은 상한 + 내일 상한)
      if (!GT) {
        const pending = bagValue() + s.plots.reduce((a, p) => a + sellValue(p.id), 0);
        if (pending >= capLeftToday + cap) break;
      }
      let best = null;
      for (const c of unlocked) {
        if (s.coins < c.seed) continue;
        const kMax = Math.min(R.boostPerPlot, s.boosts, R.boostPerDay - boostUsedToday);
        for (let k = 0; k <= kMax; k++) {
          const grow = Math.max(0, c.min * R.water - R.boostMin * k);
          const pick = nextVisitAt(now + grow);
          const profit = GT ? tierRate(posAt(pick), GT, cap) * c.sell * mult - c.seed : c.profit;
          if (profit <= 0) continue;
          const val = profit / Math.max(1, pick - now) - k * 1e-4;
          if (!best || val > best.val) best = { c, k, ready: now + grow, val };
        }
      }
      if (!best) break;
      s.coins -= best.c.seed; rec.seeds += best.c.seed;
      s.boosts -= best.k; boostUsedToday += best.k;
      s.plots.push({ plot, id: best.c.id, ready: best.ready });
    }
    rec.slots = slots; rec.coins = s.coins; rec.rod = rodLv;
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
// 무료 유저가 amount 를 모으는 날 (넓히기 비용 뺀 뒤, 30일 곡선 + 그 뒤는 8~30일 평균)
function daysTo(log, amount) {
  let c = 100;
  for (const r of log) { c += r.total - r.expand; if (c >= amount) return r.day; }
  const xs = log.slice(7);
  const a = xs.reduce((t, r) => t + r.total - r.first, 0) / xs.length;
  return Math.ceil(log.length + (amount - c) / a);
}

function main() {
  const json = process.argv.includes('--json');
  const out = [];
  const P = (t = '') => out.push(t);
  const curves = {};
  const pats = Object.entries(PATTERNS);
  const short = (p) => p.name.split(' (')[0];

  // A. 작물 표
  P('## A. 작물 (src/garden.js = 서버 catalog_meta)');
  P('| 작물 | 시간 | 물 준 뒤 | 씨앗 | 판매 | 순이익 | 분당(물 줌) | 판매당 순이익률 | 열림 |');
  P('|---|---|---|---|---|---|---|---|---|');
  for (const c of cropList) P(`| ${c.icon} ${c.name} | ${c.min}분 | ${Math.round(c.min * GARDEN_RULES.water)}분 | ${c.seed} | ${c.sell} | ${c.profit} | ${(c.profit / (c.min * GARDEN_RULES.water)).toFixed(3)} | ${Math.round((c.profit / c.sell) * 100)}% | 수확 ${c.unlock} |`);
  P();

  // B. 12/14 전(상한 500 하나) 30일
  P('## B. [12/14 전] 새 계정 30일 (상한 500 하나 · 꿀잠 켬 · 낚시 뺌)');
  P('| 패턴 | 1주 합계 | 30일 누적 | 8~30일 하루: 판매 | 씨앗 | 가든 순수입 | + 첫 활동·꿀잠 |');
  P('|---|---|---|---|---|---|---|');
  for (const [, pat] of pats) {
    const log = simulate(pat, { fresh: true, before: true });
    const cum = (n) => log.slice(0, n).reduce((a, r) => a + r.total - r.expand, 0);
    const a = avg(log);
    P(`| ${pat.name} | ${cum(7)} | ${cum(30)} | ${a.gross} | ${a.seeds} | **${a.gardenNet}** | **${a.total}** |`);
  }
  P();

  // C. 칸 수별 (상한 500 하나 vs 반영안 단계별)
  const caps = GARDEN_RULES.sellCaps;
  P(`## C. 칸 수별 하루 가든 순수입 (작물 다 열림 · 꿀잠 켬 · 8~30일 평균) — 위: 상한 500 하나 / 아래: 단계별 ${caps.join('·')}`);
  P('| 패턴 | ' + GARDEN_RULES.slots.map((n, i) => `${n}칸 (500 → ${caps[i]})`).join(' | ') + ' |');
  P('|---|' + '---|'.repeat(GARDEN_RULES.slots.length));
  for (const [, pat] of pats) {
    const cell = GARDEN_RULES.slots.map((n) => {
      const b = avg(simulate(pat, { slots: n, unlockAll: true, fresh: true, before: true })).gardenNet;
      const a = avg(simulate(pat, { slots: n, unlockAll: true, fresh: true })).gardenNet;
      return `${b} → **${a}**`;
    });
    P(`| ${pat.name} | ${cell.join(' | ')} |`);
  }
  P();

  // D. 낚시
  P('## D. 🎣 낚시 — 하루 300💰 채우는 시간');
  P('| 낚싯대 | 가격 | 기다림 | 희귀 배수 | 한 번 평균 | 한 번 시간 | 300까지 던지기 | **300까지 시간** | 기력 |');
  P('|---|---|---|---|---|---|---|---|---|');
  const old = fishingStats({ wait: [4, 11], rare: 1 }, FISH_BEFORE);
  P(`| (12/14 전) 기본 | — | 4~11초 | ×1 | ${old.ev.toFixed(1)}💰 | ${old.sec}초 | ${old.casts}번 | **${old.min.toFixed(1)}분** | ${old.casts} |`);
  for (const rod of FISH_RODS) {
    const f = fishingStats(rod);
    P(`| ${rod.name} | ${rod.price ? rod.price.toLocaleString() + '💰' : '무료'} | ${rod.wait[0]}~${rod.wait[1]}초 | ×${rod.rare} | ${f.ev.toFixed(2)}💰 | ${f.sec}초 | ${f.casts}번 | **${f.min.toFixed(1)}분** | ${f.casts} |`);
  }
  P('- 입질 때 90% 당긴다고 봄. 기력은 한 번 던질 때 1 (최대 100, 아침 회복 40~70)');
  P();

  // E. 반영안 30일 곡선
  P(`## E. [반영안] 새 계정 30일 (단계별 상한 ${caps.join('·')} · 꿀잠 켬)`);
  P('| 패턴 | 낚시 | 1주 합계 | 30일 누적 | 8~30일 하루: 가든 순수입 | 하루 합계 |');
  P('|---|---|---|---|---|---|');
  for (const [key, pat] of pats) {
    for (const fish of [false, true]) {
      const log = simulate(pat, { fresh: true, fish });
      curves[key + (fish ? '+fish' : '')] = log;
      const cum = (n) => log.slice(0, n).reduce((a, r) => a + r.total - r.expand, 0);
      const a = avg(log);
      P(`| ${pat.name} | ${fish ? '하루 300' : '안 함'} | ${cum(7)} | ${cum(30)} | ${a.gardenNet} | **${a.total}** |`);
    }
  }
  P();

  // F. 가격표
  const cat = readCatalog();
  const groups = {};
  for (const r of cat) (groups[r.group] ||= []).push(r.price);
  P('## F. 가격표 (docs/supabase-catalog.sql)');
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

  // G. 며칠 걸리나 (전 / 후)
  const targets = [
    ['일반 테마', 2000], ['낚싯대 1단계', FISH_RODS[1].price], ['낚싯대 3단계', FISH_RODS[3].price], ['고급 테마 (💎20)', 20000],
    ['방 넓히기 1단계 (💎49)', 49000], ['방 넓히기 2단계 (💎99)', 99000], ['방 넓히기 1+2단계', 148000],
  ];
  const before = { light: simulate(PATTERNS.light, { fresh: true, before: true }), busyFishOld: simulate(PATTERNS.busy, { fresh: true, before: true, fish: true }) };
  P('## G. 무료 유저가 며칠이면 사나 (모으기만 · 넓히기 비용 뺀 뒤) — 전 → 반영안');
  P('| 상품 | 코인 | 가볍게 (전 → 후) | 보통 | 부지런히 | 부지런히 + 낚시 300 (전 → 후) |');
  P('|---|---|---|---|---|---|');
  for (const [name, amount] of targets) {
    P(`| ${name} | ${amount.toLocaleString()} | ${daysTo(before.light, amount)} → **${daysTo(curves.light, amount)}일** | ${daysTo(curves.normal, amount)}일 | ${daysTo(curves.busy, amount)}일 | ${daysTo(before.busyFishOld, amount)} → **${daysTo(curves['busy+fish'], amount)}일** |`);
  }
  P();

  // H. 체감 구간안 (schema-39)
  P('## H. [체감 구간안] 하루 노는 시간별 (가든 구간 ' + GARDEN_RULES.sellTiers.map(([u, r]) => `C×${u}까지 ${r * 100}%`).join(' · ') + ' / 생선 ' + FISH_SELL_TIERS.map(([u, r]) => `${u}까지 ${Math.round(r * 100)}%`).join(' · ') + ' / 오늘 할 일 B안 / 낚싯대는 모이면 삼)');
  P('| 유저 | 가든 접속 | 낚시 | 가든 순수입 | 낚시 | 하루 합계 (8~30일) | 30일 누적 |');
  P('|---|---|---|---|---|---|---|');
  const tl = {};
  for (const pl of PLAYERS) {
    const log = simulate(PATTERNS[pl.pattern], { ...TIERED, fishMin: pl.fishMin });
    tl[pl.key] = log; curves['tier-' + pl.key] = log;
    const xs = log.slice(7); const k = (fn) => Math.round(xs.reduce((a, r) => a + fn(r), 0) / xs.length);
    P(`| ${pl.name} | ${short(PATTERNS[pl.pattern])} | ${pl.fishMin}분 | ${k((r) => r.gardenNet)} | ${k((r) => r.fish)} | **${k((r) => r.total - r.first)}** | ${log.reduce((a, r) => a + r.total - r.expand, 0)} |`);
  }
  P('- 30일 누적 = 넓히기·낚싯대에 쓴 돈을 뺀 값');
  P();
  P('## I. [체감 구간안] 며칠이면 사나 (넓히기·낚싯대 산 돈 뺀 뒤)');
  P('| 상품 | 코인 | ' + PLAYERS.map((p) => p.name).join(' | ') + ' |');
  P('|---|---|' + '---|'.repeat(PLAYERS.length));
  for (const [name, amount] of [['일반 테마', 2000], ['고급 테마 (💎20)', 20000], ['방 넓히기 1단계 (💎49)', 49000], ['방 넓히기 2단계 (💎99)', 99000], ['방 넓히기 1+2단계', 148000]]) {
    P(`| ${name} | ${amount.toLocaleString()} | ` + PLAYERS.map((p) => daysTo(tl[p.key], amount) + '일').join(' | ') + ' |');
  }
  P('- 낚싯대 3개(14,500💰)를 먼저 사는 사람 기준이라, 고급 테마 이상은 낚싯대값만큼 늦게 나와요');
  P();
  P('## J. 🎣 낚시 시간별 코인 (체감 구간)');
  P('| 낚싯대 | 분당(제값) | 10분 | 20분 | 40분 | 60분 | 90분 | 최대 (닿는 시간) |');
  P('|---|---|---|---|---|---|---|---|');
  const endB = FISH_SELL_TIERS.at(-1)[0];
  const maxPay = Math.round(tierPay(0, endB, FISH_SELL_TIERS).pay);
  for (const rod of FISH_RODS) {
    const f = fishingStats(rod);
    const at = (mm) => Math.round(tierPay(0, f.perMin * mm, FISH_SELL_TIERS).pay);
    P(`| ${rod.name} | ${f.perMin.toFixed(1)} | ${at(10)} | ${at(20)} | ${at(40)} | ${at(60)} | ${at(90)} | ${maxPay} (${Math.round(endB / f.perMin)}분) |`);
  }
  P();

  if (json) console.log(JSON.stringify(curves, null, 1));
  else console.log(out.join('\n'));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
