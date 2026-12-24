// 긴소매 윗옷 점 짝 만들기(12/24 need-art) — 립 니트(KNIT, C7) 틀 자리에 같은 이름 원본 점을 줄 폭으로 찾아 출력(fitC 에 붙여 넣음)
//   기준점(손으로): 목 옆 · 목 가운데 y · 어깨 · 겨드랑이 · 소매 끝 바깥 위/아래 · 소매 끝 안 위/아래 · 밑단 모서리 · 밑단 가운데 y
//   사이 점: 바깥 소매선 = 어깨 → 소매 끝 위 0.133/0.444/0.667/0.889, 안 소매선 = 겨드랑이 → 소매 끝 안 위 0.142/0.221/0.567, 옆선 = 겨드랑이 → 밑단 0.27/0.62
//   틀: KNIT 와 같고 밑단만 o.hem(틀 y), 오프숄더(o.off)는 목 옆 · 어깨를 어깨선 아래로(OFFSH 처럼)
const path = require('path'), sharp = require('sharp'); const HF = path.join(__dirname, '../../gpt/hf');
const SPEC = {
  short_padding: { src: 'C20-puffer-ski.webp', cx: 624, neck: [490, 90], neckC: 150, sh: [400, 195], ap: [389, 575], co: [78, 745], cob: [88, 805], cib: [205, 830], ci: [271, 760], hc: [430, 697], hemC: 704, hem: 662 },
  ski_jacket: { src: 'C20-puffer-ski.webp', cx: 624, neck: [490, 885], neckC: 950, sh: [430, 985], ap: [427, 1288], co: [113, 1500], cob: [112, 1565], cib: [225, 1590], ci: [294, 1494], hc: [395, 1585], hemC: 1600, hem: 722 },
  rudolph_knit: { src: 'C29-reindeerknit-browntop.webp', cx: 625, neck: [375, 112], neckC: 102, sh: [338, 196], ap: [420, 452], co: [72, 770], cob: [50, 842], cib: [165, 878], ci: [205, 812], hc: [445, 560], hemC: 575, hem: 650, off: true }, /* 루돌프 니트(C29 위) */
  knit_onepiece: { src: 'C24-knitdress-blacksanta.webp', cx: 668, neck: [428, 64], neckC: 74, sh: [405, 145], ap: [500, 305], co: [250, 562], cob: [226, 620], cib: [305, 666], ci: [343, 606], hc: [458, 782], hemC: 806, hem: 831, off: true, dt: [[440, 664], [387, 745], [365, 833], [512, 843], [512, 656]] }, /* 니트 원피스(C24 위): 옆선 = 허리 · 엉덩이 · 밑단 틀 점 dt */
  cable_knit: { src: 'C21-split-a.png', cx: 624, neck: [365, 150], neckC: 165, sh: [337, 215], ap: [409, 515], co: [78, 738], cob: [72, 800], cib: [190, 835], ci: [318, 740], hc: [435, 630], hemC: 640, hem: 655, off: true },
};
const T = [[477, 471], [512, 488], [432, 494], [403, 512], [378, 575], [350, 645], [316, 712], [302, 742], [296, 782], [346, 792], [354, 758], [382, 705], [417, 642], [432, 622], [442, 603], [444, 622], [446, 650], [444, 692], [512, 694], [512, 570]];
(async () => { const cache = {}; for (const [id, s] of Object.entries(SPEC)) { if (!cache[s.src]) cache[s.src] = await sharp(path.join(HF, s.src)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const { data, info } = cache[s.src]; const W = info.width; const op = (x, y) => data[(Math.round(y) * W + x) * 4 + 3] >= 128;
    const runs = (y) => { const r = []; let st = -1; for (let x = s.cx - 600; x <= s.cx; x++) { const o = x >= 0 && op(x, y); if (o && st < 0) st = x; if ((!o || x === s.cx) && st >= 0) { r.push([st, x - 1]); st = -1; } } return r; };
    const Lo = (y) => runs(y)[0][0], Ri = (y) => runs(y)[0][1], Sd = (y) => { const r = runs(y); return r.length > 1 ? r[1][0] : r[0][0]; }; const lerp = (a, b, t) => a + (b - a) * t; const R = (v) => Math.round(v);
    const P = []; P.push([...s.neck], [s.cx, s.neckC], [...s.sh]);
    for (const t of [0.133, 0.444, 0.667, 0.889]) { const y = R(lerp(s.sh[1], s.co[1], t)); P.push([Lo(y), y]); }
    P.push([...s.co], [...s.cob], [...s.cib], [...s.ci]);
    for (const t of [0.567, 0.221, 0.142]) { const y = R(lerp(s.ap[1], s.ci[1], t)); P.push([Ri(y), y]); }
    P.push([...s.ap]); for (const t of [0.27, 0.62]) { const y = R(lerp(s.ap[1], s.hc[1], t)); P.push([Sd(y), y]); }
    P.push([...s.hc], [s.cx, s.hemC], [s.cx, R(lerp(s.neckC, s.hemC, 0.43))]);
    const tg = T.map((p) => [...p]); const k = (s.hem - 603) / (694 - 603); for (const i of [15, 16, 17, 18]) tg[i][1] = R(603 + (tg[i][1] - 603) * k); tg[19][1] = R(488 + (570 - 488) * (s.hem - 488) / (694 - 488));
    if (s.off) { tg[0] = [400, 510]; tg[1] = [512, 515]; tg[2] = [388, 530]; tg[3] = [380, 548]; }
    if (s.dt) for (let i = 0; i < 5; i++) tg[15 + i] = [...s.dt[i]];
    console.log(id, JSON.stringify(P.map((p, i) => [...tg[i], ...p]))); } })();
