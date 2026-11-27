"""Extract the two existing brass blades; run only when refreshing the source art."""
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter
import numpy as np

source = Path(__file__).resolve().parents[2] / 'assets/art/journal-source/loading/brass-compass'
parts = source / 'needle'
spec = json.loads((parts / 'layout.json').read_text())
rose = Image.open(source / 'cockpit-title.png').convert('RGB').crop(spec['sourceBox'])
cx, cy = spec['pivot']
# Follow the two cast facets up to their intersection with the fixed diagonal rays.
blade = [(0,-44),(1.1,-41),(6.2,-12),(3.6,-7),(.4,0),(3.7,6),(6,12),
         (1.1,43),(0,45),(-1.1,43),(-6.2,12),(-3.9,6),(-.5,0),
         (-3.5,-7),(-6.7,-12),(-1.1,-41)]
mask = Image.new('L', (rose.width*8, rose.height*8))
ImageDraw.Draw(mask).polygon([((cx+x)*8,(cy+y)*8) for x,y in blade], fill=255)
mask = mask.resize(rose.size, Image.Resampling.LANCZOS)
footprint = mask.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(.55))
yy, xx = np.indices((rose.height, rose.width))
dx, dy = xx-cx, yy-cy
radius = np.hypot(dx, dy)
# Sample adjacent cloth at the same radius. This continues both traces of the
# stamped ring across the two vacated tips, including the imperfect lower arc.
side = np.where(dx<0,-1,1)
theta = np.radians(22.5)*side
donor_x = cx + np.sin(theta)*radius
donor_y = cy + np.where(dy<0,-1,1)*np.cos(theta)*radius
pixels = np.asarray(rose).astype(float)
def sample(x,y):
    ix, iy = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = (x-ix)[:,:,None], (y-iy)[:,:,None]
    ix, iy = np.clip(ix,0,rose.width-2), np.clip(iy,0,rose.height-2)
    return (pixels[iy,ix]*(1-fx)+pixels[iy,ix+1]*fx)*(1-fy)+(pixels[iy+1,ix]*(1-fx)+pixels[iy+1,ix+1]*fx)*fy
donor = sample(donor_x,donor_y)
# The center of the fixed rose remains under the actual pivot. Retain the
# side points beside it while clearing the vertical blade's printed shadow.
cloth = sample(cx+side*10,cy+np.where(dy<0,-1,1)*23)
blend = np.clip((radius-18)/5,0,1)[:,:,None]
donor = (1-blend)*cloth+blend*donor
# The surviving spokes meet in two narrow V's. Preserve their ridges when the
# blade lifts; the broader clean-up mask is only needed on the outer tips.
inner = np.clip((radius-16)/6,0,1)
coverage = ((1-inner)*np.asarray(mask)+inner*np.asarray(footprint))[:,:,None]/255
clean = np.rint(pixels+(donor-pixels)*coverage).clip(0,255)
Image.fromarray(clean.astype('uint8')).save(parts / 'dial-clean.png', optimize=True)
# Solve foreground alpha against the clean plate. This keeps soft brass edges
# without rotating a fringe of dark blue cloth along with the needle.
delta = pixels-clean
required = np.where(delta>=0, delta/np.maximum(1,255-clean), -delta/np.maximum(1,clean)).max(axis=2)
alpha = np.ceil(np.maximum(np.asarray(mask)/255,required)*255).clip(0,255)/255
color = np.rint(clean+delta/np.maximum(1/255,alpha[:,:,None])).clip(0,255)
sprite = np.dstack((color,alpha*255)).astype('uint8')
sprite[alpha==0]=0
Image.fromarray(sprite).save(parts / 'needle.png', optimize=True)
rejoined = Image.alpha_composite(Image.fromarray(clean.astype('uint8')).convert('RGBA'),Image.fromarray(sprite)).convert('RGB')
error = np.abs(np.asarray(rejoined).astype(int)-pixels)
assert error.max() <= 1, 'Parked needle must reconstruct the approved source'
