"use strict";

const $ = (id) => document.getElementById(id);
const cache = new Map();
const state = { book: null, data: null, ch: 1, v: 1, sel: null }; // sel: 선택한 절 범위 { a, b } (없으면 null)

/**
 * Claude Docs에서 내보낸 마크다운을 책 데이터로 바꾼다.
 *   ## 일러두기        → intro
 *   ## 1장 | 1:1–5 인사 → 단락(section)
 *   **요점:** …        → 단락 요약
 *   ### 1:1            → 절, 바로 뒤 "> 헬라어" 인용문이 본문
 * @param {string} md
 * @returns {{intro: string, sections: Array<{ch:number,title:string,summary:string,verses:Array<{ch:number,v:number,greek:string,notes:string}>}>}}
 */
function parseBook(md) {
  const lines = md.split(/\r?\n/);
  const intro = [];
  const sections = [];
  let sec = null, verse = null, inIntro = false;

  for (const line of lines) {
    if (line.startsWith("# ")) continue;
    const h2 = line.match(/^## (.+)/);
    if (h2) {
      verse = null;
      inIntro = h2[1].trim() === "일러두기";
      sec = inIntro ? null : { ch: 0, title: h2[1].replace(/^\d+장\s*\|\s*/, "").trim(), summary: [], verses: [] };
      if (sec) sections.push(sec);
      continue;
    }
    const h3 = line.match(/^### (\d+):(\d+)\s*$/);
    if (h3 && sec) {
      verse = { ch: +h3[1], v: +h3[2], greek: "", notes: [] };
      if (!sec.ch) sec.ch = verse.ch;
      sec.verses.push(verse);
      continue;
    }
    if (inIntro) intro.push(line);
    else if (verse) {
      if (!verse.greek && line.startsWith("> ")) verse.greek = line.slice(2).replace(/\\([\[\]~])/g, "$1");
      else verse.notes.push(line);
    } else if (sec) sec.summary.push(line);
    // 그 밖(제목 아래 바이라인 등)은 버린다
  }

  return {
    intro: intro.join("\n").trim(),
    sections: sections.map((s) => ({
      ...s,
      summary: s.summary.join("\n").trim(),
      verses: s.verses.map((v) => ({ ...v, notes: v.notes.join("\n").trim() })),
    })),
  };
}

/** @param {{sections: Array}} data */
const allVerses = (data) => data.sections.flatMap((s) => s.verses);
const chapters = (data) => [...new Set(allVerses(data).map((v) => v.ch))];
const versesOf = (data, ch) => allVerses(data).filter((v) => v.ch === ch).map((v) => v.v);

/**
 * "장:절 본문" 줄들을 { "1:1": "본문" } 으로. 빈 본문과 # 줄은 건너뛴다.
 * @param {string} txt
 * @returns {Record<string,string>}
 */
function parseTranslation(txt) {
  return Object.fromEntries(txt.split(/\r?\n/)
    .map((l) => l.match(/^(\d+:\d+)\s+(.+)$/))
    .filter((m) => m && m[2].trim())
    .map((m) => [m[1], m[2].trim()]));
}

async function loadBook(book) {
  if (cache.has(book.id)) return cache.get(book.id);
  // file 은 파일 하나 또는 장별 파일 배열. 배열이면 순서대로 이어 붙인다
  const files = [].concat(book.file);
  const texts = await Promise.all(files.map(async (f) => {
    const res = await fetch(f);
    if (res.status === 404 && files.length > 1) return ""; // 아직 작성 안 된 장은 건너뜀
    if (!res.ok) throw new Error(`${f}을(를) 불러오지 못했습니다 (${res.status})`);
    return res.text();
  }));
  const data = parseBook(texts.join("\n\n"));
  if (!allVerses(data).length) throw new Error(`${book.file}에서 절(### 장:절)을 찾지 못했습니다`);
  let ko = {};
  if (book.translation) {
    const r = await fetch(book.translation).catch(() => null);
    if (r?.ok) ko = parseTranslation(await r.text()); // 번역 파일이 없어도 원문은 보여준다
  }
  const full = { ...data, ko };
  cache.set(book.id, full);
  return full;
}

const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// 본문 선택 버튼은 "본문 선택" 그대로 두고, 지금 장은 큰 제목과 (스크롤하면) 위쪽 작은 제목으로만 보여 준다
function syncPicker() {
  $("bar-title").textContent = `${state.book.name} ${state.ch}장`;
}

// 상단 바 왼쪽: 맨 위에서는 KO-GRC, 내려가면 작은 장 제목.
// 1장은 큰 책 제목이 위로 사라질 때, 2장부터(책 제목 없음)는 조금이라도 내려가면 바뀐다.
let titleVisible = true;
const SCROLL_COMPACT = 24;
const updateBar = () => document.querySelector(".topbar").classList.toggle("compact",
  $("titlebar").hidden ? scrollY > SCROLL_COMPACT : !titleVisible);
addEventListener("scroll", () => { if ($("titlebar").hidden) updateBar(); }, { passive: true });
new IntersectionObserver(([entry]) => {
  titleVisible = entry.isIntersecting || entry.boundingClientRect.top > 80;
  updateBar();
}, { rootMargin: "-64px 0px 0px 0px" }).observe($("ref-title"));

/** 헬라어 바로 아래 새한글성경(대조). 번역이 없으면 빈 문자열. */
function koLine(v) {
  const text = state.data.ko[`${v.ch}:${v.v}`];
  // " / " 는 시 형식 줄바꿈
  return text ? `<span class="verse-ko">${escapeHtml(text).replaceAll(" / ", "<br>")}</span>` : "";
}

/** 번역이 빈 절은 분석 위에 대한성서공회 해당 장 링크 */
function koFallback(v) {
  const { code } = state.book;
  if (state.data.ko[`${v.ch}:${v.v}`] || !code) return "";
  return `<p class="ko-link"><a href="https://bible.bskorea.or.kr/bible/NKT/${code}.${v.ch}" target="_blank" rel="noopener">새한글성경 ${v.ch}장 보기 ↗</a></p>`;
}

function renderChapter() {
  const { data, ch } = state;
  const html = data.sections.filter((s) => s.ch === ch).map((s) => `
    <section class="section">
      <h2>${s.title}</h2>
      ${s.summary ? `<div class="section-summary md">${marked.parse(s.summary)}</div>` : ""}
      ${s.verses.map((v) => `
        <article class="verse" id="v-${v.ch}-${v.v}" data-v="${v.v}">
          <button type="button" class="verse-head" aria-expanded="false">
            <span class="verse-num">${v.v}</span>
            <span class="verse-text">
              <span class="verse-greek" lang="grc">${v.greek}</span>
              ${koLine(v)}
            </span>
          </button>
          <div class="verse-notes">
            ${koFallback(v)}
            <div class="md">${marked.parse(v.notes)}</div>
          </div>
        </article>`).join("")}
    </section>`).join("");
  $("content").innerHTML = html + chapterNav();
  $("intro-body").innerHTML = data.intro ? marked.parse(data.intro) : "<p>일러두기가 없습니다.</p>";
}

/**
 * 이전/다음 장. 책 끝에서는 books.js 순서상 옆 책으로 넘어가고,
 * 목록 맨 앞 책의 첫 장·맨 뒤 책의 마지막 장이면 null (지금은 마가 1장 / 갈라디아 6장).
 */
function neighbor(delta) {
  const chs = chapters(state.data);
  const ch = chs[chs.indexOf(state.ch) + delta];
  if (ch) return { id: state.book.id, ch };
  const book = window.BOOKS[window.BOOKS.indexOf(state.book) + delta];
  if (!book) return null;
  return { id: book.id, ch: delta < 0 ? "last" : 1 };
}

function chapterNav() {
  const link = (delta, cls, text) =>
    neighbor(delta) ? `<button type="button" class="${cls}" data-step="${delta}">${text}</button>` : "<span></span>";
  return `<nav class="chapter-nav" aria-label="장 이동">${link(-1, "prev", "<span aria-hidden=\"true\">‹</span> 이전 장")}${link(1, "next", "다음 장 <span aria-hidden=\"true\">›</span>")}</nav>`;
}

/** 선택 범위(state.sel)를 화면에 반영: 선택한 절은 파란 배경 + 분석 펼침, 아래 선택 막대 표시 */
function applySelection() {
  const { sel } = state;
  document.querySelectorAll(".verse").forEach((el) => {
    const v = +el.dataset.v;
    const on = !!sel && v >= sel.a && v <= sel.b;
    el.classList.toggle("current", on);
    setOpen(el, on);
  });
  $("sel-bar").hidden = !sel;
}

/**
 * 절을 눌렀을 때 다음 선택 범위.
 *  없음 → 그 절 / 한 절 a에서 a → 해제, 다른 절 → 두 절 사이 전부
 *  범위 a–b에서: a → (a+1)–b, 안쪽 m → a–m(뒤는 풀림), b → a–(b−1), 바깥 → 그 절까지 넓힘
 */
function nextSelection(sel, v) {
  if (!sel) return { a: v, b: v };
  const { a, b } = sel;
  if (a === b) return v === a ? null : { a: Math.min(a, v), b: Math.max(a, v) };
  if (v === a) return { a: a + 1, b };
  if (v === b) return { a, b: b - 1 };
  if (v > a && v < b) return { a, b: v };
  return { a: Math.min(a, v), b: Math.max(b, v) };
}
console.assert(JSON.stringify(nextSelection({ a: 2, b: 5 }, 3)) === '{"a":2,"b":3}' && nextSelection({ a: 4, b: 4 }, 4) === null && nextSelection({ a: 2, b: 5 }, 2).a === 3);

function setSelection(sel) {
  state.sel = sel;
  if (sel) {
    state.v = sel.a;
    history.replaceState(null, "", `#${state.book.id}/${state.ch}/${sel.a}`);
    syncPicker();
  }
  applySelection();
}

function highlightVerse(scroll) {
  const { ch, v, book } = state;
  applySelection();
  // 책 제목과 일러두기는 각 책의 첫 장에서만
  $("titlebar").hidden = ch !== chapters(state.data)[0];
  $("ref-title").textContent = book.name;
  updateBar();
  document.title = `${book.name} ${ch}장 · KO-GRC`;
  if (!scroll) return;
  // 장의 첫 절이면 맨 위(제목·요점)부터, 아니면 그 절로
  if (v === versesOf(state.data, ch)[0]) scrollTo({ top: 0, behavior: "smooth" });
  else $(`v-${ch}-${v}`)?.scrollIntoView({ block: "start", behavior: "smooth" });
}

function setOpen(el, open) {
  el.classList.toggle("open", open);
  el.querySelector(".verse-head").setAttribute("aria-expanded", String(open));
}

/** 해시(#galatians/1/6)에 맞춰 화면을 그린다. */
async function route() {
  const [id, c, vv] = location.hash.slice(1).split("/");
  const book = window.BOOKS.find((b) => b.id === id) || window.BOOKS[0];
  try {
    const data = await loadBook(book);
    const chs = chapters(data);
    const ch = c === "last" ? chs[chs.length - 1] : chs.includes(+c) ? +c : chs[0];
    const vs = versesOf(data, ch);
    const v = vs.includes(+vv) ? +vv : vs[0];
    const chapterChanged = state.book !== book || state.ch !== ch;
    Object.assign(state, { book, data, ch, v, sel: null }); // 들어올 때는 아무 절도 선택하지 않음
    if (c === "last") history.replaceState(null, "", `#${book.id}/${ch}/${v}`);
    if (chapterChanged) renderChapter();
    syncPicker();
    highlightVerse(true);
  } catch (err) {
    $("ref-title").textContent = book.name;
    $("content").innerHTML = `<p class="error">${err.message}</p>`;
  }
}

const go = (id, ch, v) => { location.hash = `${id}/${ch}/${v}`; };

// 아래 버튼·좌우 끌기·키보드 ← → 는 장 단위로 넘긴다 (책 경계 넘어감)
function step(delta) {
  const n = neighbor(delta);
  if (n) location.hash = `${n.id}/${n.ch}`;
}
document.addEventListener("keydown", (e) => {
  if (e.target.closest("select, input, textarea") || document.querySelector("dialog[open]")) return;
  if (e.key === "ArrowLeft") step(-1);
  if (e.key === "ArrowRight") step(1);
});

$("content").addEventListener("click", (e) => {
  const stepBtn = e.target.closest("[data-step]");
  if (stepBtn) return step(+stepBtn.dataset.step);
  const head = e.target.closest(".verse-head");
  if (!head) return;
  setSelection(nextSelection(state.sel, +head.parentElement.dataset.v));
});
$("btn-sel-clear").addEventListener("click", () => setSelection(null));

$("btn-intro").addEventListener("click", () => $("intro-dialog").showModal());
$("btn-close").addEventListener("click", () => $("intro-dialog").close());
$("intro-dialog").addEventListener("click", (e) => { if (e.target === $("intro-dialog")) $("intro-dialog").close(); });

window.addEventListener("hashchange", route);
route();
