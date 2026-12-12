// 👚 옷 썸네일 (제작자 12/11 "옷 아이콘이 실제 옷이랑 다름 → 아이콘 = 입은 모습 = 이름")
// 종이인형 실제 그림(renderDoll only)에서 그 옷 한 겹만 그 색으로 그려, 그림이 있는 칸만 잘라 정사각 썸네일로.
// thumbUrl(id, color) → Promise<dataURL> (같은 옷·색은 한 번만 만듦). 그림이 없으면 null → 부르는 쪽이 이모지로
import { renderDoll } from './paperdoll.js';
import { CLOTHES } from './avatar.js';

const LAYER = { top: 'top', bottom: 'bottom', dress: 'dress', shoes: 'shoes', legs: 'legs', acc: 'acc', neck: 'neck', hand: 'hand' };
const cache = new Map();
let work = Promise.resolve(); // 큰 캔버스를 한 번에 하나씩만 (폰 메모리)

export function thumbUrl(id, color, px = 128) {
  const c = CLOTHES[id];
  if (!c) return Promise.resolve(null);
  const col = c.fixedColor ? '#ffffff' : color || c.color || c.defColor || '#ffffff';
  const key = `${id}|${col}|${px}`;
  if (!cache.has(key)) {
    const p = (work = work.then(() => make(id, c, col, px)).catch(() => null));
    cache.set(key, p);
  }
  return cache.get(key);
}

async function make(id, c, col, px) {
  const big = document.createElement('canvas');
  big.width = 512; // 큰 그림 1024×1536 의 절반 — 썸네일엔 충분
  big.height = 768;
  const outfit = { [c.kind]: { id, color: col } };
  await renderDoll(big, outfit, { size: 'big', only: [LAYER[c.kind]] });
  const g = big.getContext('2d', { willReadFrequently: true });
  const d = g.getImageData(0, 0, big.width, big.height).data;
  let x0 = big.width, y0 = big.height, x1 = -1, y1 = -1;
  for (let y = 0; y < big.height; y += 2) {
    for (let x = 0; x < big.width; x += 2) {
      if (d[(y * big.width + x) * 4 + 3] > 24) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  big.width = big.height = 0;
  if (x1 < 0) return null;
  // 다시 그려서 자르기 (위에서 크기를 0으로 지워 메모리 반납했으니 작은 캔버스에 한 번 더)
  const src = document.createElement('canvas');
  src.width = 512;
  src.height = 768;
  await renderDoll(src, outfit, { size: 'big', only: [LAYER[c.kind]] });
  const w = x1 - x0 + 2, h = y1 - y0 + 2, side = Math.max(w, h) * 1.12;
  const out = document.createElement('canvas');
  out.width = out.height = px;
  const k = px / side;
  out.getContext('2d').drawImage(src, x0, y0, w, h, (px - w * k) / 2, (px - h * k) / 2, w * k, h * k);
  src.width = src.height = 0;
  return out.toDataURL('image/png');
}
