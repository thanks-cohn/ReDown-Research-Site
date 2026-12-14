"""Unprivileged Cloudflare build path for the existing video fixture contract."""
import subprocess
from pathlib import Path

import imageio_ffmpeg
import matplotlib
from PIL import Image, ImageDraw, ImageFont

def encode_video(out, thumb, fixture_id, width, height, background, seconds):
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    font = ImageFont.truetype(str(Path(matplotlib.get_data_path()) / 'fonts/ttf/DejaVuSans.ttf'), 24)
    bg = tuple(bytes.fromhex(background.removeprefix('0x')))
    grid = tuple(round(c * .76 + 255 * .24) for c in bg)
    frame = Image.new('RGB', (width, height), bg)
    draw = ImageDraw.Draw(frame)
    for x in range(0, width, 60):
        draw.line((x, 0, x, height), fill=grid, width=2)
    for y in range(0, height, 60):
        draw.line((0, y, width, y), fill=grid, width=2)
    cmd = [ffmpeg, '-loglevel', 'error', '-y', '-f', 'rawvideo',
           '-pixel_format', 'rgb24', '-video_size', f'{width}x{height}',
           '-framerate', '12', '-i', 'pipe:0', '-c:v', 'libx264',
           '-pix_fmt', 'yuv420p', '-threads', '1', '-movflags', '+faststart', str(out)]
    with subprocess.Popen(cmd, stdin=subprocess.PIPE) as process:
        try:
            for n in range(seconds * 12):
                current = frame.copy()
                d = ImageDraw.Draw(current)
                d.text((22, 22), f'{fixture_id}  /  Frame {n}', font=font, fill='white')
                y = 70 + int((n / 12 * 95) % (height - 135))
                d.rectangle((18, y, 18 + width // 3 * 2 - 1, y + 43), fill='#5ed0ba')
                process.stdin.write(current.tobytes())
        finally:
            process.stdin.close()
        if process.wait() != 0:
            raise RuntimeError(f'{fixture_id}: portable video encoding failed')
    subprocess.run([ffmpeg, '-loglevel', 'error', '-y', '-i', str(out),
                    '-frames:v', '1', '-vf', 'scale=360:-2', '-threads', '1', str(thumb)], check=True)
