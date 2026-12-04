// ✏️ 닉네임 정하기 (방 먼저 들어가고, 친구·방 구경 같은 온라인 기능을 쓸 때 정함)
// 폰 한글 입력: 조합 중엔 칸 모양을 안 바꾸고, 버튼은 절대 비활성화하지 않는다.
//   (예전 시작 화면은 조합 중이라 버튼이 꺼져 있어서, 안드로이드에서 눌러도 아무 일이 안 일어났음)
//   [정하기]를 누르면 먼저 칸에서 포커스를 빼서 조합을 끝낸 뒤 검사한다.
import { nameError } from './ui.js';
import { registerNickname } from './multiplayer.js';

export class NickUI {
  constructor(game) {
    this.game = game;
    const el = document.createElement('div');
    el.id = 'nick';
    el.className = 'overlay hidden';
    el.innerHTML = `<div class="start-card nick-card">
      <div class="logo">✏️ 닉네임 정하기</div>
      <p class="nick-why"></p>
      <input class="nick-input" maxlength="8" placeholder="한글·영문·숫자 2~8자" autocomplete="off" enterkeyhint="done" />
      <div class="name-err nick-err"></div>
      <button class="big nick-go">이걸로 정할래 ✨</button>
      <button class="link nick-later">나중에</button>
    </div>`;
    document.body.appendChild(el);
    this.el = el;
    const inp = el.querySelector('.nick-input');
    const err = el.querySelector('.nick-err');
    let composing = false;
    inp.addEventListener('compositionstart', () => (composing = true));
    inp.addEventListener('compositionend', () => {
      composing = false;
      this.hint();
    });
    inp.addEventListener('input', (e) => {
      if (!composing && !e.isComposing) this.hint();
    });
    inp.addEventListener('keydown', (e) => {
      e.stopPropagation(); // 게임 단축키(H·V…)가 안 먹게
      if (e.key === 'Enter' && !e.isComposing) this.submit();
    });
    el.querySelector('.nick-go').onclick = () => this.submit();
    el.querySelector('.nick-later').onclick = () => this.close();
    this.inp = inp;
    this.err = err;
  }

  // 글자 칸 모양은 안 바꾸고 안내 글만
  hint() {
    const v = this.inp.value.trim();
    this.err.textContent = v ? (nameError(v) ? '⚠️ ' + nameError(v) : '') : '';
  }

  open(why = '친구들에게 보일 이름이에요. 정하면 이웃 둘러보기·친구·채팅이 열려요 💗', onDone) {
    const g = this.game;
    if (g.mode !== 'play' && g.mode !== 'dialog') return;
    if (g.mode === 'dialog') g.endTalk();
    g.mode = 'nick';
    this.onDone = onDone;
    this.el.querySelector('.nick-why').textContent = why;
    this.err.textContent = '';
    this.el.classList.remove('hidden');
    this.busy = false;
    setTimeout(() => this.inp.focus(), 50);
  }

  close() {
    this.el.classList.add('hidden');
    this.inp.blur();
    if (this.game.mode === 'nick') this.game.mode = 'play';
  }

  async submit() {
    if (this.busy) return;
    // 조합 중인 마지막 글자를 확정시키려고 포커스를 먼저 뺌
    this.inp.blur();
    await new Promise((r) => setTimeout(r, 60));
    const v = this.inp.value.trim();
    const e = nameError(v);
    if (e) {
      this.err.textContent = '⚠️ ' + e;
      return;
    }
    this.busy = true;
    const btn = this.el.querySelector('.nick-go');
    btn.textContent = '확인 중…';
    const r = await registerNickname(v);
    btn.textContent = '이걸로 정할래 ✨';
    this.busy = false;
    if (r.error) {
      this.err.textContent = '⚠️ ' + r.error;
      return;
    }
    this.close();
    this.game.onNicknameSet(r.nick);
    this.onDone?.();
  }
}
