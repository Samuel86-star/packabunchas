from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
from functools import lru_cache
import argparse
import itertools
import json
import math
import os
data = json.loads(Path(__file__).with_name('scenes.json').read_text())
F = os.environ.get('PACKING_LOFI_FONT', '/System/Library/Fonts/Hiragino Sans GB.ttc')
S=2
tray_metrics=[]
BG='#f4f1e9'; PAPER='#fffcf5'; INK='#262d2a'; MUTED='#606861'; LINE='#aaa397'; DEEP='#294b47'; TEAL='#dce8e3'; RUST='#963b2b'; SAND='#eee2ce'; CELL='#f5f2ea'
colors=dict(A='#a9c6af',B='#e5ca91',C='#c6b8d8',D='#e1b0a8',E='#acc3d2',F='#d0adc2',G='#c5d0a6')
@lru_cache(None)
def font(sz,b=0):return ImageFont.truetype(F,round(sz*S),index=b)
def rc(t):return tuple(round(x*S) for x in t)
class Ink:
 def __init__(self,w,h,bg=BG):
  self.im=Image.new('RGB',(w*S,h*S),bg);self.d=ImageDraw.Draw(self.im)
 def box(self,x,y,w,h,fill=PAPER,edge=LINE,r=8,stroke=1):
  self.d.rounded_rectangle(rc((x,y,x+w,y+h)),round(r*S),fill,edge,width=max(1,round(stroke*S)))
 def line(self,pts,fill=LINE,stroke=1):self.d.line([rc(p) for p in pts],fill=fill,width=round(stroke*S),joint='curve')
 def text(self,x,y,t,sz=14,color=INK,b=0,a='la'):
  self.d.text(rc((x,y)),t,font=font(sz,b),fill=color,anchor=a)
 def wrap(self,x,y,t,maxw,sz=14,color=MUTED,leading=None):
  step=leading or sz+7
  for para in t.split('\n'):
   row=''
   for ch in para:
    if row and (font(sz).getlength(row+ch)/S>maxw):
     self.text(x,y,row,sz,color);y+=step;row=''
    row+=ch
   self.text(x,y,row,sz,color);y+=step
  return y
 def button(self,x,y,w,h,t,active=True,major=False,sz=13):
  self.box(x,y,w,h,DEEP if major and active else PAPER if active else '#eae8e1',DEEP if major and active else LINE,7)
  c=PAPER if major and active else INK if active else '#777a74';cx=x+w/2;cy=y+h/2
  if t in ('〈','‹','›'):
   v=1 if t=='›' else -1
   self.line([(cx-v*4,cy-8),(cx+v*4,cy),(cx-v*4,cy+8)],c,2)
  elif t in ('↻','↶'):
   v=1 if t=='↻' else -1
   self.line([(cx-v*7,cy+5),(cx-v*9,cy-1),(cx-v*6,cy-7),(cx,cy-9),(cx+v*7,cy-5),(cx+v*9,cy+3)],c,2)
   self.line([(cx+v*3,cy),(cx+v*9,cy+4),(cx+v*12,cy-2)],c,2)
  else:self.text(cx,cy,t,sz,c,0,'mm')
 def dash(self,x,y,w,h,col=DEEP):
  for k in range(0,int(w),8):
   for yy in (y,y+h):self.line([(x+k,yy),(min(x+k+4,x+w),yy)],col,2)
  for k in range(0,int(h),8):
   for xx in (x,x+w):self.line([(xx,y+k),(xx,min(y+k+4,y+h))],col,2)
 def poly(self,cells,x,y,u,fill,edge):
  edges=set()
  for a,b in cells:
   q=[(a,b),(a+1,b),(a+1,b+1),(a,b+1)]
   for i in range(4):
    v,z=q[i],q[(i+1)%4]
    if (z,v) in edges:edges.remove((z,v))
    else:edges.add((v,z))
  boundary=dict(edges)
  start=min(boundary);p=start;pts=[]
  while True:
   pts.append((x+p[0]*u,y+p[1]*u));p=boundary[p]
   if p==start:break
   if len(pts)>len(boundary):raise ValueError(cells)
  self.d.polygon([rc(p) for p in pts],fill=fill)
  self.line(pts+[pts[0]],edge,1.5)
 def piece(self,p,x,y,u,selected=False):
  c=p['cells'];self.poly(c,x,y,u,colors[p['id']],DEEP if selected else MUTED)
  a,b=min(c,key=lambda q:(q[0]-sum(v[0] for v in c)/len(c))**2+(q[1]-sum(v[1] for v in c)/len(c))**2)
  fx=x+(a+.5)*u;fy=y+(b+.5)*u
  for xx in (fx-.11*u,fx+.11*u):
   self.d.ellipse(rc((xx-1,fy-2,xx+1,fy)),fill=INK)
  self.d.arc(rc((fx-.13*u,fy-1,fx+.13*u,fy+5)),5,175,INK,width=S)
  if p.get('fixed') or p.get('heavy'):
   ax,by=c[0];self.box(x+ax*u+1,y+by*u+1,14,14,PAPER,MUTED,3);self.text(x+ax*u+8,y+by*u+8,'固' if p.get('fixed') else '重',9,INK,0,'mm')
 def grid(self,st,x,y,u,ghost=None,bad=False):
  mask=set(map(tuple,st['board']))
  for b in range(st['height']):
   for a in range(st['width']):
    xx,yy=x+a*u,y+b*u
    self.box(xx,yy,u,u,CELL if (a,b) in mask else '#d7d3c9',LINE,0)
    if (a,b) not in mask:
     self.line([(xx+5,yy+u-5),(xx+u-5,yy+5)])
  for ca in st['cabins']:
   self.box(x+ca['x']*u,y+ca['y']*u,ca['size']*u,ca['size']*u,None,DEEP,1,2)
  for p in st['pieces']:
   if p['on']:self.piece(p,x,y,u)
  if ghost:
   for a,b in ghost:self.dash(x+a*u+2,y+b*u+2,u-4,u-4,RUST if bad else DEEP)
 def paste(self,other,x,y):self.im.paste(other.im,rc((x,y)))

# Geometry in logical pixels. The art establishes proportions; heights are
# redistributed for portrait viewports and the required 44 px control targets.
P04={
 320:dict(nav=35,goal=(11,64,298,44),ship=(10,112,300,216),cell=50,boardY=151,note=(26,332,268,24),pocket=(11,345,298,100),unit=27.5,feet=438,tools=(11,451,298,102),row=(19,454,282,44)),
 390:dict(nav=42,goal=(14,72,362,67),ship=(8,141,374,317),cell=62,boardY=228,note=(38,471,314,26),pocket=(14,512,362,172),unit=39,feet=648,tools=(13,697,364,124),row=(26,706,338,52)),
 430:dict(nav=46,goal=(15,80,400,73),ship=(9,155,412,349),cell=68,boardY=251,note=(41,519,348,29),pocket=(15,564,400,189),unit=43,feet=714,tools=(14,768,402,137),row=(29,778,372,56)),
}
CABIN='#e6d7bc'; EDGE='#907d68'; WATER='#3d5f57'; SEAM='#a5b9ab'; FILL='#ead8bd'
def ellipse(f,x,y,w,h,fill=None,edge=EDGE,stroke=1):
 f.d.ellipse(rc((x,y,x+w,y+h)),fill,edge,width=round(stroke*S))
def polygon(f,pts,fill,edge=EDGE,stroke=1):
 f.d.polygon([rc(p) for p in pts],fill=fill)
 f.line(pts+[pts[0]],edge,stroke)
def icon(f,t,x,y,u,c=INK):
 def line(pts):f.line([(x+a*u,y+b*u) for a,b in pts],c,1.55)
 if t=='back':line([(.22,-.38),(-.23,0),(.22,.38)])
 elif t=='menu':
  for v in (-.29,0,.29):line([(-.46,v),(.46,v)])
 elif t=='look':
  ellipse(f,x-u*.38,y-u*.42,u*.63,u*.63,None,c,1.55)
  line([(.17,.12),(.43,.39)])
 elif t=='undo':
  line([(-.35,-.1),(.12,-.1),(.29,.02),(.33,.17),(.23,.33)])
  line([(-.11,-.34),(-.37,-.10),(-.11,.13)])
 elif t=='rotate':
  line([(-.34,-.12),(-.20,-.34),(.03,-.40),(.30,-.26),(.36,.02)])
  line([(.16,-.06),(.36,.13),(.47,-.10)])
  f.box(x-u*.33,y+u*.09,u*.28,u*.28,None,c,0,1.35)
 elif t=='hint':
  f.box(x-u*.29,y-u*.27,u*.58,u*.58,'#f9ecce',c,3,1.3)
  line([(-.30,-.28),(-.16,-.41),(.16,-.41),(.30,-.28)])
  line([(-.33,.32),(.33,.32)])
  line([(0,-.17),(0,.18)])
 elif t=='ship':
  f.box(x-u*.45,y-u*.24,u*.9,u*.62,CABIN,c,5)
  f.box(x-u*.28,y-u*.1,u*.56,u*.33,WATER,c,2)
  line([(-.21,-.25),(0,-.40),(.21,-.25)])
def p04_piece(f,p,x,y,u,selected=False):
 cells=set(map(tuple,p['cells']))
 edges=set()
 for a,b in cells:
  corners=[(a,b),(a+1,b),(a+1,b+1),(a,b+1)]
  for j,v in enumerate(corners):
   n=corners[(j+1)%4]
   if (n,v) in edges:edges.remove((n,v))
   else:edges.add((v,n))
 nxt=dict(edges);v0=min(nxt);v=v0;vertices=[]
 while True:
  a,b=v;vertices.append((x+a*u,y+b*u));v=nxt[v]
  if v==v0:break
 radius=min(5,u*.16);curve=[]
 for j,(px,py) in enumerate(vertices):
  ax,ay=vertices[j-1];bx,by=vertices[(j+1)%len(vertices)]
  def limit(dx,dy):
   dd=math.hypot(dx,dy)
   return (px+dx*radius/dd,py+dy*radius/dd)
  sx,sy=limit(ax-px,ay-py);tx,ty=limit(bx-px,by-py)
  for i in range(6):
   q=i/5;d=1-q
   curve.append((d*d*sx+2*d*q*px+q*q*tx,d*d*sy+2*d*q*py+q*q*ty))
 polygon(f,curve,colors[p['id']],DEEP if selected else MUTED,2 if selected else 1.25)
 minx=min(a for a,b in cells);miny=min(b for a,b in cells)
 face={'A':(1.45,.53),'B':(1.55,1.49),'C':(1,1)}[p['id']]
 fx=x+(minx+face[0])*u;fy=y+(miny+face[1])*u
 for dx in (-.14,.14):
  f.d.ellipse(rc((fx+dx*u-u*.037,fy-u*.091,fx+dx*u+u*.037,fy+u*.009)),fill=INK)
  f.d.ellipse(rc((fx+dx*1.65*u-u*.061,fy+u*.037,fx+dx*1.65*u+u*.061,fy+u*.095)),fill='#cf8e83')
 f.d.arc(rc((fx-u*.115,fy-u*.043,fx+u*.115,fy+u*.158)),20,160,INK,width=max(2,S))
