"use strict";
/* 성경 목차: 책 · 장 · 절 세 칸 + 아래 키패드.
 * 키패드: 책 단계에서는 초성(ㄱ ㄹ → 갈라디아서), 책을 고르면 숫자패드로 장 → 절.
 * app.js의 $, state, cache, loadBook, chapters, versesOf, go, escapeHtml을 쓴다. */

const picked = { id: null, ch: null };
// stage: "book"(초성 입력) | "ch"(장 번호) | "v"(절 번호)
const query = { stage: "ch", cho: "", ch: "", v: "" };

const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const PLAIN = { "ㄲ": "ㄱ", "ㄸ": "ㄷ", "ㅃ": "ㅂ", "ㅆ": "ㅅ", "ㅉ": "ㅈ" }; // 키패드에 쌍자음이 없어서 홑자음으로
/** "갈라디아서" → "ㄱㄹㄷㅇㅅ". 한글 음절이 아닌 글자는 버린다. */
const choseong = (s) => [...s].map((c) => {
  const i = c.charCodeAt(0) - 0xac00;
  if (i < 0 || i > 11171) return "";
  const ch = CHO[Math.floor(i / 588)];
  return PLAIN[ch] || ch;
}).join("");
console.assert(choseong("갈라디아서") === "ㄱㄹㄷㅇㅅ" && choseong("고린도전서") === "ㄱㄹㄷㅈㅅ" && choseong("빌립보서 1") === "ㅂㄹㅂㅅ");

// 두벌식 자판 위치 → 초성. 한/영 상태나 IME 조합과 상관없이 키 위치로 읽는다
const KEY_CHO = { KeyQ: "ㅂ", KeyW: "ㅈ", KeyE: "ㄷ", KeyR: "ㄱ", KeyT: "ㅅ", KeyA: "ㅁ", KeyS: "ㄴ", KeyD: "ㅇ",
  KeyF: "ㄹ", KeyG: "ㅎ", KeyZ: "ㅋ", KeyX: "ㅌ", KeyC: "ㅊ", KeyV: "ㅍ" };

const bookMatches = (b) => choseong(b.name).startsWith(query.cho) || (b.abbr && choseong(b.abbr) === query.cho);
const pickedBook = () => window.BOOKS.find((b) => b.id === picked.id);
const pickedData = () => cache.get(picked.id);
/** 초성 입력 중 숫자를 치면 이 책으로 간다: 지금 고른 책이 맞으면 그 책, 아니면 맨 위 책 */
const targetBook = () => {
  const hits = window.BOOKS.filter(bookMatches);
  return hits.find((b) => b.id === picked.id) || hits[0];
};

function renderPickerBooks() {
  let group = null;
  const books = query.stage === "book" && query.cho ? window.BOOKS.filter(bookMatches) : window.BOOKS;
  $("col-book").innerHTML = books.length ? books.map((b) => {
    const head = b.group && b.group !== group ? `<li class="col-group">${b.group}</li>` : "";
    group = b.group;
    const on = query.stage === "book" && query.cho ? b.id === targetBook()?.id : b.id === picked.id;
    return `${head}<li><button type="button" data-book="${b.id}"${on ? ' class="on"' : ""}>
      <span class="abbr">${b.abbr || ""}</span><span class="bname">${b.name}</span></button></li>`;
  }).join("") : `<li class="col-empty">맞는 책이 없습니다</li>`;
}

function renderPickerNums() {
  const data = pickedData();
  if (!data) { $("col-ch").innerHTML = $("col-v").innerHTML = ""; return; }
  // 절 번호를 입력 중이면 그 절, 아니면 지금 읽는 절을 강조
  const isOn = (v) => query.stage === "v" && query.v
    ? v === +query.v
    : picked.id === state.book.id && picked.ch === state.ch && v === state.v;
  $("col-ch").innerHTML = chapters(data).map((c) =>
    `<li><button type="button" data-ch="${c}"${c === picked.ch ? ' class="on"' : ""}>${c} <small>장</small></button></li>`).join("");
  $("col-v").innerHTML = versesOf(data, picked.ch).map((v) =>
    `<li><button type="button" data-v="${v}"${isOn(v) ? ' class="on"' : ""}>${v} <small>절</small></button></li>`).join("");
}

/** 선택 항목을 칸 가운데로 (scrollIntoView는 뒤 페이지까지 움직여서 직접 계산) */
function centerSelected() {
  document.querySelectorAll(".picker-cols .on").forEach((el) => {
    const col = el.closest(".col");
    col.scrollTop = el.offsetTop - col.offsetTop - (col.clientHeight - el.offsetHeight) / 2;
  });
}

