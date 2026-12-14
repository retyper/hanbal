import { t } from '../../i18n/index.ts'
import { nameTable, tnFrom } from '../../i18n/names.ts'
import { nodeIcon } from '../../realm/data/art.ts'
import { townSprite } from '../../realm/data/town-art.ts'
import { PALACE_NAME, SEATS, SEAT_DEFS, palaceTier, palaceWall, seatOpen, type PalaceTier } from '../../realm/palace.ts'
import type { Realm, RNode } from '../../realm/types.ts'
import { WORKS, lotCap, sitesOf, workEffect, type Site } from '../../realm/works.ts'

export const palaceNames = nameTable('palace', PALACE_NAME as Readonly<Record<string, string>>) as typeof PALACE_NAME

export interface PalaceAppearance {
  readonly tier: PalaceTier
  readonly name: string
  readonly exterior: string
  readonly interior: string
  readonly benefit: string
}

/** Completed palace tier, independent of the queued work and its scaffolding. */
export function palaceAppearance(r: Realm, n: RNode): PalaceAppearance | null {
  const owner = n.owner
  if (owner === null || r.factions[owner]?.capital !== n.id || r.region === 'tutorial') return null
  const tier = palaceTier(r, owner)
  const seats = SEATS.filter(seat => seatOpen(r, owner, seat)).map(seat => tnFrom('seat', seat, SEAT_DEFS[seat].name))
  const defense = Math.round((palaceWall(n) - 1) * 100)
  const benefits = seats.length ? [t('pal.currentSeats', { names: seats.join(' · ') })] : []
  if (defense > 0) benefits.push(t('pal.currentDefense', { n: defense }))
  return { tier, name: palaceNames[tier], exterior: `town/palace-hall-${tier}.jpg`, interior: `town/palace-in-${tier}.jpg`, benefit: benefits.join(' / ') }
}

/** 지도와 고을 판에 쓰는 마을 그림 — 우리 도읍은 궁궐 단을 따라 커진다 */
export function placeIcon(r: Realm, me: string, n: RNode): string {
  return nodeIcon(n, n.owner === me && r.factions[me]?.capital === n.id ? palaceTier(r, me) : 1)
}

export function siteLabel(site: Site): string {
  return t('town.siteEffect', { name: WORKS[site.what].name, tier: t('pal.tier', { n: site.lv }), effect: workEffect(site.what, site.lv) })
}

interface SettlementMark {
  readonly kind: 'palace' | 'work' | 'cleared'
  /** 마을 그림에 얹는 작은 그림 — 도읍은 마을 그림 자체가 단을 따라 바뀌므로 없다 */
  readonly art: string | null
  readonly label: string
}

/** The map keeps the local settlement icon and shows its completed landmark. */
export function settlementMark(r: Realm, n: RNode, sites: readonly Site[] = sitesOf(n)): SettlementMark | null {
  const palace = palaceAppearance(r, n)
  if (palace) {
    return { kind: 'palace', art: null,
      label: [palace.name, t('pal.tier', { n: palace.tier }), palace.benefit].filter(Boolean).join(' · ') }
  }
  const main = sites.reduce<Site | undefined>((best, site) => best === undefined || site.lv > best.lv ? site : best, undefined)
  if (main) return { kind: 'work', art: townSprite(main.what, main.lv) ?? `icon/${WORKS[main.what].icon}.png`, label: siteLabel(main) }
  return (n.lotsOpen ?? 0) > 0 ? { kind: 'cleared', art: 'icon/settle-clearing.png', label: t('town.tipLots', { built: sites.length, lots: lotCap(n) }) } : null
}
