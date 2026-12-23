// 51 새 체형 시트 (3팀 12/23) — 개발 서버 콘솔: const B = await import('/docs/art-ref/avatar51/tools/bodysheets.js'); await B.compareSheet()
import { newBody } from './bodywarp.js';
import { renderDoll } from '/src/paperdoll.js';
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
      for (const [j, cv] of [a, b].entries()) g.drawImage(cv, 112, 140, 800, 1360, LW + (c * 2 + j) * CW + 12, 30 + r * CH, 190, 323);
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
  put(b, 0, 100, 1024, 1436, 280, 1480, 750);
  put(ref, 255, 540, 290, 780, 590, 1300, 1250); // ② 트윈 (리본 아래 머리 위 590 ~ 통굽 밑 1300, 원본 좌표)
  g.font = 'bold 22px sans-serif'; g.fillStyle = '#000';
  g.fillText('지금 (1 : 2.7)', 170, 40); g.fillText('새 체형 (1 : 3.4, 변형 틀)', 620, 40); g.fillText('4-style-intro ② 트윈', 1140, 40);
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
    g.drawImage(cv, 162, 220, 700, 1300, x + 5, y + 18, 140, 260 * 0.88);
    g.font = '11px sans-serif'; g.fillStyle = '#000'; g.fillText(id, x + 4, y + 12);
  }
  await post(file, out);
  return ids.length;
}
