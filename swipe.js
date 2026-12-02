"use strict";
/* 본문을 왼→오로 끌면 이전 장, 오→왼으로 끌면 다음 장. 손가락(터치)과 마우스 둘 다.
 * 맨 앞·맨 끝 장(neighbor가 null)에서는 고무줄처럼 조금 당겨지기만 하고, 놓으면 제자리로 돌아온다.
 * app.js의 $, neighbor, step을 쓴다. */
(() => {
  const el = $("content");
  const DECIDE = 10;      // 이만큼 움직여야 가로/세로 판단
  const COMMIT = 0.25;    // 화면 너비의 25% 넘게 끌면 넘김
  const FLICK = 0.5;      // 또는 빠르게 튕기면 (px/ms)
  const EDGE_PULL = 0.35; // 끝에서는 손가락의 35%만 따라옴
  const EDGE_MAX = 80;
  let drag = null;        // { x, y, time, horizontal, canGo, dx, mouse }

  const GAP = 16;          // 장과 장 사이 회색 틈
  const DURATION = 260;
  // 본문이 한 장의 종이처럼 밀리고, 옆으로 회색 바탕이 드러난다 (CSS .is-swiping)
  let pos = 0;
  const setX = (x, animate) => {
    pos = x;
    document.documentElement.classList.add("is-swiping");
    el.style.transition = animate ? `transform ${DURATION}ms cubic-bezier(0.2, 0.8, 0.2, 1)` : "none";
    el.style.transform = `translateX(${x}px)`;
    if (!x) setTimeout(() => {
      if (!drag && pos === 0) {
        document.documentElement.classList.remove("is-swiping");
        el.style.transform = el.style.transition = "";
      }
    }, animate ? DURATION : 0);
  };

  function begin(x, y, time, target, mouse) {
    const zoomed = window.visualViewport && visualViewport.scale > 1.01; // 확대한 상태에선 좌우 이동이 화면 이동이어야 함
    drag = zoomed || target.closest(".md table, a, .chapter-nav") ? null
      : { x, y, time, horizontal: null, canGo: false, dx: 0, mouse };
  }

  /** 가로로 끄는 중이면 true (호출한 쪽이 기본 동작을 막는다) */
  function move(x, y) {
    if (!drag) return false;
    const rawX = x - drag.x, rawY = y - drag.y;
    if (drag.horizontal === null) {
      if (Math.hypot(rawX, rawY) < DECIDE) return false;
      drag.horizontal = Math.abs(rawX) > Math.abs(rawY) * 1.2;
      if (!drag.horizontal) { drag = null; return false; } // 세로 스크롤·글자 선택은 브라우저에 맡김
      if (drag.mouse) { document.body.classList.add("is-dragging"); getSelection().removeAllRanges(); }
    }
    drag.canGo = !!neighbor(rawX > 0 ? -1 : 1);
    drag.dx = drag.canGo ? rawX : Math.sign(rawX) * Math.min(Math.abs(rawX) * EDGE_PULL, EDGE_MAX);
    setX(drag.dx, false);
    return true;
  }

  /** 끌기를 마친다. 가로로 끌었으면 true */
  function release(time) {
    document.body.classList.remove("is-dragging");
    if (!drag?.horizontal) { drag = null; return false; }
    const { dx, canGo } = drag;
    const speed = Math.abs(dx) / Math.max(time - drag.time, 1);
    drag = null;
    if (!canGo || (Math.abs(dx) < innerWidth * COMMIT && !(speed > FLICK && Math.abs(dx) > 40))) { setX(0, true); return true; }
    const dir = Math.sign(dx);
    const away = dir * (el.offsetWidth + GAP);
    setX(away, true); // 끌던 방향으로 끝까지 내보내고
    setTimeout(() => {
      addEventListener("hashchange", () => {
        scrollTo(0, 0); // 새 장은 맨 위에서
        setX(-away, false); // 반대쪽 화면 밖에 두었다가 밀어 들인다
        requestAnimationFrame(() => requestAnimationFrame(() => setX(0, true)));
      }, { once: true });
      step(dir > 0 ? -1 : 1);
    }, DURATION);
    return true;
  }

  // 터치
  el.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) { drag = null; return; }
    const t = e.touches[0];
    begin(t.clientX, t.clientY, e.timeStamp, e.target, false);
  }, { passive: true });
  el.addEventListener("touchmove", (e) => {
    if (e.touches.length !== 1) { if (drag) { drag = null; setX(0, true); } return; }
    if (move(e.touches[0].clientX, e.touches[0].clientY)) e.preventDefault();
  }, { passive: false });
  el.addEventListener("touchend", (e) => release(e.timeStamp));
  el.addEventListener("touchcancel", () => { drag = null; setX(0, true); });

  // 마우스 (데스크톱)
  let suppressClick = false;
  el.addEventListener("mousedown", (e) => {
    suppressClick = false; // 지난번 끌기가 콘텐츠 밖에서 끝나 클릭이 안 생겼던 경우
    if (e.button === 0) begin(e.clientX, e.clientY, e.timeStamp, e.target, true);
  });
  addEventListener("mousemove", (e) => {
    if (drag?.mouse && move(e.clientX, e.clientY)) e.preventDefault();
  });
  addEventListener("mouseup", (e) => {
    if (drag?.mouse) suppressClick = release(e.timeStamp);
  });
  // 끌고 난 뒤 마우스를 뗄 때 생기는 클릭이 절을 펼치거나 접지 않게
  el.addEventListener("click", (e) => {
    if (!suppressClick) return;
    suppressClick = false;
    e.stopPropagation();
    e.preventDefault();
  }, true);
})();
