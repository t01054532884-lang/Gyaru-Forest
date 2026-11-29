// 2단계(멀티플레이) 연결 지점.
// 지금은 혼자 하는 OfflineNet. 2단계에서 같은 모양의 OnlineNet(무료 서버로 시작)으로 교체하면
// main.js는 그대로 두고 다른 유저 표시·채팅이 붙는다.
export class OfflineNet {
  constructor() {
    this.online = false;
  }
  connect() {}
  // 매 프레임 내 상태를 보냄 (온라인 구현에서 초당 10회 정도로 제한)
  // state = { mapId, pos, rot, outfit, name }
  //   mapId: 지금 있는 맵(plaza|farm|mine|camp). 서버는 같은 맵 유저끼리만 위치·맵 채팅을 나눈다.
  sendPlayerState(state) {
    this.last = state; // 개발 확인용 (온라인 구현에선 여기서 전송)
  }
  // 채팅 (온라인 구현에서 욕설 필터·신고·차단을 거침)
  sendChat(_text) {}
  // 'peers'(다른 유저 목록), 'chat'(메시지) 이벤트
  on(_event, _cb) {}
}
