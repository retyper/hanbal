/**
 * 전장 명령 그림 — 한 표 (12-03).
 * 막는 것: 명령 둘이 같은 그림을 쓰거나(돌격 = 내닫기 · 형 「돌격이랑 내닫기는 왜 똑같은 이미지」) 옛 깃발 그림이 남는 것(「화살비랑 방진은 아직도 깃발」).
 * 전장 단추·도움말 카드·겨눔 커서는 모두 이 표만 본다 · 그림 파일 이름은 명령 이름과 같다 · tools/asset-lint 가 겹침·빠짐·옛 깃발을 잡는다.
 * 그림: public/realm/ui/cmd/<이름>.png (128 둥근 판 · Codex CMDICON 12-03 + 옛 2×2 판 넷을 낱장으로)
 */
export const CMD_ICON_NAMES = ['dash', 'charge', 'hold', 'volley', 'flank', 'rally', 'shout', 'stand', 'snipe', 'vanguard', 'ambush', 'feint', 'order', 'rite', 'sway',
  'open', 'direct', 'ford', 'rocks', 'gate', 'ram', 'counter', 'fire', 'height', 'punch', 'pursue', 'guard', 'drum', 'duel', 'capture', 'retreat', 'feast',
] as const
export type CmdIconName = typeof CMD_ICON_NAMES[number]

/** 명령 → 그림 경로 (public/realm 아래) */
export const CMD_ICON: Readonly<Record<CmdIconName, string>> = Object.fromEntries(CMD_ICON_NAMES.map(n => [n, `ui/cmd/${n}.png`])) as Record<CmdIconName, string>

const isName = (n: string): n is CmdIconName => (CMD_ICON_NAMES as readonly string[]).includes(n)

/** 명령 이름 → 그림 경로. 표에 없는 이름은 빈 글(그림 없음) — 옛 깃발로 떨어뜨리지 않는다 */
export function cmdIcon(name: string): string {
  return isName(name) ? CMD_ICON[name] : ''
}

/** 이 경로가 둥근 명령 그림인가 (단추가 둥근 틀로 그린다) */
export const isCmdIcon = (src: string): boolean => src.startsWith('ui/cmd/')
