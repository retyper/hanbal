/**
 * 전략 회의 · 군막의 장수 말 — 영어 화면용. 한국어 말(council-says · council-lines)은 그대로 두고 화면이 말로 갈라 고른다.
 * 결 열셋을 말투 넷(호탕 hearty · 차분 calm · 충직 loyal · 재치 witty)으로 묶는다. 안건(처지)마다 · 말투마다 두 마디.
 * 자리표는 council-says 와 같다({foe} {size} {there} {here} {all} {go} {stay} {tf} {tn} {read} {ap} {seasons} {turn} {rnow} {rmore} {rcost}).
 *   {ap} 은 「main road · night road · ford · foothills · cliff」라 앞에 the 를 붙이고, 단수·복수를 타지 않는 동사를 쓴다.
 *   {rnow} · {rmore} 는 「3 months worth」. {go} · {stay} · {all} 은 「400 troops」. {read} 은 온전한 문장(뒤에 빈칸)이거나 빈 글.
 * 낱말은 docs/realm/I18N-GLOSSARY.md (troops · hero · main road · granary). 긴 줄표 금지.
 */
import type { Approach } from '../realm/types.ts'
import type { Move } from '../ui/realm/council-says.ts'
import type { VoiceKind } from '../ui/realm/voice.ts'

export type ToneEn = 'hearty' | 'calm' | 'loyal' | 'witty'

export const TONE_EN: Readonly<Record<VoiceKind, ToneEn>> = {
  'm-gruff': 'hearty', 'm-young': 'hearty', 'w-bright': 'hearty', 'm-veteran': 'hearty',
  'm-sage': 'calm', 'm-elder': 'calm', 'w-matron': 'calm', 'w-shaman': 'calm',
  'm-knight': 'loyal', 'w-knight': 'loyal', 'w-cool': 'loyal',
  'm-charm': 'witty', 'w-sly': 'witty',
}

