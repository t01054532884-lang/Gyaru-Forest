// 2단계 온라인 연결: OfflineNet과 같은 모양(sendPlayerState·sendChat·on) + 다른 유저 그리기.
// 서버: server/ (Cloudflare Durable Objects). 맵·채널마다 방 하나라 같은 맵 사람만 보인다.
import * as THREE from 'three';
import { createAvatar, buildAvatar, animateAvatar } from './avatar.js';
import { textSprite, angleLerp } from './util.js';

import { PLAZA_SERVER } from './config.js';
import { A51_LIFT } from './avatar51Flag.js';
export const SERVER = PLAZA_SERVER;

function bubbleSprite(text) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.font = '40px "Jua", "Malgun Gothic", sans-serif';
  const w = Math.min(500, ctx.measureText(text).width + 50);
  const x = (512 - w) / 2;
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.strokeStyle = '#ff7fbf';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(x, 8, w, 84, 30);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(240, 90);
  ctx.lineTo(256, 118);
  ctx.lineTo(272, 90);
  ctx.fill();
  ctx.fillStyle = '#6b3a5a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 52);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.set(2.2, 0.55, 1);
  sp.renderOrder = 20;
  return sp;
}

function disposeSprite(sp) {
  sp.material.map?.dispose();
  sp.material.dispose();
}

export class OnlineNet {
  constructor(scene) {
    this.scene = scene;
    this.online = true;
    this.peers = new Map(); // uid → {group, target, rot, moving, outfitKey, bubble, bubbleT}
    this.handlers = {};
    this.ws = null;
    this.room = null;
    this.lastSent = { x: 1e9, z: 1e9, rot: 0, t: 0, outfitKey: '' };
    this.retry = 0;
    this.fails = 0; // 한 번도 안 열리고 끊긴 횟수 (초대 코드 403 · 로그인 401 은 브라우저가 코드를 안 알려 줘서 횟수로 봄)
  }

  on(evt, cb) {
    (this.handlers[evt] ||= []).push(cb);
  }
  emit(evt, data, extra) {
    for (const cb of this.handlers[evt] || []) cb(data, extra);
  }

  // opts: { token, invite, map, ch }
  connect(opts) {
    this.opts = { ch: 1, ...opts };
    this.open();
  }

  async open() {
    const { invite, map, ch } = this.opts;
    const token = this.opts.getToken ? await this.opts.getToken() : this.opts.token;
    if (!token) return this.emit('status', { online: false, reason: '로그인이 필요해요' });
    this.close(false);
    this.room = `${map}:${ch}`;
    const url = `${SERVER.replace(/^http/, 'ws')}/ws?map=${map}&ch=${ch}&token=${encodeURIComponent(token)}&invite=${encodeURIComponent(invite || '')}`;
    const ws = new WebSocket(url);
    this.ws = ws;
    let opened = false;
    ws.onopen = () => {
      opened = true;
      this.retry = 0;
      this.fails = 0;
      this.blocked = null;
      // 30분마다 새 로그인 토큰을 서버에 알려 줌 (귓속말·친구 확인에 쓰임)
      clearInterval(this.authT);
      this.authT = setInterval(async () => {
        const t = this.opts.getToken ? await this.opts.getToken() : null;
        if (t) this.send({ type: 'auth', token: t });
      }, 30 * 60 * 1000);
      this.lastSent = { x: 1e9, z: 1e9, rot: 0, t: 0, outfitKey: '' }; // 들어가자마자 내 모습 보내기
      this.emit('status', { online: true, room: this.room });
    };
    ws.onmessage = (e) => this.onMessage(JSON.parse(e.data));
    ws.onclose = (e) => {
      if (this.ws !== ws) return;
      this.clearPeers();
      this.emit('status', { online: false, code: e.code, reason: e.reason });
      if (e.code === 4000 || e.code === 4001) return; // 다른 곳에서 접속 · 방 주인이 내보냄 → 다시 붙지 않음
      // 🚪 관리자팀 12/14: 초대 코드(403)·로그인(401)으로 막히면 15초마다 끝없이 다시 붙지 말고 한 번 안내하고 멈춤
      //  (연결이 한 번도 안 열린 채 계속 끊김 = 들어가는 문에서 막힘. 초대 코드가 없으면 2번, 있으면 4번)
      if (!opened && ++this.fails >= (invite ? 4 : 2)) {
        this.blocked = { kind: invite ? 'server' : 'invite', at: Date.now() };
        this.emit('status', {
          online: false,
          blocked: invite ? 'server' : 'invite',
          reason: invite ? '연결이 안 돼요 — 새로고침하거나 초대 링크로 다시 들어와 주세요' : '초대 링크로 다시 들어와 주세요',
        });
        return;
      }
      const wait = Math.min(15000, 1000 * 2 ** this.retry++);
      this.reconnectT = setTimeout(() => this.open(), wait);
    };
  }