def edit_tools(f,w,y,height,undo_on,hint_on=True):
 button_w=96 if w==320 else 108
 group_w=2*button_w+8
 left=(w-group_w)/2
 assert button_w>=44 and height>=44 and left-7>=12
 f.box(left-7,y-4,group_w+14,height+8,'#d2bb9d',EDGE,13,1.5)
 for i,(label,which,on) in enumerate((('撤销','undo',undo_on),('提示','hint',hint_on))):
  x=left+i*(button_w+8)
  color=INK if on else '#716b5d'
  f.box(x,y,button_w,height,'#eee0c7' if on else '#ddcdb4',EDGE,11)
  icon(f,which,x+button_w/2,y+height*.33,18,color)
  f.text(x+button_w/2,y+height*.73,label,13,color,0,'mm')
  if on and isinstance(f,Frame):f.hit.append((x,y,button_w,height,label))

def p04_phone(name,w,h,selected=None,note=None,ghost=None,bad=False,mobile=False):
 st=data[name];L=P04[w];small=w==320
 f=Ink(w,h,'#ede9df')
 f.box(0,0,w-1,h-1,None,LINE,0)
 gy=L['nav'];gx,yy,gw,gh=L['goal']
 icon(f,'back',gx+23,gy,21);icon(f,'menu',gx+74,gy,19)
 cW=77 if small else 86
 f.box(w-gx-cW,gy-12,cW,24,None,LINE,12)
 f.text(w-gx-cW/2,gy,'微信胶囊',10,MUTED,0,'mm')
 f.box(gx,yy,gw,gh,PAPER,EDGE,13)
 icon(f,'ship',gx+(35 if small else 45),yy+gh/2,32 if small else 47,EDGE)
 xTitle=gx+(64 if small else 89);dx=gx+gw*(.735 if small else .735)
 f.line([(dx,yy+8),(dx,yy+gh-8)],LINE,1)
 f.text(xTitle,yy+gh*.31,'P04 · 船舱拼装',17 if small else 23,INK,1,'lm')
 f.text(xTitle,yy+gh*.73,'让所有伙伴登船',10 if small else 13,MUTED,0,'lm')
 count=sum(bool(p['on']) for p in st['pieces']);rx=(dx+gx+gw)/2
 f.text(rx,yy+gh*.30,'已登船',11 if small else 14,INK,0,'mm')
 f.text(rx,yy+gh*.72,f'{count} / 3',17 if small else 22,INK,1,'mm')
 sx,sy,sw,sh=L['ship'];cx=w/2;u=L['cell'];bx=cx-2*u;by=L['boardY'];bottom=by+3*u
 # One continuous ship silhouette. The two lanterns attach to its shoulders.
 v=w/390;frameTop=by-8;shoulderY=by-22*v
 domeTop=sy+8*v
 ellipse(f,cx-sw*.23,domeTop,sw*.46,shoulderY+16*v-domeTop,'#c5c7ae',EDGE,1.4)
 ellipse(f,cx-6*v,sy,12*v,12*v,CABIN,EDGE,1.2)
 for x in (sx+sw*.12,sx+sw*.88):
  ly=max(sy+5*v,shoulderY-24*v)
  f.box(x-10*v,ly+4*v,20*v,31*v,FILL,EDGE,7*v)
  f.box(x-12*v,ly+2*v,24*v,5*v,CABIN,EDGE,2*v)
  f.box(x-5*v,ly+11*v,10*v,13*v,PAPER,EDGE,4*v)
 f.box(sx,frameTop-3*v,sw,bottom-frameTop+14*v,CABIN,EDGE,48*v,1.5)
 crownH=min(47*v,(by-sy)*.68)
 profile=[(-.47,.1),(-.455,-.28),(-.40,-.62),(-.30,-.84),(-.17,-.97),(0,-1),(.17,-.97),(.30,-.84),(.40,-.62),(.455,-.28),(.47,.1)]
 polygon(f,[(cx+sw*xx,by+crownH*yy) for xx,yy in profile],CABIN,EDGE,1.35)
 f.line([(sx+35*v,by-9*v),(sx+sw-35*v,by-9*v)],EDGE,1)
 badgeY=by-21*v
 ellipse(f,cx-12*v,badgeY-12*v,24*v,24*v,FILL,EDGE,1.2)
 points=[(cx+math.sin(i*math.pi/5)*(7 if i%2==0 else 3.4)*v,badgeY-math.cos(i*math.pi/5)*(7 if i%2==0 else 3.4)*v) for i in range(10)]
 polygon(f,points,'#b99461',EDGE)
 for x in (sx+sw*.078,sx+sw*.922):
  ellipse(f,x-11*v,by+u*1.03,22*v,34*v,'#a8b6a5',EDGE,1.4)
  f.box(x-5*v,bottom-30*v,10*v,15*v,FILL,EDGE,3*v)
  for offset in (5,9):f.line([(x-2.5*v,bottom+(-30+offset)*v),(x+2.5*v,bottom+(-30+offset)*v)],EDGE)
 f.box(bx-7*v,by-7*v,4*u+14*v,3*u+14*v,FILL,EDGE,12*v,1.4)
 f.box(bx,by,4*u,3*u,WATER,DEEP,1,1.4)
 for i in range(1,4):f.line([(bx+i*u,by),(bx+i*u,bottom)],SEAM,1)
 for i in range(1,3):f.line([(bx,by+i*u),(bx+4*u,by+i*u)],SEAM,1)
 for p in st['pieces']:
  if p['on']:
   f.poly(p['cells'],bx,by,u,colors[p['id']],DEEP)
   a,b=p['cells'][0];fx=bx+(a+.5)*u;fy=by+(b+.5)*u
   for d in (-4,4):ellipse(f,fx+d-1,fy-3,2,3,INK,INK)
   f.d.arc(rc((fx-4,fy-1,fx+4,fy+5)),18,162,INK,width=S)
 if ghost:
  for a,b in ghost:f.dash(bx+a*u+2,by+b*u+2,u-4,u-4,'#e6a485' if bad else '#f8f1dd')
 rampY=bottom+8*v;rampEnd=sy+sh
 ramp=[(cx-u*1.62,rampY),(cx+u*1.62,rampY),(cx+u*1.95,rampEnd),(cx-u*1.95,rampEnd)]
 polygon(f,ramp,'#c6ae8b',EDGE,1.2)
 for a in (-1.3,1.3):f.line([(cx+u*a,rampY),(cx+u*a*1.20,rampEnd)],EDGE,1.4)
 if note:
  nx,ny,nw,nh=L['note'];f.box(nx,ny,nw,nh,'#f4e0d8' if bad else SAND,EDGE,8)
  f.text(w/2,ny+nh/2,note,12 if small else 15,RUST if bad else INK,0,'mm')
 px,py,pw,ph=L['pocket']
 x,y,rw,rh=L['row']
 shift=h-16-rh-y
 py+=shift
 if mobile:py-=24;ph+=24
 f.box(px,py,pw,ph,'#c8ad8b',EDGE,15,1.4)
 f.box(px+6,py+7,pw-12,ph-13,PAPER,EDGE,12)
 labelW=138 if small else 167;labelH=20 if small else 27
 f.box(cx-labelW/2,py-3,labelW,labelH,FILL,EDGE,9)
 f.text(cx,py-3+labelH/2,f'候船口袋 · {3-count} 位',13 if small else 17,INK,1,'mm')
 content_top=py-3+labelH+1
 content_bottom=py+ph-7-(24 if mobile else 0)
 u=min(L['unit'],(content_bottom-content_top-2)/2)
 space={320:16,390:12,430:14}[w]
 origin=cx-4*u-space
 pocket_center=py+7+(ph-13)/2 if mobile else (content_top+content_bottom)/2
 for i,p in enumerate(st['pieces']):
  ww=u*(3 if i<2 else 2);yy=pocket_center-u
  if p['on']:f.box(origin,yy,ww,2*u,None,LINE,7)
  else:
   p04_piece(f,p,origin,yy,u,p['id']==selected)
   if mobile:tray_metrics.append(dict(scene=name,width=w,page=0,piece=p['id'],paper=[py+7,py+ph-6],outline=[yy,yy+2*u],unit=u,selected=p['id']==selected))
  origin+=ww+space
 tx,ty,tw,_=L['tools']
 y+=shift
 if mobile:
  if count<3:f.text(cx,py+ph-15,'- 拖伙伴登船 -',12,'#79583f',0,'mm')
  edit_tools(f,w,y,rh,bool(st['moves']))
  return f
 f.box(tx,y-4,tw,rh+8,'#d2bb9d',EDGE,13,1.5)
 gap=8;bw=(rw-2*gap)/3
 for i,(text,ic,active) in enumerate([('撤销','undo',bool(st['moves'])),('旋转','rotate',bool(selected)),('提示','hint',True)]):
  xx=x+i*(bw+gap);color=INK if active else '#716b5d'
  f.box(xx,y,bw,rh,'#eee0c7' if active else '#ddcdb4',EDGE if active else '#a69884',11)
  icon(f,ic,xx+bw/2,y+rh*.33,17 if small else 21,color)
  f.text(xx+bw/2,y+rh*.72,text,12 if small else 15,color,0,'mm')
 return f


parser = argparse.ArgumentParser(description='Generate packing product wireframes from replay fixtures.')
parser.add_argument('--output', type=Path, required=True)
DEST = parser.parse_args().output
DEST.mkdir(parents=True, exist_ok=True)

H={320:568,390:844,430:932}