export const SAYS_EN: Readonly<Record<ToneEn, Readonly<Record<Move, readonly string[]>>>> = {
  hearty: {
    waitAdvise: [
      '{foe} never could resist a fight, and now they have {size} on our doorstep. Let them break their teeth on our walls this {turn}. Then we hit back!',
      '{foe} has gathered {size}. They mean to strike first, so let them! We hold the walls this {turn} and smash them once they tire.',
    ],
    waitAgainst: [
      'Sit and wait? Their troops are still scattered. Let me hit {there} this {turn}, before they are ready!',
      'Every day we wait, {there} grows stronger. Better to fight on their land than on ours. Strike now!',
    ],
    keepAdvise: [
      '{tf} has {size} at {tn}. Empty {here} and they will walk right in. Take {go} and leave {stay} behind.',
      'What good is a victory if we come home to a burned {here}? {tf} is watching from {tn}. Leave {stay} and march with {go}.',
    ],
    keepAgainst: [
      '{there} is no easy nut to crack. Split up and we lose both fights. Take all of us, {all}, and hit them once!',
      'Half a fist breaks no gate. {there} will take everything we have. Bring {all}!',
    ],
    keepAllSafe: [
      '{there} will not take long. Bring all {all}, crush them fast, and we will be back at {here} before anyone notices.',
      'A quick fight is the best guard for {here}. March with all {all}, take {there}, and come straight home!',
    ],
    roadStrong: [
      'We outnumber {there}. Why sneak about? Straight up the main road, and I will be the first at the gate!',
      '{there} cannot stop us head on. Side paths only waste time. Take the main road!',
    ],
    roadSafe: [
      '{read}Get caught sneaking and we are finished. I would rather meet {there} face to face. Take the main road!',
      '{read}Every hidden path is a trap. March on {there} by the main road with our heads high!',
    ],
    roadBlind: [
      'I cannot say what waits at {there}. But I would rather meet it head on than get caught in the bushes. Take the main road!',
      'Clever plans are not my trade. A road we know beats a path we do not. March on {there} by the main road.',
    ],
    sneakRead: [
      '{read}So the {ap} should be clear! Let us slip in that way and hit {there} from behind.',
      '{read}While they stare the wrong way, we take the {ap}. {there} could fall in a single night!',
    ],
    sneakSame: [
      '{read}Still, the {ap} is our only hidden way into {there}. If they spot us, I will cut us a way out!',
      '{read}Risky, yes. But nothing else gets us into {there} unseen. Take the {ap}, and I will go first.',
    ],
    sneakBlind: [
      'I do not know where they will stand guard. But of all the ways into {there}, the {ap} hides us best. Let us go!',
      'One look at the land and I would pick the {ap}. The sentries at {there} will never see us coming!',
    ],
    rationWall: [
      'The walls of {there} will not fall in a day, and hungry soldiers cannot climb. Raise our rations from {rnow} to {rmore}!',
      'A siege at {there} will drag on. {rnow} will not last us. Pack {rmore}!',
    ],
    rationFar: [
      '{there} is {seasons} away. Run out of food on the road and we lose before we fight. {rnow} is too little. Pack {rmore}!',
      'It takes {seasons} to reach {there}, and I will not march on an empty belly. Make it {rmore}, not {rnow}!',
    ],
    rationFrugal: [
      'The granary is almost bare. Taking more costs another {rcost} grain, and folk at home go hungry. {rnow} will do.',
      'Keep that {rcost} grain. If we run short, we will eat from the enemy granary! {rnow} is enough.',
    ],
    rationEnough: [
      '{there} is only {seasons} away. {rnow} is plenty. A heavy pack just slows us down!',
      'We reach {there} in {seasons}. With {rnow} we are set. Save the rest for the victory feast!',
    ],
  },
  calm: {
    waitAdvise: [
      '{foe} is quick to war, and they have {size} near our border. Hold the walls this {turn}, let them tire, and then strike.',
      'The one who rushes in tires first. {foe} already has {size} in the field. Let us keep to our walls this {turn} and watch.',
    ],
    waitAgainst: [
      'That they will attack is only a guess. That {there} grows stronger each day is certain. I would strike this {turn}.',
      'Whoever moves first chooses the ground. {there} has yet to gather its troops. The time is now.',
    ],
    keepAdvise: [
      '{tf} keeps {size} at {tn}. If we all leave, {here} stands open. Take {go} and leave {stay} on guard.',
      'To gain a town and lose our own is no gain. With {tn} so near, {here} needs {stay}. March with {go}.',
    ],
    keepAgainst: [
      '{there} is well defended. Divided, we would be weak in both places. I advise taking all {all}.',
      'I have weighed the defense of {there}. We need our full strength, {all}, to be sure of it.',
    ],
    keepAllSafe: [
      'We hold a clear edge over {there}. Send all {all}, end it quickly, and {here} will not stand empty for long.',
      'A long war would put {here} at risk. A short one will not. Take all {all} and settle {there} at once.',
    ],
    roadStrong: [
      'Our army is stronger than the one at {there}. There is no need to gamble on hidden paths. Take the main road.',
      'Tricks have spoiled many a battle that was already won. Go to {there} by the main road.',
    ],
    roadSafe: [
      '{read}If we are caught in hiding, the loss will be heavy. The main road to {there} is the wiser choice.',
      '{read}None of the hidden paths is worth the danger. Let us approach {there} by the main road.',
    ],
    roadBlind: [
      'We have no word from inside {there}. When you cannot see, do not gamble. Take the main road.',
      'Many an army has lost its way on a path it did not know. We should go to {there} by the main road.',
    ],
    sneakRead: [
      '{read}Then the {ap} should be left open. Avoid what they guard, and enter {there} where they do not.',
      '{read}Their eyes will be elsewhere. Go by the {ap}, and we can take {there} with fewer losses.',
    ],
    sneakSame: [
      '{read}Even so, the {ap} is the only hidden way into {there}. Go with care, and plan a way back.',
      '{read}We know the danger, and that is half the defense. Send our swiftest ahead by the {ap} to {there}.',
    ],
    sneakBlind: [
      'I cannot tell where they will stand guard. Judging by the land alone, the {ap} offers the best cover on the way to {there}.',
      'Their plans are hidden from me, but the land is not. The {ap} is the quietest way into {there}.',
    ],
    rationWall: [
      'Grain wins sieges, and {there} has strong walls. Please raise our rations from {rnow} to {rmore}.',
      '{there} will not fall quickly. {rnow} would leave our troops hungry before the end. {rmore} would be wiser.',
    ],
    rationFar: [
      '{there} is {seasons} away, and long roads bring surprises. Please raise our rations from {rnow} to {rmore}.',
      'With {seasons} of marching to {there}, {rnow} leaves no room for error. I would pack {rmore}.',
    ],
    rationFrugal: [
      'Our granary is low. Another {rcost} grain for the army means hunger at home. Let us go with {rnow}.',
      'Empty the granary now and next season will be hard. Save the {rcost} grain. {rnow} will serve.',
    ],
    rationEnough: [
      'We reach {there} in {seasons}, and {rnow} covers it. Let the rest stay in the granary.',
      'It is a short march. {seasons} to {there}, and {rnow} in our packs. That is enough.',
    ],
  },
  loyal: {
    waitAdvise: [
      '{foe} has gathered {size} near our land. They will come. I will hold the walls this {turn}, and we strike when they falter.',
      '{foe} seeks battle, and has {size} to do it. Do not meet them in the open. Let us hold fast this {turn}.',
    ],
    waitAgainst: [
      '{there} is not ready. Wait, and that chance is gone. Give the order, and I will march this {turn}.',
      'We should end this on their land, not ours. Let me strike {there} now.',
    ],
    keepAdvise: [
      '{tf} has {size} at {tn}. {here} must not fall while we are away. Take {go}, and leave {stay} to hold it.',
      'We must have a home to return to. {tn} is too close. Leave {stay} at {here} and march with {go}.',
    ],
    keepAgainst: [
      '{there} is strongly held. If we divide, we fail. Take all {all}.',
      'One blow must decide {there}. That will take all {all}. Do not split us.',
    ],
    keepAllSafe: [
      '{there} is lightly held. Send all {all}. We will finish it and return to {here} without delay.',
      'This will be short. Let all {all} march on {there}, and {here} will not be empty for long.',
    ],
    roadStrong: [
      'We are stronger than {there}. We have no reason to hide. Take the main road, and I will lead the way.',
      '{there} cannot hold against us. Going around only costs us days. Take the main road.',
    ],
    roadSafe: [
      '{read}The hidden paths are watched. If we are caught, we lose too much. Go to {there} by the main road.',
      '{read}I will not risk our troops on a side path. Let us face {there} from the main road.',
    ],
    roadBlind: [
      'We know nothing of {there} yet. An unknown path is a danger. Take the main road.',
      'Our scouts have not returned from {there}. Until they do, I trust only the main road.',
    ],
    sneakRead: [
      '{read}Then the {ap} should be open. We will go that way and strike {there} from the side.',
      '{read}While they are held there, let me lead us by the {ap}. {there} will fall.',
    ],
    sneakSame: [
      '{read}I know the risk. But the {ap} is the only hidden way into {there}. If we are found, I will hold them off.',
      '{read}It will not be easy. Still, no other way brings us to {there} unseen. Let us take the {ap}.',
    ],
    sneakBlind: [
      'I do not know where they will stand guard. By the land, the {ap} is our best cover to {there}. Let us go that way.',
      'We have no report from the scouts. Even so, the {ap} is the least exposed way to {there}.',
    ],
    rationWall: [
      '{there} has strong walls. If food runs out during the siege, all is lost. Raise our rations from {rnow} to {rmore}.',
      'I can hold a siege line at {there}, but not on {rnow}. Please send us with {rmore}.',
    ],
    rationFar: [
      '{there} is {seasons} away. Troops who starve on the road cannot fight. Raise our rations from {rnow} to {rmore}.',
      'The march to {there} takes {seasons}. {rnow} is barely enough. Please give us {rmore}.',
    ],
    rationFrugal: [
      'The granary is low. We will not take another {rcost} grain from the people. {rnow} is enough for us.',
      'Keep the {rcost} grain for those who stay. We will make {rnow} last.',
    ],
    rationEnough: [
      '{there} is {seasons} away. {rnow} is enough. We need no more.',
      'We can reach {there} in {seasons}. {rnow} will carry us there. Leave the granary as it is.',
    ],
  },
  witty: {
    waitAdvise: [
      '{foe} has no patience, and {size} itching to march. Let them wear themselves out on our walls this {turn}. We can collect the pieces.',
      'Why pay full price? Let {foe} bring {size} to our walls first. After this {turn}, they will come cheap.',
    ],
    waitAgainst: [
      'If they are busy planning a visit, who is minding {there}? Let us call on them first, this {turn}.',
      'The price of {there} goes up every day we wait. Buy now.',
    ],
    keepAdvise: [
      '{tf} keeps {size} at {tn}, and they are staring at {here}. Win one town and lose another? Poor trade. Take {go} and leave {stay}.',
      'An empty {here} is an open invitation to {tn}. Leave {stay} to answer the door, and march with {go}.',
    ],
    keepAgainst: [
      'No one half wins a battle. {there} is a costly prize, so put all {all} on the table.',
      'Save troops now and we lose them all later. For {there}, all {all} is the cheaper price.',
    ],
    keepAllSafe: [
      '{there} is a bargain. Take all {all}, finish quickly, and {here} will hardly miss us.',
      'A big army and a short war look good to everyone. All {all} to {there}, then home to {here}.',
    ],
    roadStrong: [
      'We are stronger than {there}, so let them see it. A parade of banners down the main road may win half the battle.',
      'When the strong hide, people talk. March on {there} by the main road, and let them talk about that.',
    ],
    roadSafe: [
      '{read}Getting caught in the bushes would be costly and embarrassing. Let us visit {there} by the main road.',
      '{read}The hidden paths all cost too much. The main road to {there} at least gives us our money back.',
    ],
    roadBlind: [
      'I never bet on a hand I cannot see, and {there} is showing us nothing. Take the main road.',
      'We know nothing about {there}. On the main road, at least they get a good look at our banners.',
    ],
    sneakRead: [
      '{read}Then whoever watches the {ap} is surely asleep. Let us be inside {there} before they wake.',
      '{read}So kind of them to look the other way. Take the {ap}, and {there} is ours at half the price.',
    ],
    sneakSame: [
      '{read}Still, the {ap} is the only back door to {there}. A big risk, but a bigger prize.',
      '{read}The odds are steep, and so is the reward. Try the {ap}, and {there} will be a story worth telling.',
    ],
    sneakBlind: [
      'Where will they stand guard? No idea. But the {ap} is the most discreet way into {there}, and I do like discreet.',
      'Going by the land alone, the {ap} is the cheapest ticket to {there}. Let us take it.',
    ],
    rationWall: [
      'Give up on the walls of {there} halfway and we lose all we spent. {rnow} is too thin. Pack {rmore}.',
      'Nobody ever climbed the walls of {there} on an empty stomach. Trade {rnow} for {rmore}, please.',
    ],
    rationFar: [
      '{there} is {seasons} away, and there is no market on the road. {rnow} is cutting it close. Pack {rmore}.',
      'After {seasons} on the road to {there}, a hungry army goes home. {rmore} costs less than that. {rnow} will not do.',
    ],
    rationFrugal: [
      'Another {rcost} grain? People at home will count every sack. {rnow} is enough.',
      'Save the {rcost} grain. If we run short, the enemy has a granary too. Go with {rnow}.',
    ],
    rationEnough: [
      '{there} is only {seasons} away. {rnow} covers it, and anything more is money wasted.',
      'A short trip needs a light bag. {seasons} to {there}, {rnow} packed. Off we go.',
    ],
  },
}

