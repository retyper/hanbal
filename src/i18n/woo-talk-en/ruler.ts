/** 회유 대사 영어 — src/realm/data/woo-talk/ruler.ts 와 같은 열쇠·같은 모양. 영어 화면에서만 (docs/realm/I18N.md 길 3). */
import type { WooHeld } from '../../realm/data/woo-talk/types.ts'

export const RULER_HELD_EN: WooHeld = {
  "open": {
    "pride": "The master of a nation has been taken captive, so there is no pride left to lose. But I will not bend the knee.",
    "long": "How are the people of {nation} getting through this winter? If I knew only that, this cell would not feel cold.",
    "hurt": "The ministers who served me turned their backs one by one. So a crown weighs no more than that, it seems.",
    "greed": "I emptied the nation's granaries and ended up here. If it is about grain to feed my people, I will listen.",
    "fear": "I am ready to die. But before you take my head, let me at least set in order the affairs of the child who will succeed me."
  },
  "kin": "I have heard what became of my {rel} {kin}. I can lose a nation, but I cannot lose that one.",
  "grudge": "So it is you again. I have not forgotten how your words last time shamed the master of a nation.",
  "hit": {
    "soothe": "……I never thought anyone would show such courtesy to one who has lost a nation. My heart eases a little.",
    "cause": "I know as well as you how long {nation} can last without me. If all that is left to guard is the people, I will weigh my path again.",
    "gain": "If that grain goes into the hungry mouths of the people of {nation}, I can set my pride aside.",
    "fear": "(Closes both eyes) If it ends with my head alone, I am not afraid. But I cannot let the blade fall on my people too.",
    "bond": "{tie}…… A king is a person too. Before that name, the crown feels nothing but heavy."
  },
  "miss": {
    "soothe": "You think gentle words can calm the master of a nation? I am no child.",
    "cause": "{nation} still lives within my name. A king may sit in a cell, but that has never erased a nation.",
    "gain": "I will not be remembered as the ruler who sold a nation for a few sacks of grain.",
    "fear": "A king's head is not something you threaten with a blade. If you must strike, do it with the respect a king is due.",
    "bond": "Private feelings cannot decide the affairs of a nation. That is a ruler's burden."
  },
  "againHit": [
    "Hearing it again, I begin to wonder whether my stubbornness is what starves my people.",
    "That again. Now the faces of my ministers come to mind first, and I can no longer shake my head."
  ],
  "againMiss": [
    "Say the same thing twice, and a king still has only one answer.",
    "Three times, and nothing changes. The master of a nation does not take back a word once given."
  ],
  "rage": {
    "insult": "You treat the master of a nation like wares at a market! I will carry this disgrace to my grave!",
    "slight": "Do you look down on me because I am a king who lost a nation? Do not stain the name of {nation}!"
  },
  "yield": {
    "agreed": "……Very well. If you will take in my people, I too will stand before your ruler.",
    "refused": "I shook my head just now, but when I think of my people, I cannot hold out any longer. I will take your hand."
  },
  "notYet": "Not yet. I have not even paid my respects at the graves of my old ministers."
}

/** 군주가 몸소 옥으로 갈 때 (사람마다 묶음이 없으면) — 신하들에게 */
export const RULER_GOES_EN = "Open the cell door. This time I will sit across from the captive myself."