PARCH='#f0dfbf'; AMBER='#ddc19c'; EDGE='#9c8264'; WASH='#e7ede5'; BAD='#f3dfd3'
checks=[]
class Frame(Ink):
 def __init__(self,w):
  super().__init__(w,H[w],WASH); self.w=w;self.h=H[w];self.hit=[]
 def action(self,x,y,w,h,label,on=True,major=False,sz=12,which=None):
  assert font(sz,0).getlength(label)/S<=w-8,(label,w)
  assert w>=44 and h>=44,(label,w,h)
  assert x>=12 and x+w<=self.w-12 and y>=12 and y+h<=self.h-16,(label,x,y,w,h)
  if on:self.hit.append((x,y,w,h,label))
  if which:
   self.box(x,y,w,h,DEEP if major and on else PAPER if on else '#eae8e1',DEEP if major else LINE,8)
   color=PAPER if major and on else INK if on else MUTED
   icon(self,which,x+w/2,y+h/2,19,color)
  else:self.button(x,y,w,h,label,on,major,sz)
 def lock(self,x,y,w,label,held,on=True):
  self.action(x,y,w,44,'',on,held)
  cx,cy=x+w/2-16,y+22
  col=PAPER if held and on else DEEP if on else MUTED
  self.d.arc(rc((cx-3,cy-7,cx+3,cy+1)),185,360,col,width=2*S)
  self.box(cx-5,cy-1,10,7,None,col,2)
  self.text(x+w/2+7,cy,label,11,col,0,'mm')
 def dim(self):
  self.im=Image.blend(self.im,Image.new('RGB',self.im.size,'#243e39'),.56)
  self.d=ImageDraw.Draw(self.im);self.hit=[]
 def check(self,name):
  for a,b in itertools.combinations(self.hit,2):
   x,y,w,h,la=a;X,Y,W,H,lb=b
   dx=max(x-X-W,X-x-w);dy=max(y-Y-H,Y-y-h)
   close_rotate=(la=='旋转' and lb.startswith('伙伴 ')) or (lb=='旋转' and la.startswith('伙伴 '))
   assert max(dx,dy)>=(1.99 if close_rotate else 7.99),(name,la,lb,a,b,dx,dy)
  checks.append((name,self.w,len(self.hit)))

def center(f,y,label,size=12,c=INK,b=0):
 f.text(f.w/2,y,label,size,c,b,'mm')
def group(f,y,items,margin=22,major=0,sizes=None):
 gap=8
 if sizes is None:sizes=[(f.w-2*margin-gap*(len(items)-1))/len(items)]*len(items)
 x=margin
 for i,(it,w) in enumerate(zip(items,sizes)):
  label,on=it
  f.action(x,y,w,44,label,on,i==major,12 if len(items)>2 else 13)
  x+=w+gap
def modals(f,kind,st,prefs):
 f.dim();w=f.w;h=f.h;m=20 if w==320 else 30;ww=w-2*m
 menu=kind=='menu'
 if menu:
  title='菜单';hh=318
 else:
  title='重玩本关'
  count=sum(p['on'] for p in st['pieces'])
  lines=(f"P{st['id']:02d} · 已登船 {count}/{len(st['pieces'])}",'本局摆放和撤销将清空','已得通关和收藏保留')
  hh=116+21*len(lines)
 y=(h-hh)/2
 f.box(m-2,y-2,ww+4,hh+4,'#c7a786',EDGE,16,2)
 f.box(m+5,y+5,ww-10,hh-10,PARCH,EDGE,12)
 center(f,y+31,title,17,DEEP,1)
 if menu:
  for i,(lab,on) in enumerate(zip(('音乐','音效','减少动态效果'),prefs)):
   xx=m+17;yy=y+54+i*52;span=ww-34
   f.hit.append((xx,yy,span,44,lab))
   f.line([(xx,yy+44),(xx+span,yy+44)],'#c4ac8a')
   f.text(xx+8,yy+22,lab,14,INK,0,'lm')
   right=xx+span-8
   f.box(right-48,yy+11,48,22,'#d2b48c' if on else '#e3d6c1',EDGE,11)
   dx=right-(12 if on else 36)
   ellipse(f,dx-7,yy+15,14,14,PAPER,EDGE,1)
   f.text(right-57,yy+22,'开' if on else '关',13,INK,0,'rm')
  group(f,y+210,[('玩法说明',True),('重玩本关',True)],margin=m+17,major=-1)
  f.action(m+17,y+262,ww-34,44,'继续游戏',True,True,15)
 else:
  for i,t in enumerate(lines):
   assert font(13).getlength(t)/S<=ww-36,(kind,t)
   center(f,y+57+i*21,t,13)
  group(f,y+hh-57,[('取消',True),('重玩',True)],margin=m+17)

def draw_board(f,st,bx,by,u,ghost=None,selected=None):
 f.grid(st,bx,by,u,ghost)
 for i,ca in enumerate(st['cabins']):
  xx=bx+ca['x']*u;yy=by+ca['y']*u;side=ca['size']*u
  if i==st.get('held'):f.dash(xx+1,yy+1,side-2,side-2,DEEP)
  else:f.box(xx,yy,side,side,None,DEEP,0,1.7)
 if selected:
  for p in st['pieces']:
   if p['id']==selected and p['on']:
    for a,b in p['cells']:f.dash(bx+a*u+3,by+b*u+3,u-6,u-6,'#94602f')

