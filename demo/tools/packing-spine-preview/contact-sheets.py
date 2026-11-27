"""Lay out unmodified runtime screenshot crops and frame captions as evidence."""
from pathlib import Path
import json
import sys
from PIL import Image,ImageDraw

out=Path(sys.argv[1])
manifest=json.loads((out/'capture-manifest.json').read_text())
groups={
    'ambient':['ambient_idle-f0','ambient_idle-f54','ambient_idle-f90','ambient_idle-f138','ambient_idle-f180'],
    'advance':['packing_advance_module-f0','packing_advance_module-f4','packing_advance_module-f12','packing_advance_module-f18'],
    'close':['packing_close_and_light-f0','packing_close_and_light-f12','packing_close_and_light-f19','packing_close_and_light-f26','packing_close_and_light-f34'],
    'stable':['unpowered-ambient-f90','interrupted-close-f12','reduced-complete','reduced-partial'],
}
for width in [390,320]:
    for label,states in groups.items():
        top,bottom=(150,510) if width==390 else (55,345)
        left=int(width*.75)
        crop_width=width-left
        cell=crop_width+20
        sheet=Image.new('RGB',(cell*len(states),bottom-top+50),(31,43,40))
        draw=ImageDraw.Draw(sheet)
        for index,state in enumerate(states):
            record=next(r for r in manifest['records'] if r['file']==f'{width}-{state}.png')
            image=Image.open(record['raw_file'])
            sheet.paste(image.crop((left,top,width,bottom)),(cell*index+10,35))
            caption=state.split('-')[-1] if label!='stable' else ['unpowered','interrupted','reduced done','reduced 2/5'][index]
            draw.text((cell*index+8,10),caption,fill=(242,220,183))
        sheet.save(out/f'{width}-{label}-keys.png')
