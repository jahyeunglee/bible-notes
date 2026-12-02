"use strict";
/* 절 복사: 펼친 절의 [복사] → 헬라어 원문 / 새한글성경 / 둘 다.
 * 복사 형식: "마태복음 1:1" 다음 줄에 본문. app.js의 $, state를 쓴다. */
(() => {
  let target = null; // { ch, v }

  function verseOf(ch, v) {
    for (const s of state.data.sections) for (const x of s.verses) if (x.ch === ch && x.v === v) return x;
    return null;
  }

  function text(kind) {
    const { ch, v } = target;
    const ref = `${state.book.name} ${ch}:${v}`;
    const greek = verseOf(ch, v)?.greek || "";
    const ko = (state.data.ko[`${ch}:${v}`] || "").replaceAll(" / ", "\n");
    const parts = kind === "greek" ? [greek] : kind === "ko" ? [ko] : [greek, ko];
    return [ref, ...parts.filter(Boolean)].join("\n");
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
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 1600);
  }

  $("content").addEventListener("click", (e) => {
    const btn = e.target.closest(".verse-copy");
    if (!btn) return;
    e.stopPropagation(); // 절 펼침·접힘으로 번지지 않게
    const [ch, v] = btn.dataset.copy.split(":").map(Number);
    target = { ch, v };
    // 번역이 없는 절이면 헬라어만 바로 복사
    if (!state.data.ko[`${ch}:${v}`]) return void copy(text("greek")).then(() => toast("헬라어 원문을 복사했습니다"), () => toast("복사하지 못했습니다"));
    $("copy-dialog").showModal();
  }, true);

  $("copy-dialog").addEventListener("click", async (e) => {
    const kind = e.target.closest("[data-copy-kind]")?.dataset.copyKind;
    if (e.target === $("copy-dialog") || kind === "cancel") return $("copy-dialog").close();
    if (!kind) return;
    $("copy-dialog").close();
    const label = { greek: "헬라어 원문을", ko: "새한글성경을", both: "헬라어 원문과 새한글성경을" }[kind];
    try { await copy(text(kind)); toast(`${label} 복사했습니다`); }
    catch { toast("복사하지 못했습니다"); }
  });
})();
