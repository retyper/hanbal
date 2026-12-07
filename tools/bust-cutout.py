# 초상(bust-hd) 바탕 지우기 — 서막 대화에서 사람만 세운다 (12-07). 사용: py -3 tools/bust-cutout.py <bust-hd jpg> <out webp> [--clean] · 결과는 public/realm/bust-cut/
# GrabCut: 가장자리 띠 = 확실한 바탕 · 가운데 아래 = 확실한 사람 · 나머지는 모델이 가른다
import sys, cv2, numpy as np
src,out=sys.argv[1],sys.argv[2]
img=cv2.imdecode(np.fromfile(src,np.uint8),cv2.IMREAD_COLOR); H,W=img.shape[:2]
mask=np.full((H,W),cv2.GC_PR_FGD,np.uint8)
b=int(W*0.03)
mask[:b,:]=cv2.GC_BGD; mask[:,:b]=cv2.GC_BGD; mask[:,W-b:]=cv2.GC_BGD
# 위 모서리 두 곳은 거의 늘 바탕
mask[:int(H*.18),:int(W*.14)]=cv2.GC_BGD; mask[:int(H*.18),int(W*.86):]=cv2.GC_BGD
# 모서리 바탕 색과 아주 가까운 화소는 '아마 바탕'
c=np.concatenate([img[:int(H*.12),:int(W*.1)].reshape(-1,3),img[:int(H*.12),int(W*.9):].reshape(-1,3)]).astype(np.float32).mean(0)
d=np.linalg.norm(img.astype(np.float32)-c,axis=2)
mask[(d<16)&(mask==cv2.GC_PR_FGD)]=cv2.GC_PR_BGD
# 얼굴·가슴 가운데는 사람
mask[int(H*.30):int(H*.95),int(W*.38):int(W*.62)]=cv2.GC_FGD
bgd=np.zeros((1,65),np.float64); fgd=np.zeros((1,65),np.float64)
cv2.grabCut(img,mask,None,bgd,fgd,6,cv2.GC_INIT_WITH_MASK)
m=np.where((mask==cv2.GC_FGD)|(mask==cv2.GC_PR_FGD),255,0).astype(np.uint8)
# 가장 큰 덩어리만
n,lab,st,_=cv2.connectedComponentsWithStats(m)
if n>1:
    k=1+int(np.argmax(st[1:,cv2.CC_STAT_AREA])); m=np.where(lab==k,255,0).astype(np.uint8)
# --clean (12-08 시험 · 기본 꺼짐): 바깥과 이어진 평평한 바탕색 지우기 + 가장자리 번짐 걷기. 짙은 남색 옷·머리카락까지 먹는 판이 있어 전체에는 안 씀(cutcmp3)
CLEAN='--clean' in sys.argv
if not CLEAN: m=cv2.GaussianBlur(m,(0,0),1.4)
else:
    # 12-08 화면 눈 검수 「머리 뒤 어두운 네모가 덩어리째 · 머리 둘레 검은 후광」:
    # ① 바탕색에 가까운 화소가 바깥(이미 지운 곳·그림 끝)과 이어져 있으면 지운다 (사람 몸 안의 어두운 곳은 바깥과 안 이어져 남는다)
    # 바탕은 무늬 없이 평평하다(민무늬 판) · 머리카락·짙은 옷은 결이 있다 → 가까운 색이면서 둘레 7px 의 밝기 흔들림이 작은 곳만
    g=cv2.cvtColor(img,cv2.COLOR_BGR2GRAY).astype(np.float32)
    mu=cv2.blur(g,(7,7)); sd=np.sqrt(np.maximum(cv2.blur(g*g,(7,7))-mu*mu,0))
    near=(d<(18))&(sd<4.5)
    cand=((near)|(m==0)).astype(np.uint8)
    n2,lab2=cv2.connectedComponents(cand,connectivity=4)
    # 씨앗은 위 끝·양옆 위쪽 55%·위쪽 60% 의 이미 지운 곳만 (아래 끝·아래 양옆은 옷이 닿아 있다 · 12-08 짙은 남색 옷이 통째 먹혔다)
    hs=int(H*.55); top=np.zeros((H,W),bool); top[:int(H*.6),:]=True
    edge=set(np.unique(np.concatenate([lab2[0,:],lab2[:hs,0],lab2[:hs,-1]]))) | set(np.unique(lab2[(m==0)&top]))
    edge.discard(0)
    bg=np.isin(lab2,list(edge))&(cand==1)
    m[bg]=0
    # 다시 가장 큰 덩어리만 (떨어져 나간 조각)
    n,lab,st,_=cv2.connectedComponentsWithStats(m)
    if n>1:
        k=1+int(np.argmax(st[1:,cv2.CC_STAT_AREA])); m=np.where(lab==k,255,0).astype(np.uint8)
    # ② 가장자리 한 겹을 깎고 부드럽게 · 반투명 가장자리의 바탕 번짐을 걷어 낸다(바탕색을 빼고 알파로 나눔)
    m=cv2.erode(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(3,3)),iterations=1)
    m=cv2.GaussianBlur(m,(0,0),1.4)
    a=(m.astype(np.float32)/255)[...,None]
    soft=(a>0.02)&(a<0.98)
    clean=np.clip((img.astype(np.float32)-(1-a)*c)/np.maximum(a,0.35),0,255)
    img=np.where(soft,clean,img.astype(np.float32)).astype(np.uint8)
rgba=cv2.cvtColor(img,cv2.COLOR_BGR2BGRA); rgba[:,:,3]=m
ok,buf=cv2.imencode('.webp',rgba,[cv2.IMWRITE_WEBP_QUALITY,88]); buf.tofile(out); print(out,ok)