const validCh = () => pickedData() && chapters(pickedData()).includes(+query.ch);
const validV = () => pickedData() && versesOf(pickedData(), picked.ch).includes(+query.v);

function renderSearch() {
  const book = pickedBook();
  const { stage, cho, ch, v } = query;
  const typed = stage === "book" ? (cho && targetBook() ? `${cho}  ·  ${targetBook().name}` : cho) : stage === "ch" ? `${book.name} ${ch}` : `${book.name} ${picked.ch}장 ${v}`;
  const hint = stage === "book" ? "책 이름 초성 (예: ㄱㄹ)" : stage === "ch" ? "장 번호" : "절 번호";
  const empty = stage === "book" ? !cho : stage === "ch" ? !ch : !v;
  $("search-text").innerHTML = `${escapeHtml(typed.trim())}${empty ? ` <span class="search-hint">${hint}</span>` : ""}`;

  const key = (k, cls = "", label = k, disabled = false) =>
    `<button type="button" data-key="${k}" class="${cls}"${disabled ? " disabled" : ""}${k === "⌫" ? ' aria-label="한 글자 지우기"' : ""}>${label}</button>`;
  const back = key("⌫", "key-back", `<svg width="26" height="18" viewBox="0 0 26 18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M8 1h16v16H8L1 9z"/><path d="M12 5l8 8M20 5l-8 8"/></svg>`);
  $("keypad").className = `keypad ${stage === "book" ? "is-cho" : "is-num"}`;
  $("keypad").innerHTML = stage === "book"
    ? [..."ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ"].map((c) => key(c)).join("") + back
    : ["1", "2", "3"].map((n) => key(n)).join("") + key("장", "key-unit", "장", !(stage === "ch" && validCh()))
      + ["4", "5", "6"].map((n) => key(n)).join("") + key("절", "key-unit", "절", !(stage === "v" && validV()))
      + ["7", "8", "9", "0"].map((n) => key(n)).join("") + back;
}

function renderPicker() {
  renderPickerBooks();
  renderPickerNums();
  renderSearch();
  centerSelected();
}

/** 책을 고르면 장 번호 입력으로 넘어간다 */
async function selectBook(id) {
  Object.assign(query, { stage: "ch", cho: "", ch: "", v: "" });
  await showBook(id);
}

/** picked 책을 바꾸고 장·절 칸을 그 책으로 채운다 */
async function showBook(id) {
  const changed = picked.id !== id;
  picked.id = id;
  renderPickerBooks();
  renderSearch();
  if (!changed && pickedData()) return;
  try {
    const data = await loadBook(pickedBook());
    if (picked.id !== id) return; // 그사이 다른 책을 눌렀으면 무시
    picked.ch = chapters(data)[0];
    renderPickerNums();
    renderSearch();
    $("col-ch").scrollTop = $("col-v").scrollTop = 0;
  } catch (err) {
    $("col-ch").innerHTML = `<li class="error">${escapeHtml(err.message)}</li>`;
    $("col-v").innerHTML = "";
  }
}

function selectChapter(ch) {
  picked.ch = ch;
  Object.assign(query, { stage: "v", ch: String(ch), v: "" });
  renderPickerNums();
  renderSearch();
  $("col-v").scrollTop = 0;
}

function finish(v) {
  $("picker-dialog").close();
  go(picked.id, picked.ch, v);
}

const MAX_DIGITS = 3;

