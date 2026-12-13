#!/usr/bin/env python3
"""One-off asset tool: turns the black-backed candle photo layers (candle-{glass,wax,flame}-474.webp)
into true-alpha layers (candle-*-a-{237,474}.webp) so the candle never relies on blend modes."""
from PIL import Image, ImageFilter, ImageChops
d='/opt/build/repo/assets/memorial-card/'
FLOOR=3  # compression noise in the black backdrop -> fully transparent
def unscreen(rgb):
    """Black-backed light layer -> straight-alpha RGBA that looks the same over any background."""
    r,g,b=rgb.split()
    m=ImageChops.lighter(ImageChops.lighter(r,g),b)
    a=m.point(lambda v:0 if v<=FLOOR else min(255,round((v-FLOOR)*255/(255-FLOOR))))
    def ch(c): return Image.merge('L',[c]).point(lambda v:v)  # placeholder
    px=rgb.load(); W,H=rgb.size
    out=Image.new('RGBA',(W,H)); op=out.load(); ap=a.load()
    for y in range(H):
        for x in range(W):
            R,G,B=px[x,y]; mm=max(R,G,B); A=ap[x,y]
            if A==0: op[x,y]=(0,0,0,0); continue
            # colour = C / max  (unpremultiply), so A*F + (1-A)*bg ~ screen(C, bg)
            op[x,y]=(min(255,round(R*255/mm)),min(255,round(G*255/mm)),min(255,round(B*255/mm)),A)
    return out
def save(img,name):
    img.save(d+f'candle-{name}-a-474.webp','WEBP',quality=92,alpha_quality=100,method=6,exact=True)
    small=img.convert('RGBa').resize((237,316),Image.LANCZOS).convert('RGBA')
    small.save(d+f'candle-{name}-a-237.webp','WEBP',quality=92,alpha_quality=100,method=6,exact=True)
for n in ['glass','flame']:
    save(unscreen(Image.open(d+f'candle-{n}-474.webp').convert('RGB')),n)
# Wax: solid where the wax body is (formerly a dark core sat behind it), light-keyed at the glass rims.
w=Image.open(d+'candle-wax-474.webp').convert('RGBA'); W,H=w.size
u=unscreen(w.convert('RGB'))
core=Image.new('L',(W,H),0); core.paste(255,(round(W*.13),round(H*.34),round(W*.87),H))
core=core.filter(ImageFilter.GaussianBlur(6))
ua=u.getchannel('A'); oa=w.getchannel('A')
alpha=ImageChops.multiply(ImageChops.lighter(ua,core),oa)
# colour: original wax colour where solid, unpremultiplied where light-keyed
wr=w.convert('RGB'); ur=u.convert('RGB')
mix=ImageChops.lighter(ua,core)  # weight of core
coreonly=ImageChops.subtract(core,ua)  # >0 where core dominates
rgb=Image.composite(wr,ur,core.point(lambda v:255 if v>=128 else round(v*2)))
out=rgb.convert('RGBA'); out.putalpha(alpha)
# fully transparent pixels: zero colour
save(out,'wax')

# Second pass: smooth the colour of barely visible pixels (smaller files, same look).
for n in ['glass','flame','wax']:
    im=Image.open(d+f'candle-{n}-a-474.webp').convert('RGBA'); im.load()
    a=im.getchannel('A')
    pm=im.convert('RGBa').filter(ImageFilter.GaussianBlur(2.5)).convert('RGBA')  # smooth colour estimate
    sm=pm.convert('RGB')
    w=a.point(lambda v:255 if v>=64 else v*4)  # keep exact colour where clearly visible
    rgb=Image.composite(im.convert('RGB'),sm,w)
    out=rgb.convert('RGBA'); out.putalpha(a)
    for s,img in (('474',out),('237',out.convert('RGBa').resize((237,316),Image.LANCZOS).convert('RGBA'))):
        img.save(d+f'candle-{n}-a-{s}.webp','WEBP',quality=88,alpha_quality=100,method=6)
