import { toScreen, type Cam, type Viewport } from './viewCamera.ts'
import type { Mark, MarkShape, Odds } from './mainFlagMarks.ts'

interface Position { x: number; y: number }
interface FleetTag extends Position { label: string; selected: boolean }
const ORDER_ART: Readonly<Record<MarkShape, string>> = {
  move: 'flag-pennant-base.png', charge: 'flag-spear-base.png',
  hold: 'flag-square-base.png', open: 'flag-swallow-base.png',
}

export function mountFleetMarks(root: HTMLElement, base: string) {
  const layer = document.createElement('div')
  layer.className = 'fd-fleet-marks'
  layer.setAttribute('aria-hidden', 'true')
  root.querySelector('canvas')?.after(layer)
  const nodes: HTMLElement[] = []
  function paint(cam: Cam, vp: Viewport, tags: readonly FleetTag[], orders: readonly Mark[], odds: readonly Odds[], foes: readonly Position[]) {
    let used = 0
    const place = (x: number, y: number, cls: string, art = '', text = '') => {
      const point = toScreen(cam, vp, x, y)
      if (point.x < 3 || point.x > vp.w - 3 || point.y < 12 || point.y > vp.h) return
      let el = nodes[used++]
      if (!el) {
        el = document.createElement('span')
        nodes.push(el); layer.append(el)
      }
      el.hidden = false
      if (el.className !== cls) el.className = cls
      if (el.textContent !== text) el.textContent = text
      if (el.dataset.art !== art) {
        el.dataset.art = art
        el.style.backgroundImage = art ? 'url("' + base + art + '")' : ''
      }
      el.style.translate = Math.round(point.x) + 'px ' + Math.round(point.y) + 'px'
    }
    for (const o of orders) place(o.x, o.y, 'fd-fleet-order' + (o.sel ? ' on' : ''), 'field/marks/' + ORDER_ART[o.shape])
    for (const k of tags) place(k.x, k.y, 'fd-fleet-number' + (k.selected ? ' on' : ''), '', k.label)
    for (const foe of foes) place(foe.x, foe.y, 'fd-fleet-target', 'field/marks/flag-lead-base.png')
    for (const o of odds) {
      if (o.big && o.up !== null) {
        const art = o.up ? 'status-morale-up.png' : 'status-morale-down.png'
        place(o.x, o.y, 'fd-fleet-odds', 'icon/' + art)
      }
    }
    for (let i = used; i < nodes.length; i++) nodes[i]!.hidden = true
  }
  return {paint}
}
