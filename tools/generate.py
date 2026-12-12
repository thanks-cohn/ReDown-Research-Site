"""Generate the checked-in, original v1 resource files and verification metadata."""
import colorsys
import hashlib
import io
import json
import math
import random
import subprocess
import wave
import zipfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from reportlab.pdfgen import canvas

ROOT = Path(__file__).resolve().parents[1] / 'dist'
for directory in ('fixtures', 'thumbs'):
    (ROOT / directory).mkdir(parents=True, exist_ok=True)
VERSION = '1.0.0'
RECORDS = []
STYLES = {
    'Landscapes': ['Alpine Lake', 'Dune Horizon', 'Copper Canyon', 'Rain over the Fjord', 'Violet Foothills', 'Salt Flats', 'Glacier Pass', 'Island at Dusk', 'Red Mesa', 'Blue Valley', 'Tidal Ridge', 'Winter Reservoir'],
    'Animals': ['Red Fox', 'Snowy Owl', 'Blue Whale', 'Black Cat', 'Desert Hare', 'River Otter', 'Mountain Goat', 'Barn Owl', 'Silver Fox', 'Coral Fish', 'Arctic Cat', 'Moon Rabbit'],
    'Architecture': ['Concrete Library', 'Harbor Warehouse', 'Brick Courtyard', 'Hill Observatory', 'Canal Museum', 'Glass Station', 'Coastal Archive', 'Midnight Cinema', 'Stone Apartments', 'Desert Pavilion', 'River Embassy', 'North Tower'],
    'Objects': ['Enamel Kettle', 'Film Camera', 'Desk Lamp', 'Portable Radio', 'Pocket Compass', 'Ceramic Jug', 'Field Notebook', 'Box Camera', 'Blue Teapot', 'Studio Spotlight', 'Signal Radio', 'Pocket Watch'],
    'Abstract': ['Chromatic Rings', 'Prismatic Drift', 'Ink Orbit', 'Woven Spectrum', 'Copper Interference', 'Lime Sequence', 'Blue Concentric', 'Paper Eclipse', 'Signal Bloom', 'Ultraviolet Loop', 'Tangent Study', 'Pixel Aurora']
}
MIME = {'jpeg':'image/jpeg','png':'image/png','webp':'image/webp','gif':'image/gif','svg':'image/svg+xml','mp4':'video/mp4','wav':'audio/wav','pdf':'application/pdf','txt':'text/plain','csv':'text/csv','json':'application/json','zip':'application/zip'}

def put_json(name, value):
    (ROOT / name).write_text(json.dumps(value, indent=2) + '\n', encoding='utf-8')

def record(id, title, category, fmt, subject, description, *, path=None, thumbnail=None, width=None, height=None, tags=(), scenarios=(), availability='available'):
    path = path or f'fixtures/{id.lower()}.{fmt}'
    file = ROOT / path
    raw = file.read_bytes() if file.is_file() else None
    item = dict(id=id, title=title, category=category, format=fmt, mime=MIME[fmt],
                subject=subject, description=description, url=path, thumbnail=thumbnail,
                width=width, height=height, size_bytes=len(raw) if raw is not None else None,
                filename=file.name, sha256=hashlib.sha256(raw).hexdigest() if raw is not None else None,
                tags=list(tags), scenarios=list(scenarios), availability=availability,
                source='ReDown Research Laboratory', license='CC0-1.0', related_ids=[])
    RECORDS.append(item)
    return item

def color(hue, saturation, light):
    return tuple(round(x * 255) for x in colorsys.hls_to_rgb(hue % 1, light, saturation))

