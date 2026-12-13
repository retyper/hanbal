"""walk-mirror.py 의 사본 격(설치된 저장소 것은 그대로 둠). 다른 점과 까닭:
 1) 원화가 한 장이 아니라 칸마다 다른 장수(활미 · 구름 · 비라 · 오이 …)도 되게, 원화를 설치 칸과 똑같은 자리의 4배 칸으로 먼저 맞춘다(hi.py).
 2) 이미 옳게 그려진 5 · 6 · 7번 다리(가까운 다리가 앞을 지나감)는 그 그림을 그대로 쓰고, 윗몸만 앞 반 바퀴 것을 쓸 수 있다.
 3) 다리의 기울임은 옷자락 높이에서 시작한다 → 옷과 다리 사이가 벌어지지 않는다.
 4) 손대지 않은 화소는 설치본 화소를 그대로 옮긴다(다시 줄이지 않음).
좌표는 모두 360x224 칸 · 뿌리 (132,207). """
import math, json
import numpy as np, cv2
from PIL import Image
from hi import K, L, small, sheet, cells
LUMA=np.array([.2126,.7152,.0722])
class Hero:
    def __init__(s,who):
        z=np.load(L+f'hi/{who}.npz'); s.who=who; s.hi=list(z['hi']); s.cell=list(z['cell']); s.used=[]
    def mask(s,polys):
        m=np.zeros((224*K,360*K),np.uint8)
        for p in polys: cv2.fillPoly(m,[np.round((np.array(p,float))*K*16).astype(np.int32)],1,shift=4)
        return m>0
def prem(a):
    q=a.astype(np.float32)/255; q[...,:3]*=q[...,3:]; return q
def cut(a,m):
    o=a.copy(); o[~m]=0; return o
def gain(a,g,keep=(26,44)):
    """다리 하나를 통째로 낮추거나 높인다. 외곽선(가장 어두운 선)은 그대로."""
    g=np.array(g,float)*np.ones(3); px=a[...,:3].astype(float); lum=px@LUMA
    w=np.clip((lum-keep[0])/(keep[1]-keep[0]),0,1)[...,None]
    o=a.copy(); o[...,:3]=(px*(1-w)+px*g*w).round().clip(0,255).astype(np.uint8); return o
def mean(a):
    m=(a[...,3]>200)&(a[...,:3].astype(float)@LUMA>44); return a[m][:,:3].astype(float).mean(0)
def move(a,hem=None,shear=0.,dx=0.,dy=0.,rot=0.,piv=None,scale=1.):
    if not(shear or dx or dy or rot or scale!=1): return a
    q=prem(a)
    if shear:
        H,W=q.shape[:2]; yy,xx=np.mgrid[0:H,0:W].astype(np.float32); off=np.maximum(0,yy-hem*K)*shear
        q=cv2.remap(q,xx-off,yy,cv2.INTER_CUBIC).clip(0,1)
    if rot or dx or dy or scale!=1:
        p=np.array(piv or (0,0),float)*K; t=math.radians(rot); A=scale*np.array([[math.cos(t),math.sin(t)],[-math.sin(t),math.cos(t)]])
        b=p+np.array([dx,dy])*K-A@p; q=cv2.warpAffine(q,np.hstack([A,b[:,None]]).astype(np.float32),(q.shape[1],q.shape[0]),flags=cv2.INTER_CUBIC).clip(0,1)
    al=q[...,3:]; return (np.dstack([np.where(al>.02,q[...,:3]/np.maximum(al,.02),0).clip(0,1),al])*255).round().astype(np.uint8)
def up(a,n,below=999):
    """옷자락 밑으로 들어갈 윗부분을 이어 준다(윗몸이 덮는 자리에서만 보이지 않게 쓰인다)."""
    o=a.copy(); al=a[...,3]>128; has=al.any(0); top=al.argmax(0)
    for x in np.where(has)[0]:
        y=top[x]; y2=min(a.shape[0]-1,y+4)
        if y>below*K: continue
        if a[y2,x,3]<128: continue
        o[max(0,y-n*K):y2,x]=a[y2,x]
    return o
