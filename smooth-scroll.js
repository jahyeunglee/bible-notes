"use strict";
/* 데스크톱 마우스 휠: 한 칸씩 툭툭 끊기지 않고 부드럽게 감속하며 멈추게 한다.
 * 터치(폰·태블릿)는 기기 자체 관성 스크롤이 더 자연스러워서 건드리지 않는다(wheel 이벤트가 안 생김).
 * 동작 줄이기 설정을 켠 사용자, Ctrl+휠(확대), 대화창 안 스크롤은 그대로 둔다. */
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const EASE = 0.12;            // 한 프레임에 남은 거리의 12%씩 → 감속하며 멈춤
  const LINE = 16;              // deltaMode 1(줄 단위) → px
  let target = scrollY, current = scrollY, running = false;

  const maxY = () => document.documentElement.scrollHeight - innerHeight;

  function frame() {
    current += (target - current) * EASE;
    if (Math.abs(target - current) < 0.5) current = target;
    running = current !== target;
    scrollTo(0, current);
    if (running) requestAnimationFrame(frame);
  }

  addEventListener("wheel", (e) => {
    if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (e.target.closest?.("dialog, .md table")) return;
    e.preventDefault();
    const delta = e.deltaY * (e.deltaMode === 1 ? LINE : e.deltaMode === 2 ? innerHeight : 1);
    if (!running) target = current = scrollY; // 스크롤바·키보드·절 이동으로 바뀐 위치에서 시작
    target = Math.max(0, Math.min(maxY(), target + delta));
    if (!running) { running = true; requestAnimationFrame(frame); }
  }, { passive: false });

  // 휠 애니메이션 중에 다른 방법(스크롤바 끌기·키보드)으로 움직이면 그쪽을 따른다
  addEventListener("scroll", () => {
    if (running && Math.abs(scrollY - current) > 2) { running = false; target = current = scrollY; }
  }, { passive: true });
})();