def composition(subject, width, height, seed, transparent=False):
    hue = (0.51 + seed * 0.137) % 1
    rng = random.Random(seed)
    im = Image.new('RGBA', (width, height))
    draw = ImageDraw.Draw(im)
    if not transparent:
        for y in range(height):
            frac = y / height
            draw.line((0,y,width,y), fill=color(hue + frac*.09, .43, .23 + frac*.40))
    ink = color(hue+.55,.57,.26)
    light = color(hue+.47,.76,.77)
    mid = color(hue+.48,.61,.54)
    def points(values):
        return [(int(x*width),int(y*height)) for x,y in values]
    def ellipse(coords, fill):
        x0,y0,x1,y1 = coords
        draw.ellipse((x0*width,y0*height,x1*width,y1*height),fill=fill)
    def rect(coords, fill):
        x0,y0,x1,y1 = coords
        draw.rectangle((x0*width,y0*height,x1*width,y1*height),fill=fill)
    if subject == 'Landscapes':
        ellipse((.57,.14,.75,.14+.18*width/height), light)
        for layer in range(5):
            ridge = [(-.05,1),(-.05,.46+layer*.09)]
            ridge += [(x/18,.42+layer*.10+rng.uniform(-.17,.14)) for x in range(20)]
            ridge += [(1.1,1)]
            draw.polygon(points(ridge),fill=color(hue+layer*.037,.5,.68-layer*.105))
        for row in range(18):
            y = .72 + rng.random() * .23
            x = rng.random()
            draw.line(points([(x,y),(x+rng.uniform(.028,.13),y)]), fill=color(hue,.50,.44), width=max(1,int(width/720)))
    elif subject == 'Animals':
        if seed % 6 in (2,5):
            ellipse((.19,.38,.76,.69),mid)
            draw.polygon(points([(.68,.52),(.92,.32),(.85,.61),(.93,.78)]),fill=mid)
            ellipse((.30,.45,.335,.49),ink)
            for i in range(10):
                x,y = rng.uniform(.08,.88),rng.uniform(.08,.91)
                ellipse((x,y,x+.015,y+.022), light)
        else:
            ears = (.13,.27) if seed % 6 in (4,0) else (.25,.32)
            for side in (0,1):
                x = .29 + side*.25
                draw.polygon(points([(x,.48),(x-.07,ears[0]),(x+.19,.40)]),fill=mid)
                draw.polygon(points([(x-.016,.39),(x-.035,ears[1]),(x+.08,.39)]),fill=ink)
            ellipse((.22,.36,.78,.79), mid)
            ellipse((.27,.50,.53,.74),light)
            ellipse((.47,.50,.73,.74),light)
            ellipse((.36,.49,.42,.56),ink)
            ellipse((.58,.49,.64,.56),ink)
            draw.polygon(points([(.45,.62),(.55,.62),(.50,.70)]),fill=ink)
    elif subject == 'Architecture':
        for step in range(4):
            x = step*.19
            top = .15+rng.uniform(.015,.36)
            rect((x+.12,top,x+.31,.87),color(hue+.50,.50,.44+step*.095))
            draw.polygon(points([(x+.31,top),(x+.35,top+.035),(x+.35,.87),(x+.31,.87)]),fill=ink)
            for level in range(6):
                for side in range(2):
                    y = top+.055+level*.071
                    rect((x+.145+side*.080,y,x+.20+side*.080,y+.042), light if (level+step+side)%3==0 else ink)
        rect((0,.87,1,1),color(hue,.41,.22))
    elif subject == 'Objects':
        ellipse((.16,.72,.85,.86),ink)
        style = seed % 6
        if style in (1,3):
            rect((.18,.34,.82,.73),ink)
            rect((.22,.38,.78,.67),mid)
            ellipse((.37,.38,.68,.70),light)
            ellipse((.42,.42,.63,.66),ink)
            ellipse((.49,.46,.58,.53),mid)
            rect((.27,.29,.41,.34),light)
        elif style in (0,5):
            ellipse((.52,.36,.83,.67),ink)
            ellipse((.57,.41,.77,.61),light)
            draw.polygon(points([(.32,.46),(.13,.36),(.24,.63),(.39,.69)]),fill=mid)
            ellipse((.27,.34,.72,.74),mid)
            ellipse((.32,.33,.65,.43),light)
            rect((.46,.28,.53,.34),ink)
        else:
            width_scale=max(2,int(width*.025))
            draw.line(points([(.46,.73),(.67,.45),(.52,.29)]),fill=light,width=width_scale)
            draw.polygon(points([(.38,.27),(.55,.23),(.64,.40),(.25,.44)]),fill=mid)
            ellipse((.25,.39,.64,.47),light)
            ellipse((.31,.70,.63,.77),ink)
    else:
        for i in range(22):
            x = .48 + math.cos(i*.71 + seed)*.21
            y = .51 + math.sin(i*.62)*.19
            rad = .055+i*.006
            ellipse((x-rad,y-rad,x+rad,y+rad),color(hue+i*.038,.72,.44+(i%5)*.075))
    return im

