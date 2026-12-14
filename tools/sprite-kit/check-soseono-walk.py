"""Soseono's visual walking contract, measured from the public sprite pixels."""

from argparse import ArgumentParser
from itertools import groupby
import json
from pathlib import Path
from statistics import median

from PIL import Image

REALM = Path(__file__).resolve().parents[2] / 'public/realm'
NATIVE_HEIGHT = 160
STANCE = range(4)
WALK = range(4, 12)
CEL_COUNT = 20
ALPHA_THRESHOLD = 150
# A planted foot must visibly roll back between these two poses, without the
# body-width jump of the rejected wide seventh cel. Units are game pixels.
SUPPORT_SHIFT = (4, 28)


def spans(columns, gap=1):
    """Visible horizontal bands, bridging a small hole in a boot highlight."""
    runs = []
    for _, items in groupby(enumerate(columns), lambda item: item[1] - item[0]):
        band = [column for _, column in items]
        if runs and band[0] - runs[-1][-1] <= gap + 1:
            runs[-1].extend(band)
        else:
            runs.append(band)
    return [band for band in runs if len(band) >= 3]


def skin(r, g, b, a):
    return a > 165 and r > 150 and .48*r < g < .86*r and .39*r < b < .77*r and g-b < .24*r


def measure_pose(frame):
    """Measure a registered cell at either game density. Coordinates are 1× pixels."""
    image = frame.convert('RGBA')
    original_alpha = image.getchannel('A').point(lambda value: 255 if value >= ALPHA_THRESHOLD else 0)
    ink = original_alpha.getbbox()
    if not ink:
        return {'empty': True}
    if image.height != NATIVE_HEIGHT:
        image = image.resize((round(image.width*NATIVE_HEIGHT/image.height), NATIVE_HEIGHT), Image.Resampling.LANCZOS)
    alpha = image.getchannel('A').point(lambda value: 255 if value >= ALPHA_THRESHOLD else 0)
    bbox = alpha.getbbox()
    if not bbox:
        return {'empty': True}
    left, top, right, end = bbox
    floor = end - 1
    pix = alpha.load()
    cloth = image.load()
    support_area = range(max(0,floor - 3), floor + 1)
    shoes_area = range(max(0,floor - 7), floor + 1)
    support_votes = {x:sum(bool(pix[x,y]) for y in support_area) for x in range(left,right)}
    support_spans = spans([x for x,votes in support_votes.items() if votes >= 2])
    shoe_spans = spans([x for x in range(left,right) if sum(bool(pix[x,y]) for y in shoes_area) >= 2])
    support = None
    if support_spans:
        primary = max(support_spans, key=lambda band:sum(support_votes[x] for x in band))
        support = round(median([x for x in primary for _ in range(support_votes[x])]),1)
    shoe_centers = [round(median(xvals),1) for xvals in shoe_spans]
    split = (shoe_centers[0] + shoe_centers[-1])/2 if len(shoe_centers) >= 2 else None
    # The bare thigh is below hand level. Count the warm pixels visible between
    # the knees and waistband. Metal and gold patterns fall outside the skin band.
    bare = [x for y in range(top+70,min(top+113,floor-15)) for x in range(left,right) if skin(*cloth[x,y])]
    thigh = round(median(bare),1) if len(bare) >= 32 else None
    near_facing = None if split is None or thigh is None else round(thigh-split,1)
    crown = alpha.crop((left,top,right,min(end,top+17))).getbbox()
    head_x = left+(crown[0]+crown[2])/2
    face = [y for y in range(top+14,min(floor,top+49))
            for x in range(max(left,round(head_x)-8),min(right,round(head_x)+24)) if skin(*cloth[x,y])]
    face_height = None
    if len(face) >= 24:
        face_height = face[round((len(face)-1)*.90)] - face[round((len(face)-1)*.10)]
    return {'empty':False,'clipped':min(ink[0],ink[1],frame.width-ink[2],frame.height-ink[3]) < 1,
            'floor':floor,'height':end-top,'faceHeight':face_height,'supportX':support,
            'shoeX':shoe_centers,'bareThighX':thigh,'thighVsShoes':near_facing}


def pose_errors(metrics, index, idle, awakened=True):
    """Validate a single image against a measured ready pose."""
    if metrics['empty']:
        return ['empty frame']
    if idle['empty']:
        return ['empty ready reference']
    errors = []
    if metrics['clipped']:
        errors.append('sprite ink touches the edge of its cell')
    floor = 156 if awakened else 155
    if abs(metrics['floor']-floor)>2 or metrics['supportX'] is None:
        errors.append(f'no visible planted boot near the ground at y={floor}')
    if abs(metrics['height']-idle['height'])>7:
        errors.append(f'crown-to-ground height {metrics["height"]}px vs ready {idle["height"]}px')
    face, ready_face = metrics['faceHeight'],idle['faceHeight']
    if face is None or ready_face is None or abs(face-ready_face)>9:
        errors.append(f'face-height silhouette {face}px vs ready {ready_face}px')
    if awakened and index in (4,7,8,11):
        offset = metrics['thighVsShoes']
        lead = 1 if index in (4,11) else -1
        if offset is None or lead*offset<=3:
            errors.append('bare near thigh is not on the expected side of the two boots')
    return errors


