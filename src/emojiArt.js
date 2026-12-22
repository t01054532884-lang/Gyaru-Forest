// 이모지 → 우리 그림 (제작자 12/23 · 1팀): 화면 글 속 기본 이모지를 public/icons 그림으로 한 곳에서 바꿈
// - 표: public/icons/emoji-map.json { map: { '💗': '/icons/ui-heart.webp', … } } — 그림 세션이 e-<이름>.webp 를 넣고 한 줄 더함 (코드 안 고침)
// - 대상: 우리가 쓴 글(토스트·대화창·버튼·제목·패널). 글 노드(text node)만 보고, 이모지 글자를 <img class="e-ic" alt="원래 이모지"> 로 나눠 끼움
// - 안 바꿈: [data-raw] 안(사용자가 쓴 글 — DM·채팅·댓글·방명록·닉네임·스토리 글은 이 속성을 붙여 주세요), 입력칸·select·canvas·svg,
//   아직 data-raw 가 없는 기존 사용자 글 자리(USER_TEXT 목록). 속성(data-*·title·placeholder) 속 이모지는 원래 안 건드림
// - 표에 없는 이모지는 그대로 두고, 개발 모드에서 window.__emojiMissing 에 모아 콘솔에 한 번씩 알림 → 그림 세션에 넘김
// - 감시: MutationObserver 콜백(그리기 전)에서 바로 바꿔서 깜빡임 없음. 걸린 시간은 window.__emojiArt (개발 모드)
// - iOS 15: 정규식 뒤보기 X (유니코드 속성 \p{…} 는 Safari 11.1+)
export const RAW_ATTR = 'data-raw';
const USER_TEXT = [
  // 채팅 줄은 2팀 d564c19 부터 닉네임·글만 <span data-raw> → 줄 통째 제외는 뺌 (앞의 📢·💌 는 그림으로)
  '.dm-bub', '.dm-line', '.dm-nick', // DM
  '.nt-ct', '.nt-c b', // 운영 소식 댓글
  '.hc-nick', '.hp-notes', '.hp-pending', // 홈피 닉네임 · 친구평
  '.gb-entry p', '.gb-entry b', // 방명록
  '.pp-nick', '.pc-name', '.vs-name', '.pp-cut .nm', // 닉네임 · 모임 오늘의 컷
  '.sv-text', '.sb-l2', // 스토리 글
];
const SKIP = [`[${RAW_ATTR}]`, 'input', 'textarea', 'select', 'option', '[contenteditable]', 'script', 'style', 'canvas', 'svg', 'title', ...USER_TEXT].join(',');
const RX = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}\uFE0F?)*/gu;
const NOT_EMOJI = new Set(['©', '®', '™', '‼', '⁉', '↔', '↕', '↖', '↗', '↘', '↙', '↩', '↪']); // 글자 기호로도 쓰는 것 — 빠진 목록에서 뺌
const key = (e) => e.split('\uFE0F').join('');
const DEV = typeof import.meta !== 'undefined' && !!import.meta.env?.DEV;

let MAP = {};
const bad = new Set(); // 불러오기 실패한 그림 → 다시 안 씀
const missing = new Set();
const stat = { batches: 0, nodes: 0, swapped: 0, totalMs: 0, maxMs: 0 };

// 글 한 줄 → 그림을 끼운 조각 (바꿀 게 없으면 null)
function split(t) {
  RX.lastIndex = 0;
  let m, last = 0, frag = null;
  while ((m = RX.exec(t))) {
    const e = m[0], src = MAP[key(e)];
    if (!src || bad.has(src)) {
      if (DEV && !NOT_EMOJI.has(key(e))) noteMissing(key(e));
      continue;
    }
    frag ||= document.createDocumentFragment();
    if (m.index > last) frag.appendChild(document.createTextNode(t.slice(last, m.index)));
    frag.appendChild(icon(e, src));
    last = m.index + e.length;
  }
  if (!frag) return null;
  if (last < t.length) frag.appendChild(document.createTextNode(t.slice(last)));
  return frag;
}

function icon(e, src) {
  const img = document.createElement('img');
  img.className = src.startsWith('/ui/ui-coin') || src.startsWith('/ui/ui-ruby') ? 'e-ic cur-ic' : 'e-ic';
  img.src = src;
  img.alt = e;
  img.draggable = false;
  img.onerror = () => { bad.add(src); img.replaceWith(document.createTextNode(e)); };
  return img;
}

function swapText(node) {
  const t = node.nodeValue;
  if (!t || t.length > 4000) return;
  RX.lastIndex = 0;
  if (!RX.test(t)) return;
  const p = node.parentElement;
  if (!p || p.closest(SKIP)) return;
  stat.nodes++;
  const frag = split(t);
  if (!frag) return;
  stat.swapped++;
  node.replaceWith(frag);
}

export function swapTree(root) {
  if (!root) return;
  if (root.nodeType === 3) return swapText(root);
  if (root.nodeType !== 1) return;
  if (root.matches?.(SKIP)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const list = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    RX.lastIndex = 0;
    if (RX.test(n.nodeValue)) list.push(n);
  }
  list.forEach(swapText);
}

let missTimer = 0;
function noteMissing(e) {
  if (missing.has(e)) return;
  missing.add(e);
  clearTimeout(missTimer);
  missTimer = setTimeout(() => console.info(`[emojiArt] 그림 표에 없는 이모지 ${missing.size}개 (window.__emojiMissing):`, [...missing].join(' ')), 3000);
}

let started = false;
export async function startEmojiArt() {
  if (started || typeof document === 'undefined') return;
  started = true;
  if (DEV && /[?&]noemojiart\b/.test(location.search)) return; // 개발: 바꾸기 전 화면 보기 (전후 시트)
  try {
    const r = await fetch('/icons/emoji-map.json', { cache: 'no-cache' });
    const j = r.ok ? await r.json() : null;
    MAP = Object.fromEntries(Object.entries(j?.map || {}).map(([k, v]) => [key(k), v]));
  } catch {
    MAP = {};
  }
  if (!Object.keys(MAP).length) return;
  const css = document.createElement('style');
  css.textContent = 'img.e-ic{height:1.2em;width:auto;max-width:1.6em;object-fit:contain;vertical-align:-0.25em;margin:0 .05em;display:inline-block;pointer-events:none;user-select:none}';
  document.head.appendChild(css);
  for (const src of new Set(Object.values(MAP))) new Image().src = src; // 미리 불러 두기 (처음 바뀔 때 빈칸 안 생기게)
  const run = (fn) => {
    const t0 = performance.now();
    fn();
    const ms = performance.now() - t0;
    stat.batches++;
    stat.totalMs += ms;
    if (ms > stat.maxMs) stat.maxMs = ms;
  };
  run(() => swapTree(document.body));
  new MutationObserver((muts) => run(() => {
    for (const m of muts) {
      if (m.type === 'characterData') swapText(m.target);
      else for (const n of m.addedNodes) if (n.nodeType === 3 || (n.nodeType === 1 && n.nodeName !== 'IMG')) swapTree(n);
    }
  })).observe(document.body, { childList: true, subtree: true, characterData: true });
  if (DEV) Object.assign(window, { __emojiArt: stat, __emojiMissing: missing });
}

// 그림 표의 주소 (canvas 처럼 DOM 이 아닌 곳에서 쓸 때) — 없으면 null
export const emojiSrc = (e) => MAP[key(e)] || null;
export const emojiMapReady = () => Object.keys(MAP).length > 0;
