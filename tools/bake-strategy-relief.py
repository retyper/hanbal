"""Bake campaign maps from Mapzen Terrain Tiles and ESA WorldCover 2021 v200.

Offline dependencies: numpy, opencv-python, Pillow, tifffile.
Coordinates are pixel centres in the same longitude/latitude frame as the game.
The two Han maps go in public/realm/map-han and the wide maps in map-world.
Terrain data credits and licences are available in the in-game credits screen.
"""
from concurrent.futures import ThreadPoolExecutor
import argparse
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen
import math
import time
import cv2
import numpy as np
from PIL import Image
from tifffile import TiffFile
from strategy_terrain import write_terrain
from historical_coast import restore_coast

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('boards', nargs='+', choices=['tutorial','mahan','south','world','seorabeol','gujibong','jumong','daemusin','yeongnam','byeonhan-mini'])
parser.add_argument('--cache', required=True, type=Path, help='Directory for downloaded terrain tiles and partial GeoTIFFs')
parser.add_argument('--output', required=True, type=Path, help='Directory for the resulting WebP files')

parser.add_argument('--terrain-out', type=Path, help='Directory for terrain grids used by tools/bake-zones.ts (default: output/terrain)')
parser.add_argument('--layers', type=Path, help='Also save the full-resolution input layers for route baking')

BOARDS = {
    'seorabeol': (128.85,129.65,35.5,36.15,1412,1244,10,2250),
    'gujibong': (128.4,129.3,34.8,35.55,1272,1148,10,2250),
    'byeonhan-mini': (128.02,129.28,34.73,35.67,1152,931,10,2250),
    'yeongnam': (127.4,130.3,34.55,36.55,1152,861,9,2250),
    'jumong': (124.7,130,40.7,42.95,1152,530,9,2250),
    'daemusin': (125.1,127.5,40.85,44.15,1152,1716,9,2250),
    'tutorial': (126.3,127.7,37,37.95, 1978,1454,10,9000),
    'mahan': (126.45,127.75,36.45,37.8, 1836,2066,10,9000),
    'world': (119,132.9,32.8,45.3, 2720,2650,7,1125),
    'south': (124.8,130.3,34.55,38.3, 2380,1758,9,2250),
}

def download(url, path, size=None):
    if path.exists(): return
    req = Request(url,headers={'Range':f'bytes=0-{size-1}'} if size else {})
    for attempt in range(3):
        try:
            with urlopen(req,timeout=35) as response:
                limit=size or 2*1024*1024
                if size and (response.status!=206 or size>64*1024*1024):
                    raise ValueError("Expected bounded GeoTIFF range")
                data=response.read(limit+1)
                if len(data)>limit or size and len(data)!=size:
                    raise ValueError("Incomplete or excessive terrain response")
            path.write_bytes(data)
            return
        except HTTPError as exc:
            if exc.code < 500 or attempt == 2: raise
        except OSError:
            if attempt == 2: raise
        time.sleep(attempt+1)

def cover_tile(args):
    lon,lat,overview=args
    tag=f'N{lat:02d}E{lon:03d}'
    url=f'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{tag}_Map.tif'
    header=cache/(tag+'.head')
    path=cache/f'{tag}-{overview}.tif'
    try:
        if not path.exists():
            download(url,header,150000)
            with TiffFile(header) as source:
                page=next(p for p in source.pages if p.shape==(overview,overview))
                size=max(o+n for o,n in zip(page.dataoffsets,page.databytecounts))
            download(url,path,size)
        with TiffFile(path) as source:
            return lon,lat,next(p for p in source.pages if p.shape==(overview,overview)).asarray()
    except HTTPError as exc:
        if exc.code != 404: raise
        # WorldCover omits tiles that are entirely offshore.
        return lon,lat,np.full((overview,overview),80,dtype='uint8')