for subject_index,(subject,titles) in enumerate(STYLES.items()):
    for j,title in enumerate(titles):
        n = subject_index*12 + j + 1
        id = f'IMG-{n:03d}'
        width,height = [(1000,640),(600,900),(720,720),(1280,560),(640,850),(860,580)][j%6]
        fmt = ['jpeg','webp','png','jpeg','webp','png'][j%6]
        tags = ['illustration',subject.lower(), 'portrait' if height>width else 'square' if height==width else 'landscape']
        scenarios = ['thumbnail-original','linked-image','scroll','related-preview']
        transparent = j == 8 or j == 11
        if transparent:
            tags.append('transparent')
        if j == 9:
            width,height = 2560,1440
            tags.append('high-resolution')
        if j == 10:
            width,height = 96,128
            tags.append('low-resolution')
        im = composition(subject,width,height,n,transparent)
        path = ROOT / f'fixtures/{id.lower()}.{fmt}'
        im = im.convert('RGB') if fmt=='jpeg' else im
        im.save(path, quality=86)
        thumb = im.copy()
        thumb.thumbnail((380,320))
        thumb_path = f'thumbs/{id.lower()}.webp'
        thumb.save(ROOT / thumb_path,quality=82)
        record(id,title,'Images',fmt,subject,f'{title}, an original {subject.lower()} illustration. {width} × {height} pixels.',thumbnail=thumb_path,width=width,height=height,tags=tags,scenarios=scenarios)