def phone(k,w=320,*,phase='',modal='',page=0,note=None,paper=None,preview=None,block=None,near=False,selected=None,collision=None,loc=False,ghost=None,touch=False,prefs=(True,True,False),hint_layout=False,hint_piece=None,pc=False,coach=None,focus=(),reject=None,preview_side=0,seam=None,direction_mark=False,mobile=False,swipe=False):
 st=data[k];f=Frame(w);h=f.h;compact=w==320;cx=w/2
 nav={320:12,390:31,430:36}[w]
 edit=phase in ('','turning','drag')
 accepts_input=phase==''
 f.action(14,nav,44,44,'返回',True,which='back')
 f.action(66,nav,44,44,'菜单',edit,which='menu')
 if not edit:f.text(88,nav+39,'停用',9,MUTED,0,'mm')
 if not pc:
  f.box(w-94,nav+8,80,28,None,LINE,14)
  f.text(w-54,nav+22,'微信胶囊',10,MUTED,0,'mm')
 if phase=='flight':
  f.action(118,nav,min(w-220,102),44,'跳过起飞',True,False,12)
 goal=nav+50
 f.box(14,goal,w-28,44,PAPER,EDGE,10)
 f.line([(w-93,goal+6),(w-93,goal+38)],LINE)
 f.text(27,goal+13,f"P{st['id']:02d} · 船舱拼装",15,DEEP,1,'lm')
 f.text(27,goal+32,'让所有伙伴登船',11,INK,0,'lm')
 count=sum(p['on'] for p in st['pieces'])
 f.text(w-54,goal+11,'已登船',10,MUTED,0,'mm')
 f.text(w-54,goal+30,f'{count}/{len(st["pieces"])}',16,DEEP,1,'mm')
 dock=h-{320:60,390:88,430:96}[w]
 paged=sum(not p.get('fixed') for p in st['pieces'])>3 and count<len(st['pieces'])
 ph=((139 if pc else 126) if paged else 77)+(0 if compact else 34)
 py=dock-8-ph
 board_pocket_y=py
 if mobile and count<len(st['pieces']):py-=24;ph+=24
 tray_extra=0
 if mobile and sum(not p['on'] and not p.get('fixed') for p in st['pieces'])>3:
  # Keep the full paper centre stable through selection and paging while reserving 44 px above a partner.
  tray_extra=max(0,(194 if compact else 198)-ph)
  py-=tray_extra;ph+=tray_extra
 if edit and mobile:
  edit_tools(f,w,dock,44,accepts_input and bool(st['moves']),accepts_input)
 else:
  f.box(14,dock-4,w-28,52,AMBER,EDGE,13)
 if edit and not mobile:
  can_rotate=bool(selected and not any(
      p['id']==selected and (p.get('fixed') or p.get('heavy')) for p in st['pieces']))
  group(f,dock,[('撤销',accepts_input and bool(st['moves'])),
                ('旋转',accepts_input and can_rotate),('提示',accepts_input)],major=-1)
 elif phase=='saved':
  group(f,dock,[('观看起飞',True),('返回航线',True)])
 elif phase=='flight':
  f.action(24,dock,w-48,44,'返回航线',major=True,sz=14)
 elif not edit:
  center(f,dock+22,'全员就位',14,DEEP,1)
 f.box(14,py,w-28,ph,AMBER,EDGE,11)
 f.box(20,py+4,w-40,ph-8,PAPER,EDGE,8)
 title='全员已登船' if count==len(st['pieces']) else '候船口袋 · '+str(len(st['pieces'])-count)+' 位'
 if mobile:
  # Match P04's centred paper nameplate without moving the partner row.
  labelW=138 if compact else 167;labelH=20 if compact else 27
  f.box(cx-labelW/2,py-3,labelW,labelH,FILL,EDGE,9)
  f.text(cx,py-3+labelH/2,title,13 if compact else 17,INK,1,'mm')
 else:center(f,py+14,title,12,DEEP,1)
 mov=[p for p in st['pieces'] if not p.get('fixed')]
 slots=mov.copy()
 if mobile:
  slots=[None if p['on'] else p for p in mov]
  for i,partner in enumerate(slots):
   if partner is not None:continue
   next_page=i-i%3+3
   for j in range(next_page,len(slots)):
    if slots[j] is not None:
     slots[i],slots[j]=slots[j],None
     break
 page_count=max(1,math.ceil(max((i+1 for i,p in enumerate(slots) if p is not None),default=0)/3))
 assert 0<=page<page_count
 current=slots[page*3:page*3+3]
 if paged and page_count>1:
  yy=py+ph-(51 if pc else 41)
  if pc:
   f.action(24,yy,44,44,'‹',page>0 and accepts_input,sz=20)
   f.action(w-68,yy,44,44,'›',page+1<page_count and accepts_input,sz=20)
  else:
   if not mobile:f.box(28,yy,w-56,21,'#f5ebd9',None,8)
   for side in (-1,1):
    neighbour=page+side
    if 0<=neighbour<page_count:
     piece=next((p for p in slots[neighbour*3:neighbour*3+3] if p and not p['on']),None)
     if piece:
      f.box(21 if side<0 else w-29,py+ph/2-11.5 if mobile else py+42,8,23,colors[piece['id']],LINE,3)
  if mobile:
   # Whole circles, including their outline, sit inside the light paper.
   cue_y=py+16;cue_color='#79583f'
   title='候船口袋 · '+str(len(st['pieces'])-count)+' 位'
   for i in range(page_count):
    x=w-38-(page_count-1-i)*14
    r=3.5
    assert 20+8<=x-r and x+r<=w-20-8
    assert py+4+8<=cue_y-r and cue_y+r+8<=py+32
    assert cx+labelW/2+8<=x-r
    ellipse(f,x-r,cue_y-r,2*r,2*r,cue_color if i==page else PAPER,cue_color,1.5)
  else:
   for i in range(page_count):
    x=cx+(i-(page_count-1)/2)*16
    ellipse(f,x-3,py+ph-16,6,6,DEEP if i==page else PAPER,DEEP)
    if loc and i==1:
     ellipse(f,x-6,py+ph-19,12,12,None,RUST,1)
  if swipe:
   start=(w-45,yy+12);end=(42,yy+12)
   ellipse(f,start[0]-5,start[1]-5,10,10,None,DEEP,1.5)
   f.line([(start[0]-5,start[1]),end],DEEP,1.5)
   f.line([(end[0]+8,end[1]-5),end,(end[0]+8,end[1]+5)],DEEP,1.5)
  if not any(p and not p['on'] for p in current):
   f.text(cx+64,py+49,'本页暂无伙伴',13,MUTED,0,'mm')
 roster=mov[page*3:page*3+3]
 original={q['id']:q for q in data.get('p'+str(st['id']),st)['pieces']}
 def extent(q):
  c=q['cells']
  return max(x for x,y in c)-min(x for x,y in c)+1,max(y for x,y in c)-min(y for x,y in c)+1
 slotTop=py+(23 if paged else 21)
 slotBottom=(py+ph-(59 if pc else 49)) if paged else (py+ph-4)
 if mobile and count<len(st['pieces']):slotBottom-=24+tray_extra
 slotHeight=slotBottom-slotTop
 assert slotHeight>=50 and (not paged or slotHeight>=52)
 slotCy=py+ph/2 if mobile else (slotTop+slotBottom)/2
 fit_pieces=roster+[p for p in current if p] if mobile and roster else mov
 longest=max(max(extent(q)) for q in fit_pieces)
 u=min((slotHeight-8)/longest,{320:22,390:24,430:27}[w])
 if mobile and roster:
  # Three fixed columns on the light paper; a page with fewer waiting partners centres that group.
  paper_left=20;paper_width=w-40
  slot_width=paper_width/3
  widths=[slot_width]*3
  u=min(u,(slot_width-12)/longest)
  current=[p for p in current if p]
  left=paper_left+(paper_width-slot_width*len(current))/2
  gap=0
 else:
  widths=[max(44,max(extent(original[q['id']]))*u+12) for q in roster]
  gap=8
 if roster and not mobile:
  ends=[(ww-extent(original[q['id']])[0]*u)/2 for q,ww in zip(roster,widths)]
  left=cx-(sum(widths)+8*(len(roster)-1))/2+(ends[-1]-ends[0])/2
  first_ink=left+ends[0]
  last_ink=left+sum(widths)+8*(len(roster)-1)-ends[-1]
  assert abs((first_ink+last_ink)/2-cx)<.001
  assert left>=22 and left+sum(widths)+8*(len(roster)-1)<=w-22
 pocket_rotation=None
 piece_bottoms=[]
 for p,sw in zip(current,widths):
  xx=left+sw/2
  if not p:
   left+=sw+gap
   continue
  if p['id']==selected and not p['on']:f.box(left,slotCy-slotHeight/2 if mobile else slotTop,sw,slotHeight,None,DEEP,7)
  if p['on']:
   f.box(left+4,slotTop+3,sw-8,slotHeight-6,None,LINE,7)
  else:
   a,b=extent(p)
   assert a*u<=sw-6 and b*u<=slotHeight-8
   min_y=min(y for x,y in p['cells'])
   draw_y=slotCy-(min_y+b/2)*u
   f.piece(p,xx-a*u/2,draw_y,u,p['id']==selected)
   if mobile:
    shape_top=draw_y+min_y*u;shape_bottom=shape_top+b*u
    assert abs((shape_top+shape_bottom)/2-(py+ph/2))<.001
    tray_metrics.append(dict(scene=k,width=w,page=page,piece=p['id'],paper=[py+4,py+ph-4],outline=[shape_top,shape_bottom],unit=u,selected=p['id']==selected))
   piece_bottoms.append(slotCy+b*u/2)
   if mobile and accepts_input and p['id']==selected and not p.get('heavy'):
    pocket_rotation=(xx,slotCy-b*u/2)
   if p['id']==hint_piece or 'slot-'+p['id'] in focus:
    f.box(xx-a*u/2-3,draw_y+min_y*u-3,a*u+6,b*u+6,None,DEEP,6,2)
   if accepts_input:
    hit=(xx-a*u/2,slotCy-b*u/2,a*u,b*u) if mobile else (left,slotTop,sw,slotHeight)
    f.hit.append((*hit,'伙伴 '+p['id']))
  left+=sw+gap
 # Feedback uses the existing information region; persistence has no visible state.
 bottom=py-8
 if mobile and count<len(st['pieces']):
  footer='- 拖伙伴登船，横滑翻页 -' if page_count>1 else '- 拖伙伴登船 -'
  footer_y=py+ph-15
  assert font(12).getlength(footer)/S<=w-64
  if pocket_rotation:assert pocket_rotation[1]-2-44>=py+24
  assert max(piece_bottoms,default=py+20)+8<=footer_y-6
  f.text(cx,footer_y,footer,12,'#79583f',0,'mm')
 if loc and not paper:
  paper=('',[],['去第 2 页','×'])
  note=None
 if coach:
  heading,lines,stage=coach
  if stage not in ('success','folded'):
   text=''.join(lines)
   if not text:
    text=heading
   split=next((i for i in range(1,len(text)) if font(13).getlength(text[:i+1])/S>w-107),len(text))
   paper=(text[:split],[text[split:]] if text[split:] else [],['×'])
 if paper:
  title,lines,buttons=paper
  side=len(buttons)==1
  navigation=not title and not lines
  hh=50 if side or navigation else 92
  y=bottom-hh
  f.box(18,y,w-36,hh,PARCH,EDGE,9)
  for i,line in enumerate((title,*lines)):
   if not line:continue
   limit=w-(103 if side else 56)
   assert font(13).getlength(line)/S<=limit,(line,limit)
   f.text(28,y+7+i*17,line,13,DEEP)
  if side:
   f.action(w-70,y+4,44,44,'×',sz=16)
  else:
   f.action(26,bottom-46,w-104,44,buttons[0],major=True,sz=14)
   f.action(w-70,bottom-46,44,44,'×',sz=16)
  bottom=y
 if note or phase not in ('','drag','flight'):
  label=note or {
      'saved':'全员就位','turning':'船舱旋转中'}[phase]
  assert font(13,1).getlength(label)/S<=w-48,(k,w,label)
  y=bottom-27
  f.box(18,y,w-36,27,BAD if block else PARCH,EDGE,7)
  center(f,y+13.5,label,13,RUST if block else DEEP,1)
  bottom=y-4
 top=goal+51+(52 if st['id'] in (1,51) else 0)
 cabin=st['cabins']
 if cabin:
  tight_p39=compact and st['id']==39
  squeeze=tight_p39 or (compact and paged)
  group_y=top+1 if squeeze else top+15
  held=st.get('held')
  if len(cabin)==2 and held is None and not squeeze and not preview:
   title='两舱反向旋转' if st.get('gears') else '两舱各自旋转'
   center(f,top+5,title,11,DEEP,1)
  if st.get('clutch'):
   sz=(w-68)/4
   for i,side in enumerate(('左','右')):
    x=22+i*(sz+8)*2
    active_preview=bool(preview) and i==preview_side
    follows_preview=bool(preview) and held is None and st.get('gears')
    label=side+('舱已锁' if held==i else '舱顺转' if active_preview else '舱逆转' if follows_preview else '舱转')
    f.action(x,group_y,sz,44,label,accepts_input and held!=i and (not preview or active_preview),active_preview,11)
    lab='解锁' if held==i else ('锁定'+side+'舱') if held is not None else '锁定'
    if len(lab)>2:f.action(x+sz+8,group_y,sz,44,lab,accepts_input and not preview,False,11)
    else:f.lock(x+sz+8,group_y,sz,lab,held==i,accepts_input and not preview)
   if touch:f.dash(18,group_y-4,sz+8,52,'#99662b')
  elif not preview:
   group(f,group_y,[(('本' if len(cabin)==1 else side)+'舱转',accepts_input) for side in ('左','右')[:len(cabin)]],margin=34,major=-1)
  elif len(cabin)==1:
   group(f,group_y,[('本舱顺转',accepts_input)],margin=34)
  else:
   items=[]
   for i,side in enumerate(('左','右')):
    active_preview=i==preview_side
    label=side+('舱顺转' if active_preview else '舱逆转' if st.get('gears') else '舱转')
    items.append((label,accepts_input and active_preview))
   group(f,group_y,items,margin=34,major=preview_side)
  top=group_y+(48 if compact and st['id']==51 else 50)
 stable_bottom=board_pocket_y-8-(88 if paged else 54)
 space=stable_bottom-top
 # Use vertical space for nearby rotation without covering a square or changing the layout.
 aside=60 if st['id']==5 else 0
 bh=st['height']
 u=min((w-(64 if st['id']==39 else 50)-aside)/st['width'],(space-6)/bh,{320:54,390:68,430:72}[w])
 if st['id']==39:u=33 if compact else (w-64)/7
 if compact and st['id']==51:u=32.6
 if compact and st["id"] in (35,36,37):u=45
 print('grid',k,w,phase,modal,paper[0] if paper else '',round(u,2))
 assert u>=19,(k,w,space,u,phase,paper)
 bx=(w-st['width']*u-aside)/2;by=top+(space-bh*u)/2
 if compact and st['id']==33:
  u=41.7
  bx=(w-st['width']*u)/2
  by=top+6
 if st['id']==1:
  u=54
  by=top+9 if compact else top+48
 if st['id']==39:
  by={320:165,390:290,430:335}[w]
 if compact and st['id'] in (35,36,37):
  by=top+2
 if compact and st['id']==51:
  by=top
 if mobile and st['id']==5 and selected:by=max(by,goal+44+1+46)
 assert by>=top and by+bh*u<=bottom,(k,w,paper,note,by,bh*u,top,bottom)
 if mobile:assert by+bh*u+8<=py-3,(k,w,'nameplate clear of board')
 hull=2 if compact and st['id'] in (35,36,37,39,51) else 6
 f.box(bx-9,by-hull,st['width']*u+18,bh*u+2*hull,AMBER,EDGE,10)
 if phase=='flight' and not modal:
  f.box(bx,by,st['width']*u,bh*u,DEEP,EDGE,9)
  f.text(cx,by+bh*u/2,'起飞',19,PAPER,1,'mm')
 else:
  draw_board(f,st,bx,by,u,ghost,selected)
  if k=='p39cross' or (k=='p39receive' and ghost):
   right=st['cabins'][1];edge=right['y']+right['size']
   heavy=set(map(tuple,ghost if k=='p39receive' else next(p['cells'] for p in st['pieces'] if p['id']=='D')))
   crossings=[x for x in range(right['x'],right['x']+right['size']) if {(x,edge-1),(x,edge)}<=heavy]
   assert crossings==[6] and edge==2
   y=by+edge*u;x0=bx+crossings[0]*u+2;x1=x0+u-4
   f.line([(x0,y),(x1,y)],PAPER,6)
   f.line([(x0,y),(x1,y)],RUST,3)
  if preview:
   original_cells={p['id']:set(map(tuple,p['cells'])) for p in st['pieces'] if p['on']}
   for p in data[preview]['pieces']:
    if p['on'] and set(map(tuple,p['cells']))!=original_cells[p['id']]:
     for a,b in p['cells']:f.dash(bx+a*u+3,by+b*u+3,u-6,u-6,'#94602f')
  if k in ('p36block','p38study'):
   d=set(map(tuple,next(p['cells'] for p in st['pieces'] if p['id']=='D')))
   for row in range(bh):
    if {(2,row),(3,row)}<=d:
     xx=bx+3*u; yy=by+row*u
     f.line([(xx,yy+4),(xx,yy+u-4)],RUST,3)
  if block and k!='p36block':
   for a,b in block:
    if 0<=a<st['width'] and 0<=b<bh:f.dash(bx+a*u+3,by+b*u+3,u-6,u-6,RUST)
  if direction_mark:
   f.dash(bx+3,by+3,st['width']*u-6,bh*u-6,'#297463')
  if reject:
   for a,b in reject:
    f.dash(bx+a*u+2,by+b*u+2,u-4,u-4,RUST)
  if 'zone' in focus:
   for zone in cabin:
    f.dash(bx+zone['x']*u+2,by+zone['y']*u+2,zone['size']*u-4,zone['size']*u-4,'#297463')
  if seam:
   a,b=seam
   f.line([(bx+a*u,by+b*u+3),(bx+a*u,by+(b+1)*u-3)],RUST,3)
  if collision:
   for a,b in collision:
    xx=bx+(a+.5)*u; yy=by+(b+.5)*u
    f.line([(xx-5,yy-5),(xx+5,yy+5)],RUST,2)
    f.line([(xx-5,yy+5),(xx+5,yy-5)],RUST,2)
  board_rotation=next((p for p in st['pieces'] if p['id']==selected and p['on'] and not (p.get('fixed') or p.get('heavy'))),None)
  if mobile and accepts_input and board_rotation:
   cells=board_rotation['cells']
   anchor=bx+(min(a for a,_ in cells)+max(a for a,_ in cells)+1)*u/2
   top=by+min(b for _,b in cells)*u
   xx,yy=anchor-22,top-46
   f.line([(anchor,yy+44),(anchor,top)],EDGE,1.2)
   f.action(xx,yy,44,44,'旋转',which='rotate')
  elif near:
   xx=bx+st['width']*u+14
   f.action(xx,by+6,49,44,'旋转',True,False,11)
 if pocket_rotation:
  anchor,top=pocket_rotation
  xx,yy=anchor-22,top-46
  f.line([(anchor,yy+44),(anchor,top)],EDGE,1.2)
  f.action(xx,yy,44,44,'旋转',which='rotate')
 if modal:modals(f,modal,st,prefs)
 f.check(f'{k}/{phase}/{modal}/{paper[0] if paper else ""}')
 return f