def dem_tile(args):
    zoom,x,y=args
    path=cache/f'dem-{zoom}-{x}-{y}.png'
    download(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{zoom}/{x}/{y}.png',path)
    with Image.open(path) as im:
        v=np.asarray(im.convert('RGB'),dtype='float32')
    return x,y,v[:,:,0]*256+v[:,:,1]+v[:,:,2]/256-32768

def add_designed_island(name, classes, elevation, west, east, south, north):
    if name in ("world", "byeonhan-mini"):
        h,w=classes.shape
        lon,lat = (131.86956,37.24078) if name == "world" else (128.874,35.04)
        x=round((lon-west)/(east-west)*w-.5)
        y=round((north-lat)/(north-south)*h-.5)
        island=np.zeros((h,w),dtype="uint8")
        # The world-wide illustration already marks Dokdo at this scale.
        # The fictional Dolseom is a campaign anchor served by two existing sea routes.
        axes=(2,1) if name=="world" else (10,6)
        cv2.ellipse(island,(x,y),axes,-25,0,360,1,-1)
        mark=island!=0
        classes[mark]=30
        elevation[mark]=15
        return

    if name != "seorabeol":
        return
    outline = np.array([
        [129.556,35.797], [129.56,35.812], [129.573,35.823],
        [129.587,35.821], [129.594,35.813], [129.603,35.808],
        [129.605,35.794], [129.597,35.788], [129.590,35.789],
        [129.585,35.779], [129.575,35.775], [129.564,35.786],
    ])
    h, w = classes.shape
    shape = np.column_stack(((outline[:,0]-west)/(east-west)*w, (north-outline[:,1])/(north-south)*h))
    island = np.zeros((h,w), dtype="uint8")
    cv2.fillPoly(island, [np.rint(shape).astype("int32")], 1)
    dist = cv2.distanceTransform(island, cv2.DIST_L2, 5)
    is_ground = island > 0
    assert np.count_nonzero(is_ground) > 0 and np.all(classes[is_ground] == 80)
    classes[is_ground] = 30
    elevation[is_ground] = 3 + 95 * np.minimum(dist[is_ground] / dist.max(), 1)


def make(name):
    west,east,south,north,w,h,zoom,overview=BOARDS[name]
    xs=west+(np.arange(w)+.5)/w*(east-west)
    ys=north-(np.arange(h)+.5)/h*(north-south)
    span=256*2**zoom
    mx=(xs+180)/360*span-.5
    my=(1-np.arcsinh(np.tan(np.radians(ys)))/math.pi)*span/2-.5
    l,r=int(mx.min()//256),int(mx.max()//256)
    t,b=int(my.min()//256),int(my.max()//256)
    def grid(x,y):
        return np.meshgrid(x.astype('float32'),y.astype('float32'))
    with ThreadPoolExecutor(max_workers=4) as pool:
        mosaic=np.empty(((b-t+1)*256,(r-l+1)*256),dtype='float32')
        for x,y,im in pool.map(dem_tile,[(zoom,x,y) for x in range(l,r+1) for y in range(t,b+1)]):
            row,col=(y-t)*256,(x-l)*256
            mosaic[row:row+256,col:col+256]=im
        z=cv2.remap(mosaic,*grid(mx-l*256,my-t*256),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
        classes=np.zeros((h,w),dtype='uint8')
        tiles=[(x,y,overview) for x in range(int(west//3)*3,math.ceil(east/3)*3,3) for y in range(int(south//3)*3,math.ceil(north/3)*3,3)]
        for lon,lat,im in pool.map(cover_tile,tiles):
            cols=np.flatnonzero((xs>=lon)&(xs<lon+3))
            rows=np.flatnonzero((ys>=lat)&(ys<lat+3))
            cx=np.minimum(overview-1,((xs[cols]-lon)/3*overview).astype(int))
            cy=np.minimum(overview-1,((lat+3-ys[rows])/3*overview).astype(int))
            classes[np.ix_(rows,cols)]=im[np.ix_(cy,cx)]
    # No-data ocean pixels have no mapped terrestrial cover.
    classes[(classes==0)&(z<=1)]=80
    restore_coast((west,east,south,north), classes, z)
    add_designed_island(name, classes, z, west, east, south, north)
    # Work in metres so a mountain reads consistently at different map scales.
    metres_x=(east-west)*111320*math.cos(math.radians((south+north)/2))/w
    metres_y=(north-south)*111320/h
    def blur(a,r):return cv2.GaussianBlur(a,(0,0),r)
    def rgb(v):return np.array(v,dtype='float32')
    def blend(a,b,t):return a*(1-t[...,None])+b*t[...,None]
    trees=blur((classes==10).astype('float32'),1.8)
    water=blur((classes==80).astype('float32'),.65)
    land=blend(rgb([206,189,148]),rgb([137,149,111]),np.clip(.36*trees+.67*np.clip((z-30)/450,0,1),0,1))
    land=blend(land,rgb([177,170,143]),np.clip((z-550)/1350,0,.8))
    def slope(radius):
        dy,dx=np.gradient(blur(z,radius))
        return np.tanh((dx/metres_x*.78+dy/metres_y*.64)*9)
    shade=slope(1)*.15+slope(4)*.14+slope(12)*.06
    land*=1+shade[...,None]
    depth=cv2.distanceTransform((water>.5).astype('uint8'),cv2.DIST_L2,5)
    sea=blend(rgb([138,166,156]),rgb([83,130,138]),1-np.exp(-depth/14))
    land*=1-np.clip(blur(water,2)-water,0,1)[...,None]*.24
    image=blend(land,sea,water)
    write_terrain(terrain_out, name, (west,east,south,north), z, classes!=80, water)
    if layer_out:
        layer_out.mkdir(parents=True,exist_ok=True)
        np.savez_compressed(layer_out/(name+'-layers.npz'), elevation=z, land=(classes!=80).astype('uint8'), water=water)
    noise=np.random.default_rng(716).normal(0,1.5,(h,w)).astype('float32')
    image=np.uint8(np.clip(image+noise[...,None],0,255))
    if name=='world':
        # At overview resolution the two islets of Dokdo occupy less than one
        # WorldCover cell. Use a minimum-size island mark at the surveyed peak.
        ix=round((131.86956-west)/(east-west)*w-.5)
        iy=round((north-37.24078)/(north-south)*h-.5)
        cv2.ellipse(image,(ix,iy),(2,1),-25,0,360,(185,177,143),-1,cv2.LINE_AA)
    filename=name+'-relief.webp' if name in ('south','world') else name+'.webp'
    file=output/filename
    Image.fromarray(image).save(file,quality=87,method=5)
    print(name,w,h,file.stat().st_size,flush=True)

if __name__=='__main__':
    args=parser.parse_args()
    cache=args.cache
    output=args.output
    terrain_out=args.terrain_out or output/"terrain"
    layer_out=args.layers
    cache.mkdir(parents=True,exist_ok=True)
    output.mkdir(parents=True,exist_ok=True)
    for board in args.boards: make(board)
