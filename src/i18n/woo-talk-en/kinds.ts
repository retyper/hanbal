/**
 * 회유 대사 영어 · 성격 묶음 (12-27). 한국어는 자기 묶음이 없는 장수도 결 틀(woo-lines.ts BODY · REACT)로 말하는데 그 틀은 조사까지 짜 넣은 한국어라
 * 영어 화면에서 그대로 새어 나왔다 (장수 211명 가운데 113명). 영어 화면에서는 이 묶음이 그 틀을 대신한다.
 * 모양과 자리표는 src/realm/data/woo-talk/types.ts 그대로.
 */
import type { WooHeld, WooSpeak } from '../../realm/data/woo-talk/types.ts'
import type { BaseKind } from '../../ui/realm/voice.ts'

/** 갇힌 이가 하는 말 */
export const KIND_HELD_EN: Readonly<Record<BaseKind, WooHeld>> = {
  'm-young': {
    open: {
      pride: 'I have no mind to beg for my life. If you have something to say, say it.',
      long: 'The barley must be coming into ear back home by now. Does my mother even know I am alive?',
      hurt: 'I have waited long enough. Someone should have come. Where did they all go, the ones who swore by my sword?',
      greed: 'You expect talk out of me on a prisoner\'s scraps? Fill my stomach first, and maybe my mouth will open.',
      fear: 'What do you mean to do with me? If it is my head you want, then strike, and be quick about it.',
    },
    kin: 'Is my {rel} {kin} safe? Tell me only that.',
    grudge: 'You again? I have not forgotten what happened last time.',
    hit: {
      soothe: '……I did not expect to be treated like a man in here. Thank you. I mean it.',
      cause: 'I have been lying to myself about {nation}. Now that I hear it out loud, I cannot look away any longer.',
      gain: '{grain}…… My family could get through the winter on that. I cannot pretend it means nothing.',
      fear: '(Swallows hard) I thought I was ready to die. My hands seem to disagree.',
      bond: '{tie}…… Do not say that so easily. It is the one thing I cannot harden my heart against.',
    },
    miss: {
      soothe: 'I am no child to be hushed with kind words.',
      cause: 'Do not bury {nation} in front of me. While I still breathe, I am its sword.',
      gain: 'Do I look like a man who sells his sword by the sack?',
      fear: 'Draw it, then. I stopped being afraid of blades the day I picked one up.',
      bond: 'Leave that out of this. It is not a thing to bargain with.',
    },
    againHit: [
      'You keep saying it, and each time it goes in a little deeper.',
      'Enough, enough. I hear you. I heard you the first time, if I am honest.',
    ],
    againMiss: [
      'I heard you before. The answer has not changed.',
      'How many times is that now? Save your breath.',
    ],
    rage: {
      insult: 'You think I can be bought, or scared? Get out! The next time we meet, let there be a sword in my hand!',
      slight: 'Do not pity me! I would rather rot in here than hear that from you!',
    },
    yield: {
      agreed: '……All right. When this door opens, I will fight at your side. I do not say such things lightly.',
      refused: 'I said no a moment ago, but your words will not leave my ears. Open the door, and I will follow you.',
    },
    notYet: 'My heart is leaning, I admit it. But give me a little longer. I want to be able to face myself.',
  },
  'm-gruff': {
    open: {
      pride: 'Keep your pity. Put a blade to my eye and I will not so much as blink.',
      long: 'Hah, it is cold in this hole. I miss the fire in my own hearth.',
      hurt: 'I bled buckets for them, and not one dog has come to fetch me. Hah.',
      greed: 'Kill me if you like, but bring me a bowl of wine first. I do not talk with a dry mouth.',
      fear: 'H-hey, you lot. Put that blade away first! Nobody talks straight with steel in his face.',
    },
    kin: 'My {rel} {kin}. Alive or not? Start with that.',
    grudge: 'Back again, are you? I remember the blade you waved at me last time.',
    hit: {
      soothe: 'Hmph. Nobody has poured me a drink in here till now. You are not all bad.',
      cause: '……Hah. I knew it too. {nation} is not coming for me, is it.',
      gain: '{grain}, you say? Now that is talking! My lot at home eat like oxen.',
      fear: '(Eyes the blade) All right, all right. A man only has the one neck.',
      bond: '{tie}…… You had to bring that up. Give me a moment. There is dust in here.',
    },
    miss: {
      soothe: 'Sweet talk makes my teeth ache. Save it for the children.',
      cause: 'What do I care which way the wind blows? I picked my side, and that is that.',
      gain: 'Take your {grain} and feed it to your horses. I am not for sale.',
      fear: 'Is that supposed to scare me? I have shaved with bigger blades.',
      bond: 'Do not use that on me. It has nothing to do with you.',
    },
    againHit: [
      'Say that again. ……No, do not. It got me worse the second time.',
      'You are as stubborn as a mule, you know that? So am I, and even I am giving way.',
    ],
    againMiss: [
      'That one again? It did not work then, and it does not work now.',
      'Still at it? Are you deaf, or do you think I am?',
    ],
    rage: {
      insult: 'You dare wave that at me? Come in here and say it, if you have the guts! I will break you with my bare hands!',
      slight: 'Do not look down on me! Take those soft eyes somewhere else before I lose my temper!',
    },
    yield: {
      agreed: 'Bah, fine. I am with you. When that door opens, hand me my weapon and point me at someone.',
      refused: 'Hmph, I say no and then I do this. Laugh if you like. Your words keep catching on me. Open the door, and I am with you.',
    },
    notYet: 'Not yet. Let me curse at it a few more nights first.',
  },
  'm-sage': {
    open: {
      pride: 'I have already worked out everything you are going to say. Go on, say it.',
      long: 'I left a few books behind. That is the one thing that still weighs on me.',
      hurt: 'I have done the sums. My master threw me away, and I know it.',
      greed: 'Words, too, change hands for a price. What do you put on the table?',
      fear: 'I will not haggle over my life. But how am I to hide that my hands shake?',
    },
    kin: 'I hear my {rel} {kin} is in your hands. Safe, I hope?',
    grudge: 'I am still weighing what you said last time. The same move does not work twice.',
    hit: {
      soothe: 'You came to listen, not to gloat. I had not counted on that.',
      cause: '……Your reckoning of {nation} agrees with mine. I had only hoped I was the one who was wrong.',
      gain: '{grain} to my house. A fair price, and fairly named. I will put it on the scale.',
      fear: '(Watches the candle flame) I see. One wrong move, and the board is swept clean.',
      bond: '{tie}…… There are things that never balance in any ledger. You found one.',
    },
    miss: {
      soothe: 'Kindness with a purpose is still only a purpose. I can see what stands behind it.',
      cause: 'You have left something out of your sums. A name like {nation} is not struck off so easily.',
      gain: 'If I could be had for {grain}, you would not want me.',
      fear: 'A threat means you have run out of arguments. That tells me a good deal.',
      bond: 'You reach for that because you know it hurts. That is exactly why I will not answer.',
    },
    againHit: [
      'The same point, and it weighs more the second time. Strange.',
      'I have turned it over again and again. It comes out the same.',
    ],
    againMiss: [
      'You have made that move already. My answer stands where it stood.',
      'Repeating a weak argument does not make it a strong one.',
    ],
    rage: {
      insult: 'So that is what you take me for, a thing with a price and a pulse. We are finished here!',
      slight: 'Do not explain my own life to me. I understood it long before you walked in!',
    },
    yield: {
      agreed: 'The sums are done. When the door opens, my counsel is yours.',
      refused: 'I told you it did not add up. I have counted again, and the answer changed. Open the door, and I will help you.',
    },
    notYet: 'Let me count once more. A man should change masters only once, and correctly.',
  },
  'm-elder': {
    open: {
      pride: 'Did you think a blade would frighten me? This beard was not grown in a day.',
      long: 'I had hoped to tread the soil of home once more. That, too, may be out of reach now.',
      hurt: 'My country has come to this. What is left for an old man to guard?',
      greed: 'Even loyalty gets hungry, you know. Over a bowl of warm rice, the talk would run longer.',
      fear: 'I do not fear dying. But I would hate to be cut down in a cell.',
    },
    kin: 'How does my {rel} {kin} fare? That is the only thing I will ask.',
    grudge: 'That face again. I am not one to forget an insult quickly.',
    hit: {
      soothe: 'Heh. It has been a long while since anyone asked after these old bones.',
      cause: 'I have watched more than one banner fall. I know the sound of it, and I hear it now from {nation}.',
      gain: '{grain}…… Then the little ones at home would not go hungry. An old man can ask for no more.',
      fear: '(Lets out a long breath) Put it away. I have seen enough graves to know when I am standing beside one.',
      bond: '{tie}…… At my age, that is all one has left. You have come to the right man.',
    },
    miss: {
      soothe: 'I was calming proud men before you were born. Try something else.',
      cause: 'Banners rise and banners fall. A man who changes his with every wind has none.',
      gain: 'What would I do with {grain}? I have few winters left to eat it in.',
      fear: 'Threaten the young. I have already lived longer than I planned to.',
      bond: 'Do not lean on an old man\'s heart like that. It is an unkind trick.',
    },
    againHit: [
      'You are patient. I like that in the young. Go on, go on.',
      'Well, well. Water wears through stone in the end.',
    ],
    againMiss: [
      'I may be old, but I am not hard of hearing. You said that already.',
      'Say it until the cock crows. The answer will be the same.',
    ],
    rage: {
      insult: 'Insolent whelp! I was winning battles before your father could walk! Out of my sight!',
      slight: 'You would lecture me, with so few winters behind you? Out! My ears have suffered enough!',
    },
    yield: {
      agreed: 'Heh, you have talked an old man round. When the door opens, what strength I have left is yours.',
      refused: 'How long ago did I shake my head? So this is where my stubbornness breaks. When the door opens, I will stand on your side.',
    },
    notYet: 'Give me a few more nights. An old tree does not move its roots in a day.',
  },
  'm-charm': {
    open: {
      pride: 'Have you come to break me? I do not go over for a mere smile.',
      long: 'Not a single flower in this cell. How I long to see the spring outside.',
      hurt: 'The one I served forgot me so easily, after all that fondness. It stings, I will not deny it.',
      greed: 'With good wine and a little silk, this tongue of mine might loosen.',
      fear: 'It would be a pity to scar this face. No rough hands, I beg you.',
    },
    kin: 'Is my {rel} {kin} well? That face keeps coming back to me.',
    grudge: 'So you have come again. What you said last time hurt rather a lot, you know.',
    hit: {
      soothe: 'Careful. Say one more thing like that, and I may start to like it here.',
      cause: '……You are right, and I hate how well you said it. {nation} has not spared me so much as a word.',
      gain: '{grain}? You know how to flatter a man without a single compliment.',
      fear: '(The smile slips) Please. Put that down. I am so much better company alive.',
      bond: '{tie}…… Ah. And here I had my best smile ready. That was unfair of you.',
    },
    miss: {
      soothe: 'Lovely words. I have used every one of them myself.',
      cause: 'Such a grave face over so dull a subject. Let {nation} worry about {nation}.',
      gain: '{grain}, and for me? My dear friend, I am hurt.',
      fear: 'If you meant to use that, you would not be telling me about it.',
      bond: 'No, no. That door stays shut. Ask me anything else.',
    },
    againHit: [
      'Again? Well. I find I do not mind hearing it twice.',
      'Say it once more, and I shall have nothing left to hide behind.',
    ],
    againMiss: [
      'You are repeating yourself. It spoils the charm.',
      'Still the same tune? Even a good song tires.',
    ],
    rage: {
      insult: 'Is that all I am to you, goods on a stall? You have had your last smile from me!',
      slight: 'How dare you pity me! Take that gentle voice and choke on it!',
    },
    yield: {
      agreed: 'You win, and I find I am glad of it. When the door opens, look for me at your side.',
      refused: 'My face burns, saying no and then this. But the heart cannot lie. Open the door, and I will stand beside you.',
    },
    notYet: 'Come back once more. A heart worth having should be asked twice.',
  },
  'w-bright': {
    open: {
      pride: 'Did you think I would cry? I am not that weak.',
      long: 'I keep wondering if my little brothers and sisters have eaten. I cannot sleep for thinking of it.',
      hurt: 'I was sure they would all come for me. But nobody came.',
      greed: 'I am too hungry to talk. Bring me some rice cake, and I will at least listen.',
      fear: 'I-if you are going to do something awful, please do not! I really do not know anything!',
    },
    kin: 'Is my {rel} {kin} safe? Not hurt anywhere?',
    grudge: 'You again? I am still angry about last time!',
    hit: {
      soothe: '……You mean it, I can tell. That is the first kind thing anyone has said to me in here.',
      cause: 'I did not want to believe it. But if anyone from {nation} meant to come, they would have come by now.',
      gain: '{grain}? Really? Then everyone at home could eat until they were full!',
      fear: '(Shrinks back) S-stop! I am listening, I am listening!',
      bond: '{tie}……! Why did you have to say that? Now I am going to cry after all.',
    },
    miss: {
      soothe: 'You are only saying that so I will give in. I am not falling for it!',
      cause: 'Do not talk about {nation} like that! It is still my home!',
      gain: 'I do not fight for rice! Keep your {grain}!',
      fear: 'Go ahead and scare me! I am still not saying yes!',
      bond: 'That is not fair! Do not use that against me!',
    },
    againHit: [
      'You said it again, and it still makes my heart jump.',
      'All right, all right! I believe you. I really do.',
    ],
    againMiss: [
      'You already said that! It is still no!',
      'No, no, and no! How many times do I have to say it?',
    ],
    rage: {
      insult: 'That is horrible! I will never, ever forgive you for that! Go away!',
      slight: 'Stop talking to me as if I were a child! I am a warrior too!',
    },
    yield: {
      agreed: '……All right! When the door opens, I will fight on your side. I will give it everything I have!',
      refused: 'I know I said no. But I cannot stop thinking about your words. Open the door, and I will fight for you!',
    },
    notYet: 'Just a little longer, please. I want to say goodbye to home properly, in my heart.',
  },
  'w-cool': {
    open: {
      pride: 'If you mean to bend me, bring something heavier than a sword.',
      long: 'I had a place to go back to. The road there looks very far now.',
      hurt: 'Why keep silent for those who left me behind? Even so, do not expect me to talk easily.',
      greed: 'Name your price. I will hear it, and then decide.',
      fear: 'Draw that blade, and I will not sit still. Even with my hands tied.',
    },
    kin: 'Is my {rel} {kin} safe? The truth, please.',
    grudge: 'What happened last time is not over.',
    hit: {
      soothe: '……You did not lie to me. I will remember that.',
      cause: 'I know. I have known for some time what I am worth to {nation}.',
      gain: '{grain}. To my family, and soon. Then we can talk.',
      fear: '(Looks at the edge, then away) I do not fear it. But I see no use in dying here.',
      bond: '{tie}. ……Do not say that lightly.',
    },
    miss: {
      soothe: 'Keep it. I have no use for comfort.',
      cause: 'What becomes of {nation} is not for you to tell me.',
      gain: '{grain}. ……No.',
      fear: 'Then use it.',
      bond: 'We are done with that subject.',
    },
    againHit: [
      'You said it plainly, twice. That counts for something.',
      '……Enough. You have made your point.',
    ],
    againMiss: [
      'I answered that.',
      'My answer does not change with counting.',
    ],
    rage: {
      insult: 'Leave. If you come back with that, come ready to use it.',
      slight: 'You know nothing about me. Do not speak as if you did.',
    },
    yield: {
      agreed: 'When the door opens, I will follow you. I will say it only once.',
      refused: 'I refused you a moment ago. I take it back. On the day this door opens, I will follow you.',
    },
    notYet: 'Not yet. When I am ready, you will not have to ask.',
  },
  'w-sly': {
    open: {
      pride: 'Heh, was that meant to frighten me? You will need more than that to bend me.',
      long: 'It is so very lonely here. If only someone would keep me company.',
      hurt: 'The one who treasured me so has not come once. How light a thing the heart is.',
      greed: 'You came empty-handed? These days, even a word has its price.',
      fear: 'Oh my, do put that blade away. You know how easily I am frightened.',
    },
    kin: 'Is my {rel} {kin} getting on well? That is the one bit of news I want.',
    grudge: 'Heh, so you have come again. I have not forgotten last time.',
    hit: {
      soothe: 'My, my. If you keep looking after me like this, I may forget I am locked up.',
      cause: 'So you noticed too. {nation} has gone very quiet about me, has it not?',
      gain: '{grain}? Heh. Now you are speaking my language.',
      fear: '(The smile freezes) ……All right. You have my whole attention.',
      bond: '{tie}…… Oh, that was clever. I felt that one.',
    },
    miss: {
      soothe: 'How sweet. And what is it you want in return?',
      cause: 'Sad stories about {nation}? I tell better ones.',
      gain: '{grain}? Is that all I am worth? I am almost insulted.',
      fear: 'You will not do it. You want me alive far too much.',
      bond: 'Ah, ah. That one stays in my pocket.',
    },
    againHit: [
      'Once more? You do know where to press, I will give you that.',
      'Heh, if you say it again, I will have to blush.',
    ],
    againMiss: [
      'The same trick twice? I expected better of you.',
      'Still that one? Shall I teach you a new trick?',
    ],
    rage: {
      insult: 'So the mask comes off! Remember this face well. It has smiled at you for the last time!',
      slight: 'Do not dare feel sorry for me! I have ruined people for less!',
    },
    yield: {
      agreed: 'Heh, you have caught me. When the door opens, I will be at your side. Do try to keep me amused.',
      refused: 'I say no, and then I take your hand. I hardly know myself. Open the door, and I will stay by you.',
    },
    notYet: 'Not tonight. Let me keep you waiting a little. It is the only pleasure left to me in here.',
  },
  'w-shaman': {
    open: {
      pride: 'You would bend the will of the spirits with a man\'s sword? You will not.',
      long: 'The shrine tree of my home keeps coming to me in dreams. It is calling me.',
      hurt: 'Heaven has taken back my country. What reason is left for me to guard it?',
      greed: 'The offerings for the spirits have run short. Fill them, and my mouth may open.',
      fear: 'The bells are trembling. I smell a blade. Take it away from here.',
    },
    kin: 'Where does the spirit of my {rel} {kin} walk? Tell me. That face comes to me in dreams.',
    grudge: 'What you said last time still hangs on my bells.',
    hit: {
      soothe: 'The wind has gone soft. My spirit can sit down for a while.',
      cause: '……I saw it in the ashes before you came. The fire of {nation} burns low.',
      gain: '{grain} beneath the shrine tree. The spirits have heard you. So have I.',
      fear: '(The bells fall silent) Enough. The spirits have turned their faces away.',
      bond: '{tie}…… That thread was tied before either of us was born.',
    },
    miss: {
      soothe: 'Your voice is gentle, but your shadow is not. I see both.',
      cause: 'You read the sky badly. The spirits have not told me to leave {nation}.',
      gain: 'Would you buy the spirits with {grain}? They do not eat from a closed fist.',
      fear: 'Strike, and your house will hear my bells for nine generations.',
      bond: 'That thread is not yours to pull.',
    },
    againHit: [
      'You speak it again, and the bells answer again.',
      'Spoken yet again. The spirits count such things.',
    ],
    againMiss: [
      'The spirits heard you the first time. They did not nod.',
      'Speak it a hundred times. A dry well stays dry.',
    ],
    rage: {
      insult: 'You dare! May your grain rot in the store, and may your blade rust in your hand! Begone!',
      slight: 'You would comfort one who speaks with heaven? Shut your mouth before it is shut for you!',
    },
    yield: {
      agreed: 'The spirits have given leave. On the day this door opens, I will stand on your side.',
      refused: 'A moment ago the spirits shook their heads, but the bells ring again. On the day this door opens, I will stand on your side.',
    },
    notYet: 'The day is not right. Wait until the moon turns.',
  },
}

