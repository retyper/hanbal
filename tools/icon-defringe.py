# 유물·상태 아이콘 둘레의 살굿빛 테(따낸 바탕 자국)를 걷는다.
# 투명에서 이어진 살굿빛 화소만 바깥부터 벗긴다(깊이 한도) + 그림에 갇힌 살굿빛 웅덩이. 속 그림의 빛깔은 안 건드린다.
import sys,os
from collections import deque
from PIL import Image
D='D:/에셋창고/tmp/wt-1221/public/realm/icon/'
def salmon(p):
    r,g,b,a=p
    if a<200: return r>185 and r>g+18            # 반투명 가장자리의 따뜻한 빛
    return r>=168 and r-g>=38 and b>=86 and abs(g-b)<=36
def clean(im,depth=6):
    im=im.copy(); w,h=im.size; px=im.load()
    N8=((1,0),(-1,0),(0,1),(0,-1),(1,1),(-1,-1),(1,-1),(-1,1))
    dist={}; q=deque()
    for y in range(h):
        for x in range(w):
            if px[x,y][3]<30: continue
            if any(not(0<=x+i<w and 0<=y+j<h) or px[x+i,y+j][3]<30 for i,j in N8) and salmon(px[x,y]): dist[(x,y)]=1; q.append((x,y))
    while q:
        x,y=q.popleft(); d=dist[(x,y)]
        if d>=depth: continue
        for i,j in N8:
            u=(x+i,y+j)
            if 0<=u[0]<w and 0<=u[1]<h and u not in dist and px[u][3]>=30 and salmon(px[u]): dist[u]=d+1; q.append(u)
    kill=set(dist)
    # 갇힌 웅덩이 — 또렷한 살굿빛(불투명)만, 덩어리 4화소 이상
    seen=set(kill)
    for y in range(h):
        for x in range(w):
            if (x,y) in seen: continue
            r,g,b,a=px[x,y]
            if not (a>=200 and r>=225 and 130<=g<=190 and 130<=b<=200 and abs(g-b)<=30): continue
            comp=[(x,y)]; seen.add((x,y)); k=0
            while k<len(comp):
                cx,cy=comp[k]; k+=1
                for i,j in N8:
                    u=(cx+i,cy+j)
                    if 0<=u[0]<w and 0<=u[1]<h and u not in seen:
                        r2,g2,b2,a2=px[u]
                        if a2>=200 and r2>=215 and 125<=g2<=195 and 125<=b2<=205 and abs(g2-b2)<=32: seen.add(u); comp.append(u)
            if len(comp)>=4: kill.update(comp)
    for u in kill: px[u]=(0,0,0,0)
    return im,len(kill)
if __name__=='__main__':
    mode=sys.argv[1]; names=sys.argv[2:]
    per=8
    for s in range(0,len(names),per):
        part=names[s:s+per]
        sheet=Image.new('RGB',(len(part)*200,412),(28,22,16))
        for k,nm in enumerate(part):
            im=Image.open(D+nm).convert('RGBA'); out,n=clean(im)
            print(nm,n)
            if mode=='write': out.save(D+nm,optimize=True)
            for row,x in enumerate((im,out)):
                b=x.resize((192,192),Image.NEAREST); bg=Image.new('RGBA',(192,192),(28,22,16,255)); bg.alpha_composite(b); sheet.paste(bg.convert('RGB'),(k*200+4,row*206+4))
        if mode=='look': sheet.save('D:/에셋창고/tmp/wt-dry/tools/out/defringe-%d.png'%(s//per))