  close(clear = true) {
    clearTimeout(this.reconnectT);
    if (this.ws) {
      const ws = this.ws;
      this.ws = null;
      try {
        ws.close();
      } catch {}
    }
    if (clear) this.clearPeers();
  }

  // 맵·방(ch)을 옮기면 이전 연결을 끊고 그 방으로 (리본룸은 ch = 방 주인 uid) — 개발팀 추가
  setRoom(map, ch) {
    if (!this.opts || (this.opts.map === map && String(this.opts.ch) === String(ch))) return;
    this.opts.map = map;
    this.opts.ch = ch;
    this.clearPeers();
    this.reopen();
  }

  // 맵을 옮기면 그 맵 방으로 다시 연결
  setMap(map) {
    if (!this.opts || this.opts.map === map) return;
    this.opts.map = map;
    this.clearPeers();
    this.reopen();
  }

  // 🚪 관리자팀 12/14 성능 점검: 맵을 옮길 때마다 fails = 0 으로 다시 2번씩 붙어서 콘솔에 실패가 쌓임 (12번 오가면 24번)
  //  → 초대 코드 없이 막힌 거면 맵을 옮겨도 다시 안 붙음 (초대 링크로 새로 들어오면 페이지가 새로 열려 풀림)
  //  → 서버가 안 받는 거면 맵 옮길 때 1분에 한 번만 다시 해 봄
  reopen() {
    const b = this.blocked;
    if (b && (b.kind === 'invite' || Date.now() - b.at < 60000)) return;
    this.fails = 0;
    this.open();
  }

  onMessage(m) {
    if (m.type === 'welcome') {
      this.me = m.uid;
      this.clearPeers();
      for (const p of m.peers) this.addPeer(p);
      this.emit('peers', this.peerList());
      if (m.village) this.emit('village', { circle: m.circle || 0 }); // 🏘️ 마을: circle 0 = 만날 친구가 없음 (phone.js 안내)
    } else if (m.type === 'join') {
      this.addPeer(m.peer);
      this.emit('peers', this.peerList());
      this.emit('system', `${m.peer.nick} 님이 들어왔어요`);
    } else if (m.type === 'leave') {
      const p = this.peers.get(m.uid);
      if (p) this.emit('system', `${p.nick} 님이 나갔어요`);
      this.removePeer(m.uid);
      this.emit('peers', this.peerList());
    } else if (m.type === 'state') {
      const p = this.peers.get(m.uid);
      if (!p) return;
      p.target.set(m.x, 0, m.z);
      p.rot = m.rot;
      p.moving = m.moving;
      if (m.outfit) this.setOutfit(p, m.outfit);
    } else if (m.type === 'chat') {
      this.emit('chat', m);
      const p = m.uid === this.me ? null : this.peers.get(m.uid);
      if (p) this.showBubble(p, m.text);
    } else if (m.type === 'chat-blocked') {
      this.emit('chat-blocked', m.reason, m.chat);
    } else if (m.type === 'global' || m.type === 'whisper' || m.type === 'whisper-fail' || m.type === 'presence' || m.type === 'room-updated' || m.type === 'kicked' || m.type === 'dm-notify') {
      this.emit(m.type, m);
    }
  }

  addPeer(p) {
    if (!p || p.uid === this.me) return; // 새로고침 직후 서버에 남은 내 옛 연결 — 내 방에 나를 한 명 더 그리지 않음
    if (this.peers.has(p.uid)) this.removePeer(p.uid);
    const group = createAvatar(p.outfit || {});
    group.position.set(p.x || 0, 0, p.z || 0);
    group.rotation.y = p.rot || 0;
    const tag = textSprite(p.nick, '', { scale: 0.8 });
    tag.position.y = 2.0 + A51_LIFT; // 51 새 인형(test ?a51=1)은 키가 커서 머리 위 것을 올림 · 꺼짐이면 0
    group.add(tag);
    // 🏘️ 마을(schema-22): 닉네임 위 작은 줄 — via 있으면 'OO의 친구', null 이면 '💗 친구' (via 칸이 없으면 마을 밖이라 안 붙임)
    if ('via' in p) {
      const rel = textSprite(p.via ? `${p.via}의 친구` : '💗 친구', '', { scale: 0.5 });
      rel.position.y = 2.42 + A51_LIFT;
      group.add(rel);
    }
    this.scene.add(group);
    this.peers.set(p.uid, {
      uid: p.uid,
      nick: p.nick,
      group,
      tag,
      target: new THREE.Vector3(p.x || 0, 0, p.z || 0),
      rot: p.rot || 0,
      moving: false,
      outfitKey: JSON.stringify(p.outfit || {}),
      bubble: null,
      bubbleT: 0,
    });
  }

