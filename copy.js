"use strict";
/* 선택한 절(state.sel) 복사: 아래 선택 막대의 [복사] → 헬라어 원문 / 새한글성경 / 둘 다.
 * 형식: 첫 줄 "마태복음 1:2–5", 여러 절이면 각 줄 앞에 절 번호. 복사하면 선택을 푼다.
 * app.js의 $, state, setSelection을 쓴다. */
(() => {
  function versesInSel() {
    const { a, b } = state.sel;
    return state.data.sections.flatMap((s) => s.verses).filter((x) => x.ch === state.ch && x.v >= a && x.v <= b);
  }
  const koOf = (x) => (state.data.ko[`${x.ch}:${x.v}`] || "").replaceAll(" / ", "\n");

  function text(kind) {
    const { a, b } = state.sel;
    const many = a !== b;
    const num = (x, t) => (many ? `${x.v} ${t}` : t);
    const ref = `${state.book.name} ${state.ch}:${many ? `${a}–${b}` : a}`;
    const vs = versesInSel();
    const greek = vs.map((x) => num(x, x.greek)).join("\n");
    const ko = vs.filter(koOf).map((x) => num(x, koOf(x))).join("\n");
    const body = kind === "greek" ? greek : kind === "ko" ? ko : [greek, ko].filter(Boolean).join("\n\n");
    return `${ref}\n${body}`;
  }

  async function copy(str) {
    try {
      await navigator.clipboard.writeText(str);
    } catch {
      // http 미리보기나 오래된 브라우저: 숨긴 textarea로 복사
      const ta = Object.assign(document.createElement("textarea"), { value: str, readOnly: true });
      ta.style.cssText = "position:fixed;opacity:0;top:0";
      document.body.append(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      if (!ok) throw new Error("copy failed");
    }
  }

  let toastTimer;
  function toast(msg) {
    $("toast").textContent = msg;
    $("toast").classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.remove("show"), 1600);
  }

  async function run(kind) {
    try { await copy(text(kind)); toast("복사했어요"); setSelection(null); }
    catch { toast("복사하지 못했어요"); }
  }

  $("btn-sel-copy").addEventListener("click", () => {
    if (!state.sel) return;
    // 번역이 하나도 없는 범위면 고를 것 없이 헬라어만
    if (!versesInSel().some(koOf)) return void run("greek");
    $("copy-dialog").showModal();
  });

  $("copy-dialog").addEventListener("click", (e) => {
    const kind = e.target.closest("[data-copy-kind]")?.dataset.copyKind;
    if (e.target === $("copy-dialog") || kind === "cancel") return $("copy-dialog").close();
    if (!kind) return;
    $("copy-dialog").close();
    run(kind);
  });
})();
