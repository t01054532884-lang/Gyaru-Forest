// 📷 실제 사진 올리기 공통 길 (기획 11번 일정 5주차 · 14번 사진 규칙 · 19번 3장) — 개발 2팀이 만들고 1팀 사진 스토리도 씀
// 쓰는 법 (자세히: docs/dev2-photo-upload.md)
//   const r = await uploadPhotoFlow({
//     purpose: 'story',                                   // 안내 카드 문구 ('dm' | 'story')
//     reserve: (blob) => rpc(s, 'story_photo_upload', { bytes: blob.size, mime: blob.type }), // 서버가 { bucket, path } 예약
//     notice: { seen: !!settings.photo_notice_at, minor: settings.minor, onSeen: () => rpc(...) },
//   });
//   r === null → 사용자가 취소 / r.error → errText(r.error) / r = { bucket, path, w, h, bytes, localUrl }
// 화면 쪽에서 하는 일: 긴 변 1080px · 400KB · JPEG 다시 저장(EXIF·GPS 전부 빠짐) · 처음(만 14~18세는 매번) 개인정보 안내 카드 · 미리보기 확인
// 서버 쪽(관리자팀): 예약 함수(하루 개수·크기·종류 확인) + Storage 버킷 규칙(내 경로만 올리기, 볼 수 있는 사람만 서명 주소)
import { getSession, SB_URL, SB_KEY } from './auth.js';
import { prepPhoto, PREP_ERR } from './photoPrep.js';
import { ask } from './phoneKit.js';

export { PREP_ERR };

// ── Supabase Storage (REST, supabase-js 없이) ──
export async function storageUpload(bucket, path, blob) {
  const s = await getSession();
  if (!s) return 'offline';
  const enc = String(path).split('/').map(encodeURIComponent).join('/');
  try {
    const r = await fetch(`${SB_URL}/storage/v1/object/${bucket}/${enc}`, {
      method: 'POST',
      headers: { apikey: SB_KEY, Authorization: `Bearer ${s.access_token}`, 'Content-Type': blob.type || 'image/jpeg', 'x-upsert': 'false' },
      body: blob,
    });
    if (r.ok) return null;
    return r.status === 413 ? 'too_big' : 'server';
  } catch {
    return 'server';
  }
}