def header(f,k,title,desc):
 f.text(28,22,'星际拼客  /  船舱拼装  /  设计稿  '+k,12,DEEP,1)
 f.text(28,46,title,28,INK,1);f.text(29,90,desc,14,MUTED)
 f.line([(28,123),(f.im.width/S-28,123)])
def sheet(code,title,desc,rows,path):
 maxw=max(sum(f.w for _,f,_ in row)+22*(len(row)-1) for row in rows)
 W=maxw+56;hh=129
 for row in rows:hh+=36+max(f.h for _,f,_ in row)+86
 hh+=18
 f=Ink(W,hh)
 header(f,code,title,desc)
 y=136;ix=1
 for row in rows:
  x=28;mx=max(p.h for _,p,_ in row)
  for label,p,caption in row:
   f.text(x,y,f'{ix:02d}  {label}',17,DEEP,1)
   f.paste(p,x,y+33)
   f.wrap(x,y+40+p.h,caption,p.w,12,INK,18)
   x+=p.w+22;ix+=1
  y+=36+mx+86
 f.line([(28,hh-40),(W-28,hh-40)])
 f.text(28,hh-30,'目标规格低保真 · 图中尺寸为设计标注 · 微信真机、字号及真人验证待验',12,MUTED)
 f.im.resize((W,hh),Image.Resampling.LANCZOS).save(DEST/path,optimize=True)
 print(path,W,hh,flush=True)

def frame(k,title,caption,w=320,**kw):
 return title,phone(k,w,**kw),caption
def base(w,name='p4',**kwargs):
 f=p04_phone(name,w,H[w],**kwargs)
 f.w=w;f.h=H[w]
 x,y,width,height=P04[w]['row']
 assert height>=44 and x>=12 and y+height<=f.h-16
 return f

sheet('03','局内母版 · 三尺寸','P04 正式慢想 · 320／390／430 对照各伙伴轮廓与完整浅纸面中线',[
 [(f'{w}×{H[w]} · {P04[w]["cell"]} px/格',base(w,mobile=True),
  '每位伙伴轮廓上下外缘中点对齐完整浅纸面中线。「撤销」和「提示」等宽居中。') for w in (320,390,430)]
 ],'board-master-lowfi.png')

sheet('04','局内状态、分页与抓取','保留真实占格和原槽；触区分离，模态只接管当前层',[
 [frame('p39cross','P39 编辑棋盘 · 320','完整盘面、转区和锁侧同屏。返回拼装回原局。',320),
  frame('p39cross','P39 编辑棋盘 · 390','完整盘面、转区和锁侧同屏。返回拼装回原局。',390),
  frame('p39turnedRight','P39 转舱演出 · 320','已提交占格保留。动画期间工具停用，返回或菜单可结束动画。',phase='turning')],
 [frame('p35F','P35 第 2 页空 · 320','F 已登船，原槽仍保留；全袋尚有三位，留在第 2 页，在空白带向右滑回第 1 页。',page=1),
  frame('p35','P35 异页回袋 · 320','F 回到第 2 页原槽，当前第 1 页不跳。主动点去第 2 页才翻页；拖放期间页控停用。',note='已回第2页',loc=True),
  frame('p51','P51 左锁与第二页 · 320','选中重型 F，短反馈说明需要借舱。底部旋转禁用，附近无旋转入口。',page=1,selected='F',note='重型伙伴不能单独旋转')],
 [frame('p5blocked','P05 附近旋转与受阻 · 320','附近与底栏对同一伙伴发起旋转；虚线标投影，红叉标与 B 重叠的占格。失败不动占格和历史。',near=True,selected=data['p5BlockedId'],note='旋转受阻 · 与 B 重叠',block=data['p5Ghost'],collision=data['p5Block']),
  frame('p51','P51 左锁与第二页 · 390','与 320 使用同一盘面、候船页和禁用逻辑。',390,page=1,selected='F',note='重型伙伴不能单独旋转'),
  frame('p51right','P51 换右锁与异页 · 430','右锁后左可转。F 已登船且保留第 2 页原槽；图示位置用于左右手后续走查。',430,page=1)],
 [frame('p35F','P35 第 2 页空 · 390','保持原槽、全袋人数和第 2 页页码。',390,page=1),
  frame('p5blocked','P05 旋转受阻 · 390','与小屏使用同一选中、判定与投影。',390,near=True,selected=data['p5BlockedId'],note='旋转受阻 · 与 B 重叠',block=data['p5Ghost'],collision=data['p5Block']),
  frame('p5blocked','P05 旋转受阻 · 430','就近旋转和底栏旋转使用同一判定；左右手够达仍待实测。',430,near=True,selected=data['p5BlockedId'],note='旋转受阻 · 与 B 重叠',block=data['p5Ghost'],collision=data['p5Block'])],
 [('P04 试放未提交 · 320',base(320,selected='A',ghost=data['pose4'],note='可以放，松手就好'),'仍是 0/3。有效松手后计数加 1；取消保持原局和历史。'),
  ('P04 重叠后回原槽 · 320',base(320,'p4one',selected='B',ghost=data['bad4'],bad=True,note='撞到伙伴，已回袋'),'B 重叠松手回原槽，已提交 A 保留，仍是 1/3。'),
  frame('p5released','P05 回袋解除阻挡 · 320','B 回袋后 A 可从原锚点旋转；只记录有效回袋与转向。',selected='A',near=True,note=None)],
 [frame('p35','P35 第 1 页 · 320','三位相对纸面伙伴内容区双轴居中。标题和页脚在内容区之外。'),
  frame('p35','P35 第 2 页单人 · 320','只分配到 F 的一页把原槽居中。该页只画一个伙伴，沿口袋下缘空白带滑动翻页。',page=1),
  frame('p35F','P35 第 2 页空 · 320','F 已登船，仍显示同位置的空槽。此页人数为零，全袋仍有三位。',page=1)]
 ],'board-states-lowfi.png')

sheet('19','手机局内 · 候船口袋的提示与横滑','标题居中；多页首屏即显示纸面内只读圆点；操作说明常驻伙伴下方。',[
 [(f'P04 · 全部放得下 · {w}',base(w,mobile=True),'单排组水平居中；每位轮廓对齐完整纸面中线，下方常驻「- 拖伙伴登船 -」；单页无圆点或横滑。') for w in (320,390)],
 [frame('p8',f'P08 · 多页首屏 · {w}','右上只读圆点完整位于浅色纸面内；下方常驻「- 拖伙伴登船，横滑翻页 -」。',w,mobile=True) for w in (320,390)],
 [frame('p8',f'P08 · 选中伙伴 · {w}','旋钮贴近伙伴正上方并按身体包围框居中；44 px 触区独立，底部说明始终可见，无偏移斜连线。',w,mobile=True,selected='A') for w in (320,390)],
 [frame('p8',f'P08 · 第 2 页 · {w}','页点只读；左侧只露真实邻位。离屏清除袋内选中，反向横滑回第 1 页。',w,mobile=True,page=1) for w in (320,390)],
 [frame('p5blocked','P05 · 补位后只剩一页','旋转受阻标出实际冲突，伙伴留在原位。补位后已无第二页，剩余两位按当前数量整组居中，圆点与横滑收起，说明改为「- 拖伙伴登船 -」。',mobile=True,selected=data['p5BlockedId'],note='旋转受阻 · 位置重叠',block=data['p5Ghost'],collision=data['p5Block']),
  frame('p51','P51 · 选中重型伙伴','重型伙伴可拖，不显示单体旋转钮。保留补位、整组居中和转舱条件。',390,mobile=True,selected='F',note='重型伙伴需借船舱转向')]
 ],'mobile-controls-lowfi.png')

