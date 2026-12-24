// 51 확인 시트 헬퍼 (3팀) — 개발 서버 ?a51=1 페이지의 브라우저 콘솔에 이 파일 내용을 붙여 넣음 (새로고침하면 다시 붙여 넣기)
//   저장: saver.cjs 가 켜져 있어야 함 (기본 http://127.0.0.1:5199). 다른 포트면 아래 SAVER 를 바꿈
//   __S(name, cells, cols, src, W, H, bg?) — 큰 그림(1024×1536)을 칸마다 그려 한 장으로 → face51/<name>.png
//     cells = [[outfit, opts], ...] (outfit 은 기본 피부 · 머리 · 흰 티 위에 덮어씀, opts = renderDoll51 옵션 { dir: 'back' } 등)
//     src = 큰 그림에서 잘라 올 칸 [x, y, w, h] 또는 (opts, outfit) => [x, y, w, h], W · H = 시트 한 칸 크기
//   __P(name, canvas) — 직접 그린 캔버스를 face51/<name>.png 로 (작은 그림 · 네일숍 손 등)
//   색은 6자리 hex 로 ('#fff' 처럼 3자리면 기본색으로 바뀜)
const SAVER = 'http://127.0.0.1:5199';
window.__P = async (name, c) => (await fetch(SAVER + '/?p=face51/' + name + '.png&b64=1', { method: 'POST', body: c.toDataURL() })).text();
window.__S = async (name, cells, cols, src, W, H, bg = '#f4eef3') => {
  const M = await import('/src/paperdoll51.js');
  const big = document.createElement('canvas'); big.width = 1024; big.height = 1536;
  const S = document.createElement('canvas'); S.width = cols * (W + 4); S.height = Math.ceil(cells.length / cols) * (H + 4);
  const g = S.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, S.width, S.height);
  let i = 0;
  for (const [o, op] of cells) {
    await M.renderDoll51(big, { skin: '#f6c7a8', hair: '#3a2a26', top: { id: 'tee', color: '#ffffff' }, ...o }, { size: 'big', ...op });
    const s = typeof src === 'function' ? src(op, o) : src;
    g.drawImage(big, ...s, (i % cols) * (W + 4), Math.floor(i / cols) * (H + 4), W, H);
    i++;
  }
  return window.__P(name, S);
};
// 작은 그림(마을 256) 한 칸: const cv = document.createElement('canvas'); cv.width = cv.height = 256;
//   await (await import('/src/paperdoll51.js')).renderDoll51(cv, outfit, { size: 'small', dir }); → drawImage(cv, 64, 0, 128, 256, ...)
// 네일숍 손: const N = await import('/src/nail51.js'); await N.nail51Ready(); (큐빅이면 await N.nail51GemReady(nail))
//   N.drawHand51(canvas, nail, { zoom, skin, gem }) — 캔버스 비율 = N.nail51Aspect(zoom)
'sheet51 ready';
