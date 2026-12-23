// 층 + 고정색 층(진주 · 버클)을 합쳐 edgecheck — node mergecheck.cjs <out.png> <png> [<png> ...]
const sharp = require('sharp'); const [out, first, ...rest] = process.argv.slice(2);
sharp(first).composite(rest.map((input) => ({ input }))).png().toFile(out).then(() => console.log('ok'));