  setOutfit(p, outfit) {
    const key = JSON.stringify(outfit);
    if (key === p.outfitKey) return;
    p.outfitKey = key;
    buildAvatar(p.group, outfit);
  }

  showBubble(p, text) {
    // ⚙️ 설정에서 말풍선을 끈 경우 (garu-settings.bubbles === false)
    try {
      if (JSON.parse(localStorage.getItem('garu-settings') || '{}').bubbles === false) return;
    } catch {}
    if (p.bubble) {
      p.group.remove(p.bubble);
      disposeSprite(p.bubble);
    }
    p.bubble = bubbleSprite(text);
    p.bubbleText = text; // 2D 방은 글로 다시 그림
    p.bubble.position.y = 2.55 + A51_LIFT;
    p.group.add(p.bubble);
    p.bubbleT = 5;
  }

  removePeer(uid) {
    const p = this.peers.get(uid);
    if (!p) return;
    this.scene.remove(p.group);
    p.group.traverse((o) => {
      if (o.isMesh) o.geometry.dispose();
      if (o.isSprite) disposeSprite(o);
    });
    p.userData?.faceTex?.dispose?.();
    p.group.userData.faceTex?.dispose();
    p.group.userData.faceMat?.dispose();
    this.peers.delete(uid);
  }

  clearPeers() {
    for (const uid of [...this.peers.keys()]) this.removePeer(uid);
  }

  peerList() {
    return [...this.peers.values()].map((p) => ({ uid: p.uid, nick: p.nick }));
  }

  // 매 프레임: 내 상태는 움직였을 때만(최대 초당 8번) 보내고, 남들은 부드럽게 따라가게
  sendPlayerState(s) {
    if (!this.ws || this.ws.readyState !== 1) return;
    if (this.opts && s.mapId && s.mapId !== this.opts.map) {
      this.setMap(s.mapId);
      return;
    }
    const now = performance.now();
    const L = this.lastSent;
    const outfitKey = JSON.stringify(s.outfit);
    const moved = Math.hypot(s.pos.x - L.x, s.pos.z - L.z) > 0.05 || Math.abs(s.rot - L.rot) > 0.1;
    const changedOutfit = outfitKey !== L.outfitKey;
    if (!moved && !changedOutfit) {
      // 멈췄다는 걸 한 번 알려줌
      if (L.moving && now - L.t > 200) {
        this.ws.send(JSON.stringify({ type: 'state', x: s.pos.x, z: s.pos.z, rot: s.rot, moving: false }));
        L.moving = false;
        L.t = now;
      }
      return;
    }
    if (now - L.t < 125) return;
    const msg = { type: 'state', x: +s.pos.x.toFixed(2), z: +s.pos.z.toFixed(2), rot: +s.rot.toFixed(2), moving: moved };
    if (changedOutfit) msg.outfit = s.outfit;
    this.ws.send(JSON.stringify(msg));
    Object.assign(L, { x: s.pos.x, z: s.pos.z, rot: s.rot, t: now, outfitKey, moving: moved });
  }

  send(obj) {
    if (!this.ws || this.ws.readyState !== 1) return false;
    this.ws.send(JSON.stringify(obj));
    return true;
  }
  // 맵 채팅 (이 맵·채널 사람만)
  sendChat(text) {
    return this.send({ type: 'chat', text });
  }
  // 전체 채팅 (모든 맵, 10초에 1번)
  sendGlobal(text) {
    return this.send({ type: 'global', text });
  }
  // 귓속말 (상대 닉네임). 결과는 'whisper' 또는 'whisper-fail' 이벤트
  sendWhisper(toNick, text) {
    return this.send({ type: 'whisper', to: toNick, text });
  }
  // 친구 접속 상태 요청 → 'presence' 이벤트 {list:[{uid,nick,online,map}]}
  requestPresence() {
    return this.send({ type: 'presence' });
  }

  update(dt, t) {
    const k = 1 - Math.exp(-dt * 10);
    for (const p of this.peers.values()) {
      const pos = p.group.position;
      const d = pos.distanceTo(p.target);
      if (d > 6) pos.copy(p.target); // 너무 멀면 순간이동
      else pos.lerp(p.target, k);
      p.group.rotation.y = angleLerp(p.group.rotation.y, p.rot, k);
      animateAvatar(p.group, t, p.moving && d > 0.03, dt);
      if (p.bubble) {
        p.bubbleT -= dt;
        if (p.bubbleT <= 0) {
          p.group.remove(p.bubble);
          disposeSprite(p.bubble);
          p.bubble = null;
        }
      }
    }
  }
}
