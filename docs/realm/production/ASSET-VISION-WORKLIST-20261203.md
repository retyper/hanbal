# 눈 검수 숙제 — 서기와 다른 칸이 다른 사람인 띠 (12-03 · tools/asset-vision.mjs 전수)

띠 334개 가운데 102개가 걸렸다. 걸린 칸별로 나누면 다음과 같다.

- 공격 칸(3~5): 65개 (그중 확신 0.7 이상 30개)
- 움찔 칸(6)만: 30개
- 걷기 칸(2)만: 12개

기준선은 `tools/asset-lint-baseline.json` 의 L6 이다. 고치면 `--shrink` 로 뺀다.

고치는 길: 서기는 그대로 두고, 걸린 동작 판만 서기를 IMAGE 2 로 붙여 다시 주문한다(STR 12-03 틀). 승인된 띠를 갈아 끼울 때는 형이 증거 줄 그림(`D:/에셋창고/tmp/asset-vision/<띠>.png`)과 새 판을 보고 정한다.

정렬: 공격 칸이 걸린 것을 먼저, 그 안에서는 확신이 높은 것부터.

| 차례 | 띠 | 걸린 칸 (2 걷기 · 3~5 공격 · 6 움찔) | 확신 | 첫 지적 |
|---|---|---|---|---|
| 1 | gen-daemusin | 3,4,5 | 0.92 | Full dark beard and an older, more serious face, while cell 1 is a young clean-shaven youth; the body also loo |
| 2 | gen-damul | 3,4,5 | 0.88 | Tall black crested hat with gold eagle is replaced by a low winged helmet/circlet; the beard is shorter and th |
| 3 | gen-jumong | 3,4,5 | 0.88 | older, more mature man with a mustache instead of the young beardless face; feathered headband instead of the  |
| 4 | gen-aw1-gomok | 3,4,5 | 0.85 | white hair under a cloth cap with a feather instead of the dark topknot with bone ornaments; looks older; plai |
| 5 | gen-aw1-base-w-36-baekje-maena | 3,4,5 | 0.8 | wears a long-sleeved green wrap jacket/robe over a covered torso instead of cell 1's bare-midriff halter top w |
| 6 | gen-aw1-dangung | 2,3,4,5 | 0.8 | hair worn loose and flowing instead of a long braid; no leopard-print capelet; wears a full red gold-trimmed r |
| 7 | gen-aw1-haedal | 3,4,5 | 0.8 | hair worn long and loose instead of the side braid; outfit is a covered, belted long-sleeve coat/tunic dress i |
| 8 | gen-aw1-maehwa | 3,4,5 | 0.8 | Taller, more mature proportions with a noticeably smaller head than cell 1's chibi build. Outfit is a covered  |
| 9 | gen-base-w-21-baekje-court-dancer | 3,4,5 | 0.8 | Top is a low-cut strapless bodice with sheer sleeves and a necklace instead of the covered pink wrap blouse; h |
| 10 | gen-beomi | 3,4,5 | 0.8 | Character is drawn noticeably smaller, with a younger, more childlike face and build than cell 1. |
| 11 | gen-olddaeso | 3,4,5 | 0.8 | holds a bow with a nocked arrow instead of the whip from cell 1 |
| 12 | gen-base-g-38-chopal-palmae | 3,4,5 | 0.75 | Face looks younger and boyish with no mustache or goatee; cell 1 is a mature bearded man |
| 13 | gen-aw1-base-g-09-farmer-conscript | 3,4,5 | 0.72 | Plain brown belted jacket replaces the ornate patterned armored coat from cell 1; the figure also looks slimme |
| 14 | gen-aw1-bdanbi | 3,4,5 | 0.72 | outfit changes to a gold laced vest over a covered shirt instead of the low-cut cream blouse with sash; wrappe |
| 15 | gen-aw1-gamsil | 3,4,5 | 0.72 | outfit changes to baggy tan harem trousers under layered sashes, with long sleeves, instead of the slit skirt  |
| 16 | gen-aw1-jinha | 4,5 | 0.72 | Noticeably taller, slimmer body with a smaller head relative to the body than cell 1's compact proportions; th |
| 17 | gen-aw1-jumong | 2,3,4,5 | 0.72 | Wears a red cloth headband over bare hair with a topknot instead of cell 1's feathered metal helmet. |
| 18 | gen-base-w-50-siljik-mulga | 3,4,5 | 0.72 | The robe has narrow cream undersleeves instead of the wide teal gold-trimmed sleeves, and the red bead necklac |
| 19 | gen-dangung | 3,4,5 | 0.72 | Face looks older and more serious. The hair is worn with a white headband and loose side strands instead of th |
| 20 | gen-maro | 3,6 | 0.72 | More realistic adult proportions with a much smaller head relative to the body, and a serious, older-looking f |
| 21 | gen-onjo | 2,3,4,5 | 0.72 | plain long-sleeved trimmed robe; missing the lamellar armor plates/pauldrons and the dark fur mantle from cell |
| 22 | gen-sogeumbi | 3,4,5 | 0.72 | Looks like a younger, smaller girl: childlike face, slimmer non-muscular build, and a head that is larger rela |
| 23 | gen-aw1-soseono | 3,4,5 | 0.7 | no fur mantle; wide-sleeved layered robe instead; small floral hair ornament instead of gold crown; long loose |
| 24 | gen-base-w-18-jinhan-salt-widow | 4,5 | 0.7 | top reads as a plain covered purple blouse with dark cuffs; the low-cut gold-trimmed wrap lapels and gold slee |
| 25 | gen-base-w-29-golpo-janmul | 4,5 | 0.7 | weapon head is a pronged fork/trident tip instead of the large oval paddle/spoon head |
| 26 | gen-base-w-43-uga-nuri | 3,4,5 | 0.7 | Looks younger and childlike, with a smaller body and a larger head relative to it. Wears a covered top instead |
| 27 | gen-bdanbi | 3,4,5 | 0.7 | wears a brown vest over the shirt, while cell 1 has a plain cream wrap shirt with a mustard sash and no vest |
| 28 | gen-eomni | 4,5 | 0.7 | weapon is a blunt staff/club with a flared knob end; the leaf-shaped stone spearhead from cell 1 is missing |
| 29 | gen-jinha | 3,4,5 | 0.7 | hair is a low braided style with a plain headband instead of the high beaded updo with hanging bead strands |
| 30 | gen-nuri | 4,5 | 0.7 | weapon is a plain staff with round knobs on both ends; the spear blade tip from cell 1 is missing |
| 31 | gen-aw1-mir | 3,4,5 | 0.68 | the headband and feather ornament from cell 1 are missing, leaving a bare-head ponytail; the figure also looks |
| 32 | gen-aw1-yucheongan | 3,4,5 | 0.68 | neckline is covered with a high wrapped collar instead of the low-cut bodice, and dark trousers show under a s |
| 33 | gen-dokmudeom | 4,5 | 0.68 | outfit and feather cape are olive green instead of the brown and dark-brown palette of cell 1 |
| 34 | gen-gom | 3,4,5 | 0.68 | noticeably smaller, stockier body and younger look; the torso is covered by a vest-like top instead of the cro |
| 35 | gen-haebi | 3,6 | 0.68 | raised weapon head looks like a rectangular sledgehammer block, not the single-bladed axe head from cell 1 |
| 36 | gen-sagong | 4,5,6 | 0.68 | weapon tip is a frayed, broom-like bristle end instead of cell 1's smooth wooden oar blade; brown shoulder sas |
| 37 | gen-aw1-dokmudeom | 4,5,6 | 0.62 | lower garment is a large red embroidered skirt/tabard panel instead of cell 1's brown front flaps over dark tr |
| 38 | gen-base-w-45-tamna-oreumbi | 3,4,5 | 0.62 | Taller, more adult body with a smaller head relative to the body; the face looks older and more serious than t |
| 39 | gen-alpyeong | 3,4,5,6 | 0.6 | robe is noticeably shorter, ending around the hips/upper thigh, with baggy dark trousers showing; cell 1 has a |
| 40 | gen-aw1-base-g-38-chopal-palmae | 3 | 0.6 | Taller, slimmer build with a smaller head than the stocky cell 1. The outfit reads as a plain fur parka withou |
| 41 | gen-aw1-base-w-18-jinhan-salt-widow | 4,5,6 | 0.6 | outfit is a long closed purple robe/coat covering the torso over trousers, not cell 1's cropped wrap top with  |
| 42 | gen-aw1-base-w-61-iseo-sinae | 3 | 0.6 | Drawn noticeably smaller overall, and the robe is shorter, ending above the knees with baggy dark trousers sho |
| 43 | gen-aw1-budeul | 3 | 0.6 | top is a longer wrap-style jacket closed down to the belt, covering the midriff; cell 1 has a cropped low-cut  |
| 44 | gen-aw1-hogong | 3 | 0.6 | Looks older: a long, pointed grey goatee replaces the short trimmed beard, and he wears a large white bead nec |
| 45 | gen-aw1-mulbeom | 3,6 | 0.6 | character drawn noticeably smaller overall than in cell 1 (shorter body and smaller head and figure) |
| 46 | gen-aw1-onjo | 3 | 0.6 | robe is open into a low V-neck showing a gold inner chest garment, while cell 1 has a closed, covered navy rob |
| 47 | gen-aw1-sdallae | 4,5,6 | 0.6 | adds a long flowing red cloak/cape trailing behind; cell 1 has only a short shoulder capelet |
| 48 | gen-base-g-29-yeonna-myeongsol | 4 | 0.6 | face looks younger with a short dark beard instead of cell 1's long grey beard |
| 49 | gen-base-g-36-gammun-gamdol | 2,3,4,5 | 0.6 | face is clean-shaven and looks younger; cell 1 has a chin beard/goatee and a more mature look |
| 50 | gen-base-g-65-sangdang-soemangchi | 2,4,5 | 0.6 | carries two hammers (one still on the back plus one in hand), while cell 1 has a single hammer |
| 51 | gen-base-w-12-court-dancer | 4,5 | 0.6 | outfit reads as a shorter knee-length red tunic over cream trousers instead of the long ankle-length robe with |
| 52 | gen-base-w-75-daegaya-soemoe | 4,5 | 0.6 | face reads older and more masculine, with a harsher shouting look and what appears to be a mustache; the headb |
| 53 | gen-base-w-83-gyeonji-beodeul | 3,4,5 | 0.6 | more mature, taller proportions with a smaller head relative to the body; side braid replaced by a tied-back b |
| 54 | gen-eureum | 3,4,5 | 0.6 | bare-hair topknot with a gold band instead of the dark wrapped cap with hairpin; heavier mustache gives an old |
| 55 | gen-gamsil | 3,4,5 | 0.6 | outfit changed to a light beige long-sleeved blouse under a dark vest, replacing cell 1's dark low-cut bodice  |
| 56 | gen-keundol | 2,3,4,5 | 0.6 | The blue bead necklace with orange pendant is missing. The armor reads as a quilted padded coat rather than th |
| 57 | gen-maryeo | 4,5 | 0.6 | face looks clean-shaven, younger and stern; cell 1 has a smiling face with a mustache and beard |
| 58 | gen-soseono | 3,4,5,2 | 0.6 | face looks more masculine and older, and the long side hair framing the face is gone, leaving short hair under |
| 59 | gen-tneoul | 4,5 | 0.6 | paddle blade has become a flat, splayed fan with frayed ends, reading as a broom rather than the smooth oval o |
| 60 | gen-yucheongan | 3,4,5 | 0.6 | neckline looks closed and covered rather than the low-cut wrap of cell 1; the figure also reads slimmer and yo |
| 61 | gen-aw1-base-w-12-court-dancer | 3,6 | 0.55 | outfit reads as a one-piece red dress with the midriff covered, where cell 1 has a cropped off-shoulder top wi |
| 62 | gen-aw1-base-w-25-bihwa-priestess | 3,4,5 | 0.55 | torso looks fully covered by the robe and belt; cell 1 has a cropped top with a bare midriff |
| 63 | gen-aw1-base-w-29-golpo-janmul | 3 | 0.55 | top looks like a short crop top with a bare midriff and navel showing, while cell 1 has a covered waist cinche |
| 64 | gen-base-g-26-gampyeong-gaetbeol | 3 | 0.55 | face reads older and more serious, with a stern, narrower bearded face instead of the round, broadly grinning  |
| 65 | gen-base-w-06-buyeo-huntress | 4,5 | 0.55 | The spear's leaf-shaped blade is replaced by a thick, ridged, club-like head, so the weapon reads as a differe |
| 66 | gen-aw1-base-w-48-mujin-mudeung | 6 | 0.85 | Wears a long ankle-length robe/skirt instead of the short tunic over baggy trousers with fur-cuffed boots, and |
| 67 | gen-aw1-nuri | 6 | 0.85 | wears a long floor-length robe/skirt instead of the short fur-trimmed tunic over trousers and fur boots |
| 68 | gen-aw1-halla | 6 | 0.8 | wears a floor-length robe covering the legs instead of the knee-length robe over dark trousers and boots |
| 69 | gen-base-g-42-dokro-garam | 2 | 0.8 | Looks younger and clean-shaven, with no mustache or goatee. Hair is smoother and neater rather than curly and  |
| 70 | gen-pidogan | 2 | 0.8 | Fur mantle/vest and tooth necklace are missing; he wears a plain leather strapped jacket/vest over the shirt i |
| 71 | gen-sobeol | 2 | 0.8 | Face has no long white beard and looks younger and clean-shaven, unlike the bearded old man in cell 1 |
| 72 | gen-yusugan | 2 | 0.75 | trousers are light tan/beige instead of the dark grey trousers in cell 1 |
| 73 | gen-dallae2 | 6 | 0.72 | Trousers are maroon/purple-red instead of the dark brown in cell 1, and the build looks bulkier with a looser  |
| 74 | gen-soebo | 2 | 0.72 | outfit changes to a long-sleeved light shirt under a brown vest, where cell 1 has bare tattooed arms and leath |
| 75 | gen-adogan | 2 | 0.7 | trousers are light cream/beige, matching the robe, instead of the dark brown trousers in cell 1 |
| 76 | gen-aw1-base-w-56-dongokjeo-sogeum | 6 | 0.7 | Outfit changes to a full-length long-sleeved gown with a covered waist and a full skirt with no slit. Cell 1 h |
| 77 | gen-aw1-base-w-71-yeonna-neoul | 6 | 0.7 | trousers are dark brown/grey instead of the purple trousers in cell 1, and the coat looks longer |
| 78 | gen-aw1-songbi | 6 | 0.7 | The outfit is shorter: the robe and skirt end around the knees and show bare legs above the boots, while cell  |
| 79 | gen-base-g-25-balla-keunmoe | 2 | 0.7 | Looks like a younger, slimmer man with a shorter trimmed beard. His robe is a cleaner, fitted long coat with a |
| 80 | gen-base-w-10-pirate-captain | 6 | 0.7 | The covered dark shirt under the leopard vest is replaced by a low-cut open neckline showing cleavage, and the |
| 81 | gen-base-w-17-mahan-pearl-diver | 6 | 0.7 | Body proportions differ: taller, longer-limbed figure with a smaller head relative to the body, giving an olde |
| 82 | gen-base-w-56-dongokjeo-sogeum | 2,6 | 0.7 | white black-spotted ermine fur stole is missing; a dark shawl/sleeve appears in its place |
| 83 | gen-gwaeyu | 2 | 0.7 | Slimmer, less stocky build with a short trimmed beard instead of the full long beard, which reads as a younger |
| 84 | gen-heo | 6 | 0.7 | outfit becomes a long, full gold-patterned robe with wide draped sleeves reaching the boots, instead of cell 1 |
| 85 | gen-aw1-mdallae | 6 | 0.62 | Outfit changes: a long blue-purple robe/dress covers the legs to the boots, and leather lamellar plates sit on |
| 86 | gen-ara | 6 | 0.6 | Torso armor is drawn as a tight, curvy fitted bodice instead of cell 1's boxy layered lamellar chest plates, w |
| 87 | gen-aryeong | 6 | 0.6 | Outfit reads as a one-piece, fuller olive dress with a lower-cut neckline. Cell 1 has a wrap top with a cream  |
| 88 | gen-aw1-base-w-02-goguryeo-lady | 6 | 0.6 | lower garment is a long, baggy dark red-brown skirt/trousers instead of the shorter red wrap over a brown laye |
| 89 | gen-aw1-base-w-06-buyeo-huntress | 6 | 0.6 | outfit changed: torso is covered by a long belted tunic with no bare midriff, and the legs wear dark trousers/ |
| 90 | gen-aw1-base-w-102-garak-dana | 6 | 0.6 | lower outfit changes from the armored tassets over baggy reddish trousers to a short ruffled red skirt over da |
| 91 | gen-aw1-base-w-21-baekje-court-dancer | 2 | 0.6 | skirt is a plain long maroon skirt with a slit, missing the tiered ruffled layers and tan/gold hem bands seen  |
| 92 | gen-aw1-base-w-24-apdok-queen | 6 | 0.6 | robe looks like a covered-shoulder, long ankle-length gown with no trousers showing, unlike cell 1's off-shoul |
| 93 | gen-aw1-base-w-43-uga-nuri | 6 | 0.6 | outfit changes: a loose light blouse with a vest replaces the padded brown jacket, and the skirt is longer and |
| 94 | gen-aw1-base-w-76-gampyeong-baetsagong | 6 | 0.6 | legs show bare skin at the knees above the boots, while the other cells show dark trousers/leggings under the  |
| 95 | gen-aw1-base-w-83-gyeonji-beodeul | 2 | 0.6 | outfit layered differently: a dark vest over a short-sleeved top instead of the off-shoulder white blouse with |
| 96 | gen-aw1-beomi | 6 | 0.6 | outfit reads as a one-piece tiger-stripe dress covering the midriff, vs cell 1's crop top with bare midriff ov |
| 97 | gen-aw1-dalli | 6 | 0.6 | outfit layering changes: a fur-trimmed mantle/collar over the shoulders and a bulkier belted jacket replace th |
| 98 | gen-aw1-goeun | 6 | 0.6 | looks more mature and more adult in proportion, with a smaller head relative to a taller, curvier body; the ou |
| 99 | gen-aw1-gureum | 6 | 0.6 | Skirt is now a long blue skirt reaching the boots, with no stockinged legs visible, versus the knee-length lay |
| 100 | gen-aw1-sogeumbi | 6 | 0.6 | outfit shifts to a redder, ornately patterned armored tunic with red trim, and the rope coil on the shoulder i |
| 101 | gen-base-w-25-bihwa-priestess | 2 | 0.6 | slimmer, taller build with a smaller head relative to the body, so she looks older than the chibi girl in cell |
| 102 | gen-base-w-41-hwanna-beodeul | 6 | 0.6 | bow and back quiver are both missing, and the robe reads more teal-green than cell 1's dark navy |
| 103 | gen-hneoul | 6 | 0.6 | Lower body changed: baggy brown quilted trousers replace cell 1's dark fitted trousers, and the quiver on the  |
| 104 | gen-jibaekho | 2 | 0.6 | Outfit is much darker: grey-dark tunic and dark sleeves instead of the brown leather vest over cream sleeves w |
| 105 | gen-sinneoul | 6 | 0.6 | the net bag carried on her back is gone and the hooked staff is missing entirely; hair, face, white tied top a |
| 106 | gen-songbi | 6 | 0.6 | whole character drawn noticeably larger than in cell 1 (bigger head and body, taller despite the crouched flin |
| 107 | gen-songyang | 6 | 0.6 | face looks older and more weathered, with a fuller, greyer beard and a heavier brow than the young dark-bearde |
| 108 | gen-aw1-ara | 6 | 0.55 | The outfit looks different. The torso is a fully covered armored bodice with no bare midriff, and both arms ha |