// 51 새 체형 시트 (3팀 12/23) — 개발 서버 콘솔: const B = await import('/docs/art-ref/avatar51/tools/bodysheets.js'); await B.compareSheet()
import { newBody, buildMap, warpCanvas, T } from './bodywarp.js';
import { renderDoll, layersOf } from '/src/paperdoll.js';
import { DEFAULT_LOOK, CLOTHES } from '/src/avatar.js';

export const TEST = [
  ['기본 티 · 치마', {}],
  ['후드 집업', { top: { id: 'zip_hoodie', color: '#ff3d9a' } }],
  ['퍼 칼라 재킷', { top: { id: 'fur_collar_jacket', color: '#2b2230' } }],
  ['코르셋 + 프릴 치마 + 통굽', { top: { id: 'corset_top', color: '#ff3d9a' }, bottom: { id: 'frill_tiered', color: '#2b2230' }, shoes: { id: 'platform', color: '#ff3d9a' } }],
  ['슬립 원피스 + 체인백', { dress: { id: 'slip_dress', color: '#c9a0ff' }, hand: { id: 'chain_bag', color: '#ffffff' } }],
  ['롱부츠 + 박스백', { shoes: { id: 'long_boots', color: '#2b2230' }, hand: { id: 'stud_box', color: '#2b2230' } }],
];
const post = (p, cv, q = 0.86) => fetch(`http://127.0.0.1:5199/?p=avatar51/${p}&b64=1`, { method: 'POST', body: cv.toDataURL('image/jpeg', q).split(',')[1] });
const big = () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 1536; return c; };

// 옷 6벌 × [지금 앞 · 새 앞 · 지금 뒤 · 새 뒤]
// 새 몸 머리카락 위 (지금 머리 위 196 을 턱 기준으로 줄인 자리)
const headTop = () => T.CHIN_N + (196 - 667) * T.HEAD_K;
export async function testSheet({ hairStyle = 'twin', hair = '#ff7ab8', file = 'body-test.jpg', t = 1 } = {}) {
  const CW = 220, CH = 330, LW = 130, cols = ['지금 앞', '새 몸 앞', '지금 뒤', '새 몸 뒤'];
  const out = document.createElement('canvas'); out.width = LW + cols.length * CW; out.height = 30 + TEST.length * CH;
  const g = out.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height);
  g.font = 'bold 15px sans-serif'; g.fillStyle = '#000'; cols.forEach((c, i) => g.fillText(c, LW + i * CW + 8, 20));
  for (const [r, [lab, o]] of TEST.entries()) {
    const look = { ...DEFAULT_LOOK, hairStyle, hair, ...o };
    g.font = '13px sans-serif'; g.fillStyle = '#000'; lab.split(' + ').forEach((s, i) => g.fillText(s, 6, 30 + r * CH + 130 + i * 17));
    for (const [c, dir] of ['front', 'back'].entries()) {
      const a = big(); await renderDoll(a, look, { size: 'big', dir });
      const b = await newBody(look, { dir, t });
      for (const [j, cv] of [a, b].entries()) g.drawImage(cv, 82, 40, 860, 1462, LW + (c * 2 + j) * CW + 12, 30 + r * CH, 190, 323);
    }
  }
  await post(file, out);
}

// 지금 / 새 체형 / 4-style-intro 나란히 (시범 한 벌 = 트윈 + 코르셋 · 프릴 · 통굽)
export async function compareSheet({ file = 'body-compare.jpg', t = 1 } = {}) {
  const look = { ...DEFAULT_LOOK, hairStyle: 'twin', hair: '#ff5fae', top: { id: 'corset_top', color: '#ff3d9a' }, bottom: { id: 'frill_tiered', color: '#2b2230' }, shoes: { id: 'platform', color: '#ff3d9a' }, neck: { id: 'choker_heart', color: '#2b2230' } };
  const a = big(); await renderDoll(a, look, { size: 'big' });
  const b = await newBody(look, { t });
  const ref = await new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = '/docs/plan/ref-51/4-style-intro.webp'; });
  const out = document.createElement('canvas'); out.width = 1500; out.height = 1000;
  const g = out.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1500, 1000);
  // 세 그림 모두 발바닥을 같은 줄(y 960), 키를 같은 화면 높이로 (머리 위 ~ 발바닥 = 860px)
  const put = (cv, sx, sy, sw, sh, top, sole, x) => { const s = 860 / (sole - top); g.drawImage(cv, sx, sy, sw, sh, x - (sw * s) / 2, 960 - (sole - sy) * s, sw * s, sh * s); };
  put(a, 0, 100, 1024, 1436, 196, 1480, 250);
  put(b, 0, 0, 1024, 1536, headTop(), 1480, 750);
  put(ref, 255, 540, 290, 780, 590, 1300, 1250); // ② 트윈 (리본 아래 머리 위 590 ~ 통굽 밑 1300, 원본 좌표)
  g.font = 'bold 22px sans-serif'; g.fillStyle = '#000';
  g.fillText('지금 (1 : 2.7)', 170, 40); g.fillText('새 체형 (트윈 몸, 1 : ' + ((1480 - headTop()) / (T.CHIN_N - headTop())).toFixed(1) + ')', 580, 40); g.fillText('4-style-intro ② 트윈', 1140, 40);
  await post(file, out);
}