/** 우리 장수가 하는 말 */
export const KIND_SPEAK_EN: Readonly<Record<BaseKind, WooSpeak>> = {
  'm-young': {
    lord: 'Please have the cell opened. I will sit down face to face and win that heart myself.',
    soothe: [
      'No one will lay a hand on you in this cell. Eat first. We can talk after.',
      'I carry a sword too, so I know how this must sit with you. I have no wish to shame you.',
      'I am clumsy with words and cannot dress them up. But I want you to live. That much is true.',
    ],
    cause: {
      fallen: '{nation} is gone. The walls you swore to hold are not standing any more. Why should you rot here for them?',
      alone: 'You have been here {jail}, and not one soul has come from {nation}. How long will you wait?',
      alive: '{nation} still stands, but it left you here. A fighter like you deserves better than that.',
      again: 'Let me go one step further. You owed them your sword, and you paid. That debt is done.',
      third: 'I will say it once more, plainly. There is a place in {ours} where you can hold your head up.',
    },
    gain: [
      'I will send {grain} to your family. I do not make empty promises.',
      'I will not stop at words. {grain} to your home, and a place for you to take up your weapon again.',
      'I am not trying to buy you. I want your people to get through the winter. {grain}, that is all.',
    ],
    fear: [
      '(Half draws the sword) How long do you think this will stay in its sheath?',
      '(Rests the blade against the bars) I do not ask twice. This is the last time.',
      '(Lays the sword on the table) Do you think mine is the only blade? Our ruler is far less patient than I am.',
    ],
    bond: {
      kin: 'Your {rel} {kin} is here with us. Do you not want to see that face again?',
      blood: 'We share one blood, you and I. I came here trusting in that.',
      home: 'You grew up in {home}, and so did I. Let us not end this with swords.',
    },
  },
  'm-gruff': {
    lord: 'If words fail, I will set out wine and loosen that tongue the old way. Leave it to me.',
    soothe: [
      'Ha, no need to be scared. I will have wine and rice cakes brought. Fill your belly, then we talk.',
      'Here, take another bowl. We both know what a battlefield smells like. Let us speak straight.',
      'Look, I am no good with words. But I do not mean you harm, not by the width of a fingernail.',
    ],
    cause: {
      fallen: 'Listen here. {nation} is finished. You cannot guard a house that has already burned down.',
      alone: '{jail} in this hole, and has {nation} sent even a dog to look for you? No. I would be furious.',
      alive: '{nation} is still on its feet, sure. So why are you still sitting here? Think about that.',
      again: 'Let us go over it one more time. You bled for them. What did they do for you?',
      third: 'I will say it till my throat gives out. Come over to {ours}. We do not leave our own behind.',
    },
    gain: [
      '{grain}. That will feed your family for a good while. Take it.',
      '{grain}, and I will throw in the wine jar. Let us settle this like honest folk.',
      'I am not saying I can buy you. I am saying nobody should go hungry over this. {grain}.',
    ],
    fear: [
      '(Thumps the axe down on the table) Do not make me say it twice.',
      '(Grips the axe handle) I am a friendly sort. Right up until I am not.',
      '(Splits the corner of the table with the axe) Next time it will not be the table.',
    ],
    bond: {
      kin: 'Your {rel} {kin} is right here in our town. So what are we waving axes at each other for?',
      blood: 'We are one blood, you and I! Ha, what do we need blades for, between the two of us?',
      home: 'You are from {home}? So am I! Then what in the world are we doing on two sides of these bars?',
    },
  },
  'm-sage': {
    lord: 'First I will read what lies in that heart. The words can come after.',
    soothe: [
      'I did not come to blame you. I came to hear how things stand with you.',
      'I can reckon what it cost you to guard what you had. Someone here knows its worth.',
      'I spoke too dryly. Let me put the sums away and speak as one person to another. I want you to live.',
    ],
    cause: {
      fallen: 'Let us count it out. {nation} has fallen. Loyalty to what no longer exists helps no one who does.',
      alone: '{jail}, and no envoy, no ransom, no word from {nation}. You can add that up as well as I can.',
      alive: '{nation} still stands, and you are still here. Consider what that says about your place in its plans.',
      again: 'One more move, then. Your people need you living. No column in the ledger favors your dying here.',
      third: 'Do the sums yourself. I will say only this: {ours} knows what you are worth.',
    },
    gain: [
      'I will see that {grain} reaches your house. My measures are exact.',
      '{grain}, and a piece of land in your own name. Work it out for yourself.',
      'I named the wrong price before. {grain} is only courtesy. What I want for you is a future.',
    ],
    fear: [
      '(Snips the candle wick with the tip of the sword) Consider what might be cut next.',
      '(Cups a hand over the flame) A light goes out in an instant. So does a life.',
      '(Sheathes the sword) Threats do not suit you, I see. Still, this cell has only one door.',
    ],
    bond: {
      kin: 'Your {rel} {kin} is with us. Some things cannot be cut away by reckoning, and this is one.',
      blood: 'Trace the line back, and you and I share one blood. That is not an argument. It is a fact.',
      home: 'We both come from {home}. I set my sums aside for that, and I ask you to do the same.',
    },
  },
  'm-elder': {
    lord: 'Heavy words have their uses. I will go and settle that heart slowly.',
    soothe: [
      'Life in a cell is hard, I know. I was locked up once myself, when I was young.',
      'Hear one thing from an old man. Only the living can protect what they love.',
      'Heh, that came out wrong. Let me try again. I only want to keep you alive.',
    ],
    cause: {
      fallen: '{nation} has fallen, my friend. Do not throw your years after it.',
      alone: '{jail}, and no one has come from {nation}. Do not waste your life on empty waiting.',
      alive: '{nation} still flies its banner, yes. But it flies it without you, and it has not looked back.',
      again: 'One word more. I have buried many who were loyal to the last. Their masters did not come to the graves.',
      third: 'These are hard words, and I know it. But someone has to say them to you. Come to {ours}.',
    },
    gain: [
      'I will send {grain} to your house. You have my word on it.',
      '{grain}, and a corner of my own land besides. I will see that you have ground to stand on again.',
      'I am not buying you with grain. I am keeping your family from hunger. {grain}, even if my own store runs empty.',
    ],
    fear: [
      '(Shows an inch of steel) I speak slowly. My hand is not slow.',
      '(Plants the sword in the floor at your feet) I will not wait forever.',
      '(Draws the sword fully) I ask once more. Will you let me put this away again?',
    ],
    bond: {
      kin: 'Your {rel} {kin} is under our roof. I do not think lightly of such a thread, and neither should you.',
      blood: 'We are one blood, you and I. At my age, one learns what that is worth.',
      home: 'You drank the water of {home}, and so did I. Old ties like that do not dry up.',
    },
  },
  'm-charm': {
    lord: 'Opening a closed heart can be rather a pleasure. I shall be back soon.',
    soothe: [
      'That stern face does not suit you. Do let yourself rest a little.',
      'There, much better. A face like yours was meant to smile.',
      'I was too flippant. Let me say it again, and mean it. You are too good to lose.',
    ],
    cause: {
      fallen: '{nation} is no more. To leave someone like you buried under its ruins, now that would be the real waste.',
      alone: '{jail}, and {nation} has not sent one word? For one of ours, I would have come barefoot.',
      alive: '{nation} carries on quite nicely without you, I hear. How anyone could be so careless with you is beyond me.',
      again: 'Hear a little more. They had you, and did not know what they had. We do.',
      third: 'Forgive me if it stings. I say it because you are wasted here. {ours} would know how to treasure you.',
    },
    gain: [
      '{grain}, with silk laid on top. You deserve to be received properly.',
      '{grain} is only a greeting. Come to us, and you will find a seat kept just for you.',
      'I would never weigh you by price. Take {grain} as a small token, no more.',
    ],
    fear: [
      '(Draws the sword, still smiling) I am not made only of smiles, you know.',
      '(The smile fades) Make up your mind before I run out of these.',
      '(Lifts your chin with the tip of the blade) It would be a pity to scar that face, would it not?',
    ],
    bond: {
      kin: 'Your {rel} {kin} is here with us. How could I let a sword cut a tie like that?',
      blood: 'One blood, you and I. I did think there was something familiar about that face.',
      home: 'You are from {home} too? Then we have watched the same moon over the same hills. Come, sit with me.',
    },
  },
  'w-bright': {
    lord: 'I will go and turn that heart around, I promise. Please trust me.',
    soothe: [
      'Do not worry! Nobody here is going to hurt you.',
      'Have some warm soup first. Nobody can think straight on an empty stomach.',
      'I got carried away. I will say it slowly this time. I just want you to be safe.',
    ],
    cause: {
      fallen: 'Listen to me, please. {nation} is gone. You do not have to go down with it!',
      alone: 'You have been here {jail}, and nobody came from {nation}. I would have come. I really would have!',
      alive: '{nation} is still there, and it still left you here! How is that fair?',
      again: 'Please, hear me just once more. You did enough for them. You really did.',
      third: 'If it hurts, I am sorry. But not one word of it is a lie. Come with us to {ours}!',
    },
    gain: [
      'I will send {grain} to your home. I swear it on my name!',
      '{grain}, and a new set of clothes too! Just think how your family will smile.',
      'I am not trying to buy you! I only want your family to eat their fill. {grain}!',
    ],
    fear: [
      '(Nocks an arrow and takes aim) I may not look it, but I can hit a mark beyond a hundred paces.',
      '(Draws the string all the way back) My fingers cannot hold this forever, you know.',
      '(Sinks an arrow into the floor by your feet) I missed on purpose that time.',
    ],
    bond: {
      kin: 'Your {rel} {kin} is here with us! So stop being stubborn and come and see for yourself!',
      blood: 'We are one blood, you and I! Does that not make us family?',
      home: 'You are from {home}? Me too! Then we are neighbors, not enemies!',
    },
  },
  'w-cool': {
    lord: 'This will not be easy. I will try all the same.',
    soothe: [
      'I did not come to shame you. I want to hear what it was you were protecting.',
      'I will hear you out to the end. There is no hurry here.',
      'I do not know how to dress up words. You will not be harmed. That promise I keep.',
    ],
    cause: {
      fallen: '{nation} has fallen. There is nothing left there to guard.',
      alone: '{jail}. No one came. You know what that means.',
      alive: '{nation} still stands. It chose not to come for you.',
      again: 'One thing more. You kept your word to them. They did not keep theirs.',
      third: 'You do not want to hear it. It is still true. {ours} keeps its people.',
    },
    gain: [
      '{grain} to your family. A clean bargain.',
      '{grain}, and soldiers of your own to lead. Nothing beyond that.',
      'I am not haggling over you. {grain} is for your family.',
    ],
    fear: [
      '(Draws the sword without a word and lays it across her knees) I do not wait long.',
      '(Wipes the blade slowly) Decide.',
      '(Slides the tip of the blade between the bars) I will not say it twice.',
    ],
    bond: {
      kin: 'Your {rel} {kin} is with us. I thought you should know.',
      blood: 'You and I are one blood. I do not say that lightly.',
      home: '{home}. I come from there too. I have not forgotten it either.',
    },
  },
  'w-sly': {
    lord: 'If it is a matter of opening hearts, I have some skill. Do watch.',
    soothe: [
      'You need not tremble so. I am not such a frightening woman.',
      'Heh, your face has softened already. It suits you far better.',
      'Oh my, did that sound like a thorn? I did not mean it so. I only have your good at heart.',
    ],
    cause: {
      fallen: 'Heh, let me tell you a sad story. Once there was a country called {nation}. That is the whole of it.',
      alone: '{jail}, all alone, and not a whisper from {nation}. Between you and me, I would have found new friends by now.',
      alive: '{nation} is getting on well enough, they say. It seems they hardly notice the empty seat you left.',
      again: 'Shall I tell you a little more? Nobody there speaks your name any longer. I speak it every day.',
      third: 'Oh dear, did that cut too deep? But true is true. {ours} has a warm seat waiting for you.',
    },
    gain: [
      'I will send {grain} to your family. Is that not enough to move you a little?',
      '{grain}, and a bolt of my favorite silk. Heh, it pains me to part with it.',
      'Oh, are you cross that I named a price? I know you are beyond price. Do take the {grain} all the same.',
    ],
    fear: [
      '(Pulls out her hairpin and holds it like a knife) Even a little pin is the end, once it touches the throat.',
      '(Runs the tip of the hairpin along the back of your neck) Heh, you are trembling.',
      '(Rests the hairpin on the back of your hand) Decide before my hand begins to shake.',
    ],
    bond: {
      kin: 'Your {rel} {kin} is here with us. Heh, shall I tell you what was said about you?',
      blood: 'One blood, you and I. Would it not be a shame to waste a tie like that?',
      home: 'So you are from {home} as well. Heh, then I know exactly which songs you miss.',
    },
  },
  'w-shaman': {
    lord: 'I will go and listen for what that spirit desires.',
    soothe: [
      'Your spirit is weary. Let me soothe it.',
      'The wind is dying down. Your spirit, too, is coming to rest.',
      'My words were rough. Let me soothe you again. No spirit here wishes you harm.',
    ],
    cause: {
      fallen: 'The spirits have already shown me. The fire of {nation} has gone out, and you are sitting by cold ash.',
      alone: '{jail} the bells have listened for footsteps from {nation}. None came.',
      alive: 'The star of {nation} still shines, but it does not shine on you. The spirits have seen it turn away.',
      again: 'The spirits have shown me one thing more. Your road does not end in this cell.',
      third: 'Did that sound cruel? The will of heaven cannot be hidden. It points to {ours}.',
    },
    gain: [
      'I will offer {grain} beneath the shrine tree of your home.',
      '{grain}, and a full rite besides. Your ancestors will be glad of it.',
      'I do not buy you with grain. It is an offering to the spirits of your house. {grain}.',
    ],
    fear: [
      '(Shakes the bells, then stops the spirit blade at your throat) Anger the spirits, and your life will not be spared either.',
      '(The bells grow harsh) The wrath of the spirits draws near.',
      '(Raises the spirit blade again) The spirits do not warn twice.',
    ],
    bond: {
      kin: 'Your {rel} {kin} is here with us. The spirits have not forgotten that tie.',
      blood: 'One blood runs in us both. The spirits have not forgotten it.',
      home: 'The spirits of {home} watch over us both. They do not wish to see us parted by bars.',
    },
  },
}
