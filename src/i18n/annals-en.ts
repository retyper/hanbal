/** 영어판 장수 열전. 한국어판과 같은 사료와 일화를 바탕으로 한다. */
import type { Annal } from '../realm/data/annals.ts'

const baekje = "Samguk Sagi, Annals of Baekje"
const goguryeo = "Samguk Sagi, Annals of Goguryeo"
const silla = "Samguk Sagi, Annals of Silla"
const marvels = "Samguk Yusa, Book of Marvels"
const founder = "Samguk Yusa, Book of Marvels, Founder King Hyeokgeose of Silla"
const garak = "Samguk Yusa, Record of Garak"

export const ANNALS_EN = {
  onjo: {
    name: "Onjo", book: `${baekje}, Founder King Onjo`,
    lines: [
      "His father was Jumong, the founder of Goguryeo. When Jumong's eldest son Yuri arrived from Buyeo, Onjo went south with his older brother Biryu and ten retainers.",
      "On his retainers' advice, he made Wirye Fortress in Hanam his capital. He called the country Sipje, then renamed it Baekje as more people came to settle.",
      "He ruled for forty-six years, holding off Malgal and Lelang to the north. In his twenty-sixth year, he used a hunt as cover to attack and annex Mahan.",
    ],
  },
  biryu: {
    name: "Biryu", book: `${baekje}, Founder King Onjo`,
    lines: [
      "Onjo's older brother. He settled at Michuhol by the sea despite his retainers' advice.",
      "The ground was wet and the water salty, making life difficult. Seeing that Wirye had prospered and its people lived well, Biryu felt ashamed. After he died, his people moved to Wirye.",
    ],
  },
  ogan: {
    name: "Ogan", book: `${baekje}, Founder King Onjo`,
    lines: [
      "One of the ten retainers who followed Onjo south. His name is recorded alongside Maryeo's.",
    ],
  },
  maryeo: {
    name: "Maryeo", book: `${baekje}, Founder King Onjo`,
    lines: [
      "One of the ten retainers who followed Onjo south. His name is recorded alongside Ogan's.",
    ],
  },
  eureum: {
    name: "Eureum", book: `${baekje}, King Onjo, year 2`,
    lines: [
      "An elder of King Onjo's clan, known for his resourcefulness and courage. Onjo made him Ubo and put him in charge of military affairs.",
    ],
  },
  soseono: {
    name: "Soseono", book: `${baekje}, alternate account naming Biryu as the founder`,
    lines: [
      "Daughter of Yeontabal of Jolbon. She first married Utae and had two sons, Biryu and Onjo.",
      "She later married Jumong and helped him establish his kingdom. When Jumong's eldest son Yuri arrived, she took her two sons south.",
    ],
  },
  jumong: {
    name: "Jumong (King Dongmyeong)", book: `${goguryeo}, Founder King Dongmyeong · ${marvels}`,
    lines: [
      "The chronicles say he hatched from an egg laid by Yuhwa, daughter of Habaek. At seven he made his own bow and arrows and never missed. In the language of Buyeo, Jumong meant a skilled archer.",
      "King Geumwa's sons grew jealous and plotted to harm him. He fled with Oi, Mari, and Hyeopbo. At the Eomsa River, fish and turtles rose to form a bridge.",
      "He made Jolbon his capital and founded Goguryeo in 37 BCE. Songyang of Biryu surrendered the next year. Jumong expanded the kingdom by conquering Haengin and North Okjeo.",
    ],
  },
  oi: {
    name: "Oi", book: `${goguryeo}, King Dongmyeong`,
    lines: [
      "One of three companions who fled East Buyeo with Jumong. In King Dongmyeong's sixth year, Oi and Bu Bunno took Haengin, southeast of Mount Taebaek, and incorporated it into the kingdom.",
    ],
  },
  mari: {
    name: "Mari", book: `${goguryeo}, King Dongmyeong`,
    lines: [
      "One of three companions who fled East Buyeo with Jumong. He crossed the Eomsa River and followed him to Jolbon.",
    ],
  },
  hyeopbo: {
    name: "Hyeopbo", book: `${goguryeo}, King Dongmyeong and King Yuri, year 22`,
    lines: [
      "One of three companions who fled East Buyeo with Jumong.",
      "When King Yuri stayed out hunting, Hyeopbo spoke up and was removed from office. Resentful, he left for the south.",
    ],
  },
  songyang: {
    name: "Songyang", book: `${goguryeo}, King Dongmyeong, years 1–2`,
    lines: [
      "King of Biryu. When Jumong founded his kingdom, Songyang claimed to come from a long line of kings. He challenged Jumong in words and archery, but could not best him.",
      "He surrendered the following year. Jumong named the territory Damuldo and put Songyang in charge of it.",
    ],
  },
  daeso: {
    name: "Daeso", book: `${goguryeo}, King Dongmyeong and King Daemusin, year 5`,
    lines: [
      "The eldest son of Geumwa of East Buyeo. He envied Jumong's talents and plotted to kill him.",
      "As king, he threatened Goguryeo repeatedly. Goeyu killed him in battle in King Daemusin's fifth year.",
    ],
  },
  hyeokgeose: {
    name: "Hyeokgeose (Geoseogan)", book: `${silla}, Founder Hyeokgeose Geoseogan · ${marvels}`,
    lines: [
      "Sobeol, chief of Goheo, saw a horse kneeling and crying in the woods near Najeong at the foot of Mount Yangsan. When he approached, the horse vanished. A child emerged from the large egg it had left behind.",
      "The six villages raised the child, marveling at his birth. They made him king in 57 BCE, and the country was called Seonabeol.",
      "In his eighth year, people from Wa approached the frontier but turned back when they heard of his virtue.",
    ],
  },
  aryeong: {
    name: "Aryeong", book: `${silla}, Hyeokgeose, year 5 · ${marvels}`,
    lines: [
      "A dragon with a rooster's head appeared by Aryeong Well and gave birth to a girl from its left side. An old woman raised the child and named her after the well.",
      "The Samguk Yusa says the girl had a beak like a chicken's that fell off when she was washed in the Bukcheon. She grew up to become Hyeokgeose's queen. The people called them the two sages.",
    ],
  },
  hogong: {
    name: "Hogong", book: `${silla}, Hyeokgeose, year 38`,
    lines: [
      "Originally from Wa, he crossed the sea with a gourd tied at his waist, which gave him the name Hogong.",
      "In Hyeokgeose's thirty-eighth year he went to Mahan as an envoy. When its king reproached Silla for not paying tribute, Hogong insisted that both rulers owed each other courtesy.",
    ],
  },
  alpyeong: {
    name: "Alpyeong", book: founder,
    lines: [
      "Chief of Alcheon Yangsan Village. He is said to have first descended at Pyobam Peak. He became the ancestor of the Yi clan of Geumnyangbu.",
    ],
  },
  sobeol: {
    name: "Sobeoldori (Sobeol)", book: `${founder} · ${silla}`,
    lines: [
      "Chief of Dolsan Goheo Village. He is said to have first descended at Mount Hyeongsan. He became the ancestor of the Jeong clan of Saryangbu.",
      "He took in Hyeokgeose, who hatched from an egg near Najeong, and raised him.",
    ],
  },
  jibaekho: {
    name: "Jibaekho", book: founder,
    lines: [
      "Chief of Jasan Jinji Village. He is said to have first descended at Mount Hwasan. He became the ancestor of the Choe clan of Bonpibu.",
    ],
  },
  guryema: {
    name: "Guryema", book: founder,
    lines: [
      "Chief of Musan Daesu Village. He is said to have first descended at Mount Isan. He became the ancestor of the Son clan of Moryangbu.",
    ],
  },
  jita: {
    name: "Jita", book: founder,
    lines: [
      "Chief of Geumsan Gari Village. He is said to have first descended at Mount Myeonghwal. He became the ancestor of the Bae clan of Hangibu.",
    ],
  },
  hojin: {
    name: "Hojin", book: founder,
    lines: [
      "Chief of Mount Myeonghwal Goya Village. He is said to have first descended at Mount Geumgang. He became the ancestor of the Seol clan of Seupbibu.",
    ],
  },
  suro: {
    name: "Suro (King Suro)", book: garak,
    lines: [
      "On the ritual day in the third month of 42 CE, a voice called from Gujibong. The nine chiefs and a crowd of two or three hundred gathered. They danced and sang, asking the turtle to put out its head. A purple cord lowered a golden chest wrapped in red cloth from the sky.",
      "The six golden eggs in the chest became children. The first to emerge was named Suro. He took the throne on the fifteenth day of that month and named the kingdom Great Garak.",
      "Suro defeated Talhae, who came from across the sea, in a contest of shapeshifting. He welcomed Heo Hwang-ok, a princess of Ayuta, and made her queen.",
    ],
  },
  heohwangok: {
    name: "Heo Hwang-ok", book: `${garak} · Samguk Yusa, Pagodas and Images, the Pasa Stone Pagoda of Geumgwan`,
    lines: [
      "A princess of Ayuta. Acting on her parents' dream, she crossed the sea in 48 CE on a ship with red sails and banners.",
      "King Suro greeted her when she reached the waters off Mangsando, and she became his queen. She is said to have brought a stone pagoda to calm the waves.",
    ],
  },
  tahae: {
    name: "Talhae", book: `${garak} · ${silla}, Talhae Isageum`,
    lines: [
      "He is said to have hatched from an egg laid by the queen of Wanha. He sailed to Garak and demanded King Suro's throne.",
      "When Talhae became a falcon, Suro turned into an eagle. When Talhae became a sparrow, the king turned into a sparrowhawk. Talhae conceded and fled by boat.",
      "The Samguk Sagi says he later became Silla's fourth ruler, Talhae Isageum.",
    ],
  },
  daemusin: {
    name: "King Daemusin (Muhyul)", book: `${goguryeo}, King Daemusin`,
    lines: [
      "The third son of King Yuri and grandson of Jumong. Described as wise from birth, he grew up brave and resourceful. He took the throne in 18 CE.",
      "In the winter of his fourth year, he marched on Buyeo. At Biryu Riverside he found a cauldron said to cook without fire. At Imul Forest he found a gold seal and weapons. Goeyu of Bungmyeong and Maro of Jeokgok asked to join him.",
      "In the spring of his fifth year, he reached the South Buyeo Mire. King Daeso's horse sank in the mud, and Goeyu killed him. The Goguryeo army was then surrounded and ran out of food. When thick fog lasted seven days, they left straw figures in camp and slipped away.",
    ],
  },
  gwaeyu: {
    name: "Goeyu", book: `${goguryeo}, King Daemusin, years 4–5`,
    lines: [
      "A man from Bungmyeong, said to stand nine cheok tall, with a pale face and bright eyes. He bowed to the king and offered to bring back the head of Buyeo's ruler.",
      "At the South Buyeo Mire, he rushed at King Daeso after the king's horse bogged down and beheaded him. When Goeyu died, the king had him buried on the south side of Mount Bungmyeong.",
    ],
  },
  maro: {
    name: "Maro", book: `${goguryeo}, King Daemusin, year 4`,
    lines: [
      "A man from Jeokgok. He came carrying a long spear and offered to guide the army.",
    ],
  },
  ninegan: {
    name: "The Nine Chiefs", book: garak,
    lines: [
      "Before the kingdom, Adogan, Yeodogan, Pidogan, Odogan, Yusugan, Yucheongan, Sincheongan, Ocheongan, and Singwigan ruled the land. The chronicle counts a hundred households and seventy-five thousand people. They lived among hills and fields, drew water from wells, and tilled the land.",
      "They gathered to sing at Gujibong, where they welcomed Suro as king.",
    ],
  },
} satisfies Readonly<Record<string, Annal>>
