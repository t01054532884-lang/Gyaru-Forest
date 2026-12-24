// 51 새 그림이 필요한 id 목록 → docs/art-ref/avatar51/need-art.json (관리자팀 12/24: 그림 세션 다음 순서 짜기용)
//   NODE_PATH=server/node_modules node docs/art-ref/avatar51/tools/need-art.cjs
// 기준: avatar.js CLOTHES · HAIR_STYLES (게임에 있는 것) − public/doll51/layers51.json 에 묶인 것(wear · hairs)
//   art = 그림은 와 있는데 아직 검수 중이라 안 묶은 것 (doll51-build WEAR 표에는 있음)
//   old = 지금 인형 그림(public/doll/<칸>-<id>_mask|fixed.png) 크기 — 큰 그림 1024×1536 좌표 [x, y, w, h] (투명 아닌 부분)
// 순서: 루비 상품 → 상점에 보이는 옷 · 소품(칸 순서) → 재료 · 퀘스트 · 이벤트 → 숨김(gyaruXmas 등) → 시즌
const fs = require('fs'), path = require('path'), sharp = require('sharp');
const ROOT = path.resolve(__dirname, '../../../..');
(async () => {
  const A = await import('file:///' + path.join(ROOT, 'src/avatar.js').replace(/\\/g, '/'));
  const M = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/doll51/layers51.json'), 'utf8'));
  const pd = fs.readFileSync(path.join(ROOT, 'src/paperdoll.js'), 'utf8');
  const build = fs.readFileSync(path.join(__dirname, 'doll51-build.cjs'), 'utf8');
  // 지금 인형 칸별 id 표 (paperdoll.js const WEAR = { top: [...], ... })
  const wsrc = pd.slice(pd.indexOf('const WEAR = {'), pd.indexOf('};', pd.indexOf('const WEAR = {')) + 2).replace('const WEAR =', 'return');
  const OLD = new Function(wsrc)();
  const SPECIAL = { crop: 'top-nana-crop', tee: 'top-basic-tee', heart_tee: 'top-heart-tee', shorts: 'bottom-nana-shorts', skirt: 'bottom-basic-skirt', pleats: 'bottom-heart-pleats', legwarmer: 'shoes-nana-legwarmer', boots: 'shoes-basic-boots', platform: 'shoes-heart-platform', ribbon: 'acc_ribbons', ribbon_brown: 'acc_ribbons' };
  const oldName = (id) => SPECIAL[id] || Object.entries(OLD).find(([, ids]) => ids.includes(id))?.map((k, i) => (i ? null : `${k}-${id}`))[0] || null;
  const inBuild = new Set([...build.matchAll(/\b([a-z_]+): '(top|bottom|dress|legs|shoes)'/g)].map((m) => m[1]));
  const box = async (file) => {
    try { const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
      for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      return x1 < 0 ? null : { box: [x0, y0, x1 - x0 + 1, y1 - y0 + 1], canvas: [info.width, info.height] }; } catch { return null; }
  };
  const SLOT = { top: '상의', bottom: '하의', dress: '원피스', legs: '양말 · 워머', shoes: '신발', acc: '머리 · 얼굴 소품', hand: '손 · 가방', neck: '목걸이 · 귀걸이', belt: '벨트' };
  const KORDER = Object.keys(SLOT);
  const out = [];
  for (const [id, c] of Object.entries(A.CLOTHES)) {
    if (M.wear[id] || M.acc?.[id]?.layer || (id === 'gem_nail' && M.nailgem)) continue; // 소품 칸(acc · hand · neck · belt)은 M.acc 새 그림, 큐빅 네일은 손톱 위 큐빅(ng_*)
    const name = oldName(id);
    let old = null;
    if (name) for (const suf of ['_mask.png', '_fixed.png', '_skin.png']) { const f = path.join(ROOT, 'public/doll', name + suf); if (fs.existsSync(f)) { const b = await box(f); if (b) { old = { file: `public/doll/${name}${suf}`, ...b }; break; } } }
    const ruby = c.ruby > 0 && !c.price;
    const group = ruby ? 0 : c.hidden || c.gyaruXmas ? 3 : c.craft || c.quest || c.event ? 2 : c.season ? 4 : 1;
    out.push({ id, name: c.name, kind: c.kind, slot: SLOT[c.kind] || c.kind, status: inBuild.has(id) ? 'art-waiting' : 'need', ...(ruby ? { ruby: c.ruby } : { price: c.price ?? null }),
      flags: Object.keys(c).filter((k) => ['hidden', 'gyaruXmas', 'craft', 'quest', 'event', 'season', 'winter', 'fixedColor', 'ear', 'overShoe', 'long', 'under'].includes(k) && c[k]),
      ...(A.CLOTH_PATTERNS[id] ? { patterns: A.CLOTH_PATTERNS[id] } : {}), ...(A.clothColorsOf(id) ? { colors: A.clothColorsOf(id).length } : {}),
      old, _g: group });
  }
  out.sort((a, b) => a._g - b._g || KORDER.indexOf(a.kind) - KORDER.indexOf(b.kind) || a.id.localeCompare(b.id));
  const hairs = Object.entries(A.HAIR_STYLES).filter(([id]) => !M.hairs.includes(id) && id !== 'bun') /* bun = 01-a 기본 머리(따로 안 묶음) */.map(([id, h]) => ({ id, name: h.name, kind: 'hair', slot: '머리 모양', status: 'need', price: h.price ?? null, flags: h.retired ? ['retired'] : [] }));
  const GROUP = ['루비 상품', '상점 옷 · 소품', '재료 · 퀘스트 · 이벤트', '숨김(갸루 크리스마스 등)', '시즌'];
  const doc = {
    made: new Date().toISOString().slice(0, 10), by: 'docs/art-ref/avatar51/tools/need-art.cjs',
    note: '51 에 아직 안 묶인 id. status art-waiting = 그림은 와 있고 검수 중(빌드 표에 있음), need = 새 그림 필요. old.box = 지금 인형 그림의 투명 아닌 부분(큰 그림 1024×1536 좌표, 51 은 01-a 좌표라 K 0.94 로 옮겨 봄). 소품 칸(acc · hand · neck · belt)은 51 에서 옛 그림을 자리 확인용으로만 씀 — 최종판은 새 그림',
    bundled: { wear: Object.keys(M.wear).length, acc: Object.values(M.acc || {}).filter((e) => e.layer).length, hairs: M.hairs.length + 1, nailgem: !!M.nailgem },
    count: Object.fromEntries(GROUP.map((g, i) => [g, out.filter((o) => o._g === i).length])),
    bySlot: Object.fromEntries(KORDER.map((k) => [SLOT[k], out.filter((o) => o.kind === k).length])),
    items: out.map(({ _g, ...o }) => ({ group: GROUP[_g], ...o })),
    hairs,
  };
  fs.writeFileSync(path.join(ROOT, 'docs/art-ref/avatar51/need-art.json'), JSON.stringify(doc, null, 1));
  console.log(JSON.stringify(doc.count), JSON.stringify(doc.bySlot), 'hairs', hairs.map((h) => h.id).join(','), 'noOld', out.filter((o) => !o.old).map((o) => o.id).join(','));
})();
