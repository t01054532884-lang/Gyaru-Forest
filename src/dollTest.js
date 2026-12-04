// 🎎 2D 종이인형 45조합 자동 캡처·점검 (기획 15번 4장 합격 기준 ⭐1)
// 열기: 주소에 ?dolltest=1 (게임 대신 이 화면). 머리 3 × 옷 3 × 피부 5 = 45조합을 큰 그림·작은 그림으로 그려
// ① 부품 크기 = 템플릿(1024×1536) ② 발바닥 기준선 y=1480 ±2px ③ 몸 가운데 x=512 ±2px ④ 레이어 빠짐 없음 을 자동 확인하고
// 결과표 + 한 장짜리 PNG(내려받기)를 만든다. 실제 그림이 들어와도 같은 도구로 다시 돌리면 됨.
import { renderDoll, layersOf, BIG, SMALL } from './paperdoll.js';
import { SKIN } from './avatar.js';
import { DEFAULT_MAKEUP } from './face.js';

const HAIRS = [['twin', '#ffe38a'], ['long', '#b0703f'], ['bob', '#3a2a33']];
const OUTFITS = {
  나나: { top: { id: 'crop', color: '#8a5533' }, bottom: { id: 'shorts', color: '#8a5533' }, shoes: { id: 'legwarmer', color: '#fff3c4' }, acc: { id: 'ribbon_brown', color: '#8a5533' }, hand: { id: 'bear_bag' } },
  기본: { top: { id: 'tee', color: '#ff7fbf' }, bottom: { id: 'skirt', color: '#ffffff' }, shoes: { id: 'boots', color: '#ff7fbf' } },
  하트: { top: { id: 'heart_tee', color: '#ffffff' }, bottom: { id: 'pleats', color: '#ff7fbf' }, shoes: { id: 'platform', color: '#2b2230' } },
};

// 캔버스 안 불투명 픽셀의 맨 아래 줄·가운데 (알파 > 40)
function measure(canvas) {
  const { width: W, height: H } = canvas;
  const d = canvas.getContext('2d').getImageData(0, 0, W, H).data;
  let bottom = -1, minX = W, maxX = -1;
  for (let y = H - 1; y >= 0 && bottom < 0; y--) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 40) { bottom = y; break; }
  // 가운데: 다리 높이(1300~1440) 줄들의 왼쪽·오른쪽 끝 평균
  for (let y = Math.round(H * 0.85); y < Math.round(H * 0.93); y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 40) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
  return { bottom, center: (minX + maxX) / 2 };
}