/** 특성으로 나서는 말의 머리 — 길마다 (밤눈 · 물길잡이 · 산사람) */
export const VOLUNTEER_EN: Readonly<Record<'night' | 'ford' | 'ridge', readonly string[]>> = {
  night: ['My eyes are sharp in the dark. I will see their sentries before they see us.', 'A moonless night is as clear as day to me. I know how to pass between their torches.'],
  ford: ['I grew up by the river. I know where it runs shallow and where to set our feet.', 'I can read the water. We will cross through the reeds without a sound.'],
  ridge: ['I grew up in the mountains. The game trails will bring us around behind them.', 'Hunters know shortcuts through those hills that no guard has ever seen.'],
}
/** 나서는 말의 끝 — 이미 이끄는 이(leads) · 맡겨 달라는 이(lead) */
export const VOLUNTEER_ASK_EN: Readonly<Record<ToneEn, { readonly leads: readonly string[]; readonly lead: readonly string[] }>> = {
  hearty: { leads: ['I will lead us by the {ap}, right up to {there}!', 'Take the {ap}! I will be in front all the way to {there}.'], lead: ['Give me this army! I will bring it by the {ap} and open {there} for you.', 'Put me in charge, and we go by the {ap} to finish this at {there}!'] },
  calm: { leads: ['I will guide our troops by the {ap} to {there}.', 'Let us take the {ap}. I will see us safely to {there}.'], lead: ['Entrust this army to me. I will bring it by the {ap} to {there}.', 'Leave this to me, and we will reach {there} by the {ap}.'] },
  loyal: { leads: ['I will lead by the {ap} to {there}. We will not turn back.', 'Let us take the {ap}. I will take {there} for you.'], lead: ['Give me this command. I will lead by the {ap} and take {there}.', 'Trust me with these troops. We will reach {there} by the {ap}.'] },
  witty: { leads: ['I will take us by the {ap} to {there}. They will never notice.', 'The {ap} it is. I will have us in {there} before breakfast.'], lead: ['Lend me this army. I will slip by the {ap} into {there} and return it with profit.', 'Leave it to me. By the {ap} to {there}, and no one the wiser.'] },
}

