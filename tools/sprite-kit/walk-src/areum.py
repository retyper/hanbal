"""아름 걷기: 가까운 다리 = 밝음 · 앞, 먼 다리 = 어두움 · 뒤 를 여덟 칸 내내 지킨다. 새 그림 없음(같은 장수의 원화만)."""
import numpy as np, cv2
from PIL import Image
import sys
from pathlib import Path
D=str(Path(__file__).parent)+'/'; OUT=sys.argv[1]  # 쓰는 법: py -3 -X utf8 areum.py <나갈 walk.png>
old=np.asarray(Image.open(D+'areum-before.png').convert('RGBA')); new=np.asarray(Image.open(D+'areum-cell8.png').convert('RGBA'))
C=lambda s,i:s[(i-1)//4*224:(i-1)//4*224+224,(i-1)%4*360:(i-1)%4*360+360].copy()
def P(*p):
    m=np.zeros((224,360),np.uint8); cv2.fillPoly(m,[np.array(p,np.int32)],1); return m>0
def cut(a,m): b=a.copy(); b[~m]=0; return b
def dark(a,k=1.): 
    b=a.astype(float); b[...,:3]*=1-(1-np.array([.70,.66,.68]))*k; return b.round().astype(np.uint8)
def over(*L):
    r=np.zeros((224,360,4))
    for t in L:
        t=t.astype(float); a=t[...,3:]/255; b=r[...,3:]/255; o=a+b*(1-a)
        r=np.dstack([(t[...,:3]*a+r[...,:3]*b*(1-a))/np.maximum(o,1e-6),o*255])
    return r.round().astype(np.uint8)
def shift(a,dx,dy=0): return np.roll(np.roll(a,dx,1),dy,0)
y7=np.mgrid[0:224,0:360][0]
def tidy(a):
    n,l,st,_=cv2.connectedComponentsWithStats((a[...,3]>6).astype(np.uint8),connectivity=4); b=a.copy(); b[(l!=1+np.argmax(st[1:,4]))&(a[...,3]>6)]=0; return b
def lean(a,top,bot,d):
    b=np.zeros_like(a)
    for y in range(224): b[y]=np.roll(a[y],int(round(d*np.clip((y-top)/(bot-top),0,1))),0)
    return b
# 1 디딤: 뒤에 남은 다리가 먼 다리
c1=C(old,1); t1=P((113,152),(129,153),(131,158),(112,182),(101,196),(110,207),(80,207),(80,190),(98,168),(108,166)); n1=over(cut(c1,~t1),cut(dark(c1),t1))
# 2 실음: 딛는 다리가 가까운 다리. 1번의 발과 간격이 고르게 조금 앞으로 기울인다
c2=C(old,2); st2=P((119,152),(139,152),(141,170),(141,178),(140,196),(152,199),(152,208),(122,208),(125,178),(128,171),(122,160)); b2=P((122,160),(129,171),(126,178),(112,184),(109,197),(97,197),(97,174),(112,163)); s2=P((139,154),(147,154),(147,171),(140,171))
body2=cut(c2,~(st2|b2|s2)); B2=b2&P((95,150),(119,150),(119,163),(123,170),(121,180),(121,200),(95,200)); U2=B2&P((113,150),(125,150),(125,177),(113,177)); n2=over(shift(cut(dark(c2),U2),6),shift(cut(dark(c2),U2),3),cut(dark(c2),B2),cut(dark(c2,.4),s2),lean(cut(c2,st2),152,206,7),body2)
# 3 지나감: 7번 원화가 바로 이 자세다 (가까운 다리로 서고 먼 다리가 뒤로 지난다)
c7=C(old,7); sw7=P((133,150),(139,147),(144,150),(152,150),(155,156),(150,165),(138,172),(136,188),(128,188),(128,176),(132,170),(132,163),(138,158),(133,156)); sk7=sw7|P((133,151),(134,149),(139,145),(145,145),(145,151)); sk7&=sw7|((c7[...,:3]@np.array([.2126,.7152,.0722]))>95); n3=over(cut(c7,~sk7),cut(dark(c7),sk7))
# 4 넘김
n4=C(new,4)
# 5 디딤: 앞으로 나온 다리가 먼 다리
c5=C(old,5); f5=P((130,154),(136,158),(150,156),(158,170),(166,190),(182,187),(182,208),(154,208),(152,192),(144,172),(144,168),(130,160)); n5=over(cut(c5,~f5),cut(dark(c5),f5))
# 6 실음: 먼 다리로 서고 가까운 다리가 그 앞에서 뒤로 들린다. 허벅지와 무릎은 같은 장수의 다른 원화에서
c6=C(old,6); st6=P((117,152),(134,152),(136,159),(139,160),(139,178),(137,196),(145,199),(145,208),(120,208),(122,177),(125,171),(119,160)); b6=P((121,158),(128,172),(122,176),(110,180),(106,193),(95,193),(95,167),(110,163)); s6=P((135,158),(144,158),(142,171),(138,171))
body6=cut(c6,~(st6|b6|s6))
src=np.asarray(Image.open(D+'areum-thigh.png').convert('RGBA')); m=np.zeros(src.shape[:2],np.uint8)
cv2.fillPoly(m,[np.array([(852,338),(912,338),(914,372),(913,398),(903,411),(880,417),(846,423),(838,405),(835,383),(850,378),(862,376),(858,360)],np.int32)],1)
t=src.copy(); t[m==0]=0; t=t.astype(np.float32); t[...,:3]*=t[...,3:]/255; s=.2518
w=cv2.warpAffine(t,np.float32([[s,0,126.5-885*s],[0,s,150-339*s]]),(360,224),flags=cv2.INTER_AREA)
# INTER_AREA 는 warpAffine 에서 선형이라 먼저 줄인다
k=4; big=cv2.warpAffine(t,np.float32([[s*k,0,(126.5-885*s)*k],[0,s*k,(150-339*s)*k]]),(360*k,224*k),flags=cv2.INTER_LINEAR); w=cv2.resize(big,(360,224),interpolation=cv2.INTER_AREA)
th=np.dstack([w[...,:3]/np.maximum(w[...,3:]/255,1e-6),w[...,3:]]).clip(0,255).round().astype(np.uint8)
# 살빛을 지금 걷기의 가까운 허벅지에 맞춘다
ref=c2[P((124,156),(136,156),(137,170),(130,170))]; ref=ref[ref[:,3]>250][:,:3].astype(float); q=th[...,3]>250; px=th[q][:,:3].astype(float); lum=px@[.2126,.7152,.0722]; sk=lum>95
gain=ref[ref@[.2126,.7152,.0722]>95].mean(0)/px[sk].mean(0); f=th[...,:3].astype(float); L=(f@np.array([.2126,.7152,.0722]))[...,None]; mix=np.clip((L-50)/45,0,1); th[...,:3]=(f*(1+(gain-1)*mix)).clip(0,255).round()
n6=over(lean(cut(dark(c6),st6),152,206,7),cut(c6,b6&P((90,150),(116,150),(118,164),(118,178),(90,200))),th,body6)
# 7 지나감: 먼 다리로 서고 가까운 다리가 그 앞을 지난다
st7=P((117,152),(131,152),(131,160),(129,170),(129,196),(138,199),(138,208),(112,208),(112,174),(118,172),(116,160)); c4=C(old,4); L4=P((133,154),(140,150),(152,145),(164,158),(160,168),(146,184),(152,194),(128,194),(126,178),(142,166),(145,161))
leg=cut(c4,L4); hole=cut(leg,P((133,150),(150,140),(156,152),(150,160),(133,160))); n7=over(shift(cut(dark(c7),st7&(y7<158)),0,-2),cut(dark(c7),st7),shift(hole,-4,-3),shift(leg,-6,1),cut(c7,~(st7|sw7)&(y7<151)))
# 8 넘김: 뒤에서 미는 다리가 먼 다리
c8=C(new,8); t8=P((111,150),(131,152),(131,157),(112,182),(101,196),(110,207),(78,207),(78,190),(98,168),(106,166)); n8=over(cut(c8,~t8),cut(dark(c8),t8))
out=np.zeros_like(old)
for i,n in enumerate(map(tidy,(n1,n2,n3,n4,n5,n6,n7,n8))): out[i//4*224:i//4*224+224,i%4*360:i%4*360+360]=n
Image.fromarray(out).save(OUT)
