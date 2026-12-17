// ⚙️ 설정 메뉴 (기획 06): 화면 왼쪽 아래 모서리 버튼 · Esc로 열기 · 바꾸면 바로 저장
// 채팅 표시·소리·그래픽은 이 기기(브라우저)에만 저장. 안전(귓속말·친구·차단·이의 신청)은 서버 연결 후 user_settings 표로.
import { ENABLED as ONLINE } from './multiplayer.js';
import { signOut, getSession, rest, rpc, myAccount, linkProvider, signInProvider, signInToss, AUTH_NOTICE } from './auth.js';
import { policyHtml } from './policyText.js';
import { on } from './features.js';
import { renderCouponPanel } from './ruby.js'; // 🎟️ 쿠폰 입력 (2팀, schema-50)

const KEY = 'garu-settings';
const $ = (id) => document.getElementById(id);

// 폰은 그래픽 기본 '가볍게'
const DEFAULTS = {
  bubbles: true, // 머리 위 말풍선 (online.js가 읽음)
  globalInMap: true, // 전체 채팅을 맵 탭에도 보기 (전체 채팅 생기면)
  chatSize: 'mid', // sm | mid | lg
  bgm: 70,
  sfx: 80,
  graphics: null, // low | mid | high (null = 기기에 맞게 자동)
  snow: true, // ❄️ 겨울 시즌 눈 내림 (기획 24-1, 저사양 폰은 끌 수 있게)
};

export function loadSettings() {
  let s = {};
  try {
    s = JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    /* 깨진 값은 무시 */
  }
  return { ...DEFAULTS, ...s };
}
export const settings = loadSettings();
export const autoGraphics = () => (innerWidth < 760 || matchMedia('(pointer: coarse)').matches ? 'low' : 'mid');
export const graphicsLevel = () => settings.graphics || autoGraphics();

// 기획 47번 4장 (12/18): 설정엔 계정 · 소리 · 그래픽 · 약관만 보임. 나머지(hidden)는 옮긴 곳에서 openItem(id)로 열어요
//   귓속말 → 폰 DM 설정 · 친구·공개/차단 → 폰 친구·모임 · 제재·이의 신청 → 폰 공식 갸루 · 채팅 표시 → 채팅창 ··· · 쿠폰 → 갸루 상점
const MENU = [
  { group: '계정', items: [
    { id: 'account', label: '내 계정' },
  ] },
  { group: '소리·화면', items: [
    { id: 'sound', label: '소리' },
    { id: 'graphics', label: '그래픽' },
  ] },
  { group: '약관', items: [
    { id: 'terms', label: '약관·운영 정책' },
  ] },
  { group: '', hidden: true, items: [
    { id: 'whisper', label: '귓속말 받기', needsOnline: true },
    { id: 'friends', label: '친구·공개 설정', needsOnline: true },
    { id: 'block', label: '차단 목록', needsOnline: true },
    { id: 'appeal', label: '신고·이의 신청', needsOnline: true },
    { id: 'chat', label: '채팅 표시' },
    { id: 'coupon', label: '쿠폰 입력' },
  ] },
];
const LOCK_IC = '<img class="lk-ic" src="/icons/ui-lock.webp" alt="" draggable="false">';
const LOCK_TEXT = {
  whisper: '귓속말을 누구에게 받을지 고르는 곳이에요 (모두 · 친구만 · 아무도).',
  friends: '친구 신청 받기, 친구에게 내 접속·맵 보이기, 친구 접속 알림을 고르는 곳이에요.',
  block: '차단한 사람 목록과 [차단 풀기]가 나오는 곳이에요.',
  appeal: '신고하는 법, 받은 제재와 이유를 보고 공식 갸루 DM으로 이의 신청하는 곳이에요.',
};

