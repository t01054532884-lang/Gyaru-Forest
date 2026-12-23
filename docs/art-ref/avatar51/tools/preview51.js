// 브라우저 미리보기 (vite dev): 게임 renderDoll 로 그리되 눈·코·입 그림만 avatar51/doll 시안으로 바꿔 끼움. public/doll 은 안 건드림
//   쓰는 법: 아무 같은 주소 페이지에서 const m = await import('/docs/art-ref/avatar51/tools/preview51.js'); await m.setup(true); await m.shot('a.png', m.look({...}))
//   shot 은 http://127.0.0.1:5298 받는 서버로 PNG를 보냄 (renderDoll 이 그림을 주소로 캐시하므로 시안/지금 바꿀 때는 페이지를 새로 열기)
let PD, AV, FC;
export async function setup(isNew) {
  const D = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src'), T = Date.now();
  Object.defineProperty(HTMLImageElement.prototype, 'src', { configurable: true, set(v) { if (isNew && /\/doll\/(face-eyes-normal|face-nose-button|face-lips-full)_|\/doll\/body_fixed\.png/.test(v)) v = v.replace('/doll/', '/docs/art-ref/avatar51/doll/') + '?t=' + T; D.set.call(this, v); }, get() { return D.get.call(this); } });
  if (isNew) { const lids = await (await fetch('/docs/art-ref/avatar51/doll/eye-lids-normal.json?t=' + T)).json(); (await import('/src/eyeLids.js')).EYE_LIDS.normal = lids; } // 화장 라인이 새 눈꺼풀을 따라가게 (미리보기 전용)
  PD = await import('/src/paperdoll.js'); AV = await import('/src/avatar.js'); FC = await import('/src/face.js');
  if (isNew) AV.FACE_PARTS.eyes.list.normal.iris = await (await fetch('/docs/art-ref/avatar51/doll/iris-normal.json?t=' + T)).json(); // 원하는 홍채 원 → SPEC 4 식으로 바꾼 값 (미리보기 전용) FC = await import('/src/face.js');
  return { PD, AV, FC };
}
export const look = (o = {}) => ({ skin: AV.SKIN[1], hair: '#3a2a33', hairStyle: 'long', makeup: FC.DEFAULT_MAKEUP, top: { id: 'tee', color: '#ffffff' }, bottom: { id: 'pleats', color: '#ffffff' }, shoes: { id: 'boots', color: '#ff7fbf' }, faceShape: 'round', eyes: 'normal', nose: 'button', lips: 'full', ...o });
export async function shot(name, outfit, opt = {}) {
  const big = (opt.size || 'big') === 'big', c = document.createElement('canvas'); c.width = big ? 1024 : 256; c.height = big ? 1536 : 256;
  await PD.renderDoll(c, outfit, { size: opt.size || 'big', zoom: !!opt.zoom });
  await fetch('http://127.0.0.1:5298/' + name, { method: 'POST', body: c.toDataURL('image/png') }); return name;
}
