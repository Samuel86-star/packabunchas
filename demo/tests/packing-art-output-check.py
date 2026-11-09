"""Read-only PNG checks after packing-review-atlas.mjs; requires existing Pillow and the export directory."""
from pathlib import Path
from PIL import Image,ImageStat,ImageChops
import argparse,hashlib,json
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('output',type=Path)
output=parser.parse_args().output
info=json.loads((output/'size-export-regions.json').read_text())
sheet=output/info['file']
im=Image.open(sheet).convert('RGB')
out=[]
for item in info['regions']:
 r=item['rect'];local=Image.open(output/f"packing-final-{item['scene']}-{item['width']}.png").convert('RGB');best=None
 for dx in [-1,0,1]:
  for dy in [-1,0,1]:
   x=round(r['x'])+dx;y=round(r['y'])+dy;part=im.crop((x,y,x+item['width'],y+round(r['height'])));err=sum(ImageStat.Stat(ImageChops.difference(part,local)).mean)/3
   if best is None or err<best['meanChannelDifference']:best={'offset':[dx,dy],'meanChannelDifference':err,'pixelStdDev':ImageStat.Stat(part).stddev}
 assert best['meanChannelDifference']<3,(item,best)
 assert min(best['pixelStdDev'])>25,(item,best)
 out.append({'scene':item['scene'],'width':item['width'],**best})
result={'kind':'final-PNG-versus-rendered-HTML','file':info['file'],'sha256':hashlib.sha256(sheet.read_bytes()).hexdigest(),'comparison':'Each exported phone region against independently opened layout-check HTML; permits <=1px raster alignment shift. Read-only pixels, not image edits.','comparisons':out,'deviceRun':False}
(output/'png-validation.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n');print(json.dumps(out,ensure_ascii=False))
