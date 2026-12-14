// 📷 앱인토스 판 '내 폰 사진' 고르기 (개발 2팀) — 토스 앱 웹뷰는 <input type=file> 대신 토스 앨범 API를 씀
//   apps-in-toss.config.ts permissions 에 { name: 'photos', access: 'read' } 가 있어야 함 (앨범 읽기만, 쓰기·카메라 없음)
//   켜기: 기능 스위치 dm_photo (토스 판 기본 꺼짐 — 토스 QR로 권한 화면 확인 뒤 서버 설정 표에서 켬)
// 돌려주는 값: dataUri(문자열) → prepPhoto 로 1080px·400KB·JPEG 다시 저장(EXIF 빠짐) / null = 취소·고르지 않음 / { error }
export const TOSS_PHOTO_ERR = {
  denied: '📷 사진 권한이 꺼져 있어요 · 토스 앱 설정에서 앨범 접근을 켜 주세요',
  failed: '사진을 불러오지 못했어요 🥲',
};

export async function pickTossPhoto() {
  let get;
  try {
    const sdk = await import('@apps-in-toss/web-framework');
    get = sdk.Device?.getPhotos || sdk.fetchAlbumPhotos;
  } catch {
    return { error: 'failed' };
  }
  if (!get) return { error: 'failed' };
  try {
    const st = await get.getPermission?.();
    if (st !== 'allowed') {
      const r = await get.openPermissionDialog?.();
      if (r !== 'allowed') return { error: 'denied' };
    }
    // 한 장만 · 긴 변 1080 (토스가 먼저 줄여 줌, 그 뒤 prepPhoto 가 400KB·EXIF 정리)
    const list = await get({ maxCount: 1, maxWidth: 1080, base64: true });
    const d = Array.isArray(list) && list[0]?.dataUri;
    if (!d) return null;
    return d.startsWith('data:') ? d : `data:image/jpeg;base64,${d}`;
  } catch (e) {
    if (/permission/i.test(e?.name || '') || /permission/i.test(e?.message || '')) return { error: 'denied' };
    return { error: 'failed' };
  }
}
