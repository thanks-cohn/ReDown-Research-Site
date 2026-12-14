"""Regenerate the retained audio, video and document fixtures."""
import hashlib
import json
import math
import os
import subprocess
import wave
import zipfile
from pathlib import Path
from reportlab.pdfgen import canvas

PORTABLE_VIDEO = os.environ.get('REDOWN_PORTABLE_VIDEO') == '1'
if PORTABLE_VIDEO:
    from portable_video import encode_video

ROOT = Path(__file__).resolve().parents[1] / 'dist'
VERSION = '2.0.0'
for directory in ('fixtures','thumbs'):
    (ROOT / directory).mkdir(exist_ok=True)
RECORDS = []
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
    thumb = f'thumbs/{id.lower()}.webp'
    if PORTABLE_VIDEO:
        encode_video(out, ROOT / thumb, id, width, height, background, 3+i%3)
    else:
        subprocess.run(['ffmpeg','-loglevel','error','-y','-f','lavfi','-i',source,'-f','lavfi','-i',bar,
                        '-filter_complex',graph,'-c:v','libx264','-pix_fmt','yuv420p','-threads','1','-movflags','+faststart',str(out)],check=True)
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

put_json('technical-fixtures.json',dict(version=VERSION,resources=RECORDS))
print(f'Wrote {len(RECORDS)} retained technical fixture records')