// 서명 주소 여러 개 한 번에 → Map(path → url). 볼 권한이 없는 path 는 빠짐
const signCache = new Map(); // `${bucket}/${path}` → { url, until }
export function cachedSignedUrl(bucket, path) {
  const c = signCache.get(`${bucket}/${path}`);
  return c && c.until > Date.now() ? c.url : null;
}
export async function signedUrls(bucket, paths, expiresIn = 3600) {
  const out = new Map();
  const need = [];
  for (const p of new Set(paths)) {
    const c = cachedSignedUrl(bucket, p);
    if (c) out.set(p, c);
    else need.push(p);
  }
  if (!need.length) return out;
  const s = await getSession();
  if (!s) return out;
  const r = await fetch(`${SB_URL}/storage/v1/object/sign/${bucket}`, {
    method: 'POST',
    headers: { apikey: SB_KEY, Authorization: `Bearer ${s.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ expiresIn, paths: need }),
  }).catch(() => null);
  if (!r?.ok) return out;
  const list = await r.json().catch(() => []);
  for (const x of Array.isArray(list) ? list : []) {
    const u = x.signedURL || x.signedUrl;
    if (!u || x.error) continue;
    const url = u.startsWith('http') ? u : `${SB_URL}/storage/v1${u}`;
    signCache.set(`${bucket}/${x.path}`, { url, until: Date.now() + (expiresIn - 300) * 1000 });
    out.set(x.path, url);
  }
  return out;
}

// ── 화면 조각 ──
// host 가 없으면(폰 밖, 예: 1팀 스토리 화면) 화면 전체에 떠 있는 자리를 잠깐 만듦
function withHost(host, fn) {
  if (host) return fn(host);
  const el = document.createElement('div');
  el.className = 'gp-float';
  document.body.appendChild(el);
  return Promise.resolve(fn(el)).finally(() => el.remove());
}

export function pickPhotoFile() {
  return new Promise((ok) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    let done = false;
    const finish = (f) => {
      if (done) return;
      done = true;
      removeEventListener('focus', onFocus);
      ok(f || null);
    };
    const onFocus = () => setTimeout(() => finish(input.files?.[0]), 600); // 고르기 창을 그냥 닫은 경우
    input.onchange = () => finish(input.files?.[0]);
    addEventListener('focus', onFocus);
    input.click();
  });
}

const NOTICE_TAIL = {
  dm: '📍 위치 정보(GPS)는 자동으로 지워요 · DM 사진은 90일 뒤 사라져요',
  story: '📍 위치 정보(GPS)는 자동으로 지워요 · 스토리 사진은 정해진 기간 뒤 사라져요',
};
// 개인정보 안내 카드 — 처음 한 번, 만 14~18세(minor)는 매번. 확인하면 true
export async function photoNoticeCard({ host, purpose = 'dm', seen = false, minor = true, onSeen } = {}) {
  if (seen && !minor) return true;
  const v = await withHost(host, (h) =>
    ask(h, {
      title: purpose === 'story' ? '📷 사진 올리기 전에 확인해요' : '📷 사진 보내기 전에 확인해요',
      body: `<ul class="dm-notice">
        <li>🙋 다른 사람 <b>얼굴</b>이 나오면 꼭 동의를 받아요</li>
        <li>🏠 <b>집·학교</b> 이름표, 교복 명찰, <b>창밖 풍경</b>이 너무 자세하지 않나요?</li>
        <li>📦 <b>택배 송장·차 번호판·전화번호</b>가 보이지 않나요?</li>
        <li>${NOTICE_TAIL[purpose] || NOTICE_TAIL.dm}</li>
        <li>🚫 불법 촬영물·성적인 사진은 바로 삭제되고 영구 정지돼요</li></ul>`,
      buttons: [['no', '취소'], ['ok', '확인했어요', 'main']],
    }),
  );
  if (v !== 'ok') return false;
  try {
    await onSeen?.();
  } catch {}
  return true;
}

// 줄인 사진 미리보기 확인
export async function photoPreviewCard({ host, prep, title = '이 사진을 보낼까요?', okLabel = '보내기' }) {
  const kb = Math.round(prep.blob.size / 1024);
  const v = await withHost(host, (h) =>
    ask(h, {
      title,
      body: `<img class="dm-prev" src="${prep.url}" alt="" /><small>📏 ${prep.w}×${prep.h} · ${kb}KB · 📍 위치 정보 지웠어요</small>`,
      buttons: [['no', '취소'], ['ok', okLabel, 'main']],
    }),
  );
  return v === 'ok';
}

// 한 번에: (파일) → 안내 카드 → 줄이기 → 미리보기 → 예약 → 올리기
// file 을 안 주면 고르기 창을 엶. 돌려줌: null(취소) | { error } | { bucket, path, w, h, bytes, localUrl }
export async function uploadPhotoFlow({ host, file, purpose = 'dm', notice = {}, reserve, title, okLabel, skipNotice } = {}) {
  if (!skipNotice && !(await photoNoticeCard({ host, purpose, ...notice }))) return null;
  const f = file || (await pickPhotoFile());
  if (!f) return null;
  let prep;
  try {
    prep = await prepPhoto(f);
  } catch (e) {
    return { error: e.message, text: PREP_ERR[e.message] };
  }
  if (!(await photoPreviewCard({ host, prep, title, okLabel }))) {
    URL.revokeObjectURL(prep.url);
    return null;
  }
  return uploadPrepared(prep, reserve);
}

// 이미 줄인 사진(prepPhoto 결과) 올리기 — 방 사진처럼 안내 카드·미리보기가 필요 없는 경우
export async function uploadPrepared(prep, reserve) {
  const r = await reserve(prep.blob);
  if (!r || r.error) return { error: r?.error || 'server' };
  const bucket = r.bucket || 'dm';
  const e = await storageUpload(bucket, r.path, prep.blob);
  if (e) return { error: e };
  return { bucket, path: r.path, key: r.key || r.path, w: prep.w, h: prep.h, bytes: prep.blob.size, localUrl: prep.url };
}

// 신고한 사진 흐리게 (신고자 화면 즉시) — CSS .ph-reported (phone.css)
export function markReported(el, on = true) {
  el?.classList.toggle('ph-reported', on);
}