sheet('05','舱角、锁扣与跨区阻转','锁扣和舱角分开命中；实体为原位，虚线是目标或阻挡范围',[
 [frame('p36','P36 反向联动预览 · 320','左角主动顺转，右舱从动逆转。棕色虚线为目标占格。取消恢复原样，合法松手两侧一起提交。',preview='p36turned'),
  frame('p36block','P36 一侧跨线 · 320','标出实际跨线边界。尝试左／右舱角均说明阻挡，两侧都不转，撤销历史不新增。',note='D 跨转区边界 · 两舱未转',block=next(p['cells'] for p in data['p36block']['pieces'] if p['id']=='D')),
  frame('p37held','P37 左锁 · 320','左舱角停用，左解锁；触右锁定直接换锁。可动伙伴仍可进出锁侧。')],
 [frame('p37right','P37 右锁 · 430','右舱角停用。触右解锁，或触左锁定直接换锁。虚线示意舱角外扩 4 px，暂定并待实测；不会扩张按下命中。',430,touch=True),
  frame('p37unlocked','P37 已解锁 · 390','两边各可作主动侧。按右右顺左逆；按左左顺右逆。松手容差 4 px 暂定，真机待验。',390),
  frame('p51','P51 初始左锁 · 320','固定伙伴与重型伙伴分别用「固」「重」。身份布签字号与对比待 320 实测。',page=1)],
 [frame('p39receive','P39 可开接收位 · 320','左锁后按右角。右转区为 2×2；下排合法地板位于转区之外。'),
  frame('p39cross','P39 跨区合法登船 · 320','D 移入右侧后仍为 4/7；右舱角若再按则受阻。合法移动与后续舱转独立判定。',note='可以放在这里，之后右舱暂时无法旋转'),
  frame('p35','P35 双舱独立 · 430','左右舱角各顺转本侧，无锁扣。布局验收保留按钮间距，左右手操作待验。',430)]
 ],'cabin-controls-lowfi.png')

sheet('02','局内设置、重玩与回原局','P51 · 设置立即生效；重玩只确认真实损失；本机记录不进入界面',[
 [frame('p51four','父菜单 · 确认前 · 320','进入前为 4/6、左锁、第 2 页，选中已登船的重型 F。菜单内直接调整音乐、音效和减少动态效果；继续游戏回原局。',page=1,selected='F',modal='menu'),
  frame('p51four','重玩确认 · 320','取消、宿主返回及 Esc 回父菜单。确认后立即开始同题新局。',page=1,selected='F',modal='restart'),
  frame('p51four','取消后 · 同一父菜单 · 320','仍为 4/6、左锁、第 2 页，继续游戏保留选择、撤销历史及本局已发生辅助。',page=1,selected='F',modal='menu')],
 [frame('p51four','父菜单 · 确认前 · 390','P51 同一 4/6 局面。计数包含题面预置伙伴。',390,page=1,selected='F',modal='menu'),
  frame('p51four','重玩确认 · 390','确认纸签独立写明实际计数、局内损失与旅程保留范围。',390,page=1,selected='F',modal='restart'),
  frame('p51four','取消后 · 同一父菜单 · 390','父菜单接管输入。背景棋盘不会接收取消的这次输入。',390,page=1,selected='F',modal='menu')],
 [frame('p51four','开菜单前 · 320','P51 已登船 4/6、左舱已锁、候船第 2 页。舱内金色虚线为选中的重型 F，撤销可用。',page=1,selected='F'),
  frame('p51four','取消后继续游戏 · 320','盘面、左锁、第 2 页和选中 F 均与开菜单前相同。关闭输入不透传。',page=1,selected='F'),
  frame('p51','确认重玩 · 同题初局 · 320','立即恢复 3/6、左锁和第 1 页。自动记录新局，不显示保存状态。')],
 [frame('p51four','音乐关 · 320','点「音乐」一整行。音乐立即关闭，音效保持开；当前菜单继续可用。',page=1,selected='F',modal='menu',prefs=(False,True,False)),
  frame('p51four','音乐、音效关 · 320','再点「音效」一整行，两项均为关。继续游戏是唯一可见的回局入口。',page=1,selected='F',modal='menu',prefs=(False,False,False)),
  frame('p51four','音乐、音效关 · 390','标准屏使用相同三行开关和单一回局出口。开关立即生效并在后台记录。',390,page=1,selected='F',modal='menu',prefs=(False,False,False))]
 ],'session-menu-lowfi.png')

def diagram(w,title,lines,actions,section=''):
 f=Frame(w);f.action(14,12 if w==320 else 30,44,44,'返回',which='back')
 f.box(18,72,w-36,48,PARCH,EDGE,10);center(f,96,title,19,DEEP,1)
 top=144
 for text in lines:
  f.box(24,top,w-48,44,PAPER,EDGE,8);center(f,top+22,text,13);top+=52
 for i,text in enumerate(actions):
  f.action(24,f.h-24-44-(len(actions)-1-i)*52,w-48,44,text,True,i==0,14)
 f.check(title)
 return f
def record(title,lines,actions,section=''):
 return title,diagram(320,title,lines,actions,section),section+'。'
sheet('12','复合成果与回看','正常交接、直接返航、强退恢复。成果入账与已看状态分开。',[
 [record('P04 · 首次相遇',['薄荷弯弯 · 已相遇'],['返回航线'],'正常交接'),
  record('P04 · 航线节点',['已完成 P04','薄荷弯弯 · 待看'],['查看本次成果','继续旅程'],'直接返航'),
  record('P04 · 继续看成果',['薄荷弯弯 · 已相遇'],['返回航线'],'未看相遇页时恢复')],
 [record('P12 · 收到明信片',['星云卷卷 · 首次相遇','薄荷星 · 最后一片','薄荷星明信片 · 已收齐'],['查看伙伴','前往下一站'],'正常交接 · 同屏列实际所得'),
  record('P12 · 航线节点',['收卡及伙伴 · 待看','下一章已解锁'],['查看本次成果','前往下一站'],'直接返航'),
  record('P12 · 前往下一站',['薄荷星明信片 · 已看','星云卷卷 · 可回看'],['前往下一站','跳过跨星','返回航线'],'收卡后、跨星前恢复')],
 [record('P60 · 旅程完成',['晨光星明信片 · 已收齐'],['回看旅程','返回航线'],'正常交接'),
  record('P60 · 航线终点',['旅程已完成','晨光星成果 · 待看'],['查看本次成果','回看旅程'],'直接返航'),
  record('P60 · 继续看成果',['晨光星明信片 · 已收齐'],['回看旅程','返回航线'],'从首个未完成果段恢复')]
 ],'result-handoff-lowfi.png')

def onehand(side):
 w=430
 preview_side=('左','右').index(side)
 f=phone('p37unlocked',w,preview='p37afterRight' if preview_side else 'p37afterLeft',preview_side=preview_side)
 x=22 if side=='左' else 219
 hand=(21,765) if side=='左' else (409,765)
 y=136
 f.dash(x-4,y-4,98.5,52,RUST)
 f.line([(hand[0],hand[1]),(hand[0],232),(x+45,y+52)],'#8b592e',2)
 f.box(25,558,380,36,PARCH,EDGE,7)
 center(f,576,side+'手 · 图示路径与最远触达待实测',13,DEEP,1)
 f.box(22,212,386,61,PAPER,EDGE,7)
 center(f,229,'先按舱角看预览，滑离可取消',13,DEEP,1)
 center(f,250,'虚框为对照基线 4 px 松手容差',12)
 return f
sheet('14','430 · 左右手触达','舱角、相邻锁扣与抓取分开。轨迹和 4 px 容差供实体设备走查。',[
 [('左手 · 预览与取消',onehand('左'),'按左角看预览，滑离取消；再次按下后原控件内松手。'),
  ('右手 · 预览与取消',onehand('右'),'按右角同样走查；记录最远触达、指腹遮挡、误触锁扣与误取消。')],
 [frame('p37afterLeftLockedRight','提交后 · 改锁左舱','确认松手只提交原舱角；相邻锁扣需要另一次点按。右锁改左锁后再抓取。',430),
  frame('p51','抓取 · 重型 F','从口袋第2页抓取。比较左右手从舱角到口袋的距离与边缘手势冲突。',430,page=1,selected='F')]
 ],'one-hand-lowfi.png')

sheet('15','分页、抓取与撤销补帧','固定原槽、离屏选中、袋内转向和撤销反馈。',[
 [frame('p35','P35 · 凹形抓取','抓取以实际形状为主，容差留在原槽。',selected='C'),
  frame('p35','P35 · 翻页清除选中','袋内 C 离屏，旋转停用；第2页细条 F 在中央。',page=1),
  frame('p35rotateC','P35 · 袋内转向','C 槽锚点和其他对象不动。',selected='C')],
 [frame('p51swapped','P51 · 换右锁','合法换锁保持伙伴占格。',page=1,selected='F'),
  frame('p51undoLock','P51 · 撤销换锁','撤销仅恢复上一次有效动作。',page=1,selected='F',note='已恢复左舱锁定'),
  frame('p35F','P35 · 松在页脚','页脚不属于回袋范围。F 保持舱内，原槽仍空。',page=1,note='未放入口袋，伙伴已回到拖动前位置')]
 ],'pocket-actions-lowfi.png')

sheet('16','P39 · 跨区末步','末步优先解释全员登船。试放与自动完成两帧使用正式题卡占格。',[
 [frame('p39last','合法末块 · 松手前','G 横跨转区边界，试放时仍为 6/7。',note='松手后全员登船',ghost=data['lastGhost'],hint_piece='G',page=1,phase='drag'),
  frame('p39full','合法末块 · 已提交','7/7 直接显示非模态通关结果，无需等待记录。',phase='saved',page=1)]
 ],'p39-final-lowfi.png')

sheet('17','学习链与中断断点','正式题面复演。题号、格位和阶段供策划及测试；玩家只看当前规则。',[
 [frame('p9study','P09 · 静态分区','分区用于观察形状，整舱转动入口尚未引入。',390),
  frame('p31study','P31 · 活动转区','按下前先预测谁会动，哪个空缺会移位。',390),
  frame('p31after','P31 · 提交后','实际变化和计数分开，允许撤销复看。',390)],
 [frame('p38study','P38 · 接缝受阻','初态跨线已合法占格；尝试左舱时显示阻转。',390,note='伙伴跨接缝 · 两舱未转'),
  frame('p38recovery','P38 · 回袋恢复','回原槽后再预览舱转。',390,note='已回候船原槽'),
  frame('p40load','P40 · 装载断点','见证第 3 步后观察重型在活动区内。',390)],
 [frame('p40hold','P40 · 固定断点','见证第 5 步后核对保留侧。',390),
  frame('p40receive','P40 · 移交断点','见证第 7 步后核对接收格和转区是不同范围。',390)],
 [frame('p60vacant','P60 · 腾位后恢复','第 4 步后冷启动目标，保留左锁、朝向与口袋状态。',390),
  frame('p60turned','P60 · 转向后恢复','第 6 步后冷启动目标，清除临时指向，玩家重新读接收位。',390)]
 ],'learning-checkpoints-lowfi.png')

def teach(k,title,caption,heading,*lines,stage='open',**params):
 if data[k]['id']==1:params.setdefault('mobile',True)
 return frame(k,title,caption,coach=(heading,lines,stage),**params)
def cells(k,id):
 return next(p['cells'] for p in data[k]['pieces'] if p['id']==id)
