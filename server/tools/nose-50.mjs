// 👃 코 6종 직접 그림 (기획 50, 관리자팀 12/22) — 생성 그림 대신 SVG 로 그려서 기본 몸 틀(1024×1536) 코 레이어로
// 실행 (저장소 맨 위에서): node server/tools/nose-50.mjs [--out public/doll]
// 규칙: 선은 코끝 아래 그늘 한 줄만 진하게, 나머지는 번진 그늘 + 콧대·코끝 빛. id 는 그대로(서버 목록 안 바꿈)
//   skin = 피부색에 곱하는 그늘 · fixed = 흰 빛 · 몸 그림의 기본 점 코는 피부색으로 덮음
import { createRequire } from 'node:module';
import path from 'node:path';
const sharp = createRequire(path.resolve('server/package.json'))('sharp');
const argv = process.argv.slice(2);
const OUT = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : 'public/doll';
const W = 1024, H = 1536, CX = 511, TY = 566; // 코끝 가운데
const LINE = '#8f4a45', SOFT = '#c98074';
const svg = (body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>
<filter id="b2" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="2"/></filter>
<filter id="b4" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="4"/></filter>
<filter id="b1" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="0.7"/></filter></defs><g transform="translate(${CX} ${TY})">${body}</g></svg>`);
// 부품: under = 코끝 아래 그늘 선(가운데가 굵은 초승달), wings = 콧볼, side = 콧대 옆 번진 그늘, ridge·tip = 빛
const under = (w, y, t, o = 0.9) => `<path d="M${-w} ${y - 2} Q0 ${y + t} ${w} ${y - 2} Q0 ${y + t * 0.25} ${-w} ${y - 2}Z" fill="${LINE}" opacity="${o}" filter="url(#b1)"/>`;
const pool = (w, y, h, o = 0.4) => `<ellipse cx="0" cy="${y}" rx="${w}" ry="${h}" fill="${SOFT}" opacity="${o}" filter="url(#b2)"/>`;
const wings = (x, y, h, o = 0.55) => [-1, 1].map((s) => `<path d="M${s * (x - 1)} ${y - h} Q${s * (x + 4)} ${y - h * 0.2} ${s * (x - 2)} ${y + 1}" fill="none" stroke="${LINE}" stroke-width="1.9" stroke-linecap="round" opacity="${o}" filter="url(#b1)"/>`).join('');
// 위로 갈수록 사라지는 콧대 그늘 (끝이 뚝 끊기면 얼룩처럼 보임)
const side = (x, top, bot, o = 0.34, both = 0.6) => `<linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SOFT}" stop-opacity="0"/><stop offset=".45" stop-color="${SOFT}"/><stop offset="1" stop-color="${SOFT}" stop-opacity=".25"/></linearGradient>` + [[1, o], [-1, o * both]].map(([s, a]) => `<path d="M${s * (x + 3)} ${top} Q${s * (x - 1)} ${(top + bot) / 2} ${s * (x + 1)} ${bot} L${s * (x + 5)} ${bot - 1} Q${s * (x + 4)} ${(top + bot) / 2} ${s * (x + 9)} ${top}Z" fill="url(#sg)" opacity="${a}" filter="url(#b2)"/>`).join('');
const ridge = (w, top, bot, o = 0.5) => `<path d="M0 ${top} Q${w} ${(top + bot) / 2} ${w * 0.6} ${bot} Q0 ${bot + 3} ${-w * 0.6} ${bot} Q${-w} ${(top + bot) / 2} 0 ${top}Z" fill="#fff" opacity="${o}" filter="url(#b2)"/>`;
const tip = (x, y, rx, ry, o = 0.85) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" opacity="${o}" filter="url(#b1)" transform="rotate(-18 ${x} ${y})"/>`;
const nostril = (x, y, o = 0.75) => [-1, 1].map((k) => `<ellipse cx="${k * x}" cy="${y}" rx="2.7" ry="1.6" fill="${LINE}" opacity="${o}" filter="url(#b1)" transform="rotate(${k * 20} ${k * x} ${y})"/>`).join('');
const NOSES = {
  dot: [pool(9, 5, 4, 0.45) + under(8, 5, 6), tip(-1.5, -3, 3.4, 2.3)],
  small: [pool(12, 5, 4, 0.42) + under(6.5, 5, 5, 0.85) + wings(9.5, 5, 6, 0.4), ridge(2.6, -24, -8, 0.3) + tip(-1.5, -3, 3.2, 2.3)],
  button: [pool(14, 5, 6, 0.42) + under(9, 6, 6.5, 0.85) + wings(14, 5, 8, 0.34), tip(-3, -4, 5, 3.4, 0.72) + '<circle cx="4.5" cy="-0.5" r="1.3" fill="#fff" opacity=".7"/>'],
  line: [side(6, -66, -2, 0.62, 0.4) + pool(11, 5, 4, 0.42) + under(8, 5, 6, 0.9) + wings(11, 5, 7, 0.36), ridge(3.2, -58, -10, 0.6) + tip(-1, -3, 3.4, 2.5)],
  upturn: [pool(12, 2, 4.5, 0.42) + nostril(6, 3.5) + under(3.5, 6, 3.5, 0.5), ridge(2.8, -30, -13, 0.34) + tip(-1, -5, 4.4, 3, 0.9)],
  sharp: [side(5.5, -76, 0, 0.8, 0.8) + pool(12, 5, 4, 0.46) + under(7.5, 6, 7, 1) + wings(12, 5, 8, 0.5), ridge(2.6, -70, -9, 0.78) + tip(-0.5, -3, 2.8, 3, 0.95)],
};
const bf = await sharp('public/doll/body_fixed.png').ensureAlpha().raw().toBuffer();
const cover = Buffer.alloc(W * H * 4); // 기본 점 코 덮개 (흰색 = 피부색 그대로)
for (let y = 553; y < 583; y++) for (let x = 495; x < 527; x++) {
  let hit = false;
  for (let j = -3; j <= 3 && !hit; j++) for (let i = -3; i <= 3; i++) if (bf[((y + j) * W + x + i) * 4 + 3] > 10) { hit = true; break; }
  if (hit) cover.fill(255, (y * W + x) * 4, (y * W + x) * 4 + 4);
}
const raw = { raw: { width: W, height: H, channels: 4 } };
const blank = Buffer.alloc(W * H * 4);
for (const [id, [skin, fixed]] of Object.entries(NOSES)) {
  // (3팀 12/22) 그늘을 흰 바탕 위에 그려 '곱할 값' M 을 얻은 뒤, 게임에서 똑같이 나오는 색·알파로 바꿈
  //   게임 tint 는 곱하기 뒤 알파를 다시 씌워서, 반투명 점은 어두워지는 양이 α² × (1-색) 이 됨 → α = √(1 - min M), 색 = 1 - (1-M)/α²
  //   흰 곳은 투명(아래 화장 안 덮음) · 점 코 덮개 자리만 불투명
  //   예전: 투명 위에 바로 그리면 sharp 의 흐림이 덮개(불투명) 안과 밖에서 9% 달라 코끝에 네모난 '골무' 자국
  const M = await sharp({ create: { width: W, height: H, channels: 4, background: '#ffffff' } }).composite([{ input: svg(skin) }]).raw().toBuffer();
  const sk = Buffer.alloc(W * H * 4);
  for (let p = 0; p < W * H * 4; p += 4) {
    const m = [M[p] / 255, M[p + 1] / 255, M[p + 2] / 255];
    if (cover[p + 3]) { sk[p] = M[p]; sk[p + 1] = M[p + 1]; sk[p + 2] = M[p + 2]; sk[p + 3] = 255; continue; }
    const al = Math.sqrt(1 - Math.min(...m));
    if (al < 1 / 255) continue;
    for (let k = 0; k < 3; k++) sk[p + k] = Math.round(255 * Math.max(0, Math.min(1, 1 - (1 - m[k]) / (al * al))));
    sk[p + 3] = Math.round(al * 255);
  }
  await sharp(sk, raw).png().toFile(path.join(OUT, `face-nose-${id}_skin.png`));
  await sharp(svg(fixed)).ensureAlpha().png().toFile(path.join(OUT, `face-nose-${id}_fixed.png`));
  await sharp(blank, raw).png().toFile(path.join(OUT, `face-nose-${id}_mask.png`));
}
console.log('코', Object.keys(NOSES).join(' '), '→', OUT);
