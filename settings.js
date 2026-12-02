"use strict";
/* 글자 크기 설정 + 화면 확대 막기.
 * 헬라어 본문·새한글 본문·설명문 배율을 CSS 변수(--fs-greek/ko/notes)로 바꾸고 이 기기에 저장한다. */
(() => {
  const STEPS = [0.85, 0.92, 1, 1.1, 1.2, 1.35, 1.5];
  const ITEMS = [
    { key: "greek", label: "헬라어 본문", sample: "Ἀρχὴ τοῦ εὐαγγελίου Ἰησοῦ χριστοῦ" },
    { key: "ko", label: "새한글 본문", sample: "예수 그리스도, 곧 하나님의 아들의 복음의 시작." },
    { key: "section", label: "소주제·요점", sample: "<b>1:1–17 예수 그리스도의 족보</b> · 요점: 마태는 …" },
    { key: "notes", label: "설명문", sample: "현재·능동·직설·3단. \"준비할 것이다\"" },
  ];
  const STORE = "fontScale";
  const DEFAULT = STEPS.indexOf(1);

  let level = {};
  try { level = JSON.parse(localStorage.getItem(STORE)) || {}; } catch { level = {}; } // 사생활 보호 모드 등에선 저장 없이 기본값
  const idx = (key) => Number.isInteger(level[key]) && STEPS[level[key]] ? level[key] : DEFAULT;

  function apply() {
    ITEMS.forEach(({ key }) => document.documentElement.style.setProperty(`--fs-${key}`, STEPS[idx(key)]));
    try { localStorage.setItem(STORE, JSON.stringify(level)); } catch { /* 저장 못 해도 이번 화면에는 적용됨 */ }
  }

  function render() {
    $("settings-body").innerHTML = ITEMS.map(({ key, label, sample }) => {
      const i = idx(key);
      return `<div class="fs-row">
        <div class="fs-top">
          <span class="fs-label" id="fs-${key}">${label}</span>
          <div class="fs-step" role="group" aria-labelledby="fs-${key}">
            <button type="button" data-key="${key}" data-d="-1" aria-label="${label} 작게"${i === 0 ? " disabled" : ""}>−</button>
            <output aria-live="polite">${Math.round(STEPS[i] * 100)}%</output>
            <button type="button" data-key="${key}" data-d="1" aria-label="${label} 크게"${i === STEPS.length - 1 ? " disabled" : ""}>+</button>
          </div>
        </div>
        <p class="fs-sample ${key}"${key === "greek" ? ' lang="grc"' : ""}>${sample}</p>
      </div>`;
    }).join("");
  }

  $("settings-body").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-key]");
    if (!btn || btn.disabled) return;
    level = { ...level, [btn.dataset.key]: idx(btn.dataset.key) + Number(btn.dataset.d) };
    apply();
    render();
    $(`settings-body`).querySelector(`button[data-key="${btn.dataset.key}"][data-d="${btn.dataset.d}"]:not(:disabled)`)?.focus();
  });
  $("btn-settings").addEventListener("click", () => { render(); $("settings-dialog").showModal(); });
  $("btn-settings-close").addEventListener("click", () => $("settings-dialog").close());
  $("btn-settings-reset").addEventListener("click", () => { level = {}; apply(); render(); });
  $("settings-dialog").addEventListener("click", (e) => { if (e.target === $("settings-dialog")) $("settings-dialog").close(); });
  apply();

  // 화면 확대 막기: 트랙패드 핀치·Ctrl+휠, Ctrl/⌘ +/−/0, Safari 제스처, 두 손가락 터치
  addEventListener("wheel", (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && ["=", "+", "-", "_", "0"].includes(e.key)) e.preventDefault();
  });
  ["gesturestart", "gesturechange", "gestureend"].forEach((t) => document.addEventListener(t, (e) => e.preventDefault()));
  document.addEventListener("touchmove", (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
})();