// 옷 전체 돌리기: 각 옷을 기본 몸에 입혀 새 몸 앞 · 뒤 작은 그림 모음
export async function allClothes({ kinds = ['top', 'bottom', 'dress', 'shoes', 'legs', 'hand', 'neck', 'acc'], file = 'body-all-clothes.jpg', dir = 'front' } = {}) {
  const ids = Object.entries(CLOTHES).filter(([, v]) => kinds.includes(v.kind) && !v.retired).map(([k]) => k);
  const CW = 150, CH = 250, cols = 12, rows = Math.ceil(ids.length / cols);
  const out = document.createElement('canvas'); out.width = cols * CW; out.height = rows * CH;
  const g = out.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height);
  for (const [i, id] of ids.entries()) {
    const kind = CLOTHES[id].kind, look = { ...DEFAULT_LOOK, hairStyle: 'bob', hair: '#5a3a2a', [kind]: { id, color: kind === 'acc' ? undefined : '#ff5fae' } };
    let cv; try { cv = await newBody(look, { dir }); } catch (e) { continue; }
    const x = (i % cols) * CW, y = Math.floor(i / cols) * CH;
    g.drawImage(cv, 112, 40, 800, 1480, x + 13, y + 18, 124, 229);
    g.font = '11px sans-serif'; g.fillStyle = '#000'; g.fillText(id, x + 4, y + 12);
  }
  await post(file, out);
  return ids.length;
}

// 확대 시트 (2차): 어깨 · 손 · 신발 — 각 칸 [변형만 | + 2차 처리] (같은 목표 몸, 변형만 = 1차 방식: 신발 구역 변형 · 덩어리 눌림 · 변형된 선)
export const ZOOM_LOOKS = [
  ['코르셋 + 통굽', TEST[3][1]],
  ['패딩', { top: { id: 'short_padding', color: '#ff3d9a' } }],
  ['퍼 코트', { top: { id: 'fur_coat', color: '#2b2230' } }],
  ['슬립 + 체인백', TEST[4][1]],
  ['롱부츠 + 박스백', TEST[5][1]],
  ['청바지 + 폰줄', { bottom: { id: 'low_jeans', color: '#5b7bd6' }, hand: { id: 'gem_strap' } }],
];
export async function zoomSheet({ file = 'body-zoom.jpg', hairStyle = 'twin', hair = '#ff7ab8' } = {}) {
  const R = [['어깨', 330, 420, 230], ['손', 220, 740, 160], ['신발 · 다리', 340, 1180, 310]], S = 180, LW = 120;
  const out = document.createElement('canvas'); out.width = LW + R.length * 2 * S + R.length * 10; out.height = 34 + ZOOM_LOOKS.length * (S + 8);
  const g = out.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height);
  g.font = 'bold 14px sans-serif'; g.fillStyle = '#000';
  R.forEach(([n], i) => { const x = LW + i * (2 * S + 10); g.fillText(n + ' — 변형만', x + 4, 20); g.fillText('+ 2차 처리', x + S + 4, 20); });
  for (const [r, [lab, o]] of ZOOM_LOOKS.entries()) {
    const look = { ...DEFAULT_LOOK, hairStyle, hair, ...o }, y = 30 + r * (S + 8);
    g.font = '13px sans-serif'; g.fillStyle = '#000'; lab.split(' + ').forEach((s, i) => g.fillText(s, 6, y + 70 + i * 17));
    const v1 = await newBody(look, { old: true }), v2 = await newBody(look);
    R.forEach(([, sx, sy, sz], i) => { const x = LW + i * (2 * S + 10); g.fillStyle = '#e8f6f1'; g.fillRect(x, y, 2 * S, S); g.drawImage(v1, sx, sy, sz, sz, x, y, S, S); g.drawImage(v2, sx, sy, sz, sz, x + S, y, S, S); });
  }
  await post(file, out);
}

