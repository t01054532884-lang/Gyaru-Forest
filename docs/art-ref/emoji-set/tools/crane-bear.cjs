// 🧸 크레인 게임 곰인형 → public/icons/e-crane-bear.webp (128 투명, 스티커 테두리 없이 얇은 흰 테두리만)
const L = require('./lib.cjs'), { D } = require('./stickers.cjs'), path = require('path');
(async () => {
  const leo = await L.leoTile(), OUT = process.argv[2];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="40 40 432 432" width="432" height="432"><defs><filter id="w" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur in="SourceAlpha" stdDeviation="3"/><feComponentTransfer result="m"><feFuncA type="linear" slope="40" intercept="-2"/></feComponentTransfer><feFlood flood-color="#fff"/><feComposite in2="m" operator="in" result="wh"/><feMerge><feMergeNode in="wh"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><g filter="url(#w)">${D.bear(leo).replace(/<path d="M[0-9. ]+ Q[^"]*Q[^"]*Q[^"]*Q[^"]*Z" fill="#fff"[^>]*\/>/g, '').replace(/<path d="M430 [^"]*"[^>]*\/>/, '')}</g></svg>`;
  await require('sharp')(Buffer.from(svg), { density: 72 * 128 / 432 * 2 }).resize(128, 128).webp({ quality: 92, alphaQuality: 100 }).toFile(path.join(OUT, 'e-crane-bear.webp')); console.log('ok crane-bear');
})();
