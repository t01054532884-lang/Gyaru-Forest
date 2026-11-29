// 얼굴 = 머리 앞쪽에 씌우는 캔버스 텍스처. 메이크업을 레이어로 그린다.
// 캔버스 좌표 ↔ 3D 위치 (머리 반지름 0.3, 가로 1.6rad · 세로 0.3π~0.75π 구간)
export const FW = 512, FH = 448;
const EYE_Y = 220, EYE_L = 142, EYE_R = 370, MOUTH_Y = 329, BROW_Y = 136, CHEEK_Y = 300;

// ── 화장품 데이터 ─────────────────────────────
const C = (c, n) => ({ c, n });
export const LENS = [C('#3a2a33', '블랙'), C('#7a4a2a', '브라운'), C('#8d8f99', '그레이'), C('#4aa3ff', '블루'), C('#ff6fb5', '핑크'), C('#9b6bff', '바이올렛'), C('#3fbf9a', '에메랄드')];
const SHADOW = [C('#ff9ec4', '핑크'), C('#ffb38a', '피치'), C('#c98a5e', '브라운'), C('#c9a0ff', '라벤더'), C('#ffd54a', '골드'), C('#4a3a4a', '스모키'), C('#7fd0ff', '아쿠아')];
const BROW = [C('#3a2a33', '흑갈'), C('#6b4a3a', '갈색'), C('#b0703f', '밝은 갈색'), C('#e8c070', '금발')];
const BLUSH = [C('#ff9ec4', '핑크'), C('#ff8a7a', '코랄'), C('#ff5a7a', '레드'), C('#c9a0ff', '라벤더'), C('#ffb38a', '피치')];
const LIP = [C('#e0607e', '로즈'), C('#d9a08a', '누드'), C('#ff7a6a', '코랄'), C('#ff6fb5', '핑크'), C('#c4123a', '체리'), C('#e8202a', '레드'), C('#8a3a8a', '플럼')];

export const MAKEUP_CATS = [
  { id: 'lens', name: '렌즈', icon: '👁️', price: 30, fields: [{ key: 'lens', type: 'color', options: LENS }] },
  { id: 'shadow', name: '아이섀도', icon: '🎨', price: 25, fields: [{ key: 'shadow', type: 'style', options: { none: '없음', soft: '은은하게', deep: '진하게' } }, { key: 'shadowColor', type: 'color', options: SHADOW }] },
  { id: 'liner', name: '아이라인', icon: '✒️', price: 20, fields: [{ key: 'liner', type: 'style', options: { none: '없음', basic: '기본', cat: '고양이 윙', gyaru: '갸루 풀라인' } }] },
  { id: 'lashes', name: '속눈썹', icon: '🦋', price: 30, fields: [{ key: 'lashes', type: 'style', options: { basic: '기본', volume: '풍성', doll: '인형 속눈썹' } }] },
  { id: 'brow', name: '눈썹', icon: '〰️', price: 15, fields: [{ key: 'brow', type: 'style', options: { natural: '자연', straight: '일자', thin: '얇은 아치' } }, { key: 'browColor', type: 'color', options: BROW }] },
  { id: 'blush', name: '블러셔', icon: '🌸', price: 20, fields: [{ key: 'blush', type: 'style', options: { none: '없음', round: '동글', slant: '사선', nose: '갸루 코블러셔' } }, { key: 'blushColor', type: 'color', options: BLUSH }] },
  { id: 'lip', name: '립', icon: '💄', price: 25, fields: [{ key: 'lip', type: 'style', options: { basic: '기본', matte: '풀립 매트', gradient: '그라데이션', glossy: '글로시' } }, { key: 'lipColor', type: 'color', options: LIP }] },
  { id: 'glitter', name: '글리터', icon: '✨', price: 40, fields: [{ key: 'glitter', type: 'style', options: { none: '없음', on: '반짝반짝' } }] },
  { id: 'sticker', name: '페이스 스티커', icon: '💗', price: 15, fields: [{ key: 'sticker', type: 'style', options: { none: '없음', heart: '하트', star: '별', tear: '눈물점', hearts: '하트 3개' } }] },
];

// 이 값으로 바꾸는 건 "지우기"라서 돈이 안 듦
export const REMOVE_VALUES = { shadow: 'none', liner: 'none', blush: 'none', glitter: 'none', sticker: 'none' };

export const BARE_MAKEUP = {
  lens: '#3a2a33', shadow: 'none', shadowColor: '#ff9ec4', liner: 'none', lashes: 'basic',
  brow: 'natural', browColor: '#6b4a3a', blush: 'none', blushColor: '#ff9ec4',
  lip: 'basic', lipColor: '#e0607e', glitter: 'none', sticker: 'none',
};
export const DEFAULT_MAKEUP = { ...BARE_MAKEUP, liner: 'basic', blush: 'round' };