export class SettingsUI {
  // game: 상태·토스트·리셋, apply: 그래픽 바꾸기 콜백
  constructor(game, { applyGraphics }) {
    this.game = game;
    this.applyGraphics = applyGraphics;
    // 카카오·Apple에서 돌아온 결과 알림
    if (AUTH_NOTICE) setTimeout(() => {
      const n = AUTH_NOTICE;
      if (n.ok) return game.toast('로그인 완료');
      // 이 카카오·Apple에 이미 다른 갸루 계정이 있으면 → 그 계정으로 들어갈지 물어봄
      if (n.linked && n.provider) {
        if (confirm('이 계정에는 이미 갸루 빌리지 기록이 있어요.\n그 계정으로 들어갈까요?\n(지금 게스트 기록은 사라져요)')) return signInProvider(n.provider);
        return;
      }
      game.toast('로그인하지 못했어요. 잠시 뒤 다시 해 주세요');
    }, 1500);
    this.cur = 'account';
    $('btn-settings').onclick = () => this.open();
    $('settings-close').onclick = () => this.close();
    $('settings-back').onclick = () => this.showList();
    applyChatSize();
  }

  get isOpen() {
    return !$('settings').classList.contains('hidden');
  }

  open() {
    const g = this.game;
    if (g.mode !== 'play') return;
    g.mode = 'settings';
    $('settings').classList.remove('hidden');
    document.body.classList.add('settings-open');
    this.render();
    this.showList();
    if (MENU.find((s) => s.hidden).items.some((i) => i.id === this.cur)) this.cur = 'account';
    if (innerWidth >= 760) this.pick(this.cur);
    if (this.game.social?.ready && !this.server) this.loadServer().then(() => this.render()).catch(() => {});
  }

  // 옮긴 설정을 다른 곳(폰 앱 · 채팅 메뉴)에서 바로 열기 — 기획 47번 4-2
  openItem(id) {
    if (this.game.mode !== 'play') return;
    this.open();
    if (this.isOpen) this.pick(id);
  }

  close() {
    $('settings').classList.add('hidden');
    document.body.classList.remove('settings-open');
    if (this.game.mode === 'settings') this.game.mode = 'play';
  }

  // 폰: 목록 ↔ 상세
  showList() {
    $('settings').classList.remove('detail');
  }

  save(msg = '저장했어요') {
    localStorage.setItem(KEY, JSON.stringify(settings));
    this.game.toast(msg);
  }

  render() {
    const nav = $('settings-nav');
    nav.innerHTML = '';
    for (const sec of MENU) {
      if (sec.hidden) continue;
      const h = document.createElement('div');
      h.className = 'st-group';
      h.textContent = sec.group;
      nav.appendChild(h);
      for (const it of sec.items) {
        const b = document.createElement('button');
        const lock = it.locked || (it.needsOnline && !this.game.social?.ready);
        b.className = 'st-item' + (it.id === this.cur ? ' on' : '') + (lock ? ' locked' : '');
        b.innerHTML = `<span>${it.label}</span><small>${lock ? LOCK_IC : this.summary(it.id)} ›</small>`;
        b.onclick = () => this.pick(it.id);
        nav.appendChild(b);
      }
    }
    // 안전 지키기: 옮긴 뒤에도 차단 · 신고를 못 찾는 일 없게 (토스 · Apple 심사도 봐요)
    const foot = document.createElement('div');
    foot.className = 'st-foot';
    foot.innerHTML = '<p>친구 · 차단 · 귓속말 설정은 폰 &gt; 친구·모임 / DM 에 있어요</p><div class="st-foot-btns"><button data-go="block">차단 목록</button><button data-go="appeal">신고·이의 신청</button></div>';
    foot.onclick = (e) => {
      const go = e.target.closest('[data-go]')?.dataset.go;
      if (go) this.pick(go);
    };
    nav.appendChild(foot);
  }

