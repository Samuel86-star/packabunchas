"""Package the approved window, exterior and controls independently of the dock."""
from pathlib import Path
import sys
from PIL import Image, ImageEnhance
from compass_art import Compass

root = Path(__file__).resolve().parents[2]
sources = root / 'assets/art/journal-source/loading/brass-compass'
dest = Path(sys.argv[1])
dest.mkdir(exist_ok=True)
# The window and cabin share one transform and opacity throughout arrival.
# Keep their editable source layers; flatten only the immutable runtime plate.
plate = Image.new('RGBA', (640, 1136), '#142028')
plate.paste(Image.open(sources / 'berth.png').convert('RGB').resize((640, 640), Image.Resampling.LANCZOS), (0, 0))
compass = Compass()
plate.alpha_composite(compass.parked_cockpit().resize(plate.size, Image.Resampling.LANCZOS))
# Embed only the small reassembled dial poses below the approved frame. All
# poses arrive in the same decode, including on a failed subpackage request.
compass.sheet(plate).save(dest / 'porthole.jpg', quality=94, subsampling=0, optimize=True)
for retired in ('berth.jpg', 'cockpit.png'):
    (dest / retired).unlink(missing_ok=True)
button = Image.open(root / 'assets/art/p1/loading-button.png').convert('RGBA').resize((320, 101), Image.Resampling.LANCZOS)
muted = ImageEnhance.Brightness(ImageEnhance.Color(button.convert('RGB')).enhance(.16)).enhance(.60)
muted.putalpha(button.getchannel('A'))
muted.save(dest / 'muted.png', optimize=True)

# The right end of the approved track is empty. Mirror it to reconstruct
# the empty left cap and retain the copper tips without baking in progress.
status = Image.open(sources / 'status.png').convert('RGBA')
track = status.crop((219, 1362, 741, 1386))
cap = track.crop((track.width - 40, 0, track.width, track.height))
empty = track.crop((track.width - 41, 0, track.width - 40, track.height))
track.paste(empty.resize(track.size), (0, 0))
track.paste(cap.transpose(Image.Transpose.FLIP_LEFT_RIGHT), (0, 0))
track.paste(cap, (track.width - cap.width, 0))
track.save(dest / 'track.png')