def transition_errors(metrics, previous, index, awakened=True):
    """Validate a same-support motion from neighboring registered artwork."""
    if not awakened or index != 7 or metrics['empty'] or previous['empty']:
        return []
    before, after = previous['supportX'],metrics['supportX']
    if before is None or after is None:
        return ['06→07 support could not be measured']
    shift = before - after
    if not SUPPORT_SHIFT[0] <= shift <= SUPPORT_SHIFT[1]:
        return [f'06→07 planted boot shifts {shift:g}px (allowed {SUPPORT_SHIFT[0]}–{SUPPORT_SHIFT[1]}px)']
    return []


def sheets_as_cels(sheet, scale):
    columns = CEL_COUNT if scale==1 else 7
    rows = 1 if scale==1 else 3
    if sheet.width % columns or sheet.height != rows*NATIVE_HEIGHT*scale:
        raise ValueError(f'unexpected {scale}x atlas grid: {sheet.size}')
    w,h=sheet.width//columns,NATIVE_HEIGHT*scale
    if w not in (272*scale,288*scale):
        raise ValueError(f'unexpected {scale}x cell width: {w}')
    return [sheet.crop((i%columns*w,i//columns*h,(i%columns+1)*w,(i//columns+1)*h)) for i in (*STANCE,*WALK)]


def check_cels(frames, name, awakened=True):
    """Shared atlas or candidate entry point, with no access to pose metadata."""
    metrics = [measure_pose(frame) for frame in frames]
    failures=[]
    for index, current in enumerate(metrics):
        errors=pose_errors(current,index,metrics[0],awakened)
        if index!=0:
            errors+=transition_errors(current,metrics[index-1],index,awakened)
        if errors:
            failures.append({'id':f'{name}#{index:02d}', 'msg':f'{name} #{index:02d}: '+', '.join(errors)})
    return {'pass':len(frames)-len(failures),'fails':failures}


def check_sheets(native, hd, awakened=True):
    results=[]
    for scale,path in enumerate([Path(path) for path in (native,hd) if path],1):
        try:
            with Image.open(path) as sheet:
                frames=sheets_as_cels(sheet,scale)
            expected_width = 272 if awakened else 288  # 비각성은 12-14 새 그림(2배 띠 없음)
            if frames[0].width != expected_width*scale:
                raise ValueError(f'wrong form: expected {expected_width}px native cell')
            results.append(check_cels(frames,path.name,awakened))
        except (OSError,ValueError) as exc:
            results.append({'pass':0,'fails':[{'id':path.name,'msg':str(exc)}]})
    return merge(results)


def merge(results):
    return {'pass':sum(result['pass'] for result in results),
            'fails':[failure for result in results for failure in result['fails']]}


def check(realm=REALM):
    directory=Path(realm)/'anim-px'
    return merge([check_sheets(directory/f'gen-{actor}.png',directory/f'gen-{actor}_hd.png' if actor=='aw1-soseono' else None, awakened=(actor=='aw1-soseono')) for actor in ('soseono','aw1-soseono')])


def self_test(ready, walking, previous_wide):
    """The real replaced seventh cel plus repeatable visual regressions."""
    with Image.open(ready) as image:
        anchor=image.convert('RGBA')
    walk={}
    for index in WALK:
        with Image.open(walking/f'{index:02d}-hd.png') as image:
            walk[index]=image.convert('RGBA')
    with Image.open(previous_wide) as image:
        rejected=image.convert('RGBA')
    facts=check_cels([anchor]*4+list(walk.values()),'current actual cells')
    if facts['fails']:
        return facts
    before, after = measure_pose(walk[6]), measure_pose(walk[7])
    too_wide = measure_pose(rejected)
    cases = [
        ('narrow 07 accepted',not transition_errors(after,before,7)),
        ('former wide 07 rejected',bool(transition_errors(too_wide,before,7))),
        ('repeated near leg rejected',any('thigh' in issue for issue in pose_errors(measure_pose(walk[4]),8,measure_pose(anchor)))),
    ]
    clipped=walk[4].crop((0,0,walk[4].width,measure_pose(walk[4])['floor']*2))
    cases.append(('cropped toes rejected',bool(pose_errors(measure_pose(clipped),4,measure_pose(anchor)))))
    failures=[{'id':name,'msg':name+' failed'} for name,passed in cases if not passed]
    result={'pass':len(cases)-len(failures),'fails':failures,'supportX':[before['supportX'],after['supportX'],too_wide['supportX']]}
    return result


if __name__=='__main__':
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('realm',type=Path,nargs='?',default=REALM)
    parser.add_argument('--sheets',type=Path,nargs=2,metavar=('NATIVE','HD'))
    parser.add_argument('--self-test',type=Path,nargs=3,metavar=('READY','WALKING','REJECTED_WIDE_07'))
    args=parser.parse_args()
    result=(self_test(*args.self_test) if args.self_test else check_sheets(*args.sheets) if args.sheets else check(args.realm))
    print(json.dumps(result))
    raise SystemExit(bool(result['fails']))