/** 군막 — 길 단추 위의 한 줄 */
export const ADVICE_EN: Readonly<Record<ToneEn, Readonly<Record<Approach, string>>>> = {
  hearty: { road: 'Straight at them. That is all we need!', night: 'We hit them at night and finish it fast.', ford: 'A river? We just cross it!', ridge: 'Over the hills and at their backs!', cliff: 'I will be the first one up that cliff!' },
  calm: { road: 'There is nowhere to hide. Go openly.', night: 'The night will hide us best.', ford: 'The reeds will cover us at the ford.', ridge: 'It is slower, but the foothills are safe.', cliff: 'They will never expect the cliff.' },
  loyal: { road: 'I will meet them head on, by the main road.', night: 'By night. We will not make a sound.', ford: 'Cross the ford and strike their side.', ridge: 'Circle the foothills and strike from behind.', cliff: 'Take the cliff. I will lead the climb.' },
  witty: { road: 'Show them our banners. They will shake.', night: 'Night is the cheapest way in.', ford: 'I hear the guards at the ford like to nap.', ridge: 'Go around. The back door should be open.', cliff: 'The place they never check is the weakest.' },
}
/** 적이 지킬 길목을 읽은 말 · 모를 때 · 그래도 가자고 할 때 */
export const READ_EN: Readonly<Record<Approach, string>> = {
  road: 'They will block the main road', night: 'They will keep a close watch at night', ford: 'They will guard the ford', ridge: 'They will guard the foothills', cliff: 'They will guard the top of the cliff',
}
export const READ_NONE_EN = 'I cannot tell where they will stand guard'
export const READ_BUT_EN: Readonly<Record<Approach, string>> = {
  road: 'They will block the main road, but we can push through', night: 'They will watch at night, but it is worth a try', ford: 'They will guard the ford, but it is worth a try', ridge: 'They will guard the foothills, but it is worth a try', cliff: 'They will guard the clifftop, but it is worth a try',
}
