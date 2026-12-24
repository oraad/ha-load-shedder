import sys; sys.path.insert(0,'.')
exec(open('explore2.py').read().split("fs=[A2")[0])
def A3():
    h="M128 6L250 112V250H6V112Z"
    W,H=60,44
    s=f'<path fill-rule="evenodd" fill="{ON}" stroke="{ON}" stroke-width="12" stroke-linejoin="round" d="{h} {rr(138,160,W,H,9)}"/>'
    for x,y in [(58,104),(138,104),(58,160)]: s+=f'<rect x="{x}" y="{y}" width="{W}" height="{H}" rx="9" fill="{AMB}"/>'
    return svg(s)
fs=[A3,B2];out=Image.new("RGB",(640,640),"white")
for j,bg in enumerate(["#ffffff","#1b1f24"]):
    p=Image.new("RGBA",(640,320),bg)
    for i,f in enumerate(fs):
        s=f()
        for n,x,y in [(192,20,20),(48,230,20),(24,230,90)]: p.alpha_composite(r(s,n),(i*320+x,y))
    out.paste(p.convert("RGB"),(0,j*320))
out.save("/root/ci-env/brand-explore3.png")