export async function runDollTest() {
  document.body.innerHTML = '';
  document.body.style.cssText = 'margin:0;background:#fff7fb;font-family:sans-serif;overflow:auto;color:#3a2a33';
  const head = document.createElement('div');
  head.style.cssText = 'padding:12px 16px;position:sticky;top:0;background:#fff;border-bottom:2px solid #ffd1e6;z-index:2';
  head.innerHTML = '<b>🎎 2D 종이인형 45조합 점검</b> <span id="dt-sum">그리는 중…</span> <button id="dt-dl" disabled>PNG 내려받기</button>';
  document.body.appendChild(head);
  const grid = document.createElement('div');
  grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;padding:12px';
  document.body.appendChild(grid);
  const T = 140; // 썸네일 폭
  const sheet = document.createElement('canvas'); // 한 장짜리 결과 (가로 15칸 × 세로 3줄)
  sheet.width = 15 * T;
  sheet.height = 3 * (T * 1.5 + 60);
  const sctx = sheet.getContext('2d');
  sctx.fillStyle = '#fff7fb';
  sctx.fillRect(0, 0, sheet.width, sheet.height);
  const rows = [];
  let i = 0;
  for (const [oname, o] of Object.entries(OUTFITS)) {
    for (const [hs, hc] of HAIRS) {
      for (const skin of SKIN) {
        const outfit = { skin, hair: hc, hairStyle: hs, makeup: DEFAULT_MAKEUP, ...o };
        const big = document.createElement('canvas');
        big.width = BIG.w;
        big.height = BIG.h;
        await renderDoll(big, outfit, { size: 'big' });
        const small = document.createElement('canvas');
        small.width = small.height = SMALL.w;
        await renderDoll(small, outfit, { size: 'small' });
        // 기준선·가운데는 몸 레이어로 잼 (통굽 밑창처럼 옷이 발 아래로 조금 내려오는 건 정상 — 아래 '밑창' 칸에 따로 적음)
        const bodyBig = document.createElement('canvas');
        bodyBig.width = BIG.w;
        bodyBig.height = BIG.h;
        await renderDoll(bodyBig, outfit, { size: 'big', only: ['body'] });
        const bodySmall = document.createElement('canvas');
        bodySmall.width = bodySmall.height = SMALL.w;
        await renderDoll(bodySmall, outfit, { size: 'small', only: ['body'] });
        const mb = measure(bodyBig), ms = measure(bodySmall), full = measure(big);
        const layers = layersOf(outfit).map((l) => l.name);
        // 옷은 한 장짜리(실제 그림 나나 세트)일 수 있어서 top 만 있어도 됨
        const need = ['hairBack', 'body', 'top', 'face', 'hairFront'];
        const missing = need.filter((n) => !layers.includes(n));
        const sole = full.bottom - BIG.foot[1];
        const errs = [];
        if (Math.abs(mb.bottom - BIG.foot[1]) > 2) errs.push(`큰 발바닥 y=${mb.bottom}`);
        if (Math.abs(mb.center - BIG.foot[0]) > 2) errs.push(`큰 가운데 x=${mb.center.toFixed(1)}`);
        if (Math.abs(ms.bottom - SMALL.foot[1]) > 2) errs.push(`작은 발바닥 y=${ms.bottom}`);
        if (Math.abs(ms.center - SMALL.foot[0]) > 2) errs.push(`작은 가운데 x=${ms.center.toFixed(1)}`);
        if (missing.length) errs.push('빠진 레이어 ' + missing.join(','));
        rows.push({ oname, hs, skin, errs });
        // 화면 칸
        const cell = document.createElement('div');
        cell.style.cssText = `background:#fff;border:2px solid ${errs.length ? '#ff4d6d' : '#bfe8d0'};border-radius:10px;padding:4px;font-size:11px;text-align:center`;
        const thumb = document.createElement('canvas');
        thumb.width = T;
        thumb.height = T * 1.5;
        thumb.getContext('2d').drawImage(big, 0, 0, T, T * 1.5);
        const sm = document.createElement('canvas');
        sm.width = sm.height = 64;
        sm.getContext('2d').drawImage(small, 0, 0, 64, 64);
        cell.append(thumb, sm, Object.assign(document.createElement('div'), { textContent: `${oname}·${hs}·${skin}${sole > 2 ? ` · 밑창 +${sole}px` : ''}` }), Object.assign(document.createElement('div'), { textContent: errs.length ? '❌ ' + errs.join(' / ') : '✅', style: `color:${errs.length ? '#e0306e' : '#2fae5f'}` }));
        grid.appendChild(cell);
        // 한 장짜리
        const col = i % 15, row = Math.floor(i / 15);
        const y0 = row * (T * 1.5 + 60);
        sctx.drawImage(big, col * T, y0, T, T * 1.5);
        sctx.drawImage(small, col * T + T / 2 - 24, y0 + T * 1.5 + 4, 48, 48);
        if (errs.length) {
          sctx.strokeStyle = '#ff4d6d';
          sctx.lineWidth = 4;
          sctx.strokeRect(col * T + 2, y0 + 2, T - 4, T * 1.5 + 54);
        }
        i++;
        document.getElementById('dt-sum').textContent = `${i}/45 그림…`;
      }
    }
  }
  const bad = rows.filter((r) => r.errs.length);
  document.getElementById('dt-sum').textContent = `45조합 중 통과 ${45 - bad.length} · 어긋남 ${bad.length} (기준: 발바닥·가운데 ±2px, 레이어 빠짐 0)`;
  const dl = document.getElementById('dt-dl');
  dl.disabled = false;
  dl.onclick = () => {
    const a = document.createElement('a');
    a.download = 'doll-45.png';
    a.href = sheet.toDataURL('image/png');
    a.click();
  };
  window.__dollTest = { rows, pass: 45 - bad.length, sheet };
  return window.__dollTest;
}
