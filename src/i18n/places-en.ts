/**
 * 고을과 지금 지명의 영어 이름 — 로마자 규칙으로는 뜻이 안 서는 것만 (12-27).
 *
 * 규칙대로 옮기면 「공주」(충남)가 Princess, 「부여 남쪽 수렁」이 Buyeo Namjjok Sureong, 「랴오닝 환런」이 Ryaoning Hwalleon 이 되었다.
 * 강과 산은 글(이야기 · 나라 소개)과 같은 말로: Han River · Nakdong River · Amnok River · Songhua River · Mount Baekdu · Mount Toham.
 * 여기 없는 이름은 roman.ts 의 규칙이 옮긴다 (창원 북면 → Changwon Bungmyeon). 통째로 같을 때만 쓰니 다른 말 속의 「공주」는 그대로다.
 */
export const PLACE_EN: Readonly<Record<string, string>> = {
  // ── 고을 이름 (data/regions/*.ts · placenames.ts)
  '한강 나루 마을': 'Han River Ferry', '아산만 포구': 'Asan Bay Harbor', '원산성': 'Wonsan Fortress', '금현성': 'Geumhyeon Fortress',
  '개마 들머리': 'Gaema Foothills', '어랑 포구': 'Orang Harbor', '태백 기슭 마을': 'Mount Taebaek Village',
  '알영 우물 들': 'Aryeong Well', '토함산 소도': 'Mount Toham Sodo', '형산강 들': 'Hyeongsan River Field', '동해 바닷가': 'East Sea Coast', '앞바다 왜인 섬': 'Wa Isle',
  '강어귀 갈대밭': 'Estuary Reeds', '신어산 소도': 'Mount Sineo Sodo', '황산강 나루 들': 'Hwangsan River Ferry', '탈해의 섬': 'Talhae\'s Isle',
  '졸본 옛 도읍': 'Old Jolbon Capital', '비류수 가': 'Biryu Riverside', '이물림': 'Imul Forest', '적곡 골': 'Jeokgok Valley',
  '부여 남쪽 수렁': 'South Buyeo Mire', '부여 서쪽 목장': 'West Buyeo Pastures', '송화강 마을': 'Songhua River Village',
  '함안 여항산': 'Mount Yeohang', '남강 어귀': 'Nam River Mouth', '남강 산성': 'Nam River Fortress',
  '경주 토함산': 'Mount Toham', '대구 팔공산': 'Mount Palgong', '청도 가지산': 'Mount Gaji', '합천 가야산': 'Mount Gaya',
  '서울 한강': 'Han River, Seoul', '서울 송파·하남': 'Songpa & Hanam, Seoul', '수원·오산': 'Suwon & Osan', '공주': 'Gongju',
  // 넓은 지도 — 북녘과 만주의 도시는 지금 영어 지도에 적힌 대로
  '환인': 'Huanren', '지린': 'Jilin', '용정': 'Longjing', '목단강': 'Mudanjiang', '심양': 'Shenyang', '나선': 'Rason',
  '평양': 'Pyongyang', '개성': 'Kaesong', '함흥': 'Hamhung', '청진': 'Chongjin', '북청': 'Pukchong', '재령': 'Chaeryong', '강계': 'Kanggye', '어랑': 'Orang',
  '개마고원': 'Gaema Highlands', '백두산': 'Mount Baekdu', '의무려산': 'Mount Yiwulu', '천산 골': 'Qianshan Valley', '휘발하 골짜기': 'Huifa River Valley',
  '태자하 마을': 'Taizi River Village', '돌무덤 언덕': 'Cairn Hill', '요하 갈대밭': 'Liao River Reeds', '요하 윗들': 'Upper Liao Plain', '송요 들': 'Songliao Plain',
  '대릉하 들': 'Daling River Plain', '노합하 들': 'Laoha River Plain', '요서 바닷가': 'Liaoxi Coast', '모래 초원': 'Sandy Steppe', '단결 마을': 'Tuanjie Village', '흥개호 들': 'Lake Khanka Plain',
  // 이름표 밑 작은 옛 이름
  '붉은산 철광': 'Red Mountain Iron Mine', '갈매봉 기슭': 'Galmaebong Foothills', '한라 기슭': 'Halla Foothills', '팔공 산마을': 'Palgong Hill Village', '적유령 쇠골': 'Jeogyu Pass Ironworks',
  '예성강 나루': 'Yeseong River Ferry', '대동강': 'Daedong River', '청천강': 'Cheongcheon River', '해란강': 'Haeran River', '압록 어귀': 'Amnok River Mouth', '혼하': 'Hunhe River', '두만강 어귀': 'Duman River Mouth',
  // ── 지금의 어디쯤 (prose.NODE_NOW) — 이야기 장의 이름표 밑 글과 고을 판
  '랴오닝 환런 오녀산성': 'Onyeo Mountain Fortress, Huanren', '환런 혼강 들': 'Hun River plain, Huanren', '퉁화 남쪽 혼강 나루': 'Hun River ford, Tonghua', '환런 동쪽 골짜기': 'Valley east of Huanren',
  '지린 지안(집안)': 'Ji\'an, Jilin', '퉁화 혼강 윗줄기': 'Upper Hun River, Tonghua', '지린 류허': 'Liuhe, Jilin', '지린 후이난': 'Huinan, Jilin', '자강도 강계': 'Kanggye, Chagang',
  '백두산 서남 기슭': 'Mount Baekdu, southwest foot', '백두산 서쪽 기슭': 'Mount Baekdu, west foot', '함경북도 회령': 'Hoeryong, North Hamgyong', '함경북도 어랑': 'Orang, North Hamgyong',
  '랴오닝 환런': 'Huanren, Liaoning', '혼강 윗줄기': 'Upper Hun River', '지린 후이난 쪽 숲': 'Forest near Huinan, Jilin', '지린 화뎬 쪽': 'Near Huadian, Jilin', '지린 류허 쪽': 'Near Liuhe, Jilin',
  '지린 남쪽 송화강 들': 'Songhua plain, Jilin', '지린 동단산': 'Dongtuanshan, Jilin', '지린 서쪽 들': 'Plain west of Jilin', '지린 동쪽 송화강 가': 'Songhua riverside, Jilin',
  '경주 탑동 나정': 'Najeong Well, Gyeongju', '경주 알천 가': 'Alcheon Stream, Gyeongju', '경주 남산 서남': 'Namsan, Gyeongju', '경주 토함산 아래': 'Foot of Mount Toham',
  '경주 서쪽 골': 'Valley west of Gyeongju', '경주 북쪽 들': 'Fields north of Gyeongju', '경주 명활산 동쪽': 'Mount Myeonghwal, Gyeongju', '경주 오릉 알영정': 'Aryeong Well, Gyeongju',
  '포항 형산강 하구': 'Hyeongsan River mouth, Pohang', '경주 동해 바닷가': 'East Sea coast, Gyeongju',
  '김해 구산동 구지봉': 'Gujibong Hill, Gimhae', '김해 생림 쪽': 'Near Saengnim, Gimhae', '김해 상동 쪽': 'Near Sangdong, Gimhae', '창원 진해 쪽': 'Near Jinhae, Changwon', '부산 북구 낙동강 동쪽': 'Nakdong east bank, Busan',
  '김해 한림·진영 북쪽': 'North of Hallim, Gimhae', '창원 북면 쪽': 'Near Bungmyeon, Changwon', '양산 원동 낙동강 굽이': 'Nakdong River bend, Yangsan', '부산 강서 강어귀': 'River mouth, Busan',
  '김해 상동 쪽 언덕': 'Hills near Sangdong, Gimhae', '부산 강서 낙동강 어귀': 'Nakdong River mouth, Busan', '김해 신어산': 'Mount Sineo, Gimhae', '창원 진해 용원 망산도': 'Mangsando, Changwon',
  '양산 물금 황산강 나루': 'Hwangsan River ferry, Yangsan', '거제도 북쪽': 'North Geoje Island',
  '서울 송파 풍납토성': 'Pungnaptoseong, Seoul', '서울 광진 아차산': 'Mount Acha, Seoul', '성남 남한산': 'Mount Namhan, Seongnam', '인천 문학산': 'Mount Munhak, Incheon',
}
