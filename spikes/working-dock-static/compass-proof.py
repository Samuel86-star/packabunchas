"""Export the isolated 320px control and its pose strip using the client curve."""
import json
import subprocess
import argparse
from pathlib import Path
from PIL import Image, ImageChops
from compass_art import Compass, LAYOUT

here = Path(__file__).resolve().parent
ui = here.parents[1] / 'docs/review/loading/legacy/ui-art'
compass = Compass()
parked = compass.cockpit.crop(tuple(LAYOUT['sourceBox']))
error = ImageChops.difference(parked.convert('RGB'), compass.assembly(0).convert('RGB'))
delta = max(channel[1] for channel in error.getextrema())
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--verify-rest', action='store_true', help='Check the assembly against the current approved cockpit')
if parser.parse_args().verify_rest and delta:
    raise ValueError(f'Parked RGB channels differ from the approved source by up to {delta}/255')
print(f'Parked RGB maximum difference from the original cockpit: {delta}/255')
samples = json.loads(subprocess.check_output(['node','-e', """
const {needlePose}=require('./arrival-needle.js');
const freeze=needlePose('loading',0,1310).angle;
console.log(JSON.stringify(Array.from({length:132},(_,frame)=>{
  const time=frame*1000/30;
  if(time<1310)return ['loading',needlePose('loading',0,time).angle];
  if(time<2400)return ['failed',freeze];
  return ['retrying',needlePose('retrying',freeze,time-2400).angle];
})));
"""], cwd=here))
states = ('loading', 'failed', 'retrying')
panel_width, panel_height, gap = 960, 1704, 36
screen = {}
with Image.open(ui / 'brass-compass-states-960.png') as sheet:
    if sheet.size != (panel_width * len(states) + gap * (len(states) - 1), panel_height):
        raise ValueError('Expected three 960 × 1704 panels with 36 px gutters')
    for column, state in enumerate(states):
        left = column * (panel_width + gap)
        panel = sheet.crop((left, 0, left + panel_width, panel_height))
        screen[state] = panel.convert('RGB').resize(
            (LAYOUT['plateWidth'], LAYOUT['plateHeight']), Image.Resampling.LANCZOS)
tile = {deg:compass.tile(deg) for deg in range(LAYOUT['minAngle'], LAYOUT['maxAngle']+1)}
with subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pixel_format','rgb24',
                       '-video_size','320x568','-framerate','30','-i','-','-an','-c:v','libx264',
                       '-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',
                       str(ui/'compass-needle-320.mp4')],stdin=subprocess.PIPE) as enc:
    for state,angle in samples:
        image = screen[state].copy()
        angle = round(angle)
        image.paste(tile[angle],(LAYOUT['tileX'],LAYOUT['tileY']))
        enc.stdin.write(image.resize((320,568),Image.Resampling.LANCZOS).tobytes())
    enc.stdin.close()
    if enc.wait():
        raise RuntimeError('Could not encode needle proof')
# Clean backing, transparent part, rest reassembly, maximum rotation, alignment.
proof = Image.new('RGB',(compass.dial.width*5,compass.dial.height),'#12212a')
for i,part in enumerate((compass.dial,compass.needle,compass.assembly(0),compass.assembly(19),compass.assembly(17))):
    proof.paste(part,(i*part.width,0),part)
proof.save(ui/'compass-needle-parts.png',optimize=True)