rows=[
 [
 teach('t1','P01 · 开局','只指候船伙伴和有效地板。纸签可收起，拖放仍可用。','拖放','把伙伴拖进船舱，松手登船。', '放错可再试，也能撤销或回袋。',focus=('slot-A','board')),
 teach('t1','首次失败 · 越界','红叉指出越界格；松手后 A 已回原槽。保持 0/2 和空历史。','越过船舱边缘','伙伴已回原槽。','整块放在船舱内再松手。',stage='error',reject=data['p1Bad'],focus=('slot-A',)),
 teach('t1','恢复 · 合法试放','玩家重新拖入，虚线是当前合法预览。松手前仍为 0/2。','现在可以放','松手让这位伙伴登船。',stage='recover',ghost=data['p1Good']),
 teach('t1landed','成功退场 · 1/2','撤去首教指向，撤销可用。可自由调整，第二位合法登船即按 P0 自动收尾。','伙伴已登船','仍可继续调整或安顿下一位。',stage='success')
 ],[
 teach('t2','P02 · 开局','初态两位横向候船。先选再转，未选中时底栏旋转禁用。','伙伴转向','先选伙伴，再点底栏旋转。',focus=('slot-A',)),
 teach('t2blocked','首次失败 · 舱内转向受阻','示例已把 A 转成竖向后合法放入。尝试在舱内转横时越界，保持 1/2、原锚点与历史。','旋转后会越界','伙伴留在原位。','可拖回原槽再转。',stage='error',selected='A',reject=data['p2Bad']),
 teach('t2back','恢复 · 回袋再转','A 回原槽，保留竖向。计数从 1/2 变为 0/2 是回袋的结果；重新选中 A 后，由玩家点旋转。','已回到原槽','竖向保留。','现在可在口袋里旋转。',stage='recover',selected='A'),
 teach('t2rotated','成功退场 · 转向完成','A 在袋内由竖变横，仍为 0/2；纸签指向撤去。袋内合法转向不保证这个朝向能登船。','伙伴已转向','占格改变，登船人数不变。',stage='success',selected='A')
 ],[
 teach('t31','P31 · 开局','先观察框内固定伙伴与空缺。纸签不遮本舱角。','转舱','按住舱角预览。','原按钮内松手旋转，移出取消。',focus=('corner','zone')),
 teach('t31','首次失败 · 单拖固定伙伴','拖动固定伙伴 A 被拒；原占格、舱相位、2/5 与历史都不变。','固定伙伴不能拖动，只能随船舱移动','单独拖动没有改变摆放。','试试本舱角。',stage='error',focus=('board-A','corner')),
 teach('t31','恢复 · 按住舱角','保留原占格，棕色虚线显示实际目标占格。松手前仍为原舱相位；移开撤掉投影。','预览 · 尚未转舱','看框内伙伴和空缺怎么变。','原控件内松手提交。',stage='recover',preview='t31turned',focus=('corner',)),
 teach('t31turned','成功退场 · 比较空缺','合法松手后固定伙伴与空缺一同变化。仍为 2/5。退出首教后可撤销复看。','本舱已转','固定伙伴随舱移动。','空缺也换了位置。',stage='success')
 ],[
 teach('t33','P33 · 开局','开局只说明随舱条件。抓取时由操作反馈表达可拖性，尝试单转时才提示限制。','重型伙伴','重型伙伴完整进入转区后，会随船舱旋转。',focus=('slot-D','zone')),
 teach('t33blocked','首次失败 · 跨区阻转','D 的跨区放置合法，已是 3/5。尝试舱转时受阻，D 和舱态保持原样。','重型跨过转区边界','这次没有转舱。','把它全身移进转区再试。',stage='error',focus=('zone',)),
 teach('t33loaded','恢复 · 全身入区','本例重新安顿 D 后仍为 3/5。先预测转向，再由玩家按舱角验证。','重型已完整入区','想一想，舱角转动后它会朝哪边？','想好再试。',stage='recover',focus=('zone','corner')),
 teach('t33turned','成功退场 · 重型随舱','D 随舱转向，仍为 3/5。撤去指向，后续摆放与解法由玩家决定。','重型已随舱转向','朝向变了，登船人数不变。',stage='success')
 ],[
 teach('t37','P37 · 开局','只解释舱锁，进出权限沿用正常拼装。锁扣和舱角为独立控件。','一边稳，一边转','锁住一侧，只转另一侧。','固定侧允许可动伙伴移入或移出。'),
 teach('t37locked','锁侧停用 · 就地说明','左舱锁定后左舱角停用；纸签解释原因。没有新增转舱记录，解锁仍可用。','左舱已锁','左舱已锁定，可动伙伴仍可进出。','可按右舱角，或先解锁。',stage='error'),
 teach('t37locked','恢复 · 预览另一侧','左舱保持原位，只预览右舱目标。玩家也可以解锁后按联动规则自行探索。','右舱预览','右舱将顺转，左舱保持不动。','原控件内松手提交。',stage='recover',preview='t37turned',preview_side=1,focus=('corner',)),
 teach('t37turned','成功退场 · 右转左稳','右舱已转，左舱保持。无需回答确认题或执行指定后续步骤。','右舱已转','左舱仍锁定，原位不变。',stage='success')
 ],[
 teach('t32','P32 · 普通伙伴也随舱','观察转区内的普通伙伴。P31 的按下、提交、取消和退场规则继续适用。','普通伙伴也会随舱','看框内已经登船的普通伙伴。','按舱角前先猜它会去哪。',focus=('board-D','corner')),
 teach('t34','P34 · 迁移题','默认只说明完整入区；装载口留给方向提示。','重型伙伴','重型伙伴完整进入转区后，会随船舱旋转。'),
 teach('t35','P35 · 双舱独立','只教当下新增的独立关系。可自行预测任意一侧，画面不预设解题顺序。','两舱各自旋转','按哪侧，哪侧转。','另一侧保持不动。'),
 teach('t36','P36 · 双舱反向','只教方向关系。没有锁扣，不与 P37 的固定侧规则混讲。','两舱反向旋转','所按一侧顺转，另一侧逆转。','先猜方向，再按下看预览。')
 ],[
 teach('t41','P41 · 可收起的复习','间隔回归时给短说明。玩家可直接继续拼装，也可收起纸签。','回想舱锁','锁定一侧时，另一侧可以转。','看清当前锁侧再决定。'),
 teach('t41','收起 · 保留原局','示例收起前后为同一局面，纸签不再指向任何目标。已读冷启动默认收起。','玩法说明已收起','可从局内菜单再次打开。',stage='folded'),
 teach('t41','回看入口 · 玩法说明','局内菜单接管输入。点「玩法说明」后关闭菜单，回到当前关纸签。','玩法说明已收起','可从局内菜单再次打开。',stage='folded',modal='menu'),
 teach('t41','再次展开 · 保留原局','重新展开仍读当前局面。收起和回看都不改盘、不写撤销历史，也不记具体提示。','回想舱锁','锁定一侧时，另一侧可以转。','看清当前锁侧再决定。')
 ]]
rows.append([
    frame('p5','P05 · 多页首屏','圆点从首屏起显示；伙伴下方常驻操作说明，不依赖学习进度。',mobile=True),
    frame('p5','P05 · PC 首教','鼠标使用候船口袋内两侧箭头。',pc=True,coach=('',('点击两侧箭头查看候船伙伴',),'open')),
    frame('p5','P05 · 第二页','吸附后只更新当前页圆点；下方操作说明持续可见。',page=1,mobile=True),
])
sheet('07' ,'首教三阶段 · 320 小屏','开局 → 首次失败 → 玩家恢复 → 成功退场。青框为教学指向；棕色虚线为转舱预览；红虚线为错误范围。',rows,'onboarding-lowfi.png')

def example(k,title,caption,heading,*lines,stage='status',**kw):
 return frame(k,title,caption,coach=(heading,lines,stage),**kw)
z=('zone',)
zc=('zone','corner')
rows=[
 [
 example('bag','完全区外 · D 在原槽','同一 P33 初态的零交叠例。转区外两条单列均放不下跨 2×2 的 D，因此本题用候船原槽对照。','0 格进入转区','D 在候船原槽，朝向不变。',focus=('zone','slot-D'),selected='D'),
 example('cross','跨边界 · 合法放置','A、B 与左图同位。D 有 1 格在区内、2 格在右侧有效地板，合法登船后为 3/5。','1 格在内 · 2 格在外','D 可以这样登船。',focus=z),
 example('inside','完整入区 · 合法放置','A、B 与左图同位。仅把同一朝向的 D 放进中间转区，3 格全部在内。','3 格全部入区','D 可以随舱转向。',focus=z)
 ],[
 example('bagTurn','区外结果 · 舱转成功','本舱顺转 90°，A、B 随舱。D 仍在原槽，朝向与计数不变。','转舱成功','D 留在原槽，朝向不变。',focus=('zone','slot-D'),selected='D'),
 example('rejected','跨界结果 · 阻转','红线标实际穿过的右边界。D 的三格都留在原位；舱相位、朝向、计数和撤销历史均未改变。','D 跨过转区边界 · 未转','拖进转区，或先拖回候船原槽。',stage='blocked',focus=zc,seam=(4,0)),
 example('recovered','入区结果 · 按住预览','实体保留原占格，棕色虚线标目标。原控件允许范围内松手才提交，移出取消，预览不写历史。','预览 · 尚未转舱','D 将随舱顺时针转 90°。','松手提交，移开取消。',focus=zc,preview='turned')
 ],[
 example('recovered','恢复 · 主动移入转区','从面板 05 把 D 向左移一列，仍为 3/5，朝向不变。现在可重新按舱角，见面板 06。','已完整入区 · 现在可转','先预测，再按本舱角。',focus=zc),
 example('turned','提交 · 重型随舱转向','一次合法松手，A、B、D 同时顺转。D 从 r2 变 r3，仍为 3/5；整次舱转只记一条历史。','本舱已顺转 90°','D 已转向，仍然登船。',focus=z),
 example('undone','撤销 · 回到转向前','点一次撤销还原 A、B、D 的占格、朝向及舱相位。D 仍完整入区，保留之前的移位；再撤一次才回到跨界。','已撤销本舱转动','D 恢复转前朝向，仍在区内。',focus=z)
 ],[
 example('returned','P33 备选 · 先回原槽','也可从面板 05 把 D 拖回原槽。回袋才使 3/5 变 2/5，保留 D 朝向，解除阻转。','D 已回到原槽','朝向保留，本舱可以转动。',focus=('zone','slot-D'),selected='D'),
 example('p39outside','P39 补证 · 舱内全在区外','异题补证。左舱已锁，只有右侧 2×2 参与转动。D 已登船，但 3 格都不在活动转区。','D 已登船 · 完全在活动区外','右舱可单转，D 会留在原位。',focus=z,preview_side=1),
 example('p39outsideTurn','P39 补证 · 右转，D 不动','右舱已转，左侧 D 的占格和朝向逐格相同。这个舱内状态来自 P39，前九幅 P33 共用题面。','右舱已转','D 留在原位，朝向不变。',focus=z,preview_side=1)
 ]]
