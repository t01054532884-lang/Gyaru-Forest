// 🧭 길 안내 화살표(바닥, 위 = 앞) · 목적지 핀(아래 끝 = 목적지) → public/ui/guide-arrow.webp · guide-pin.webp (256 투명, 크레딧 0)
// 핫핑크 에나멜 + 블랙 선 + 실버 안쪽 테 + 큐빅·하트. 바깥 흰 테두리로 분홍 보도·검은 도로 양쪽에서 또렷하게
const L = require('../../emoji-set/tools/lib.cjs'), { C } = L, path = require('path');
const R = path.resolve(__dirname, '../../../../public/ui');
const DEF = `${L.gloss('pk', '#ff7ab8', C.hp, '#a80c58')}${L.chrome('sv', 60)}<radialGradient id="gem" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#e8f0ff"/><stop offset="1" stop-color="#9aa6c0"/></radialGradient>`;
const gem = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#gem)" stroke="${C.ln}" stroke-width="${r * .45}"/><circle cx="${x - r * .3}" cy="${y - r * .3}" r="${r * .3}" fill="#fff"/>`;
const heart = (x, y, s, f, sw = 0) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 34 C -30 14, -46 -2, -46 -18 C -46 -34, -32 -44, -20 -44 C -10 -44, -3 -38, 0 -30 C 3 -38, 10 -44, 20 -44 C 32 -44, 46 -34, 46 -18 C 46 -2, 30 14, 0 34Z" fill="${f}" ${sw ? `stroke="${C.ln}" stroke-width="${sw}" stroke-linejoin="round"` : ''}/>`;
const ARROW = 'M256 30 Q270 30 280 42 L470 262 Q482 280 460 286 Q400 300 336 278 V440 Q336 474 302 474 H210 Q176 474 176 440 V278 Q112 300 52 286 Q30 280 42 262 L232 42 Q242 30 256 30Z';
const arrow = () => `<defs>${DEF}</defs>
  <path d="${ARROW}" fill="url(#pk)" stroke="${C.ln}" stroke-width="30" stroke-linejoin="round"/>
  <path d="${ARROW}" fill="none" stroke="url(#sv)" stroke-width="12" stroke-linejoin="round" transform="translate(256 262) scale(.84) translate(-256 -262)"/>
  <path d="M256 92 L180 176" stroke="#fff" stroke-width="18" stroke-linecap="round" opacity=".75"/><path d="M206 300 V400" stroke="#fff" stroke-width="14" stroke-linecap="round" opacity=".45"/>
  <g transform="translate(256 330)"><path d="M0 0 C -30 -34, -78 -30, -74 0 C -70 26, -30 20, 0 4Z M0 0 C 30 -34, 78 -30, 74 0 C 70 26, 30 20, 0 4Z" fill="${C.bk}" stroke="${C.ln}" stroke-width="8"/><path d="M-6 4 L-30 60 L-12 54 L-4 70Z M6 4 L30 60 L12 54 L4 70Z" fill="${C.bk}" stroke="${C.ln}" stroke-width="6"/>${gem(0, 2, 15)}</g>${heart(256, 424, .62, 'url(#sv)', 7)}
  ${gem(256, 104, 13)}${gem(184, 178, 10)}${gem(328, 178, 10)}${gem(112, 258, 9)}${gem(400, 258, 9)}`;
const HP = 'M256 486 C 150 380, 60 300, 60 190 C 60 100, 130 52, 196 56 C 228 58, 248 80, 256 104 C 264 80, 284 58, 316 56 C 382 52, 452 100, 452 190 C 452 300, 362 380, 256 486Z';
const pin = () => `<defs>${DEF}</defs>
  <path d="${HP}" fill="url(#pk)" stroke="${C.ln}" stroke-width="30" stroke-linejoin="round"/>
  <path d="${HP}" fill="none" stroke="url(#sv)" stroke-width="12" transform="translate(256 240) scale(.84) translate(-256 -240)"/>
  <circle cx="256" cy="220" r="86" fill="${C.bk}" stroke="url(#sv)" stroke-width="16"/>${heart(256, 226, 1.15, 'url(#pk)', 6)}
  <path d="M118 132 Q128 98 164 88" stroke="#fff" stroke-width="18" stroke-linecap="round" fill="none" opacity=".8"/>
  <g transform="translate(256 64) scale(1.3)"><path d="M0 0 C -40 -46, -112 -40, -104 4 C -98 40, -40 30, 0 6Z M0 0 C 40 -46, 112 -40, 104 4 C 98 40, 40 30, 0 6Z" fill="${C.bk}" stroke="${C.ln}" stroke-width="10" stroke-linejoin="round"/>
    <path d="M-70 -10 Q-50 -24 -30 -14 M70 -10 Q50 -24 30 -14" stroke="#7a6a78" stroke-width="7" fill="none" stroke-linecap="round"/>${gem(0, 2, 18)}</g>
  ${gem(140, 300, 9)}${gem(372, 300, 9)}${gem(256, 400, 10)}`;
(async () => {
  for (const [n, fn] of [['guide-arrow', arrow], ['guide-pin', pin]]) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-40 -40 592 592" width="592" height="592"><defs>${L.stickerFilter(18)}</defs><g filter="url(#stk)">${fn()}</g></svg>`;
    await L.render(svg, path.join(R, `${n}.webp`), 256); console.log('ok', n);
  }
})();
