# 초상(bust-hd) 바탕 지우기 — 서막 대화에서 사람만 세운다 (12-07). 사용: py -3 tools/bust-cutout.py <bust-hd jpg> <out webp> · 결과는 public/realm/bust-cut/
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
m=cv2.GaussianBlur(m,(0,0),1.4)
rgba=cv2.cvtColor(img,cv2.COLOR_BGR2BGRA); rgba[:,:,3]=m
ok,buf=cv2.imencode('.webp',rgba,[cv2.IMWRITE_WEBP_QUALITY,88]); buf.tofile(out); print(out,ok)