// 고른 값의 이름 (영수증용)
export function valueName(cat, mk) {
  const parts = [];
  for (const f of cat.fields) {
    const v = mk[f.key];
    if (f.type === 'style') parts.push(f.options[v]);
    else {
      const style = cat.fields.find((x) => x.type === 'style');
      if (style && REMOVE_VALUES[style.key] === mk[style.key]) continue;
      parts.push(f.options.find((o) => o.c === v)?.n || '');
    }
  }
  return parts.join(' ');
}

// 바뀐 카테고리 = 쓴 화장품 (지우기는 무료)
export function usedCosmetics(base, draft) {
  const used = [];
  for (const cat of MAKEUP_CATS) {
    const changed = cat.fields.some((f) => base[f.key] !== draft[f.key]);
    if (!changed) continue;
    const style = cat.fields.find((f) => f.type === 'style');
    if (style && REMOVE_VALUES[style.key] === draft[style.key]) continue;
    // 맨얼굴 상태로 되돌린 것도 무료 (클렌징)
    if (cat.fields.every((f) => draft[f.key] === BARE_MAKEUP[f.key])) continue;
    used.push({ cat, label: valueName(cat, draft) });
  }
  return used;
}

// ── 그리기 ────────────────────────────────────
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function softBlob(ctx, x, y, rx, ry, color, a, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, hexA(color, a));
  g.addColorStop(1, hexA(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function heart(ctx, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 20, s / 20);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.bezierCurveTo(-14, -4, -8, -16, 0, -8);
  ctx.bezierCurveTo(8, -16, 14, -4, 0, 6);
  ctx.fill();
  ctx.restore();
}

function star(ctx, x, y, r, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.fill();
  ctx.restore();
}

function drawEye(ctx, cx, cy, out, m) {
  const ink = '#2b2230';
  // 아이섀도
  if (m.shadow !== 'none') {
    const a = m.shadow === 'deep' ? 0.85 : 0.5;
    softBlob(ctx, cx + out * 8, cy - 28, 66, 44, m.shadowColor, a);
    if (m.shadow === 'deep') softBlob(ctx, cx + out * 30, cy - 10, 36, 30, m.shadowColor, 0.7);
  }
  // 흰자 + 렌즈(홍채) + 동공 + 하이라이트
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 40, 50, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(0, cy - 44, 0, cy + 48);
  g.addColorStop(0, '#1d1620');
  g.addColorStop(0.45, m.lens);
  g.addColorStop(1, hexA(m.lens, 0.85));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 33, 45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#140e16';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 6, 14, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - out * 11, cy - 14, 10, 0, Math.PI * 2);
  ctx.arc(cx + out * 10, cy + 20, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // 위쪽 라인 (기본 두께) + 아이라인
  const lw = { none: 5, basic: 8, cat: 9, gyaru: 11 }[m.liner];
  ctx.strokeStyle = ink;
  ctx.lineCap = 'round';
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2, 42, 52, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  if (m.liner === 'cat' || m.liner === 'gyaru') {
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(cx + out * 34, cy - 30);
    ctx.lineTo(cx + out * (m.liner === 'gyaru' ? 70 : 64), cy - (m.liner === 'gyaru' ? 30 : 42));
    ctx.lineTo(cx + out * 40, cy - 12);
    ctx.fill();
  }
  if (m.liner === 'gyaru') {
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 41, 51, 0, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }

  // 속눈썹
  const n = { basic: 3, volume: 6, doll: 8 }[m.lashes];
  const len = { basic: 14, volume: 18, doll: 22 }[m.lashes];
  ctx.lineWidth = m.lashes === 'basic' ? 4 : 3.5;
  for (let i = 0; i < n; i++) {
    const t = m.lashes === 'basic' ? 0.72 + i * 0.1 : 0.35 + (i / (n - 1)) * 0.6; // 0=안쪽 1=바깥쪽
    const a = Math.PI * 1.5 + out * (t - 0.5) * Math.PI * 0.85;
    const x0 = cx + Math.cos(a) * 42, y0 = cy + 2 + Math.sin(a) * 52;
    const dx = Math.cos(a) + out * 0.5 * t, dy = Math.sin(a) - 0.2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0 + dx * len * 0.6, y0 + dy * len * 0.6, x0 + dx * len + out * 4, y0 + dy * len);
    ctx.stroke();
  }
  if (m.lashes === 'doll') {
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * 0.5 + out * (i / 4 - 0.3) * Math.PI * 0.6;
      const x0 = cx + Math.cos(a) * 40, y0 = cy + Math.sin(a) * 50;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + Math.cos(a) * 9, y0 + Math.sin(a) * 11);
      ctx.stroke();
    }
  }

  // 눈썹
  ctx.strokeStyle = m.browColor;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (m.brow === 'straight') {
    ctx.lineWidth = 13;
    ctx.moveTo(cx - out * 30, BROW_Y + 6);
    ctx.lineTo(cx + out * 40, BROW_Y + 2);
  } else if (m.brow === 'thin') {
    ctx.lineWidth = 6;
    ctx.moveTo(cx - out * 32, BROW_Y + 10);
    ctx.quadraticCurveTo(cx + out * 12, BROW_Y - 22, cx + out * 46, BROW_Y + 6);
  } else {
    ctx.lineWidth = 10;
    ctx.moveTo(cx - out * 30, BROW_Y + 8);
    ctx.quadraticCurveTo(cx + out * 10, BROW_Y - 10, cx + out * 42, BROW_Y + 4);
  }
  ctx.stroke();
}

