import json, os, sys
from PIL import Image, ImageDraw, ImageFont

ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT=os.environ.get('BRIDGE_SCREEN_DIR','/tmp/bridge-workshop-runtime')
APPROVED=os.path.join(ROOT,'docs/game-design/gameplay/bridge-workshop/ui-art/approved')
GROUPS={
 'b04-00-opening':'b04/00-opening','b04-01-upper':'b04/01-upper','b04-02-lower':'b04/02-lower','b04-03-invalid':'b04/03-invalid','b04-04-return':'b04/04-return','b04-05-two-routes':'b04/05-two-routes','b04-06-legal':'b04/06-legal','b04-07-ready':'b04/07-ready','b04-08-receipt':'b04/08-receipt',
 'b01-01-read':'b01-onboarding/01-read','b01-02-place':'b01-onboarding/02-place','b01-03-straighten':'b01-onboarding/03-straighten','b01-04-blocked':'b01-onboarding/04-blocked','b01-05-ready':'b01-onboarding/05-ready','b01-06-passed':'b01-onboarding/06-passed',
 'b01-hint-01-observe':'b01-hints/01-observe','b01-hint-02-relation':'b01-hints/02-relation','b01-hint-03-step':'b01-hints/03-step',
 'session-01-menu':'session/01-menu','session-02-guide-look':'session/02-guide-look','session-03-guide-place':'session/03-guide-place','session-04-guide-trial':'session/04-guide-trial','session-05-replay':'session/05-replay','session-06-undo':'session/06-undo','session-07-resume':'session/07-resume',
}
def font(size):
 for path in ('/System/Library/Fonts/PingFang.ttc','/System/Library/Fonts/STHeiti Light.ttc'):
  if os.path.exists(path):return ImageFont.truetype(path,size)
 return ImageFont.load_default()
def main():
 only=int(os.environ.get('BRIDGE_WIDTH','0') or 0)
 for (width,height) in [(320,568),(390,844)]:
  if only and width!=only:continue
  sheets=[]
  for index,(scene,prefix) in enumerate(GROUPS.items()):
   runtime_path=os.path.join(OUT,f'{scene}-{width}x{height}.png')
   approved_path=os.path.join(APPROVED,f'{prefix}-{width}x{height}-2x.png')
   runtime=Image.open(runtime_path).convert('RGB')
   approved=Image.open(approved_path).convert('RGB').resize((width,height),Image.Resampling.LANCZOS)
   comparison=Image.new('RGB',(width*2,height+24),'#f1e5cd')
   comparison.paste(runtime,(0,24));comparison.paste(approved,(width,24))
   draw=ImageDraw.Draw(comparison);draw.text((8,4),'运行原图',fill='#593c27',font=font(12));draw.text((width+8,4),'同尺寸认可稿',fill='#593c27',font=font(12))
   target=os.path.join(OUT,'comparisons',f'{scene}-{width}x{height}.png');comparison.save(target);sheets.append((scene,comparison))
  for group in range(5):
   subset=sheets[group*5:(group+1)*5]
   if not subset:continue
   scale=.5 if width==320 else .42
   cell_w=int(width*2*scale);cell_h=int((height+24)*scale)+24
   sheet=Image.new('RGB',(cell_w,cell_h*len(subset)),'#e8dcc4');draw=ImageDraw.Draw(sheet)
   for row,(scene,image) in enumerate(subset):
    sheet.paste(image.resize((cell_w,int((height+24)*scale)),Image.Resampling.LANCZOS),(0,row*cell_h+24));draw.text((8,row*cell_h+4),scene,fill='#593c27',font=font(12))
   sheet.save(os.path.join(OUT,'comparisons',f'contact-{group+1}-{width}.png'))
  extras=['b04-held-tray','b04-held-feedback','b04-trial-upper-2of3','b04-trial-lower-2of3','b04-trial-upper-3of3','b04-trial-lower-3of3','b04-hint-03-step','b04-straighten','layer-up-selected','layer-down-selected','b04-invalid-0deg','b04-invalid-90deg','b04-invalid-180deg','b04-invalid-270deg']
  for cut in ['overall','upper','lower']:
   for phase in ['upper','lower']:
    for count in ['2of3','3of3']:extras.append(f'trial-{cut}-{phase}-{count}')
  scale=.5 if width==320 else .42
  sheet=Image.new('RGB',(int(width*scale),int((height+24)*scale*len(extras))+24*len(extras)),'#e8dcc4');draw=ImageDraw.Draw(sheet)
  for row,scene in enumerate(extras):
   image=Image.open(os.path.join(OUT,f'{scene}-{width}x{height}.png')).convert('RGB');y=row*(int((height+24)*scale)+24);draw.text((8,y+4),scene+'（新增运行状态）',fill='#593c27',font=font(12));sheet.paste(image.resize((int(width*scale),int(height*scale)),Image.Resampling.LANCZOS),(0,y+24))
  sheet.save(os.path.join(OUT,'comparisons',f'additional-{width}.png'))
  os.makedirs(os.path.join(OUT,'details'),exist_ok=True)
  crops={
   'b04-held-feedback':(0,330,width,min(height,490)),
   'b04-03-invalid':(14,102,width-14,356 if width==320 else 556),
   'b01-01-read':(14,102,width-14,356 if width==320 else 556),
   'b01-04-blocked':(14,102,width-14,356 if width==320 else 556),
   'b04-straighten':(14,390 if width==320 else 620,width-14,534 if width==320 else 821),
   'b01-03-straighten':(14,390 if width==320 else 620,width-14,534 if width==320 else 821),
   'layer-up-selected':(120,300 if width==320 else 490,230 if width==320 else 275,350 if width==320 else 550),
   'layer-down-selected':(120,300 if width==320 else 490,230 if width==320 else 275,350 if width==320 else 550),
  }
  for scene,box in crops.items():
   image=Image.open(os.path.join(OUT,f'{scene}-{width}x{height}.png')).convert('RGB').crop(box);image.resize((image.width*2,image.height*2),Image.Resampling.NEAREST).save(os.path.join(OUT,'details',f'{scene}-{width}x{height}.png'))
  print(f'comparisons ready: {width}x{height}')
if __name__=='__main__':main()