sheet('舱控专项','P33 · 重型借舱与撤销','320×568 · 青框是活动转区，棕色虚线是转舱投影，红线标实际穿过的边界。',rows,'p33-heavy-lowfi.png')


# Prompt, pagination and completion panels use the shared frame renderer.
direction = ('放下一位后，给另一位留一整排', [], ['查看具体动作','×'])
p01_step = ('把口袋左侧的横条伙伴', ['拖到船舱上排，占满两格'], ['×'])
p51_step = ('把口袋里的重型横条伙伴', ['拖到左舱最下面一排'], ['×'])
locate_step = ('', [], ['去第 2 页看具体动作','×'])
locate_direction = ('', [], ['去第 2 页看方向','×'])
waiting = ('正在寻找具体建议…', [], ['×'])
timeout = ('查找超时，尚未判断能否完成', [], ['重试','×'])
no_result = ('暂未找到合适的一步', [], ['重试','×'])
p39_block = '右舱暂不能旋转：重型伙伴跨过转区边界'
target_f = next(p['cells'] for p in data['p51four']['pieces'] if p['id']=='F')

sheet('06','提示纸签 · 两档帮助','同一纸签切换帮助深度。跨页保留授权；内部记录不改变提示界面。',[
 [frame('p1','方向提示 · 320','同一纸签只提示当前关系。',paper=direction,direction_mark=True),
  frame('p1','具体动作 · 320','玩家主动请求后展示。对象、动作、目标同屏。',paper=p01_step,ghost=data['hintCells'],hint_piece='A'),
  frame('p1','关闭 · 320','同一关闭动作撤掉纸签和指向。')],
 [frame('p1','查找中 · 320','关闭可取消查找；棋盘仍可编辑，不显示记录状态。',paper=waiting),
  frame('p1','超时 · 320','查找超时不用于判断不可达。',paper=timeout),
  frame('p1','无结论 · 320','仅说明没有合适的一步。',paper=no_result)],
 [frame('p51preF','P51 异页方向 · 320','仅有方向档授权，普通滑动也可抵达目标页。',paper=locate_direction,loc=True),
  frame('p51preF','P51 异页动作 · 430','此时已请求具体动作，显式定位或普通翻页均可消费待展示。',430,paper=locate_step,loc=True),
  frame('p51preF','P51 已到目标页 · 320','复核合法性、后续路径和可见性后展示 F 的放置。',page=1,paper=p51_step,ghost=target_f,hint_piece='F')],
 [frame('p51preF','P51 方向已展示 · 390','普通导航只消费已授权的方向。具体动作仍由玩家选择。',390,page=1,
        paper=('左舱已锁，右舱旋转时',['左舱的连片空位不会移动'],['查看具体动作','×']),hint_piece='F'),
  frame('p51preF','P51 仅浏览 · 320','没有待展示结果，普通翻页只浏览。',page=1),
  frame('p51four','P51 有效改盘 · 320','旧授权和指向清除。',page=1),
 ],
 [frame('p39cross','P39 局部阻转 · 390','阻转反馈独立，合法落位不被误判。',390,note=p39_block),
  record('受限不可达示意',['保持当前摆放时，无法完成本关'],['关闭提示'],'仅在该约束已有证明时可见')]
 ],'hint-drawer-lowfi.png')

sizes=(320,390,430)
sheet('13','复杂状态 · 三尺寸','同态设计对照。安全区、抓取、正文可读性与触控待实机。',[
 [frame('p39cross',f'P39 · {w}','标真实跨线，保留合法占格和锁侧。',w,note=p39_block) for w in sizes],
 [frame('p51preF',f'P51 · {w}','异页待展示与棋盘分区，不显示记录状态。',w,paper=locate_step,loc=True) for w in sizes],
 [frame('p1full',f'P01 · {w}','满载直接显示非模态结果；观看起飞与返回均可用。',w,phase='saved') for w in sizes]
 ],'complex-sizes-lowfi.png')

sheet('01','自动完成与成果交接','P01 · 满载仍见同一棋盘。结果与离开均不等待本机记录。',[
 [frame('p1one','最后落位前 · 320','最后一步合法松手才到 2/2。'),
  frame('p1full','全员就位 · 320','完整棋盘保留；可观看起飞或直接返航。',phase='saved'),
  frame('p1full','全员就位 · 390','390 使用同一结果与两个出口。',390,phase='saved')],
 [frame('p1full','全员就位 · 430','430 不增加保存状态或额外确认。',430,phase='saved'),
  frame('p1full','观看起飞 · 390','演出开始即可跳过，返回航线仍可用。',390,phase='flight'),
  frame('p1full','观看起飞 · 320','小屏同样保留跳过和直接返航。',phase='flight')]
 ],'completion-lowfi.png')

sheet('11','续局与资源出口','正常续局直接读取最近有效局面；资源异常与本机记录分开。',[
 [frame('p51four','中断前 · P51','保留 4/6、左锁、第 2 页和撤销历史。',page=1,selected='F'),
  record('大厅 · 继续 P51',['船舱拼装 · 当前进度'],['继续 P51','航线'],'主按钮直接继续，不提供检查点列表'),
  frame('p51four','续局 · P51','回到同一有效局面；清除选中与临时指向，不显示恢复播报。',page=1)],
 [frame('p1','无可用记录 · P01 初局','直接显示本关 0/2 初局，不增加说明页或保存提示。'),
  record('缺少必要资源',['本关资源暂未加载','最近有效摆放会保留'],['重新加载','返回'],'资源失败与本机记录分开'),
  record('成果资源稍后看',['可稍后从航线查看本次成果'],['返回航线','回大厅'],'保留成果入口，不要求玩家处理记录')]
 ],'resume-and-resources-lowfi.png')

def lobby(cross=False, editor=False):
 f=Frame(320)
 f.action(14,12,44,44,'菜单',which='menu')
 f.box(21,73,278,50,PARCH,EDGE,10)
 center(f,98,'星际拼客',20,DEEP,1)
 if cross and not editor:
  title='前往回声星'
  subtitle='P12 · 收卡已看，跨星待续'
  action=None
 else:
  title='继续 P13' if cross else '继续 P02' if editor else '继续 P01'
  subtitle='船舱拼装 · 当前进度' if editor else '船舱拼装 · 继续本次成果'
  action='前往下一站 · P12' if cross else '待看成果 · P01' if editor else None
 f.box(82,156,156,116,PARCH,EDGE,14)
 if cross and not editor:
  ellipse(f,106,192,31,31,colors['A'])
  ellipse(f,183,192,31,31,colors['C'])
  center(f,208,'→',16,DEEP,1)
 else:
  st=data['p1full'] if not editor else data['p2']
  unit=30
  draw_board(f,st,130,214-unit*st['height']/2,unit)
 f.action(30,311,260,54,'',major=True)
 center(f,328,title,17,PAPER,1)
 center(f,348,subtitle,12,PAPER)
 if action:
  f.action(36,373,248,44,action,sz=14)
 f.box(36,425,248,42,PARCH,None,8)
 next_id='P14' if cross and editor else 'P13' if cross else 'P03' if editor else 'P02'
 center(f,438,'下一站奇遇 · '+next_id,13,DEEP,1)
 center(f,456,'航线中可查看',11,MUTED)
 group(f,491,[('航线',True),('伙伴',True),('相册',True)],major=-1)
 f.check(title)
 return f

sheet('10','P01 · 通关与续局','满载直接显示结果；大厅继续与待看成果使用实际题号。',[
 [frame('p1full','全员就位 · 320','2/2 后直接显示结果；观看起飞和返回均不等待记录。',phase='saved'),
  ('大厅继续 · 320',lobby(),'继续 P01，接回同一通关结果。'),
  frame('p1full','同结果接回 · 320','保留同一 2/2 棋盘与可用出口。',phase='saved')],
 [frame('p1full','全员就位 · 390','390 使用相同非模态结果。',390,phase='saved'),
  ('切换 P02 · 大厅',lobby(editor=True),'P02 占编辑位，P01 待看成果独立保留。'),
  frame('p2','继续 P02 · 编辑局','查看或退出 P01 成果不替换 P02 局面。')]
 ],'p01-completion-resume-lowfi.png')

sheet('18','成果交接与中断','正常结果、待看成果与跨星续接；不增加保存事务。',[
 [frame('p1full','P01 · 全员就位','满载直接显示结果，可观看起飞或返回。',phase='saved'),
  ('大厅 · 编辑局与待看成果',lobby(editor=True),'主按钮继续 P02，独立入口查看 P01。'),
  frame('p2','继续 P02 · 编辑局','查看成果后返回，P02 当前进度保持。')],
 [record('P12 · 收到明信片',['新伙伴与末片同屏','明信片已收齐'],['查看伙伴','前往下一站'],'摘要可见即记已看'),
  ('大厅 · 有编辑局',lobby(cross=True,editor=True),'待跨星动作与只读预告独立。'),
  ('大厅 · 无编辑局',lobby(cross=True),'主动作显示实际目的地，预告仍独立。')]
 ],'handoff-resume-lowfi.png')

# Reuse the original P39 replay states for release and block comparisons.
sheet('09','P39 · 松手前看见阻转','同一候选格、真实跨线与放置结果。',[
 [frame('p39receive','320 · 合法试放','候选在右侧，松手前仍为 4/7。',phase='drag',
        ghost=next(p['cells'] for p in data['p39cross']['pieces'] if p['id']=='D'),
        note='可以放在这里，之后右舱暂时无法旋转'),
  frame('p39cross','320 · 同格落位','放置合法，后续右舱暂时无法旋转。',note='已放置，右舱暂时无法旋转'),
  frame('p39cross','320 · 再按右舱','保持 4/7 和原历史，标出真实跨线。',note=p39_block)],
 [frame('p39receive','390 · 合法试放','同态对照。',390,phase='drag',
        ghost=next(p['cells'] for p in data['p39cross']['pieces'] if p['id']=='D'),
        note='可以放在这里，之后右舱暂时无法旋转'),
  frame('p39cross','390 · 再按右舱','同态对照。',390,note=p39_block)]
 ],'p39-drop-block-lowfi.png')

print(len(checks),'phone frames; ',sum(n for _,_,n in checks),'active rectangles checked')

assert all(abs(sum(q['outline'])/2-sum(q['paper'])/2)<.001 for q in tray_metrics)
(DEST/'tray-centres.json').write_text(json.dumps(tray_metrics,ensure_ascii=False,indent=2)+'\n')