def stack(layers):
    d=np.zeros((224*K,360*K,4),np.float32)
    for a in layers:
        q=prem(a); d=q+d*(1-q[...,3:])
    al=d[...,3:]; return (np.dstack([np.where(al>0,d[...,:3]/np.maximum(al,1e-4),0).clip(0,1),al])*255).round().astype(np.uint8)
def finish(full,src=None,ref=None,dy=0):
    """src: 윗몸을 가져온 칸(4배) · ref: 그 칸의 설치본. 4배에서 똑같은 자리는 설치본 화소를 그대로 쓴다. dy 는 칸 화소 단위의 윗몸 내림."""
    lo=small(full)
    if ref is None: return lo
    s=np.roll(src,dy*K,0); r=np.roll(ref,dy,0)
    diff=(np.abs(prem(full)-prem(s)).max(-1)>.004).astype(np.uint8); diff=cv2.dilate(diff,np.ones((2*K*2+1,)*2,np.uint8))
    same=diff.reshape(224,K,360,K).max((1,3))==0
    lo[same]=r[same]; return lo
def save(who,cs,out):
    W=sheet(who).shape[1]//4; s=sheet(who); H=s.shape[0]//2; o=np.zeros_like(s)
    for i,c in enumerate(cs):
        if W==280: t=np.zeros((192,280,4),np.uint8); t[:188]=c[33:221,12:292]; assert c[...,3].sum()==t[...,3].sum(),('칸 밖',i+1); c=t
        o[i//4*H:i//4*H+H,i%4*W:i%4*W+W]=c
    Image.fromarray(o).save(out)
def lum85(a,poly=None):
    m=(a[...,3]>200); 
    if poly is not None: m&=poly
    v=a[m][:,:3].astype(float)@LUMA; v=v[v>30]; return float(np.percentile(v,80))
def parts(h,cell,legs):
    """legs: {이름: 다각형}. 다각형 사이에 남은 부스러기는 가장 가까운 다리로, 윗몸은 가장 큰 덩이 하나만."""
    c=h.hi[cell-1]; ink=c[...,3]>0; taken=np.zeros(ink.shape,bool); M={}
    for k,p in legs.items():
        m=h.mask([p] if not isinstance(p[0][0],(list,tuple)) else p)&ink&~taken; taken|=m; M[k]=m
    rest=ink&~taken; n,lab,st,_=cv2.connectedComponentsWithStats(rest.astype(np.uint8),connectivity=4); body=1+int(np.argmax(st[1:,4]))
    if M:
        far=np.stack([cv2.distanceTransform((~m).astype(np.uint8),cv2.DIST_L2,3) for m in M.values()]); own=far.argmin(0); near=far.min(0)
        for i,k in enumerate(list(M)): M[k]|=(lab>0)&(lab!=body)&(own==i)
    out={k:cut(c,m) for k,m in M.items()}; out['body']=cut(c,lab==body); return out
HUE=[1.05,.93,.935]   # 먼 다리로 낮출 때의 색 기울기(장수마다 원화의 먼 다리에 맞춘다)
UPHUE=[1.,1.,1.]   # 가까운 다리로 높일 때
def tone(a,target,boot=None,hue=HUE):
    """다리를 target=(다리 밝기, 장화 밝기) 로. boot=장화가 시작되는 다각형(칸 좌표)."""
    o=a
    b=np.zeros(a.shape[:2],np.uint8)
    if boot is not None: cv2.fillPoly(b,[np.round(np.array(boot,float)*K).astype(np.int32)],1)
    b=b>0
    for m,t in ((~b,target[0]),(b,target[1])):
        if t is None or not (m&(a[...,3]>200)).any(): continue
        g=t/lum85(a,m); k=float(np.clip((.85-g)/.2,0,1)); q=gain(cut(a,m),g*(1+(np.array(hue)-1)*k) if g<1 else g*(1+(np.array(UPHUE)-1)*min(1,(g-1)/.3))); o=np.where(m[...,None],q,o)
    return o
def lean(a,hem,ankle,d):
    """딛는 발을 d 만큼 앞뒤로: 옷자락(hem)에서 0, 발목(ankle)에서 d, 발은 모양 그대로."""
    if not d: return a
    q=prem(a); H,W=q.shape[:2]; yy,xx=np.mgrid[0:H,0:W].astype(np.float32); t=((yy/K-hem)/(ankle-hem)).clip(0,1)
    q=cv2.remap(q,xx-t*d*K,yy,cv2.INTER_CUBIC).clip(0,1); al=q[...,3:]
    return (np.dstack([np.where(al>.02,q[...,:3]/np.maximum(al,.02),0).clip(0,1),al])*255).round().astype(np.uint8)
def tidy(a,least=40):
    n,l,st,_=cv2.connectedComponentsWithStats((a[...,3]>0).astype(np.uint8),connectivity=8); b=a.copy()
    for i in range(1,n):
        if st[i,4]<least or (st[i,1]>=198 and a[...,3][l==i].max()<235): b[l==i]=0
    return b
def board(who,cs,out,S=3,box=(62,64,192,212)):
    """위 = 옛 것, 아래 = 새 것 (한 줄에 여덟 칸)."""
    x0,y0,x1,y1=box; W,H=(x1-x0),(y1-y0); o=Image.new('RGBA',(W*4,H*4),(74,70,64,255))
    for r,src in enumerate((cells(sheet(who)),cs)):
        for i,c in enumerate(src): t=Image.fromarray(c[y0:y1,x0:x1]); o.alpha_composite(t,(i%4*W,(r*2+i//4)*H))
    o=o.resize((o.width*S,o.height*S),0).convert('RGB'); o.save(out)
def legboard(cs,out,S=5,box=(72,140,184,210)):
    x0,y0,x1,y1=box; W,H=x1-x0,y1-y0; o=Image.new('RGBA',(W*4,H*2),(74,70,64,255))
    for i,c in enumerate(cs): o.alpha_composite(Image.fromarray(c[y0:y1,x0:x1]),(i%4*W,i//4*H))
    o.resize((W*4*S,H*2*S),0).convert('RGB').save(out)
def done(h,cs,feet=None):
    import os; d=L+h.who+'/'; os.makedirs(d,exist_ok=True); cs=[tidy(c) for c in cs]; save(h.who,cs,d+'walk.png'); board(h.who,cs,d+'compare.png'); legboard(cs,d+'legs.png'); return cs
def B1(a,b,c,d): return [(a,c),(b,c),(b,d),(a,d)]
def report(h,s,B):
    for k,v in s.items():
        for n,a in v.items():
            if n=='body': continue
            b=B.get((k,n)); m=h.mask([b]) if b else np.zeros(a.shape[:2],bool)
            try: print(k,n,'다리',round(lum85(a,~m)),'장화',round(lum85(a,m)) if m.any() else '-', 'RGB',mean(cut(a,~m)).round(),end=' | ')
            except Exception as e: print(k,n,'?',e)
    print()
def fill(a,polys):
    """다리가 비켜난 자리에 뒤 망토·안감을 잇는다: 다각형 안의 빈 화소만 둘레 색으로 메운다. 그린 화소는 건드리지 않는다."""
    m=np.zeros(a.shape[:2],np.uint8)
    for p in polys: cv2.fillPoly(m,[np.round(np.array(p,float)*K).astype(np.int32)],1)
    solid=a[...,3]>200; hole=(m>0)&~solid; ys,xs=np.where(m>0); y0,y1,x0,x1=ys.min()-8,ys.max()+9,xs.min()-8,xs.max()+9
    r=a[y0:y1,x0:x1,:3].copy(); sol=solid[y0:y1,x0:x1]; core=cv2.erode(sol.astype(np.uint8),np.ones((5,5),np.uint8))>0   # 외곽선 색이 번지지 않게 안쪽 색만
    use=np.where(core[...,None],r,0).astype(np.uint8); out=cv2.inpaint(use[::2,::2],((~core)[::2,::2]).astype(np.uint8),4,cv2.INPAINT_TELEA)
    out=cv2.resize(out,(r.shape[1],r.shape[0]),interpolation=cv2.INTER_LINEAR); o=a.copy(); h2=hole[y0:y1,x0:x1]
    o[y0:y1,x0:x1][h2]=np.dstack([out,np.full(out.shape[:2],255,np.uint8)])[h2]; return o