function pressKey(k) {
  const { stage } = query;
  if (k === "⌫") {
    if (stage === "book") query.cho = query.cho.slice(0, -1);
    else if (stage === "ch" && query.ch) query.ch = query.ch.slice(0, -1);
    else if (stage === "ch") query.stage = "book"; // 장 번호가 비었으면 책 고르기로
    else if (query.v) query.v = query.v.slice(0, -1);
    else query.stage = "ch"; // 절 번호가 비었으면 장 번호 고치기로 (입력했던 장은 남김)
    return renderPicker();
  }
  if (k === "장") return validCh() && selectChapter(+query.ch);
  if (k === "절") return validV() && finish(+query.v);
  if (stage === "book" && CHO.includes(k)) {
    query.cho += k;
    const hits = window.BOOKS.filter(bookMatches);
    if (hits.length === 1) { // 맞는 책이 하나만 남으면 바로 그 책의 장 번호로 (ㄱㄹㄷ은 고린도전·후서가 남으니 기다림)
      const typed = query.cho;
      return selectBook(hits[0].id).then(() => { query.cho = typed; });
    }
    const target = targetBook();
    renderPicker();
    if (target) showBook(target.id); // 맨 위 책의 장 칸을 미리 보여 준다
    return;
  }
  if (stage === "book") { // 초성 뒤에 숫자 → 그 책의 장 번호
    const target = targetBook();
    if (!target) return;
    return selectBook(target.id).then(() => pressKey(k));
  }
  const field = stage === "ch" ? "ch" : "v";
  if (query[field].length >= MAX_DIGITS || (!query[field] && k === "0")) return;
  query[field] += k;
  if (stage === "v" && validV() && !versesOf(pickedData(), picked.ch).some((v) => v !== +query.v && String(v).startsWith(query.v))) {
    return finish(+query.v); // 절도 더 이을 번호가 없으면 바로 이동
  }
  if (stage === "ch" && validCh()) {
    picked.ch = +query.ch; // 입력하는 대로 장 칸이 따라온다
    // 더 이을 수 있는 장이 없으면(마가 2 → 20장대 없음) 장 버튼 없이 바로 절 고르기로
    if (!chapters(pickedData()).some((c) => c !== picked.ch && String(c).startsWith(query.ch))) return selectChapter(picked.ch);
  }
  renderPicker();
  if (stage === "ch") $("col-v").scrollTop = 0;
}

$("btn-picker").addEventListener("click", () => {
  if (!state.book) return;
  Object.assign(picked, { id: state.book.id, ch: state.ch });
  Object.assign(query, { stage: "ch", cho: "", ch: "", v: "" });
  $("picker-dialog").showModal();
  $("picker-dialog").focus(); // 닫기 버튼에 포커스가 가 있으면 엔터·스페이스가 창을 닫아 버린다
  renderPicker();
});
$("btn-picker-close").addEventListener("click", () => $("picker-dialog").close());
$("btn-search-clear").addEventListener("click", () => {
  Object.assign(query, { stage: "book", cho: "", ch: "", v: "" });
  renderPicker();
});
$("btn-keypad-toggle").addEventListener("click", () => {
  const hide = !$("keypad").hidden;
  $("keypad").hidden = hide;
  $("btn-keypad-toggle").setAttribute("aria-expanded", String(!hide));
  $("btn-keypad-toggle").setAttribute("aria-label", hide ? "키패드 펼치기" : "키패드 접기");
});

$("picker-dialog").addEventListener("click", (e) => {
  if (e.target === $("picker-dialog")) return $("picker-dialog").close();
  const btn = e.target.closest("button[data-key], button[data-book], button[data-ch], button[data-v]");
  if (!btn || btn.disabled) return;
  if (e.detail > 0) $("picker-dialog").focus(); // 마우스로 누른 뒤 엔터가 같은 버튼을 또 누르지 않게
  const { key, book, ch, v } = btn.dataset;
  if (key) return pressKey(key);
  if (v) return finish(+v);
  if (ch) return selectChapter(+ch);
  selectBook(book);
});

// 키보드: 초성(자판 위치) → 책, 숫자 → 장, 스페이스·엔터·":" → 절로 넘어가기, 엔터 → 이동
$("picker-dialog").addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
  const cho = KEY_CHO[e.code];
  const confirm = e.key === "Enter" || e.key === " " || e.key === ":" || e.key === ".";
  if (/^[0-9]$/.test(e.key)) pressKey(e.key);
  else if (cho && query.stage === "book") pressKey(cho);
  else if (cho && query.stage === "ch" && !query.ch && query.cho && choseong(pickedBook().name).startsWith(query.cho + cho)) query.cho += cho; // 자동 선택 뒤 남은 초성(ㄱ 다음 ㄹㄷㅇ)은 그냥 흘려보냄
  else if (cho && query.stage !== "book" && !query.ch && !query.v) { // 숫자 대신 글자를 치면 책 찾기로
    Object.assign(query, { stage: "book", cho: "" });
    pressKey(cho);
  } else if (e.key === "Backspace") pressKey("⌫");
  else if (e.key === "Escape") return; // dialog 기본 동작(닫기)
  else if (confirm && e.target.closest("button") && e.key !== ":" && e.key !== ".") return; // 포커스된 버튼은 그대로 눌리게
  else if (confirm && query.stage === "book") { const t = targetBook(); if (t) selectBook(t.id); }
  else if (confirm && query.stage === "ch") pressKey("장");
  else if (e.key === "Enter" && query.stage === "v") pressKey("절");
  else return;
  e.preventDefault();
});
