// 기본 티 · 치마 · 니트 워머 새 모양 (제작자 12/29 "의상 쉐입 리디자인 수정 지침" + 예시 그림 2장, 왼쪽 예시가 최종 기준)
//  티: 허리 덜 잘록 · 가슴은 둥근 그늘 하나 · 뒤는 어깨뼈 주름 / 치마: 주름 간격 똑같이 · 허리밴드 보이게 · A 라인 / 워머: 골지 유지 · 아래로 모이는 주름 · 구름 모양 X
//  몸 · 포즈 · 선 굵기(6px) · 색은 그대로. 전부 벡터로 그림 (티 깃만 wear/A 그림)
// NODE_PATH=server/node_modules node docs/art-ref/avatar51/wear/A2shape/shape.cjs   (wear/A/doll 은 읽기만, 결과는 여기 doll/)
//  그림 이름 knitwarmer: C 의 legwarmer 와 이름이 같아 묶을 때 몸통이 덮어써지고 진주만 떠 있었음
const s = require('sharp'), path = require('path'), fs = require('fs');
const A = path.join(__dirname, '../A/doll/'), O = path.join(__dirname, 'doll/'), W = 1024, H = 1536, LN = '#3f0318';
const RAW = { raw: { width: W, height: H, channels: 4 } };
const ld = async (f) => s(f).ensureAlpha().raw().toBuffer();
const svg = (b) => s(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>
  <filter id="b1" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.2"/></filter><filter id="b3" x="-40%" y="-60%" width="180%" height="220%"><feGaussianBlur stdDeviation="3.2"/></filter></defs>${b}</svg>`)).ensureAlpha().raw().toBuffer();
const over = (d, t) => { for (let i = 0; i < d.length; i += 4) { const a = t[i + 3] / 255; if (!a) continue; const b = d[i + 3] / 255, o = a + b * (1 - a); for (let k = 0; k < 3; k++) d[i + k] = Math.round((t[i + k] * a + d[i + k] * b * (1 - a)) / o); d[i + 3] = Math.round(o * 255); } return d; };
const f1 = (n) => (+n).toFixed(1);
// 회색 톤(마스크, 바탕 198) → 원본 색 그림용 색
const TONE = { white: [[90, 0x9c, 0x5c, 0x78], [140, 0xe2, 0xb6, 0xc4], [198, 0xfc, 0xe6, 0xea], [215, 255, 250, 251]], pink: [[90, 0xb0, 0x3c, 0x68], [140, 0xe4, 0x6a, 0x94], [186, 0xfc, 0x94, 0xb4], [215, 0xff, 0xc4, 0xd6]] };
const tint = (g, P) => { let i = 0; while (i < P.length - 2 && g > P[i + 1][0]) i++; const [p, q] = [P[i], P[i + 1]], u = Math.max(0, Math.min(1, (g - p[0]) / (q[0] - p[0]))); return [1, 2, 3].map((k) => Math.round(p[k] + (q[k] - p[k]) * u)); };
const G = (g) => `rgb(${g},${g},${g})`;
const out = async (name, mask, fixed, pal, keep) => { // keep = 이름별로 위에 얹을 wear/A 조각 (티 깃)
  const m = await svg(mask), l = await svg(fixed), o = Buffer.from(m);
  for (let i = 0; i < o.length; i += 4) if (o[i + 3]) { const c = tint(o[i], TONE[pal]); o[i] = c[0]; o[i + 1] = c[1]; o[i + 2] = c[2]; }
  over(o, l); const R = { mask: m, fixed: l, orig: o };
  for (const k of Object.keys(R)) { if (keep) await keep(R[k], k); await s(R[k], RAW).png().toFile(O + `${name}_${k}.png`); }
  return R; };

// 가늘게 빠지는 접힌 그늘: (x0,y0) → (x1,y1), dip = 가운데 처짐, w = 가운데 두께
const crease = (x0, y0, x1, y1, dip, w, g, f = 'b1') => { const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + dip; return `<path d="M${f1(x0)} ${f1(y0 - w * 0.35)} Q${f1(mx)} ${f1(my - w * 0.3)} ${f1(x1)} ${f1(y1)} Q${f1(mx)} ${f1(my + w)} ${f1(x0)} ${f1(y0 + w * 0.65)} Z" fill="${G(g)}" filter="url(#${f})"/>`; };

// 흰옷은 톤 168 위가 다 흰색으로 칠해져서(ramp) 옅은 그늘이 사라짐 → 옅은 그늘만 by 만큼 진하게
const deepen = (m, by) => m.replace(/rgb\((\d+),\1,\1\)/g, (q, g) => (+g >= 140 && +g <= 170 ? G(+g - by) : q));

// ── 티 ────────────────────────────────────────────────
const tee = (bk, CX) => {
  const MIR = 'transform="matrix(-1 0 0 1 1029 0)"', move = (b) => `<g transform="translate(${CX - 514.5} 0)">${b}</g>`, both = (b) => move(`${b}<g ${MIR}>${b}</g>`);
  const slv = `C476 474 462 476 447 480 C432 484 421 496 412 512 ${bk ? 'C401 530 387 545 374 560' : 'C402 530 390 545 378 561'}`, slb = bk ? 'C391 581 416 598 448 605' : 'C393 581 412 596 438 603';
  // 허리(640)에서 자연스럽게 들어가고, 바로 밑에서 천이 살짝 접힘
  const side = bk ? 'C446 612 446 618 447 625 C448 631 449 636 449 641 C449 645 446.5 647 446.5 651 C446.5 659 443 667 439 674 C431 687 420 699 411 710' : 'C439.5 607 440.5 611 441.5 615 C444.5 624 446.5 632 446.5 641 C446.5 652 443 663 437 674 C430 686 420 698 411 710';
  const hem = 'C440 727 480 730.5 514.5 730.5', half = `M486 470 ${slv} ${slb} ${side} ${hem} L516 730.5 L516 474 ${bk ? 'C504 474 496 473 486 470' : 'L516 478 L492 478'} Z`;
  const arm = bk ? 'M453 540 C451.5 556 450.5 574 450 590 L448 605' : 'M442 533 C438 546 436 559 436 573 C436 586 437 597 439 605';
  const taper = bk ? 'M450 508 C452 518 451 530 450 541 L456 541 C456 530 454 518 450 508 Z' : 'M455 510 C448 516 443 525 439.4 533 L444.6 535 C447 526 450 518 455 510 Z';
  const clip = `<clipPath id="t"><path d="${half}"/></clipPath>`;
  const C = (...a) => crease(...a);
  // 앞: 겨드랑이 작은 접힘 하나뿐. 가슴 그늘 · 허리 주름 · 밑단 박음선 없음 (제작자 12/29 "형태 교정" 1단계). m = 오른쪽
  const sh = (m) => bk
    ? `
       ${m ? C(486, 540, 466, 580, 8, 7, 150) + C(474, 566, 460, 594, 6, 4, 154) : C(487, 543, 467, 585, 8, 7, 150) + C(476, 571, 461, 598, 6, 4, 154)}
       ${C(451, 566, 472, 556, 5, 5, 150) + (m ? C(449, 634, 480, 645, 5, 5, 150) + C(445, 662, 470, 675, 4, 5, 154) : C(448, 625, 474, 638, 4, 5, 150) + C(446, 652, 486, 663, 6, 5, 152))}<path d="M480 490 C492 501 504 504 520 504 L520 497 C504 497 492 494 480 490 Z" fill="${G(160)}" filter="url(#b3)"/>`
    : C(441, 547, 461, 538, 4, 4, 154);
  const edge = `<path d="${arm} ${side}" fill="none" stroke="${G(152)}" stroke-width="20" filter="url(#b3)"/>`; // 옆선 안쪽 부드러운 그늘
  const seam = `<path d="M447 483 C443 496 442 510 ${bk ? '447 524' : '444 524'}" fill="none" stroke="${G(118)}" stroke-width="1.8"/><path d="M384 552 C399 570 416 582 ${bk ? '447 591' : '431 588'}" fill="none" stroke="${G(136)}" stroke-width="1.6"/>
    ${bk ? C(449, 548, 434, 600, 4, 9, 150) : C(436, 540, 420, 588, 3, 10, 150)}${C(442, 512, 430, 548, 3, 5, 154)}` + (bk ? `<path d="M474 478 C482 484 496 487 520 487" fill="none" stroke="${G(118)}" stroke-width="1.8"/>` : `<path d="M471 476 C476 490 494 498.5 520 498.5" fill="none" stroke="${G(118)}" stroke-width="1.8"/>`);
  const st = `<path d="M415 699 C444 714.5 480 718.5 520 718.5" fill="none" stroke="${G(140)}" stroke-width="1.8"/>`;
  const inner = (m) => `<path d="${half}" fill="${G(198)}"/><g clip-path="url(#t)">${edge + sh(m) + seam + (bk ? st : '')}</g>`;
  const mask = clip + move(`${inner(false)}<g ${MIR}>${inner(true)}</g>`);
  const P = `fill="none" stroke="${LN}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"`;
  const fixed = both(`${bk ? `<path d="M486 470 C496 473 504 474 514.5 474" ${P}/>` : ''}<path d="M486 470 ${slv} ${slb}" ${P}/><path d="${arm} ${side} ${hem}" ${P}/><path d="${taper}" fill="${LN}" stroke="${LN}" stroke-width="1"/>`);
  return [deepen(mask, 16), fixed]; };

// ── 티 앞 (제작자 12/29 수정본 guide/tee_front.png): 바깥선은 수정본에서 잰 자리로 새로 긋고, 은은한 명암은 수정본 밝기를 그대로 옮김 ─────────
//  수정본 1px = 330/490 칸, 왼쪽 위 = (350, 455)
const teeShape = () => {
  const CX = 514.4, MIR = `transform="matrix(-1 0 0 1 ${2 * CX} 0)"`, both = (b) => `${b}<g ${MIR}>${b}</g>`;
  const sh = 'M479 472 C474 471 469 474 463 476.5 C455 479.5 443 481.5 435 485.5 C424 491 416 501 409.5 512 C400 528 390 545 378 561', sl = 'C391 578 411 595 438 603.5';
  const sd = 'C440 610 441 617 442 624 C443.5 632 444.5 638 444 643 C443.5 647 440.5 648 440.5 652 C440.5 656 441 658 439.5 661 C436 667 425 684 418 697 L411 710', hm = `C440 726 478 731 ${CX} 731`, nk = `C484 485 497 490.3 ${CX} 490.3`;
  return { CX, both, sh, sl, sd, hm, nk }; };
// 수정본(guide/*.png)의 은은한 명암을 밝기 그대로 옮김
const teeTone = async (guide, half, neck, BASE = 240, skip = () => false, dark = 203) => { const { CX, both } = teeShape();
  const area = await svg(both(`<path d="${half}" fill="#fff"/>`)), core = await svg(both(`<path d="${half}" fill="#fff"/>`) + both(`<path d="${half}" fill="none" stroke="#000" stroke-width="12"/><path d="M${CX} ${neck} L${CX} 725" stroke="#fff" stroke-width="16"/>`)); // 선 근처는 안 읽음
  const g = await s(path.join(__dirname, 'guide/' + guide)).resize(330, 320, { kernel: 'lanczos3' }).removeAlpha().raw().toBuffer(), N = W * H, v = new Float32Array(N).fill(-1);
  const lumAt = (x, y) => { const X = x - 350, Y = y - 455; if (X < 0 || Y < 0 || X >= 330 || Y >= 320) return 0; const i = (Y * 330 + X) * 3; return 0.3 * g[i] + 0.59 * g[i + 1] + 0.11 * g[i + 2]; };
  for (let y = 456; y < 740; y++) for (let x = 351; x < 680; x++) { const k = y * W + x; if (core[k * 4] < 250 || core[k * 4 + 3] < 250 || skip(x, y, lumAt(x, y)) === true) continue; const sv = skip(x, y, lumAt(x, y)); if (sv) { v[k] = sv; continue; } let ok = true; for (let a = -2; a <= 2 && ok; a++) for (let b = -2; b <= 2; b++) if (lumAt(x + b, y + a) < dark) { ok = false; break; } if (ok) v[k] = lumAt(x, y); } // 진한 선 · 봉제선 자리는 비우고
  let left = 1; for (let n = 0; n < 60 && left; n++) { left = 0; const add = []; for (let y = 456; y < 740; y++) for (let x = 351; x < 680; x++) { const k = y * W + x; if (v[k] >= 0 || !area[k * 4 + 3]) continue; let t = 0, c = 0; for (const q of [k - 1, k + 1, k - W, k + W, k - W - 1, k - W + 1, k + W - 1, k + W + 1]) if (v[q] >= 0) { t += v[q]; c++; } if (c) add.push([k, t / c]); else left++; } for (const [k, t] of add) v[k] = t; } // 옆 칸 밝기로 메움
  // 밝기 → 톤: 바탕은 198, 그늘은 169 아래 (ramp 는 170~207 을 모두 바탕색으로 칠함)
  const m = Buffer.alloc(N * 4), o = Buffer.alloc(N * 4), R = 3; for (let y = 457; y < 739; y++) for (let x = 352; x < 679; x++) { const k = y * W + x, a = area[k * 4 + 3]; if (!a) continue;
    let t = 0, c = 0; for (let p = -R; p <= R; p++) for (let q = -R; q <= R; q++) { const w = v[k + p * W + q], z = Math.exp(-(p * p + q * q) / 5); if (w >= 0) { t += w * z; c += z; } } // 압축 얼룩 지우기
    const d = Math.max(0, 1 - (c ? t / c : BASE) / BASE - 0.014), e = Math.min(1, d / 0.1), l = d ? Math.round(170 - 175 * d) : 198;
    m[k * 4] = m[k * 4 + 1] = m[k * 4 + 2] = l; m[k * 4 + 3] = a; [[0xfc, 0xea], [0xe6, 0xc6], [0xea, 0xd4]].forEach(([p, q], n) => { o[k * 4 + n] = Math.round(p + (q - p) * e); }); o[k * 4 + 3] = a; }
  return { m, o }; };
const teeFront = async () => {
  const { CX, both, sh, sl, sd, hm, nk } = teeShape();
  const half = `${sh} ${sl} ${sd} ${hm} L${CX + 1.5} 731 L${CX + 1.5} 490.3 L${CX} 490.3 C497 490.3 484 485 479 472 Z`;
  const { m, o } = await teeTone('tee_front.png', half, 495);
  const seams = (both(`<g fill="none" stroke-linecap="round"><path d="M433.5 489 C434 505 437 520 439.3 531" stroke="${G(122)}" stroke-width="1.7"/><path d="M388 555.5 C402 572 416 581 430 586.5" stroke="${G(130)}" stroke-width="1.6"/><path d="M468 479.5 C474 496 493 503.8 ${CX + 1} 503.8" stroke="${G(122)}" stroke-width="1.8"/><path d="M421.5 698 C448 712 482 717.8 ${CX + 1} 717.8" stroke="${G(136)}" stroke-width="1.6"/></g>`)); over(m, await svg(seams)); over(o, await svg(seams.replace(/rgb\(\d+,\d+,\d+\)/g, '#c795aa')));
  const P = `fill="none" stroke="${LN}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"`;
  // 겨드랑이 → 소매 끝 안쪽 선: 검은 굵은 선 대신 가늘고 연하게
  const fixed = await svg(both(`<path d="M447 522 C437 537 429.5 553 429.8 570 C430 582 434 593 437 604 L440 603 C436.5 592 433.2 582 433 570 C432.8 554 438.5 539 447 522 Z" fill="#8d5a70"/><path d="${sh} ${sl} ${sd} ${hm}" ${P}/><path d="M479 472 ${nk}" ${P.replace('"6"', '"4.5"')}/>`));
  over(o, fixed);
  for (const [k, b] of [['mask', m], ['fixed', fixed], ['orig', o]]) await s(b, RAW).png().toFile(O + `tee_${k}.png`); };

// ── 티 뒤 (제작자 12/29 2단계): 어깨 · 소매 · 허리 · 밑단은 확정된 앞모습 선을 그대로(뒤 몸에 맞춰 4칸 왼쪽). 목둘레 · 겨드랑이 선은 예시(뒤)대로, 목 뒤 그늘 · 허리 주름은 제작자가 준 예시(뒤) 큰 그림 guide/tee_back.png 밝기 그대로
const teeBack = async () => {
  const { CX, both, sh, sl, sd, hm } = teeShape(), DX = 4;
  const nk = `C487 478.5 499 481 ${CX} 481`, half = `${sh} ${sl} ${sd} ${hm} L${CX + 1.5} 731 L${CX + 1.5} 481 L${CX} 481 C499 481 487 478.5 479 472 Z`;
  const { m, o } = await teeTone('tee_back.png', half, 487, 236, (x, y, l) => {
    const u = Math.abs(x - CX), arm = 87 - Math.max(0, y - 510) * 0.106, q = u - arm; // 소매: 겨드랑이 선 바깥은 깨끗한 바탕 + 선 옆 옅은 그늘만
    if (y < 612 && q > 0) { const t = Math.max(0, 1 - q / (3 + Math.max(0, y - 528) * 0.24)); return 236 - 24 * t * t * (3 - 2 * t) * Math.min(1, Math.max(0, y - 522) / 25); }
    // 등판은 평평하게: 가슴 밑선처럼 보이던 둥근 그늘은 안 옮김. 가운데는 바탕색, 겨드랑이 아래 ~ 허리 가장자리만 아주 옅게 (제작자 12/29)
    const top = Math.min(1, Math.max(0, (y - 520) / 6)), low = Math.min(1, Math.max(0, (654 - y) / 16)), flat = top * low;
    if (flat > 0) { const e = (y < 604 ? arm : 75 - Math.min(1, (y - 604) / 36) * 3) - u, t = Math.max(0, 1 - e / 20), c = 236 - 15 * t * t * (3 - 2 * t) * Math.min(1, Math.max(0, (y - 552) / 40)); return flat === 1 || l > 244 || l < 190 ? c : c * flat + l * (1 - flat); }
    return l > 244 || (y > 596 && y < 660 && u > 62 && l > 224) || (y > 703 && y < 722) || (y < 612 && q > -3); }, 188);
  const seams = both(`<g fill="none" stroke-linecap="round"><path d="M388 555.5 C402 572 416 581 430 586.5" stroke="${G(130)}" stroke-width="1.6"/><path d="M466 478.5 C476 490 494 494.5 ${CX + 1} 494.5" stroke="${G(122)}" stroke-width="1.8"/><path d="M421.5 698 C448 712 482 717.8 ${CX + 1} 717.8" stroke="${G(136)}" stroke-width="1.6"/></g>`); over(m, await svg(seams)); over(o, await svg(seams.replace(/rgb\(\d+,\d+,\d+\)/g, '#c795aa')));
  const P = `fill="none" stroke="${LN}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"`;
  const fixed = await svg(both(`<path d="M427 497 C427.5 530 431.5 570 437 604 L440.5 603 C434 570 429 530 427 497 Z" fill="#8d5a70"/><path d="${sh} ${sl} ${sd} ${hm}" ${P}/><path d="M479 472 ${nk}" ${P.replace('"6"', '"4.5"')}/>`));
  over(o, fixed);
  const left = (b) => { const r = Buffer.alloc(b.length); for (let y = 0; y < H; y++) b.copy(r, y * W * 4, (y * W + DX) * 4, (y + 1) * W * 4); return r; };
  for (const [k, b] of [['mask', m], ['fixed', fixed], ['orig', o]]) await s(left(b), RAW).png().toFile(O + `back_tee_${k}.png`); };

// ── 치마: 판 7장, 주름 자리 · 폭 · 길이는 예시에서 잰 값. 앞뒤 같은 식. 그늘은 옅게 (제작자 12/29 3단계) ─────────
const skirt = (CX) => {
  const BY = (u) => 730 - 19 * u * u, HY = (u) => 876 - 69 * Math.pow(Math.abs(u), 2.1), k = 0.86;
  const P = (u, t) => [CX + u * (109 + 63 * Math.pow(t, k)), BY(u) + (HY(u) - BY(u)) * t];
  const line = (u, a = 0, b = 1) => { const r = []; for (let i = 0; i <= 20; i++) r.push(P(u, a + (b - a) * i / 20)); return r; };
  const J = (r) => r.map((p) => p.map(f1).join(' ')).join(' L'), D = (r) => 'M' + J(r);
  // 주름 6줄 자리 = 예시에서 잰 값 [허리 쪽, 밑단 쪽] (가운데 판이 넓고 옆으로 갈수록 좁음)
  const B = [[-0.93, -0.885], [-0.66, -0.64], [-0.243, -0.226], [0.243, 0.226], [0.66, 0.64], [0.93, 0.885]], pl = ([a, b], off = 0) => { const r = []; for (let i = 0; i <= 20; i++) { const t = i / 20, p = P(a + (b - a) * t, t); r.push([p[0] + off * (0.12 + 0.88 * t), p[1]]); } return r; };
  const WD = 7, hem = []; let u0 = -0.96; const seg = (a, b, w) => { for (let i = 0; i <= 14; i++) { const v = i / 7 - 1, p = P(a + (b - a) * i / 14, 1); hem.push([p[0], p[1] - (w ? (Math.abs(a) > 0.8 ? 1 : 3.5) : Math.abs(a + b) > 1.7 ? 0 : 2 * Math.pow(Math.abs(v), 8))]); } }; // 밑단은 완만한 한 줄 + 주름 자리만 살짝
  for (const [, b] of B) { const c = b + Math.sign(b) * -WD / 172, a = Math.min(b, c), z = Math.max(b, c); seg(u0, a); seg(a + 0.006, z - 0.006, true); u0 = z; } seg(u0, 0.96);
  const band = []; for (let i = 0; i <= 40; i++) { const u = -1 + i / 20; band.push([CX + 109 * u, BY(u)]); }
  const X = (d) => f1(CX + d), top = `M${X(-109)} 711 C${X(-104)} 705 ${X(-95)} 702 ${X(-87)} 692 C${X(-40)} 694 ${X(40)} 694 ${X(87)} 692 C${X(95)} 702 ${X(104)} 705 ${X(109)} 711`;
  const cor = (u) => P(u, 1).map(f1).join(' ');
  const body = `${top} L${J(line(1, 0, 0.93))} Q${cor(1)} ${J(hem.slice().reverse())} Q${cor(-1)} ${J(line(-1, 0, 0.93).reverse())} Z`;
  const hole = `M${X(-84)} 694 C${X(-40)} 709 ${X(40)} 709 ${X(84)} 694 C${X(40)} 696 ${X(-40)} 696 ${X(-84)} 694 Z`;
  let sh = '';
  for (const b of B) { const sg = Math.sign(b[0]), a = pl(b), o = pl(b, -sg * WD); // 접힌 안쪽: 위는 가늘고 아래로 넓어지는 한 줄
    sh += `<path d="${D(a)} L${J(o.slice().reverse())} Z" fill="${G(126)}"/><path d="${D(a)}" fill="none" stroke="${G(96)}" stroke-width="2.4" stroke-linecap="round"/><path d="${D(o)}" fill="none" stroke="${G(112)}" stroke-width="1.2"/>`; }
  const mask = `<clipPath id="k"><path d="${body}"/></clipPath><path d="${body}" fill="${G(198)}"/><g clip-path="url(#k)">
    ${[-1, 1].map((u) => `<path d="${D(line(u))}" fill="none" stroke="${G(172)}" stroke-width="15" filter="url(#b3)"/>`).join('')}${sh}
    <path d="${D(band.map(([x, y]) => [x, y + 3]))}" fill="none" stroke="${G(160)}" stroke-width="7" filter="url(#b1)"/>
    <path d="${top} L${J(band.slice().reverse())} Z" fill="${G(198)}"/><path d="${D(band)}" fill="none" stroke="${G(118)}" stroke-width="2"/><path d="${hole}" fill="${G(134)}" stroke="${G(96)}" stroke-width="2"/></g>`; // 허리밴드 경계는 검은 선 말고 옅은 박음선
  const Q = `fill="none" stroke="${LN}" stroke-linejoin="round" stroke-linecap="round"`;
  return [deepen(mask, 12), `<path d="${body}" ${Q} stroke-width="6"/>`]; };

// ── 니트 워머: 위아래가 뚫린 관 (제작자 12/29). 위 입구는 비워서 몸 그림의 종아리가 보이고, 아래는 신발 입구 고리(y 1270)에 맞닿아 끝남. 스트랩 · 버클(y 1300~)은 안 덮음
//  왼다리만 그리고 뒤집음 (좌우 길이 · 부피 같게). 앞뒤 같은 모양, 리본은 옆 솔기라 앞뒤 다 보임 ─────────
const warmer = (CX) => {
  // 바깥 · 안쪽 옆선 [y, x] (제작자 12/29 4단계, 예시대로): 접어 내린 긴 밴드 + 곧은 몸통 + 아래에서만 큰 접힘 둘. 물결 반복 없음
  const Lo = [[1026, 391], [1042, 388], [1060, 388], [1074, 390], [1083, 394], [1094, 391], [1130, 390], [1165, 387], [1190, 381], [1208, 375], [1221, 376], [1232, 381], [1246, 373], [1266, 369], [1285, 370], [1300, 376]];
  const Li = [[1026, 504], [1042, 504], [1060, 504], [1073, 502], [1082, 498], [1093, 500], [1130, 499], [1165, 500], [1188, 503], [1205, 505], [1218, 503], [1228, 498], [1243, 504], [1266, 506], [1285, 505], [1300, 500]];
  const cr = (E, y) => { let i = 0; while (i < E.length - 2 && y > E[i + 1][0]) i++; const p = (n) => E[Math.max(0, Math.min(E.length - 1, n))], u = Math.max(0, Math.min(1, (y - E[i][0]) / (E[i + 1][0] - E[i][0]))), [a, b, d, e] = [p(i - 1)[1], p(i)[1], p(i + 1)[1], p(i + 2)[1]]; return 0.5 * (2 * b + (d - a) * u + (2 * a - 5 * b + 4 * d - e) * u * u + (3 * b - a - 3 * d + e) * u * u * u); };
  const at = (v, y) => cr(Lo, y) + (cr(Li, y) - cr(Lo, y)) * v, run = (v, a, b, w = 0) => { const r = []; for (let y = a; y <= b; y += 3) r.push([at(v, y) + (w ? w * Math.sin((y - 1148) / 8) * Math.sin(Math.PI * v) : 0), y]); return r; };
  const J = (r) => r.map((p) => p.map(f1).join(' ')).join(' L');
  const btm = 'C380 1306 402 1310 438 1310 C474 1310 496 1306 500 1299'; // 밑단은 신발 스트랩 뒤로 들어감: 신발이 위에 그려져 스트랩 · 버클 · 입구 고리는 그대로 다 보이고 살은 안 보임
  const tube = `M391 1026 L${J(run(0, 1029, 1299))} ${btm} L${J(run(1, 1029, 1296).reverse())} L504 1026 C484 1044 402 1043 391 1026 Z`;
  // 입구: 종아리(x 411~498) 양옆 틈으로만 뒤쪽 니트 안면이 살짝 보임. 종아리 자리는 비움
  const gaps = ['M391 1026 C391 1018 398 1014 412.5 1011.5 L412 1038 C401 1035 394 1031 391 1026 Z', 'M504 1026 C504 1020 502 1017 497.5 1014.5 L496 1033 C500 1030 503 1028 504 1026 Z'], back = ['M391 1026 C391 1018 398 1014 409.5 1012', 'M504 1026 C504 1020 502 1017 499.5 1015'];
  let ribs = ''; for (let i = 1; i < 9; i++) { const v = i / 9; ribs += `<path d="M${J(run(v, 1036, 1077))}" stroke-width="2.4"/><path d="M${J(run(v, 1088, 1190))} L${J(run(v, 1193, 1306, 0.5))}" stroke-width="2.2"/>`; }
  // 큰 접힘 둘: 위는 양옆에서 들어오는 옅은 것, 아래는 끝까지 이어지는 것
  const X = (v, y) => at(v, y), roll = (yo, yi, dip, a, b) => `<path d="M${f1(X(0, yo))} ${yo} Q440 ${(yo + yi) / 2 + dip} ${f1(X(1, yi))} ${yi}" fill="none" stroke="${G(144)}" stroke-width="13" filter="url(#b3)"/>` + crease(X(0, yo), yo, X(a, yo), yo + dip * 0.62, dip * 0.45, 7, 124) + crease(X(1, yi), yi, X(1 - b, yi), yi + dip * 0.7, dip * 0.42, 6, 128);
  const lit = (y, w = 34) => `<ellipse cx="${f1(X(0.5, y))}" cy="${y}" rx="${w}" ry="6.5" fill="${G(202)}" filter="url(#b3)"/>`;
  const folds = lit(1130, 30) + lit(1212, 36) + lit(1264, 40) + crease(X(0, 1207), 1204, X(0.62, 1212), 1213, 7, 7, 136) + crease(X(1, 1197), 1196, X(0.55, 1204), 1205, 5, 6, 142) + roll(1232, 1228, 9, 0.6, 0.36);
  const Q = `stroke-linejoin="round" stroke-linecap="round"`;
  // 리본: 옆 솔기에 달려 앞뒤에서 똑같이 보임
  const LH = 'M381 1108 C371 1101 357 1106 355 1117 C354 1126 363 1127 369 1122 C375 1117 379 1113 381 1108 Z', loops = [`M389 1103 C375 1089 351 1093 345 1112 C341 1129 354 1139 367 1133 C378 1127 386 1115 390 1106 Z`, `M392 1103 C402 1092 419 1095 423 1110 C426 1123 417 1132 407 1128 C398 1123 394 1114 391 1106 Z`], hol = [LH, 'M399 1107 C406 1102 414 1105 415 1112 C416 1119 409 1121 405 1118 C401 1115 399 1111 399 1107 Z'], str = ['M388 1110 C385 1126 377 1144 370 1158', 'M392 1110 C398 1124 401 1142 398 1160'], balls = [[365, 1170]], BR = 14;
  const drop = `<g transform="translate(3 5)" fill="${G(140)}" filter="url(#b1)">${loops.map((d) => `<path d="${d}"/>`).join('')}<path d="${str[1]}" fill="none" stroke="${G(140)}" stroke-width="9"/></g>`; // 니트에 붙은 그림자
  const rbM = `<g fill="${G(190)}" fill-rule="evenodd"><path d="${loops[0]} ${LH}"/><path d="${loops[1]}"/></g><path d="${hol[1]}" fill="${G(140)}"/>${str.map((d) => `<path d="${d}" fill="none" stroke="${G(186)}" stroke-width="6"/>`).join('')}<ellipse cx="390" cy="1105" rx="6.5" ry="8.5" fill="${G(194)}"/>${balls.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${BR}" fill="${G(190)}"/>`).join('')}`;
  const rbL = `<g fill="none" stroke="${LN}" ${Q}>${str.map((d) => `<path d="${d}" stroke-width="10"/>`).join('')}</g>`;
  const rbL2 = `<mask id="kn" maskUnits="userSpaceOnUse" x="300" y="1000" width="200" height="200"><rect x="300" y="1000" width="200" height="200" fill="#fff"/><ellipse cx="390" cy="1105" rx="6.5" ry="8.5" fill="#000"/></mask><g fill="none" stroke="${LN}" ${Q} stroke-width="3.2"><g mask="url(#kn)">${loops.map((d) => `<path d="${d}"/>`).join('')}</g><ellipse cx="390" cy="1105" rx="6.5" ry="8.5"/>${balls.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${BR + 0.5}" stroke-width="3.6"/>`).join('')}</g><g mask="url(#kn)" fill="none" stroke="${LN}" stroke-width="2">${hol.map((d) => `<path d="${d}"/>`).join('')}</g>`;
  const shade = `<g filter="url(#b3)"><path d="M${J(run(0, 1029, 1306))}" fill="none" stroke="${G(142)}" stroke-width="18"/><path d="M${J(run(1, 1029, 1306))}" fill="none" stroke="${G(142)}" stroke-width="22"/></g><path d="M391 1032 C402 1050 484 1051 504 1032" fill="none" stroke="${G(116)}" stroke-width="1.8"/><path d="M372 1306 C400 1296 476 1296 504 1306" fill="none" stroke="${G(138)}" stroke-width="12" filter="url(#b3)"/>
    <path d="M${f1(at(0, 1082))} 1082 Q444 1092 ${f1(at(1, 1082))} 1081 L${f1(at(1, 1088))} 1088 Q444 1104 ${f1(at(0, 1088))} 1089 Z" fill="${G(146)}" filter="url(#b1)"/><path d="M${f1(at(0, 1082))} 1082 Q444 1092 ${f1(at(1, 1082))} 1081" fill="none" stroke="${G(112)}" stroke-width="2.2"/>`;
  const both = (b) => `<g transform="translate(${CX - 512} 0)">${b}<g transform="matrix(-1 0 0 1 1024 0)">${b}</g></g>`;
  const tubeM = `${gaps.map((d) => `<path d="${d}" fill="${G(112)}"/>`).join('')}<path d="${tube}" fill="${G(186)}"/><g clip-path="url(#w)">${shade}${folds}<g fill="none" stroke="${G(112)}" stroke-opacity="0.5">${ribs}</g>${drop}</g>`, tubeL = `<path d="M411 1031 C432 1040 474 1040 497 1029 L497 1022 C474 1032 432 1032 411 1023 Z" fill="${LN}" fill-opacity="0.22"/>${back.map((d) => `<path d="${d}" fill="none" stroke="${LN}" stroke-width="5" stroke-linecap="round"/>`).join('')}<path d="${tube}" fill="none" stroke="${LN}" stroke-width="6" stroke-linejoin="round"/>`;
  return { clip: `<clipPath id="w"><path d="${tube}"/></clipPath>`, both, tubeM, tubeL, rbM, rbL, rbL2, balls }; };

(async () => {
  const collar = (n, cx, ry) => async (d, k) => { const a = await ld(A + `${n}_${k}.png`); for (let y = 0; y < 506; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, u = (x - cx) / 34, v = (y - 466) / ry; if (u * u + v * v < 1 || (y < 474 && Math.abs(x - cx) < 29)) a.copy(d, i, i, i + 4); } };
  await teeFront(); await teeBack();
  await out('skirt', ...skirt(513), 'white'); await out('back_skirt', ...skirt(511), 'white');
  for (const bk of [false, true]) { const n = bk ? 'back_knitwarmer' : 'knitwarmer', w = warmer(512);
    // 선 순서: 몸통 선 → 리본 칸은 지움 → 리본 선
    const base = await svg(w.both(w.tubeL + w.rbL)), t = await svg(w.both(w.rbM)); for (let i = 0; i < base.length; i += 4) base[i + 3] = Math.round(base[i + 3] * (1 - t[i + 3] / 255)); over(base, await svg(w.both(w.rbL2)));
    const b64 = (await s(base, RAW).png().toBuffer()).toString('base64'); await out(n, w.clip + w.both(w.tubeM + w.rbM), `<image width="${W}" height="${H}" href="data:image/png;base64,${b64}"/>`, 'pink');
    await s(await svg(w.both(`<path d="M412 1052 C424 1055 438 1056 450 1055" fill="none" stroke="#fff" stroke-opacity="0.45" stroke-linecap="round" stroke-width="3" filter="url(#b1)"/>`)), RAW).png().toFile(O + n + '_gloss.png');
    await s(await svg(`<defs><radialGradient id="p" cx="0.38" cy="0.32" r="0.75"><stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="#f6e6ea"/><stop offset="1" stop-color="#cfa3b2"/></radialGradient></defs>` + w.both(w.balls.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="13.6" fill="url(#p)"/>`).join(''))), RAW).png().toFile(O + n + '_pearl_orig.png'); } // 진주: 고정 색 층
  for (const n of ['tee', 'back_tee', 'skirt', 'back_skirt']) await s(A + n + '_gloss.png').toFile(O + n + '_gloss.png');
  // ── 신발: 그림은 wear/A 그대로. (1) 뒤에도 버클: 앞 그림의 은 버클 + 테두리만 떠서 뒤 스트랩에 (제작자 12/29 "뒷모습이라고 장식 삭제 X") (2) 오른쪽 앞 구멍 장식이 비던 것 = 왼쪽을 뒤집어 메움
  for (const b of ['', 'back_']) for (const k of ['mask', 'gloss', 'fixed', 'orig']) fs.copyFileSync(A + `${b}shoes_${k}.png`, O + `${b}shoes_${k}.png`);
  const bu = await ld(A + 'shoes_buckle_orig.png'), at4 = (x, y) => (y * W + x) * 4, bb = Buffer.alloc(W * H * 4);
  const poly = [[384, 1307], [432, 1293.5], [440, 1343], [390, 1356]], inside = (x, y) => poly.every(([a, c], i) => { const [d, e] = poly[(i + 1) % 4]; return (d - a) * (y - c) - (e - c) * (x - a) >= 0; }), DY = 6;
  const sil = []; for (let y = 1285; y < 1360; y++) for (let x = 340; x < 690; x++) if (bu[at4(x, y) + 3] > 100 && (inside(x, y) || inside(1024 - x, y))) sil.push([x, y]);
  for (let y = 1280; y < 1366; y++) for (let x = 340; x < 690; x++) { let m = 99; for (const [a, c] of sil) { const d = (a - x) ** 2 + (c - y) ** 2; if (d < m) m = d; } const a = Math.max(0, Math.min(1, 4.6 - Math.sqrt(m))), o = at4(x, y + DY); if (a > 0) { bb[o] = 0x3f; bb[o + 1] = 0x03; bb[o + 2] = 0x18; bb[o + 3] = Math.round(a * 255); } } // 은색 둘레 4px 선
  { const t = Buffer.alloc(W * H * 4); for (const [x, y] of sil) bu.copy(t, at4(x, y + DY), at4(x, y), at4(x, y) + 4); over(bb, t); }
  // (3) 신발 입구 고리 안쪽에 너덜너덜 붙어 있던 어두운 조각만 지우고 안쪽 테두리를 매끈한 한 줄로. 고리 · 스트랩 · 버클 · 바깥선은 그대로. 안으로 니트나 다리가 보임
  for (const b of ['', 'back_']) { const o = await ld(O + b + 'shoes_orig.png'), fx = await ld(O + b + 'shoes_fixed.png'), bk = await ld(O + b + 'shoes_buckle_orig.png'), at = (x, y) => y * W + x, R = new Uint8Array(W * H); let n = 0;
    const wall = (k) => bk[k * 4 + 3] > 100 || (o[k * 4 + 3] > 200 && 0.3 * o[k * 4] + 0.59 * o[k * 4 + 1] + 0.11 * o[k * 4 + 2] > 80);
    for (const x0 of [445, 578]) { const st = [at(x0, 1290)]; while (st.length) { const k = st.pop(), y = (k / W) | 0; if (R[k] || wall(k) || y < 1274 || y > 1304 || ((k % W - (x0 < 512 ? 438.5 : 584.5)) / 47.5) ** 2 + ((y - 1301) / 26) ** 2 > 1) continue; R[k] = 1; n++; st.push(k - 1, k + 1, k - W, k + W); } }
    if (n < 1500 || n > 3600) throw new Error('입구 넓이가 이상함 ' + n);
    const B = new Float32Array(W * H), box = (fn) => { for (let y = 1266; y <= 1312; y++) for (let x = 380; x <= 644; x++) fn(x, y, at(x, y)); };
    box((x, y, k) => { let t = 0, w = 0; for (let p = -5; p <= 5; p++) for (let q = -5; q <= 5; q++) { const z = Math.exp(-(p * p + q * q) / 8); t += R[at(x + q, y + p)] * z; w += z; } B[k] = t / w; });
    box((x, y, k) => { if (!R[k]) return; let m = 99; for (let p = -6; p <= 6; p++) for (let q = -6; q <= 6; q++) { const h = at(x + q, y + p); if (B[h] <= 0.5) m = Math.min(m, Math.hypot(p, q) - (0.5 - B[h])); } const a = Math.round(255 * Math.max(0, Math.min(1, 4.4 - m))); for (const d of [o, fx]) { d[k * 4] = 0x3f; d[k * 4 + 1] = 0x03; d[k * 4 + 2] = 0x18; d[k * 4 + 3] = a; } });
    await s(o, RAW).png().toFile(O + b + 'shoes_orig.png'); await s(fx, RAW).png().toFile(O + b + 'shoes_fixed.png'); console.log(b + '신발 입구 정리', n); }
  await s(bb, RAW).png().toFile(O + 'back_shoes_buckle_orig.png');
  for (let y = 1329; y <= 1341; y++) for (let x = 371; x <= 383; x++) { const i = at4(x, y), j = at4(1024 - x - 1, y); if (Math.hypot(x - 377, y - 1335) > 4.6) continue; if (bu[i + 3] > bu[j + 3]) bu.copy(bu, j, i, i + 4); }
  await s(bu, RAW).png().toFile(O + 'shoes_buckle_orig.png');
  const ar = JSON.parse(fs.readFileSync(A + 'fit-report.json', 'utf8'));
  const wh = { base: '#fcecec', mid: 0.99 }, pk = { base: '#fc94b4', mid: 0.93 };
  fs.writeFileSync(O + 'fit-report.json', JSON.stringify({ tee: wh, back_tee: wh, skirt: wh, back_skirt: wh, knitwarmer: pk, back_knitwarmer: pk, shoes: ar.shoes, back_shoes: ar.back_shoes }, null, 1) + '\n');
  // 몸이 옷 밖으로 나오는 칸 (팔 · 손은 뺌: 몸통 · 다리 범위만)
  const span = (d, y, a, b) => { let l = 1e9, q = -1; for (let x = a; x < b; x++) if (d[(y * W + x) * 4 + 3] > 128) { l = Math.min(l, x); q = Math.max(q, x); } return [l, q]; };
  const run = async (b, cl, y0, y1, a, z) => { const B = await ld(path.join(__dirname, b)), C = await ld(O + cl + '_orig.png'); let n = 0; for (let y = y0; y < y1; y++) { const e = span(C, y, a, z); for (let x = a; x < z; x++) if (B[(y * W + x) * 4 + 3] > 60 && (x < e[0] || x > e[1])) n++; } return n; };
  const F = '../../bun/doll/body_orig.png', K = '../../face/doll2/back_body_orig.png';
  console.log('몸 비침: 티', await run(F, 'tee', 640, 706, 435, 594), await run(K, 'back_tee', 640, 706, 433, 590), '치마', await run(F, 'skirt', 735, 800, 380, 655), await run(K, 'back_skirt', 735, 800, 376, 648), '워머', await run(F, 'knitwarmer', 1048, 1250, 340, 512), await run(K, 'back_knitwarmer', 1048, 1250, 340, 512));
})();