// 새 몸 윤곽 + 좌표 (그림 세션용) — 값은 bodytarget.js 에서 읽음
export async function outlineSheet({ file = 'body-outline.png' } = {}) {
  const look = { ...DEFAULT_LOOK };
  const old = big(); await renderDoll(old, look, { size: 'big', only: ['body'] });
  const o = big(), g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 1536);
  g.globalAlpha = 0.18; g.drawImage(old, 0, 0); g.globalAlpha = 1;
  const ob = big(); ob.getContext('2d').drawImage(old, 0, 668, 1024, 868, 0, 668, 1024, 868); g.drawImage(warpCanvas(ob, buildMap(1, 'leg')), 0, 0);
  const k = T.HEAD_K, lift = T.CHIN_N - (678 - (678 - 667) * k);
  g.save(); g.beginPath(); g.rect(0, 0, 1024, T.CHIN_N + 2); g.clip(); g.translate(512, 678 + lift); g.scale(k, k); g.translate(-512, -678); g.drawImage(old, 0, 0, 1024, 668, 0, 0, 1024, 668); g.restore();
  const tr = (oy) => T.TRUNK.find((r) => r[0] === oy), lg = (oy) => T.LEG.find((r) => r[0] === oy);
  const sh = tr(705), cap = tr(780), pit = tr(850), wa = tr(905), hip = tr(962), knee = lg(1180), ank = lg(1395), A = T.ARM;
  g.strokeStyle = '#e0287a'; g.fillStyle = '#e0287a'; g.lineWidth = 2; g.font = 'bold 18px sans-serif';
  const Hl = (y, t) => { g.setLineDash([8, 6]); g.beginPath(); g.moveTo(60, y); g.lineTo(964, y); g.stroke(); g.setLineDash([]); g.fillText(`${t}  y ${y}`, 66, y - 5); };
  Hl(Math.round(headTop()), '머리 위(머리카락)'); Hl(T.CHIN_N, '턱'); Hl(sh[1], '어깨선'); Hl(pit[1], '겨드랑이'); Hl(wa[1], '허리'); Hl(hip[1], '골반'); Hl(T.CROTCH[1], '가랑이'); Hl(knee[1], '무릎'); Hl(ank[1], '발목'); Hl(1480, '발바닥');
  const P2 = (x, y, t) => { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.beginPath(); g.arc(1024 - x, y, 6, 0, 7); g.fill(); if (t) g.fillText(t, 1024 - x + 10, y + 5); };
  const nk = T.TRUNK[1][3];
  P2(512 - nk, T.CHIN_N + 22, `목 폭 ${nk * 2} (${512 - nk}~${512 + nk})`); P2(512 - cap[3], cap[1], `어깨 끝 ${512 - cap[3]} / ${512 + cap[3]}`); P2(512 - pit[3], pit[1], '');
  P2(512 - wa[3], wa[1], `허리 ${512 - wa[3]} / ${512 + wa[3]}`); P2(512 - hip[3], hip[1], `골반 ${512 - hip[3]} / ${512 + hip[3]}`);
  P2(A[1][2], A[1][3], `팔꿈치 ${A[1][2]} / ${1024 - A[1][2]}`); P2(A[2][2], A[2][3], `손목 ${A[2][2]} / ${1024 - A[2][2]}`); P2(A[4][2], A[4][3], `손끝 ${A[4][2]} / ${1024 - A[4][2]}`);
  P2(T.LEG_C[1], knee[1], `무릎 가운데 ${T.LEG_C[1]} / ${1024 - T.LEG_C[1]} (폭 ${knee[3] * 2})`);
  g.fillStyle = '#333'; g.font = '16px sans-serif';
  g.fillText('흐린 그림 = 지금 몸, 진한 그림 = 새 몸 (트윈 몸에서 잰 값). 큰 그림 1024×1536 좌표, 오른쪽은 x → 1024 − x. 값: tools/bodytarget.js', 40, 1508);
  g.fillText(`머리는 지금 자리에 그리면 틀이 (512, 678) 기준 ${k}배 후 턱을 ${T.CHIN_N}으로 올림. 목 길이 ${sh[1] - T.CHIN_N}`, 40, 1530);
  await fetch(`http://127.0.0.1:5199/?p=avatar51/${file}&b64=1`, { method: 'POST', body: o.toDataURL().split(',')[1] });
}