  // 서버에 저장되는 설정 (user_settings 표, 본인 줄만). 한 번 읽고 기억
  async loadServer() {
    if (this.server) return this.server;
    const s = await getSession();
    if (!s) return null;
    const [row] = (await rest(s, 'user_settings?select=*')) || [];
    this.server = row || { whisper_policy: 'friends', friend_requests_on: true, presence_policy: 'map', island_visit: 'friends', friend_login_toast: true, feed_share: 'friends' };
    this.uid = s.uid;
    return this.server;
  }

  async saveServer(key, val) {
    try {
      const s = await getSession();
      await rest(s, `user_settings?user_id=eq.${s.uid}`, { method: 'PATCH', body: { [key]: val } });
      this.server[key] = val;
      this.game.toast('저장했어요');
    } catch (e) {
      this.game.toast(e.message);
    }
  }

  summary(id) {
    if (id === 'whisper' && this.server) return { everyone: '모두', friends: '친구만', nobody: '안 받기' }[this.server.whisper_policy] || '';
    if (id === 'friends' && this.server) return { map: '맵까지', online_only: '접속만', hidden: '안 보이기' }[this.server.presence_policy] || '';
    if (id === 'block') return this.game.social?.ready ? `${this.game.social.blockedList().length}명` : '';
    if (id === 'graphics') return { low: '가볍게', mid: '보통', high: '예쁘게' }[graphicsLevel()];
    if (id === 'chat') return { sm: '작게', mid: '보통', lg: '크게' }[settings.chatSize];
    return '';
  }

