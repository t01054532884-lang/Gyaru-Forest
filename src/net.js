// 2단계(멀티플레이) 연결 지점.
// 지금은 혼자 하는 OfflineNet. 2단계에서 같은 모양의 OnlineNet(무료 서버로 시작)으로 교체하면
// main.js는 그대로 두고 다른 유저 표시·채팅이 붙는다.
export class OfflineNet {
  constructor() {
    this.online = false;
  }
  connect() {}
  // 매 프레임 내 위치/방향/외형을 보냄 (온라인 구현에서 초당 10회 정도로 제한)
  sendPlayerState(_state) {}
  // 채팅 (온라인 구현에서 욕설 필터·신고·차단을 거침)
  sendChat(_text) {}
  // 'peers'(다른 유저 목록), 'chat'(메시지) 이벤트
  on(_event, _cb) {}
}
