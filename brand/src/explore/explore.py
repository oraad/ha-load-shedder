import io, resvg_py
from PIL import Image
ON="#03A9F4"; AMB="#FFA000"
def svg(b): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">{b}</svg>'
def A():  # lit windows
    h="M128 6L250 112V250H6V112Z"
    w=lambda x,y,f:(f'<rect x="{x}" y="{y}" width="64" height="56" rx="10" fill="{AMB}"/>' if f else '')
    hole=lambda x,y:f'M{x+10} {y}H{x+54}A10 10 0 0 1 {x+64} {y+10}V{y+46}A10 10 0 0 1 {x+54} {y+56}H{x+10}A10 10 0 0 1 {x} {y+46}V{y+10}A10 10 0 0 1 {x+10} {y}Z'
    s=f'<path fill-rule="evenodd" fill="{ON}" stroke="{ON}" stroke-width="12" stroke-linejoin="round" d="{h} {hole(48,128)} {hole(144,128)} {hole(48,196)} {hole(144,196)}"/>'
    s=f'<path fill="{ON}" stroke="{ON}" stroke-width="12" stroke-linejoin="round" d="{h}"/>'
    s+=w(48,120,1)+w(144,120,1)+w(48,188,1)
    s+=f'<rect x="148" y="192" width="56" height="48" rx="8" fill="#0b2a3d"/>'
    return svg(s)
def B():  # tree shedding leaves
    s=f'<rect x="116" y="150" width="24" height="100" rx="8" fill="{ON}"/>'
    for cx,cy,r in [(128,70,58),(70,118,48),(186,118,48)]: s+=f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{ON}"/>'
    lf=lambda x,y,a:f'<path transform="translate({x} {y}) rotate({a})" d="M0 -18C16 -8 16 10 0 18C-16 10 -16 -8 0 -18Z" fill="none" stroke="{AMB}" stroke-width="7" stroke-dasharray="10 7"/>'
    s+=lf(50,210,-30)+lf(200,196,25)+lf(214,240,-20)
    return svg(s)
def C():  # power strip
    s=f'<rect x="6" y="150" width="244" height="84" rx="22" fill="{ON}"/>'
    for i in range(4):
        x=34+i*54
        s+=f'<rect x="{x}" y="176" width="14" height="32" rx="4" fill="#fff" fill-opacity="0.0"/>'
    for i in range(3):
        x=22+i*56
        s+=f'<rect x="{x+6}" y="170" width="12" height="44" rx="4" fill="#0b2a3d"/>'
        s+=f'<rect x="{x+2}" y="60" width="44" height="72" rx="12" fill="{ON}"/><rect x="{x+14}" y="132" width="8" height="20" fill="{ON}"/><rect x="{x+28}" y="132" width="8" height="20" fill="{ON}"/>'
    s+=f'<rect x="196" y="60" width="44" height="72" rx="12" fill="none" stroke="{AMB}" stroke-width="7" stroke-dasharray="11 8"/>'
    return svg(s)
def r(s,n): return Image.open(io.BytesIO(bytes(resvg_py.svg_to_bytes(svg_string=s,width=n,height=n)))).convert("RGBA")
if __name__=="__main__":
    fs=[A,B,C];out=Image.new("RGB",(900,640),"white")
    for j,bg in enumerate(["#ffffff","#1b1f24"]):
        p=Image.new("RGBA",(900,320),bg)
        for i,f in enumerate(fs):
            s=f()
            for n,x,y in [(192,20,20),(48,230,20),(24,230,90)]: p.alpha_composite(r(s,n),(i*300+x,y))
        out.paste(p.convert("RGB"),(0,j*320))
    out.save("/root/ci-env/brand-explore.png")