// 메는 가방 확대 (2차 확인): 가방마다 [지금 앞 · 새 앞 · 지금 뒤 · 새 뒤] 상반신
export async function bagSheet({ file = 'body-bags.jpg', hairStyle = 'bob', hair = '#5a3a2a' } = {}) {
  const ids = Object.entries(CLOTHES).filter(([, v]) => v.kind === 'hand' && !v.retired).map(([k]) => k);
  const S = 230, cols = 4, LW = 130;
  const out = document.createElement('canvas'); out.width = LW + cols * S; out.height = 30 + ids.length * S;
  const g = out.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height);
  g.font = 'bold 14px sans-serif'; g.fillStyle = '#000'; ['지금 앞', '새 몸 앞', '지금 뒤', '새 몸 뒤'].forEach((c, i) => g.fillText(c, LW + i * S + 6, 20));
  for (const [r, id] of ids.entries()) {
    const look = { ...DEFAULT_LOOK, hairStyle, hair, dress: { id: 'slip_dress', color: '#c9a0ff' }, hand: { id, color: '#ffffff' } }, y = 30 + r * S;
    g.font = '13px sans-serif'; g.fillStyle = '#000'; g.fillText(id, 6, y + S / 2);
    for (const [c, dir] of ['front', 'back'].entries()) {
      const a = big(); await renderDoll(a, look, { size: 'big', dir }); const b = await newBody(look, { dir });
      g.fillStyle = '#e8f6f1'; g.fillRect(LW + c * 2 * S, y, 2 * S - 4, S - 4);
      g.drawImage(a, 172, 640, 680, 680, LW + c * 2 * S, y, S - 4, S - 4);
      g.drawImage(b, 232, 380, 560, 560, LW + (c * 2 + 1) * S, y, S - 4, S - 4);
    }
  }
  await post(file, out);
  return ids.length;
}

// 옛 옷 자리 안내선 (12/23, 7-1 · 7-2): 01-a 위에 옛 옷을 새 몸 값(bodytarget.js)으로 옮긴 윤곽만 색선으로 — 최종 그림 아님, 옷을 새로 그릴 때 자리 · 길이 참고
export async function guideSheet({ file = 'guide-old-clothes.png', looks = TEST } = {}) {
  const ref = new Image(); ref.src = '/docs/art-ref/avatar51/gpt/01-a.webp'; await ref.decode();
  const CW = 512, CH = 768, cols = 3, rows = Math.ceil(looks.length / cols);
  const out = document.createElement('canvas'); out.width = cols * CW; out.height = rows * CH + 40;
  const g = out.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height);
  for (const [i, [lab, o]] of looks.entries()) {
    const look = { ...DEFAULT_LOOK, ...o };
    const KEEP = new Set(['top', 'bottom', 'dress', 'shoes', 'legs', 'hand', 'neck', 'acc', 'outer']), drop = new Set(layersOf(look, { dir: 'front' }).map((l) => l.name).filter((n) => !KEEP.has(n)));
    const cv = await newBody(look, { drop });
    const x0 = (i % cols) * CW, y0 = Math.floor(i / cols) * CH;
    g.globalAlpha = 0.35; g.drawImage(ref, x0, y0, CW, CH); g.globalAlpha = 1;
    // 옷 알파의 테두리만 색선
    const d = cv.getContext('2d').getImageData(0, 0, 1024, 1536).data, e = document.createElement('canvas'); e.width = 1024; e.height = 1536; const eg = e.getContext('2d'), ed = eg.createImageData(1024, 1536);
    const A = (j) => d[j * 4 + 3] >= 100;
    for (let y = 1; y < 1535; y++) for (let x = 1; x < 1023; x++) { const j = y * 1024 + x; if (A(j) && (!A(j - 1) || !A(j + 1) || !A(j - 1024) || !A(j + 1024))) for (const k of [j, j + 1, j + 1024, j + 1025]) { ed.data[k * 4] = 230; ed.data[k * 4 + 1] = 20; ed.data[k * 4 + 2] = 120; ed.data[k * 4 + 3] = 255; } }
    eg.putImageData(ed, 0, 0); g.drawImage(e, x0, y0, CW, CH);
    g.font = 'bold 16px sans-serif'; g.fillStyle = '#000'; g.fillText(lab, x0 + 8, y0 + 20);
  }
  g.font = '15px sans-serif'; g.fillStyle = '#333'; g.fillText('흐린 그림 = 확정 원본 01-a, 자홍 선 = 옛 옷을 01-a 몸 값(tools/bodytarget.js)으로 옮긴 자리 (안내선, 최종 그림 아님)', 10, rows * CH + 26);
  await fetch(`http://127.0.0.1:5199/?p=avatar51/synchro/${file}&b64=1`, { method: 'POST', body: out.toDataURL().split(',')[1] });
}
