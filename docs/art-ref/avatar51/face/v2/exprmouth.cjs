// 표정 입 (A5 표정 시트 기준, exprA4 뒤 · expreyes 앞에 실행) → expr_<이름>_orig.png = 기본 눈썹 + 입
//   윙크 = 기본 입 / 활짝 = 벌린 D자 입 + 혀(새로 그림) / 메롱 = 웃는 선 + 내민 혀(새로 그림) / 심쿵 = A4 웃는 입(윗니)을 납작하게
//   새로 그리는 입은 SVG 를 4배로 그려 줄임(가장자리 부드럽게). 선 색은 기본 입 선(96,0,16 근처)과 같은 자두색
const sharp = require('sharp'), path = require('path');
const D2 = path.join(__dirname, '../doll2'); const W = 1024, H = 1536, N = W * H;
const load = (f) => sharp(f).ensureAlpha().raw().toBuffer(); const save = (n, b) => sharp(b, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D2, n + '.png'));
const over = (dst, src) => { for (let j = 0; j < N; j++) { const a = src[j * 4 + 3] / 255; if (!a) continue; const ba = dst[j * 4 + 3] / 255, oa = a + ba * (1 - a); for (let c = 0; c < 3; c++) dst[j * 4 + c] = Math.round((src[j * 4 + c] * a + dst[j * 4 + c] * ba * (1 - a)) / oa); dst[j * 4 + 3] = Math.round(oa * 255); } return dst; };
const BOX = [470, 385, 90, 64], S4 = 4; // 입 그리는 칸(1024 틀 좌표)
const svgLayer = async (body) => { const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${BOX[2] * S4}" height="${BOX[3] * S4}" viewBox="${BOX[0]} ${BOX[1]} ${BOX[2]} ${BOX[3]}">${body}</svg>`);
  const small = await sharp(svg).resize({ width: BOX[2], height: BOX[3], kernel: 'lanczos3' }).ensureAlpha().raw().toBuffer(); const out = Buffer.alloc(N * 4);
  for (let y = 0; y < BOX[3]; y++) for (let x = 0; x < BOX[2]; x++) { const s = (y * BOX[2] + x) * 4, d = ((BOX[1] + y) * W + BOX[0] + x) * 4; for (let c = 0; c < 4; c++) out[d + c] = small[s + c]; } return out; };
const RIM = '#5e0a22', RIM2 = '#a3264c', IN = '#6a1230', TG = '#f27a9c', TG2 = '#e0587c';
// 활짝: 위는 살짝 휜 선, 아래는 깊은 U, 테두리 도톰
const laughSVG = `<defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${TG}"/><stop offset="1" stop-color="${TG2}"/></linearGradient><clipPath id="m"><path d="M490.5,401 C495,402.6 505,403.6 513,403.6 C521,403.6 531,402.6 535.5,401 C537.2,400.6 537.6,402 537.2,403.4 C535,416 527,431 513,431 C499,431 491,416 488.8,403.4 C488.4,402 488.8,400.6 490.5,401 Z"/></clipPath></defs>
  <path d="M490.5,401 C495,402.6 505,403.6 513,403.6 C521,403.6 531,402.6 535.5,401 C537.2,400.6 537.6,402 537.2,403.4 C535,416 527,431 513,431 C499,431 491,416 488.8,403.4 C488.4,402 488.8,400.6 490.5,401 Z" fill="${IN}"/>
  <g clip-path="url(#m)"><ellipse cx="513" cy="431" rx="19" ry="16" fill="url(#t)"/><ellipse cx="507" cy="420" rx="5" ry="2" fill="#ffffff" fill-opacity="0.35"/></g>
  <path d="M490.5,401 C495,402.6 505,403.6 513,403.6 C521,403.6 531,402.6 535.5,401 C537.2,400.6 537.6,402 537.2,403.4 C535,416 527,431 513,431 C499,431 491,416 488.8,403.4 C488.4,402 488.8,400.6 490.5,401 Z" fill="none" stroke="${RIM2}" stroke-width="3.4" stroke-linejoin="round"/>
  <path d="M490.5,401 C495,402.6 505,403.6 513,403.6 C521,403.6 531,402.6 535.5,401 C537.2,400.6 537.6,402 537.2,403.4 C535,416 527,431 513,431 C499,431 491,416 488.8,403.4 C488.4,402 488.8,400.6 490.5,401 Z" fill="none" stroke="${RIM}" stroke-width="1.1" stroke-linejoin="round" transform="translate(0,0.4)"/>`;