for i in range(4):
    id = f'IMG-{61+i:03d}'
    width,height = (480,320) if i%2==0 else (320,480)
    if i<2:
        frames = [composition('Abstract',width,height,70 + i*10 + frame) for frame in range(7)]
        fmt = 'gif'
        frames[0].save(ROOT / f'fixtures/{id.lower()}.gif',save_all=True,append_images=frames[1:],duration=260,loop=0)
        title = ['Chromatic Motion','Portrait Orbit'][i]
        tags = ['animated','abstract','landscape' if i==0 else 'portrait']
    else:
        fmt = 'svg'
        palette = ['#087b7f','#ab473a'] 
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}"><rect x="20" y="20" width="{width-40}" height="{height-40}" rx="26" fill="{palette[i-2]}"/><circle cx="{width//2}" cy="{height//2}" r="93" fill="#f3ca7a"/><path d="M40 {height-50} L{width//2} 55 L{width-40} {height-50} Z" fill="#183d4d" opacity=".65"/><text x="{width//2}" y="{height-64}" text-anchor="middle" fill="white" font-family="sans-serif" font-size="23">{id}</text></svg>'
        (ROOT / f'fixtures/{id.lower()}.svg').write_text(svg,encoding='utf-8')
        title = ['Vector Prism','Vector Beacon'][i-2]
        tags = ['vector','transparent','landscape' if i==2 else 'portrait']
    thumb_path = f'thumbs/{id.lower()}.webp'
    thumb = frames[0].copy() if i<2 else composition('Abstract',width,height,80+i,True)
    thumb.thumbnail((360,292))
    thumb.save(ROOT / thumb_path,quality=82)
    orientation = 'portrait' if height > width else 'landscape'
    if orientation not in tags:
        tags.append(orientation)
    record(id,title,'Images',fmt,'Abstract',f'{title}, an original {fmt.upper()} illustration.',thumbnail=thumb_path,width=width,height=height,tags=tags,scenarios=['animated' if i<2 else 'transparent','linked-image','related-preview'])

original = RECORDS[0]
record('IMG-065','Alpine Lake (repeat)','Images','jpeg','Landscapes','An alias serving the same original bytes as IMG-001.',path=original['url'],thumbnail=original['thumbnail'],width=original['width'],height=original['height'],tags=['landscape','repeat'],scenarios=['repeat-image'])

for series_index,(subject,titles) in enumerate(STYLES.items()):
    for variation in range(88):
        n = 66 + series_index*88 + variation
        id = f'IMG-{n:03d}'
        width,height = [(1024,640),(576,840),(704,704),(1160,560),(656,960),(840,600)][variation%6]
        fmt = ['jpeg','webp','png','jpeg','webp','png'][variation%6]
        transparent = fmt=='png' and variation%4==3
        title = f'{titles[variation%12]} / Study {variation//12+2:02d}'
        im = composition(subject,width,height,n+70,transparent)
        if fmt=='jpeg':
            im = im.convert('RGB')
        im.save(ROOT / f'fixtures/{id.lower()}.{fmt}',quality=83)
        thumb = im.copy()
        thumb.thumbnail((360,292))
        thumb_path = f'thumbs/{id.lower()}.webp'
        thumb.save(ROOT / thumb_path,quality=79)
        shape = 'portrait' if height>width else 'square' if height==width else 'landscape'
        record(id,title,'Images',fmt,subject,f'{title}, an original {shape} {subject.lower()} illustration. {width} × {height} pixels.',
               thumbnail=thumb_path,width=width,height=height,tags=['illustration',subject.lower(),shape]+(['transparent'] if transparent else []),
               scenarios=['thumbnail-original','linked-image','scroll','related-preview'])

for i in range(12):
    id = f'VID-{i+1:03d}'
    width,height = [(640,360),(360,640),(480,480),(960,540),(540,960),(720,480)][i%6]
    title = ['Moving Grid','Portrait Bars','Square Clock','Wide Spectrum','Vertical Sweep','Motion Chart'][i%6] + ['',' II'][i//6]
    background = '0x102f46' if i<6 else '0x412447'
    draw_text = f"drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf:text='{id}  /  Frame %{{n}}':fontsize=24:x=22:y=22:fontcolor=white"
    filters = f'drawgrid=w=60:h=60:t=2:c=white@0.24,{draw_text}'
    source = f'color=c={background}:s={width}x{height}:r=12:d={3+i%3}'
    bar = f'color=c=0x5ed0ba:s={width//3*2}x44:r=12:d={3+i%3}'
    graph = f'[0:v]{filters}[base];[base][1:v]overlay=x=18:y=70+mod(t*95\\,{height-135})'
    out = ROOT / f'fixtures/{id.lower()}.mp4'
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','lavfi','-i',source,'-f','lavfi','-i',bar,
                    '-filter_complex',graph,'-c:v','libx264','-pix_fmt','yuv420p','-threads','1','-movflags','+faststart',str(out)],check=True)
    thumb = f'thumbs/{id.lower()}.webp'
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(out),'-frames:v','1','-vf','scale=360:-2','-threads','1',str(ROOT / thumb)],check=True)
    record(id,title,'Videos','mp4','Motion',f'{width} × {height} H.264 motion target, {3+i%3} seconds, with numbered frames.',thumbnail=thumb,width=width,height=height,tags=['motion','silent','portrait' if height>width else 'square' if height==width else 'landscape'],scenarios=['video-playback','direct-file'])

for i in range(12):
    id = f'AUD-{i+1:03d}'
    rate = [16000,22050,44100][i%3]
    channels = 1 if i<6 else 2
    frequency = [220,262,330,392,440,523][i%6]
    duration = 2 + i%3
    with wave.open(str(ROOT / f'fixtures/{id.lower()}.wav'),'wb') as f:
        f.setparams((channels,2,rate,0,'NONE','not compressed'))
        data = bytearray()
        for n in range(rate*duration):
            t = n/rate
            envelope = min(1,t/.04,(duration-t)/.10)
            for channel in range(channels):
                sample = int(6000 * envelope * math.sin(t*math.tau*(frequency+channel*30)))
                data.extend(sample.to_bytes(2,'little',signed=True))
        f.writeframes(data)
    title = f'{frequency} Hz Reference Tone ({["Mono","Stereo"][channels-1]})'
    record(id,title,'Audio','wav','Reference tones',f'{duration}-second PCM waveform at {rate:,} Hz, {channels} channel(s).',tags=['tone','mono' if channels==1 else 'stereo'],scenarios=['audio-playback','direct-file'])

