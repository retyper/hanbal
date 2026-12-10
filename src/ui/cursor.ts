/**
 * 누르는 순간의 커서 — 누를 수 있는 것(금빛 화살) 위에서 마우스를 누르면 흰 섬광 화살로, 떼면 돌아온다 (src/ui/cursor.css · 형 12-10)
 * 손가락(터치)에는 커서가 없으니 마우스만.
 */
export function armCursorPress(): void {
  const html = document.documentElement
  const off = (): void => html.classList.remove('cur-act')
  addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || !(e.target instanceof Element)) return
    if (getComputedStyle(e.target).cursor.includes('cursor/ptr')) html.classList.add('cur-act')
  }, true)
  addEventListener('pointerup', off, true)
  addEventListener('pointercancel', off, true)
  addEventListener('blur', off)
}