// 메롱: 양 끝이 올라간 웃는 선(가운데 도톰 · 끝 가늘게) + 아래로 내민 혀(가운데 홈)
//   12/24 관리자 검수: 혀 1.3배(윗변 가운데 513,406 기준), 혀 · 입선 테두리 = 활짝 입과 같은 RIM2 3.4px + RIM 1.1px
const TK = 1.3, tq = (w) => (w / TK).toFixed(3);
const tongueSVG = `<defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${TG}"/><stop offset="1" stop-color="${TG2}"/></linearGradient></defs>
  <g transform="translate(513,406) scale(${TK}) translate(-513,-406)">
  <path d="M502.5,406 C502.5,419 504,430 513,430 C522,430 523.5,419 523.5,406 Z" fill="url(#t)" stroke="${RIM2}" stroke-width="${tq(3.4)}" stroke-linejoin="round"/>
  <path d="M502.5,406 C502.5,419 504,430 513,430 C522,430 523.5,419 523.5,406" fill="none" stroke="${RIM}" stroke-width="${tq(1.1)}" transform="translate(0,${tq(0.4)})"/>
  <path d="M513,409.5 C513,413 512.8,416 512.6,419" fill="none" stroke="${RIM2}" stroke-width="${tq(1.6)}" stroke-linecap="round"/>
  <ellipse cx="508" cy="413" rx="2.2" ry="3.5" fill="#ffffff" fill-opacity="0.3"/></g>
  <path d="M488,399.2 C490.5,400 491.5,402 493,403.2 C500,406.2 526,406.2 533,403.2 C534.5,402 535.5,400 538,399.2 C537,401.8 535.5,404.5 533.5,405.8 C526,411.4 500,411.4 492.5,405.8 C490.5,404.5 489,401.8 488,399.2 Z" fill="${RIM2}" stroke="${RIM2}" stroke-width="3.4" stroke-linejoin="round"/>
  <path d="M488,399.2 C490.5,400 491.5,402 493,403.2 C500,406.2 526,406.2 533,403.2 C534.5,402 535.5,400 538,399.2 C537,401.8 535.5,404.5 533.5,405.8 C526,411.4 500,411.4 492.5,405.8 C490.5,404.5 489,401.8 488,399.2 Z" fill="${IN}" stroke="${RIM}" stroke-width="1.1" stroke-linejoin="round" transform="translate(0,0.4)"/>`;
(async () => {
  const brows = await load(path.join(D2, 'brows_orig.png')), mouth = await load(path.join(D2, 'mouth_orig.png'));
  const a4laugh = await load(path.join(D2, 'expr_laugh_orig.png')); // exprA4 결과(눈썹 + A4 웃는 입)
  // A4 웃는 입만 떼기(y > 380)
  const a4m = Buffer.alloc(N * 4); for (let j = 0; j < N; j++) if (((j / W) | 0) > 380) for (let c = 0; c < 4; c++) a4m[j * 4 + c] = a4laugh[j * 4 + c];
  let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (let j = 0; j < N; j++) if (a4m[j * 4 + 3] > 20) { const x = j % W, y = (j / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  // 심쿵: 폭 0.85 · 높이 0.72 로 납작하게, 윗선을 기본 입 윗선 근처(401)에 맞춤
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1; const crop = await sharp(a4m, { raw: { width: W, height: H, channels: 4 } }).extract({ left: x0, top: y0, width: cw, height: ch }).png().toBuffer();
  const nw = Math.round(cw * 0.85), nh = Math.round(ch * 0.72); const sm = await sharp(crop).resize({ width: nw, height: nh, fit: 'fill', kernel: 'lanczos3' }).ensureAlpha().raw().toBuffer();
  const heartM = Buffer.alloc(N * 4); const ox = Math.round(513 - nw / 2), oy = 399; for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) for (let c = 0; c < 4; c++) heartM[((oy + y) * W + ox + x) * 4 + c] = sm[(y * nw + x) * 4 + c];
  for (let j = 0; j < N; j++) if (((j / W) | 0) < 396 && mouth[j * 4 + 3] < 90) mouth[j * 4 + 3] = 0; // 기본 입 위 흐린 점 정리(윙크 입 사본만)
  const sets = { wink: mouth, laugh: await svgLayer(laughSVG), tongue: await svgLayer(tongueSVG), heart: heartM };
  for (const [n, m] of Object.entries(sets)) { const b = over(Buffer.from(brows), m); await save(`expr_${n}_orig`, b); await save(`expr_${n}_mouth_orig`, m); }
  console.log('입', Object.keys(sets).join(' · '), '심쿵 입 크기', nw, nh);
})();