docs = [
    ('pdf','Capture Control Sheet','Readable type, numbered markers and color blocks.'),
    ('txt','Short Plain Text','Short UTF-8 text with accents and punctuation.'),
    ('csv','Color Swatch Table','CSV with a heading and four data rows.'),
    ('json','Neutral Manifest Sample','Lab-only JSON schema sample.'),
    ('zip','Mixed Fixture Archive','ZIP containing text and a copy of the neutral JSON sample.'),
    ('txt','Long Text Scroll','A 180-line UTF-8 text fixture.'),
    ('pdf','Multi-page Control Sheet','Three pages with a unique header and numbered markers.'),
    ('json','Nested JSON Sample','Lab-only JSON containing nested records.'),
    ('csv','Quoted CSV Fields','Quoted comma, escaped quote and a multiline field.'),
    ('json','Malformed Manifest Sample','Intentionally incomplete JSON for failure testing.'),
    ('zip','Invalid ZIP Fixture','Intentionally plain text with a .zip extension.'),
    ('pdf','Missing PDF Fixture','Intentionally absent target for unavailable-resource testing.'),
    ('txt','Zero-byte Text','Available zero-byte file for empty-file testing.'),
    ('json','Empty Lab Manifest','A parseable neutral fixture with an empty items array.')
]
for i,(fmt,title,description) in enumerate(docs,1):
    id = f'DOC-{i:03d}'
    path = ROOT / f'fixtures/{id.lower()}.{fmt}'
    if i in (1,7):
        pdf=canvas.Canvas(str(path), pagesize=(612,792),invariant=1)
        for page in range(1, 2 if i==1 else 4):
            pdf.setFont('Helvetica-Bold',25)
            pdf.drawString(50,724,f'{id} / Page {page}')
            for j,shade in enumerate(['#1a6b73','#1a3650','#aa5539','#eabb58'],1):
                pdf.setFillColor(shade)
                pdf.rect(50,665-j*85,510,58,fill=1,stroke=0)
                pdf.setFillColor('#111111')
                pdf.drawString(65,645-j*85,f'Marker {j}')
            pdf.showPage()
        pdf.save()
    elif i in (2,6,13):
        path.write_text('' if i==13 else 'ReDown browser fixture\nCafé · façade · 12345\n' if i==2 else ''.join(f'{n:03d}  ReDown Research Laboratory text scroll marker\n' for n in range(1,181)),encoding='utf-8')
    elif i in (3,9):
        path.write_bytes(('name,hex\r\nTeal,#1a6b73\r\nNavy,#1a3650\r\nClay,#aa5539\r\nGold,#eabb58\r\n' if i==3 else 'id,note\r\n1,"first, second"\r\n2,"say ""hello"""\r\n3,"first line\r\nsecond line"\r\n').encode())
    elif i in (4,8,14):
        put_json(f'fixtures/{path.name}',dict(schema='redown-lab-fixture/v1',fixture_id=id,items=[] if i==14 else [{'id':'demo','label':'Laboratory sample','data':{'enabled':True,'values':[1,2,3]}}]))
    elif i==5:
        with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED) as archive:
            for filename in ['doc-002.txt','doc-004.json']:
                archive.writestr(zipfile.ZipInfo(filename),(ROOT / 'fixtures' / filename).read_bytes(),compress_type=zipfile.ZIP_DEFLATED)
    elif i in (10,11):
        path.write_text('{"fixture_id": "DOC-010",\n' if i==10 else 'DOC-011 deliberately contains no ZIP headers.\n',encoding='utf-8')
    availability = 'missing' if i==12 else 'invalid' if i in (10,11) else 'available'
    tags = ['manifest','neutral-schema'] if i in (4,8,10,14) else [fmt]
    if i in (10,11,12,13):
        tags.append('failure')
    record(id,title,'Documents',fmt,'Manifest' if 'manifest' in tags else 'Files',description,tags=tags,scenarios=['manifest' if 'manifest' in tags else 'direct-file']+(['failure'] if 'failure' in tags else []),availability=availability)

for item in RECORDS:
    others = [r for r in RECORDS if r is not item and r['category']==item['category']]
    others.sort(key=lambda r: (r['subject']!=item['subject'],r['format']!=item['format'],r['id']))
    item['related_ids'] = [r['id'] for r in others[:8]]

put_json('inventory.json',dict(version=VERSION,resources=RECORDS))
put_json('checksums.json',dict(version=VERSION,algorithm='SHA-256',resources=[
    {key:r[key] for key in ['id','filename','url','mime','width','height','size_bytes','sha256','availability']}
    for r in RECORDS]))
print(f'Wrote {len(RECORDS)} records')
