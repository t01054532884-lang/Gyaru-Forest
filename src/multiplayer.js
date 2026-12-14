// 온라인 붙이기: 닉네임 서버 등록 → 광장 서버 연결 → 맵 채팅창.
// 설정(config.js)이 비어 있으면 예전처럼 혼자 하기(OfflineNet)로 돌아간다.
import { ONLINE, getSession, signInGuest, myProfile, createProfile } from './auth.js';
import { OnlineNet, SERVER } from './online.js';
import { OfflineNet } from './net.js';
import { ChatBox } from './chat.js';

export const ENABLED = ONLINE && !!SERVER;

export function inviteCode() {
  const c = new URL(location.href).searchParams.get('invite');
  if (c) localStorage.setItem('garu-invite', c);
  // 앱(iOS·앱인토스)은 주소창이 없어서 빌드 때 넣은 값(Codemagic 비밀 값 / .env.*.local — 저장소엔 안 올림)을 씀
  return c || localStorage.getItem('garu-invite') || import.meta.env.VITE_INVITE_CODE || '';
}
// 주소의 ?invite 는 들어오자마자 저장 (닉네임 정하기 전에 다른 화면으로 넘어가도 잃지 않게)
if (typeof location !== 'undefined') inviteCode();

// 시작 화면에서 닉네임을 서버에 등록. { nick } 또는 { error }
export async function registerNickname(name) {
  if (!ENABLED) return { nick: name };
  try {
    let s = await getSession();
    if (!s) s = await signInGuest();
    const p = await myProfile(s);
    if (p) return { nick: p.nickname }; // 이 기기는 이미 등록됨 → 서버 닉네임 사용
    const err = await createProfile(s, name);
    return err ? { error: err } : { nick: name };
  } catch (e) {
    return { error: e.message || '서버에 연결하지 못했어요' };
  }
}

// 채팅창(맵·전체·귓속말 3탭)은 개발팀 src/chat.js

// 이미 닉네임이 등록된 사람이면 서버에 연결해서 OnlineNet을 돌려준다
export async function startOnline(scene, game) {
  if (!ENABLED) return new OfflineNet();
  const s = await getSession();
  if (!s) return new OfflineNet();
  const p = await myProfile(s);
  if (!p) return new OfflineNet();
  if (game.state.name !== p.nickname) {
    game.state.name = p.nickname; // 서버 닉네임이 기준
    game.refreshNameTag();
  }
  const net = new OnlineNet(scene);
  game.chat = new ChatBox(net, game);
  net.connect({ getToken: async () => (await getSession())?.access_token, invite: inviteCode(), map: game.mapId, ch: game.mapId === 'room' ? s.uid : 1, uid: s.uid });
  return net;
}
