export function initScrollHeader(header, isCatalog) {
  if (!header) return () => {};

  const root = document.documentElement;
  let height = header.offsetHeight;
  let visible = true;
  let lastY = 0;
  let direction = 0;
  let travel = 0;
  let frame = 0;

  function scrollPosition() {
    const bottom = Math.max(0, root.scrollHeight - innerHeight);
    return Math.max(0, Math.min(scrollY, bottom));
  }

  function setVisible(show) {
    visible = show;
    header.classList.toggle('is-scroll-hidden', !show);
    root.style.setProperty('--site-header-offset', show && isCatalog() ? height + 'px' : '0px');
  }

  function measure() {
    height = header.offsetHeight;
    root.style.setProperty('--site-header-height', height + 'px');
    setVisible(visible);
    lastY = scrollPosition();
    direction = 0;
    travel = 0;
  }

  function reset() {
    measure();
    setVisible(!isCatalog() || lastY <= height);
  }

  function update() {
    frame = 0;
    const y = scrollPosition();
    const delta = y - lastY;
    lastY = y;
    if (!isCatalog() || root.classList.contains('sheet-open')) {
      direction = 0;
      travel = 0;
      return;
    }
    if (y <= height || header.contains(document.activeElement)) {
      setVisible(true);
      direction = 0;
      travel = 0;
      return;
    }
    if (Math.abs(delta) < 1) return;
    const nextDirection = Math.sign(delta);
    if (direction !== nextDirection) {
      direction = nextDirection;
      travel = 0;
    }
    travel += Math.abs(delta);
    if (travel >= 8) {
      setVisible(direction < 0);
      travel = 0;
    }
  }

  window.addEventListener('scroll', () => {
    if (!frame) frame = requestAnimationFrame(update);
  }, { passive: true });
  header.addEventListener('focusin', () => setVisible(true));
  new ResizeObserver(measure).observe(header);
  reset();
  return reset;
}