  pick(id) {
    this.cur = id;
    this.render();
    $('settings').classList.add('detail');
    const body = $('settings-body');
    const item = MENU.flatMap((s) => s.items).find((i) => i.id === id);
    $('settings-title').textContent = item.label;
    body.innerHTML = '';
    if (item.locked || (item.needsOnline && !this.game.social?.ready)) {
      body.innerHTML = `<div class="st-lock">${LOCK_IC} 서버 연결 후 열려요</div><p class="st-hint">${LOCK_TEXT[id]}</p>`;
      return;
    }
    const row = (label, el, hint) => {
      const r = document.createElement('div');
      r.className = 'st-row';
      r.innerHTML = `<div class="st-label">${label}${hint ? `<small>${hint}</small>` : ''}</div>`;
      r.appendChild(el);
      body.appendChild(r);
    };
    const choice = (key, opts, after) => {
      const w = document.createElement('div');
      w.className = 'st-choice';
      for (const [v, name] of opts) {
        const b = document.createElement('button');
        b.textContent = name;
        b.className = settings[key] === v || (key === 'graphics' && settings.graphics == null && v === 'auto') ? 'on' : '';
        b.onclick = () => {
          settings[key] = v === 'auto' ? null : v;
          this.save();
          after?.();
          this.pick(id);
        };
        w.appendChild(b);
      }
      return w;
    };
    const slider = (key) => {
      const w = document.createElement('div');
      w.className = 'st-slider';
      const inp = document.createElement('input');
      inp.type = 'range';
      inp.min = 0;
      inp.max = 100;
      inp.value = settings[key];
      const v = document.createElement('b');
      v.textContent = settings[key];
      inp.oninput = () => (v.textContent = inp.value);
      inp.onchange = () => {
        settings[key] = +inp.value;
        this.save();
        dispatchEvent(new Event('garu-volume')); // 🎵 배경음·효과음 바로 반영 (bgm.js · home.js)
      };
      w.append(inp, v);
      return w;
    };
    const p = (html, cls = 'st-hint') => {
      const d = document.createElement('p');
      d.className = cls;
      d.innerHTML = html;
      body.appendChild(d);
      return d;
    };

    if (id === 'whisper' || id === 'friends') {
      if (!this.server) {
        p('불러오는 중…');
        this.loadServer().then(() => this.cur === id && this.pick(id)).catch((e) => this.game.toast(e.message));
        return;
      }
      const sv = this.server;
      const schoice = (key, opts) => {
        const w = document.createElement('div');
        w.className = 'st-choice';
        for (const [v, name] of opts) {
          const b = document.createElement('button');
          b.textContent = name;
          b.className = sv[key] === v ? 'on' : '';
          b.onclick = async () => {
            await this.saveServer(key, v);
            this.render();
            this.pick(id);
          };
          w.appendChild(b);
        }
        return w;
      };
      if (id === 'whisper') {
        row('귓속말 받기', schoice('whisper_policy', [['everyone', '모두'], ['friends', '친구만'], ['nobody', '아무도 안 받기']]), '기본은 친구만');
        p('막힌 사람에게는 "지금은 귓속말을 받을 수 없는 상대예요"만 보여요 (설정이 들키지 않음)');
      } else {
        row('친구 신청 받기', schoice('friend_requests_on', [[true, '켜기'], [false, '끄기']]));
        row('친구에게 내 접속 보이기', schoice('presence_policy', [['map', '맵까지'], ['online_only', '접속만'], ['hidden', '안 보이기']]), '안 보이기면 오프라인처럼 보여요');
        // (예전 '내 섬 구경 허락'은 리본룸 ⚙️ 방 설정의 공개 범위로 바뀜)
        row('친구 접속 알림', schoice('friend_login_toast', [[true, '켜기'], [false, '끄기']]));
        // 📰 새 소식 (기획 24-5-1, schema-34 user_settings.feed_share) — 출석·방 저장 같은 내 활동을 친구·모임 새 소식에
        row('내 활동 새 소식에 올리기', schoice('feed_share', [['friends', '친구·모임에게'], ['nobody', '안 올리기']]), '방 꾸밈·출석 같은 활동이 친구와 모임 멤버의 새 소식에 떠요');
      }
    } else if (id === 'block') {
      const list = this.game.social.blockedList();
      p(`차단한 사람 ${list.length}명 · 차단하면 캐릭터·말풍선·채팅이 안 보여요`);
      for (const b of list) {
        const btn = document.createElement('button');
        btn.className = 'soft';
        btn.textContent = '풀기';
        btn.onclick = async () => {
          await this.game.social.unblock(b.uid);
          this.pick('block');
        };
        row(`${esc(b.nick)}`, btn, b.at ? new Date(b.at).toLocaleDateString('ko-KR') + ' 차단' : '');
      }
      p('차단을 풀어도 친구는 다시 맺어지지 않아요.');
    } else if (id === 'chat') {
      row('채팅 글자 크기', choice('chatSize', [['sm', '작게'], ['mid', '보통'], ['lg', '크게']], applyChatSize));
      row('머리 위 말풍선', choice('bubbles', [[true, '켜기'], [false, '끄기']]), '다른 사람 머리 위에 채팅이 보여요');
      row('전체 채팅을 맵 탭에도 보기', choice('globalInMap', [[true, '켜기'], [false, '끄기']]), '전체 채팅이 열리면 적용돼요');
    } else if (id === 'sound') {
      row('배경음', slider('bgm'));
      row('효과음', slider('sfx'));
      p('배경음: 맵마다 바뀌는 음악 · 홈피 음악 (0이면 꺼짐) · 효과음: 모닥불 타닥·온천 물소리 등. 맵별 새 곡은 곧 추가돼요.');
    } else if (id === 'graphics') {
      row('그래픽', choice('graphics', [['auto', `자동 (${{ low: '가볍게', mid: '보통' }[autoGraphics()]})`], ['low', '가볍게'], ['mid', '보통'], ['high', '예쁘게']], () => this.applyGraphics(graphicsLevel())));
      p('가볍게: 그림자 끄고 큰 화면은 해상도 낮춤 (폰은 그대로 또렷하게) · 예쁘게: 그림자·해상도 최고');
      row('눈 내림', choice('snow', [[true, '켜기'], [false, '끄기']]), '겨울 시즌(12/15~1/6)에 하늘에서 눈이 내려요. 폰이 느리면 꺼 주세요');
    } else if (id === 'coupon') {
      renderCouponPanel(this.game, body, { online: !!(ONLINE && this.game.social?.ready) });
      if (!(ONLINE && this.game.social?.ready) && ONLINE) body.querySelector('.cp-msg').textContent = '닉네임을 정하면 쿠폰을 쓸 수 있어요';
    } else if (id === 'account') {
      const s = this.game.state;
      p(`<b>닉네임</b> ${esc(s.name || '-')}${this.game.net?.online ? ' <small>(서버에 등록된 닉네임 · 바꾸기는 곧 열려요)</small>' : ''}`, 'st-info');
      p(`<b>접속</b> ${ONLINE ? (this.game.net?.online ? '온라인 (광장 서버)' : '서버에 연결 중이거나 혼자 하기') : '혼자 하기 (이 기기에만 저장)'}`, 'st-info');
      const login = p('<b>로그인</b> 확인 중…', 'st-info');
      // 토스판은 토스 로그인만 (features LOCK 으로 카카오·Apple 꺼짐)
      const provs = [on('tossLogin') && ['toss', '토스'], on('kakaoLogin') && ['kakao', '카카오'], on('appleLogin') && ['apple', 'Apple']].filter(Boolean);
      const game = this.game;
      const tossGo = async (sw = false) => {
        try {
          const r = await signInToss({ switchAccount: sw });
          if (r.cancel) return;
          if (r.linkedOther) {
            if (confirm('이 토스 계정에는 이미 갸루 빌리지 기록이 있어요.\n그 계정으로 들어갈까요?\n(지금 게스트 기록은 사라져요)')) return tossGo(true);
            return;
          }
          if (r.session) {
            game.toast('토스로 로그인했어요');
            return setTimeout(() => location.reload(), 700);
          }
          game.toast('토스 계정을 연결했어요. 이제 기록이 지켜져요');
          this.pick('account'); // 계정 칸 다시 그리기
        } catch (e) {
          game.toast(e.message);
        }
      };
      const lbox = document.createElement('div');
      lbox.className = 'st-actions';
      body.appendChild(lbox);
      (ONLINE ? myAccount() : Promise.resolve(null)).then((a) => {
        const name = { kakao: '카카오', apple: 'Apple', toss: '토스' };
        if (!a) {
          // 처음 온 기기: 이미 카카오·Apple을 이어 둔 계정이 있으면 바로 그 계정으로 들어오기
          login.innerHTML = '<b>로그인</b> 아직 없음 (닉네임을 정하면 게스트 계정이 생겨요' + (provs.length && ONLINE ? ' · 이미 계정이 있으면 아래에서 로그인' : '') + ')';
          if (ONLINE)
            for (const [id, label] of provs) {
              const b = document.createElement('button');
              b.className = 'soft';
              b.textContent = label + '로 로그인';
              b.onclick = () => (id === 'toss' ? tossGo() : signInProvider(id));
              lbox.appendChild(b);
            }
          return;
        }
        login.innerHTML = a.guest
          ? '<b>로그인</b> 게스트 <small>— 기기를 바꾸거나 기록을 지우면 계정을 잃어요' + (provs.length ? '. 아래에서 로그인하면 지금 기록 그대로 지켜져요' : ' (카카오·Apple 로그인은 곧 열려요)') + '</small>'
          : '<b>로그인</b> ' + a.providers.map((x) => name[x] || x).join(' · ') + ' 연결됨';
        for (const [id, label] of provs) {
          if (a.providers.includes(id)) continue;
          const b = document.createElement('button');
          b.className = 'soft';
          b.textContent = label + '로 로그인';
          b.onclick = () => (id === 'toss' ? tossGo() : linkProvider(id).catch((e) => this.game.toast(e.message)));
          lbox.appendChild(b);
        }
      });
      const acts = document.createElement('div');
      acts.className = 'st-actions';
      if (ONLINE) {
        const out = document.createElement('button');
        out.className = 'soft';
        out.textContent = '로그아웃';
        out.onclick = () => {
          if (!confirm('로그아웃할까요?\n지금은 게스트 계정이라, 로그아웃하면 이 닉네임으로 다시 들어올 수 없어요. (이 기기의 저장은 남아요)')) return;
          signOut();
          location.reload();
        };
        acts.appendChild(out);
      }
      if (ONLINE) {
        const del = document.createElement('button');
        del.className = 'soft danger';
        del.textContent = '회원 탈퇴';
        del.onclick = async () => {
          if (!confirm('회원 탈퇴할까요?\n계정·닉네임·방·친구·대화 참여 기록이 바로 지워지고 되돌릴 수 없어요.')) return;
          if (!confirm('한 번 더 확인할게요. 정말 탈퇴할까요?')) return;
          try {
            const s2 = await getSession();
            if (!s2) return this.game.toast('로그인된 계정이 없어요');
            const r = await rpc(s2, 'delete_my_account');
            if (r?.error === 'sanctioned') return this.game.toast('정지 중에는 탈퇴할 수 없어요. 공식 갸루 DM으로 문의해 주세요');
            if (!r?.ok) return this.game.toast('탈퇴하지 못했어요');
            signOut();
            this.game.reset();
          } catch (e) {
            this.game.toast(e.message);
          }
        };
        acts.appendChild(del);
      }
      // 처음부터 다시하기 — 도움말에서 옮겨 와 계정 맨 아래 (기획 47번 4-2 · 빨간 글씨 · 두 번 확인)
      const reset = document.createElement('button');
      reset.className = 'soft danger st-reset';
      reset.textContent = '처음부터 다시하기';
      reset.onclick = () => {
        if (!confirm('정말 처음부터 다시 시작할까요?\n이 기기에 저장된 진행이 모두 지워지고 되돌릴 수 없어요.')) return;
        if (!confirm('한 번 더 확인할게요. 정말 지울까요?')) return;
        this.game.reset();
      };
      acts.appendChild(reset);
      body.appendChild(acts);
    } else if (id === 'appeal') {
      p('<b>신고하는 법</b><br/>· 마을 · 방에서 사람을 누르면 나오는 카드의 [신고]<br/>· DM은 메시지를 꾹 누르면 [신고하기]<br/>· 스토리 사진은 사진 아래 [신고]<br/>신고하면 운영자가 확인해요. 차단은 같은 카드의 [차단]이에요.', 'st-info');
      p('<b>받은 제재</b>', 'st-hint');
      const box = p('불러오는 중…', 'st-info');
      const KIND = { warn: '경고', chat_ban: '채팅 금지', suspend: '일시 정지', perma: '영구 정지' };
      const when = (t) => (t ? new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
      getSession()
        .then((s2) => (s2 ? rpc(s2, 'my_sanctions') : []))
        .then((list) => {
          box.innerHTML = !list?.length
            ? '받은 제재가 없어요'
            : list.map((x) => `<div>${KIND[x.kind] || x.kind} · ${esc(x.reason)} <small>${when(x.at)}${x.until ? ' ~ ' + when(x.until) : ''}${x.revoked ? ' (취소됨)' : ''}</small></div>`).join('');
        })
        .catch(() => (box.textContent = '불러오지 못했어요'));
      p('제재가 잘못됐다고 생각하면 친구 목록 맨 위 <b>공식 갸루</b>에게 DM으로 이의 신청을 보내 주세요. 운영자가 다시 확인해요.');
    } else if (id === 'terms') {
      const w = document.createElement('div');
      w.className = 'st-policy';
      w.innerHTML = policyHtml(esc);
      body.appendChild(w);
    }
  }
}

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export function applyChatSize() {
  document.body.classList.remove('chat-sm', 'chat-lg');
  if (settings.chatSize !== 'mid') document.body.classList.add('chat-' + settings.chatSize);
}
