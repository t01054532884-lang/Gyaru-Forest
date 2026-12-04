// 📷 DM 사진 준비 (기획 19번 3장 · 14번 사진 규칙)
// - 긴 변 1080px · 최대 400KB · JPEG 로 다시 저장 → EXIF(GPS 위치·기기 정보) 전부 빠짐
// - 폰 사진 방향(EXIF 회전)은 그리기 전에 반영 (imageOrientation: 'from-image')
export const MAX_EDGE = 1080;
export const MAX_BYTES = 400 * 1024;
const MAX_INPUT = 25 * 1024 * 1024; // 원본이 너무 크면 거절 (폰 사진 보통 2~8MB)

function loadImg(src) {
  return new Promise((ok, no) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => no(new Error('bad_image'));
    im.src = src;
  });
}
const toBlob = (cv, q) => new Promise((ok) => cv.toBlob((b) => ok(b), 'image/jpeg', q));

// file: File | Blob | dataURL 문자열. 돌려줌: { blob, w, h, url } 또는 throw Error('not_image'|'too_big_input'|'bad_image')
export async function prepPhoto(file, { maxEdge = MAX_EDGE, maxBytes = MAX_BYTES } = {}) {
  let src = file;
  if (typeof file === 'string') src = await (await fetch(file)).blob();
  if (!src.type?.startsWith('image/')) throw new Error('not_image');
  if (src.size > MAX_INPUT) throw new Error('too_big_input');
  let img;
  try {
    img = await createImageBitmap(src, { imageOrientation: 'from-image' });
  } catch {
    const u = URL.createObjectURL(src);
    try {
      img = await loadImg(u);
    } finally {
      URL.revokeObjectURL(u);
    }
  }
  const iw = img.width, ih = img.height;
  let edge = Math.min(maxEdge, Math.max(iw, ih));
  for (let round = 0; round < 5; round++) {
    const k = edge / Math.max(iw, ih);
    const w = Math.max(1, Math.round(iw * k)), h = Math.max(1, Math.round(ih * k));
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; // 투명 PNG → 흰 바탕
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    for (const q of [0.86, 0.78, 0.7, 0.62, 0.54]) {
      const blob = await toBlob(cv, q);
      if (blob && blob.size <= maxBytes) {
        img.close?.();
        return { blob, w, h, url: URL.createObjectURL(blob) };
      }
    }
    edge = Math.round(edge * 0.8);
  }
  img.close?.();
  throw new Error('bad_image');
}

export const PREP_ERR = {
  not_image: '사진 파일만 보낼 수 있어요',
  too_big_input: '사진이 너무 커요 (25MB까지)',
  bad_image: '사진을 읽지 못했어요',
};