export function drawFace(canvas, m) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, FW, FH);

  // 블러셔 (눈보다 먼저)
  if (m.blush === 'round') {
    softBlob(ctx, 82, CHEEK_Y, 54, 38, m.blushColor, 0.75);
    softBlob(ctx, FW - 82, CHEEK_Y, 54, 38, m.blushColor, 0.75);
  } else if (m.blush === 'slant') {
    softBlob(ctx, 74, CHEEK_Y - 12, 64, 28, m.blushColor, 0.7, 0.5);
    softBlob(ctx, FW - 74, CHEEK_Y - 12, 64, 28, m.blushColor, 0.7, -0.5);
  } else if (m.blush === 'nose') {
    softBlob(ctx, FW / 2, 284, 230, 42, m.blushColor, 0.6);
    softBlob(ctx, FW / 2, 282, 60, 26, m.blushColor, 0.55);
  }

  drawEye(ctx, EYE_L, EYE_Y, -1, m);
  drawEye(ctx, EYE_R, EYE_Y, 1, m);

  // 코
  ctx.fillStyle = 'rgba(120,60,60,0.25)';
  ctx.beginPath();
  ctx.ellipse(FW / 2, 280, 4, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // 글리터 (애교살·코끝 반짝이)
  if (m.glitter === 'on') {
    softBlob(ctx, FW / 2, 262, 14, 26, '#ffffff', 0.7);
    let seed = 7;
    const r = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (const cx of [EYE_L, EYE_R]) {
      softBlob(ctx, cx, EYE_Y + 58, 40, 12, '#fff4c4', 0.8);
      for (let i = 0; i < 9; i++) {
        const x = cx - 34 + r() * 68, y = EYE_Y + 52 + r() * 14;
        if (i % 3 === 0) star(ctx, x, y, 6, '#ffe58a');
        else {
          ctx.fillStyle = i % 2 ? '#ffffff' : '#ffd1f0';
          ctx.beginPath();
          ctx.arc(x, y, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // 입술
  const lc = m.lipColor;
  if (m.lip === 'basic') {
    ctx.strokeStyle = lc;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(FW / 2 - 16, MOUTH_Y - 2);
    ctx.quadraticCurveTo(FW / 2, MOUTH_Y + 9, FW / 2 + 16, MOUTH_Y - 2);
    ctx.stroke();
  } else {
    if (m.lip === 'gradient') {
      softBlob(ctx, FW / 2, MOUTH_Y, 30, 16, lc, 1);
    } else {
      ctx.fillStyle = lc;
      ctx.beginPath(); // 윗입술 (하트 모양 큐피드 활)
      ctx.moveTo(FW / 2 - 26, MOUTH_Y);
      ctx.quadraticCurveTo(FW / 2 - 14, MOUTH_Y - 14, FW / 2, MOUTH_Y - 7);
      ctx.quadraticCurveTo(FW / 2 + 14, MOUTH_Y - 14, FW / 2 + 26, MOUTH_Y);
      ctx.quadraticCurveTo(FW / 2, MOUTH_Y + 20, FW / 2 - 26, MOUTH_Y);
      ctx.fill();
      ctx.strokeStyle = hexA('#000000', 0.18);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(FW / 2 - 22, MOUTH_Y);
      ctx.quadraticCurveTo(FW / 2, MOUTH_Y + 3, FW / 2 + 22, MOUTH_Y);
      ctx.stroke();
    }
    if (m.lip === 'glossy') {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.ellipse(FW / 2 - 5, MOUTH_Y + 7, 7, 2.5, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 페이스 스티커
  if (m.sticker === 'heart') heart(ctx, EYE_R + 46, EYE_Y + 66, 22, '#ff3d7f');
  else if (m.sticker === 'star') star(ctx, EYE_R + 44, EYE_Y + 64, 13, '#ffd54a');
  else if (m.sticker === 'tear') {
    ctx.fillStyle = '#3a2a33';
    ctx.beginPath();
    ctx.arc(EYE_R + 26, EYE_Y + 66, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (m.sticker === 'hearts') {
    heart(ctx, EYE_L - 40, EYE_Y + 62, 16, '#ff3d7f');
    heart(ctx, EYE_L - 58, EYE_Y + 80, 11, '#ff7fbf');
    heart(ctx, EYE_L - 26, EYE_Y + 84, 9, '#ff9ec4');
  }
}
