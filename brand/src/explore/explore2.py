from explore import *
def rr(x,y,w,h,r): return f'M{x+r} {y}H{x+w-r}A{r} {r} 0 0 1 {x+w} {y+r}V{y+h-r}A{r} {r} 0 0 1 {x+w-r} {y+h}H{x+r}A{r} {r} 0 0 1 {x} {y+h-r}V{y+r}A{r} {r} 0 0 1 {x+r} {y}Z'
def A2():
    h="M128 6L250 112V250H6V112Z"
    s=f'<path fill-rule="evenodd" fill="{ON}" stroke="{ON}" stroke-width="12" stroke-linejoin="round" d="{h} {rr(144,150,60,60,10)}"/>'
    for x,y in [(52,110),(144,110),(52,150)]: s+=f'<rect x="{x}" y="{y}" width="60" height="30" rx="8" fill="{AMB}" transform="translate(0 0)"/>' if False else ''
    s=f'<path fill-rule="evenodd" fill="{ON}" stroke="{ON}" stroke-width="12" stroke-linejoin="round" d="{h} {rr(144,156,58,58,10)}"/>'
    for x,y in [(54,110),(144,110),(54,156)]: s+=f'<rect x="{x}" y="{y}" width="58" height="{46 if y==110 else 58}" rx="10" fill="{AMB}"/>'
    return svg(s)
def B2():
    s=f'<rect x="114" y="140" width="28" height="110" rx="10" fill="{ON}"/>'
    for cx,cy,r in [(128,66,60),(66,118,50),(190,118,50)]: s+=f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{ON}"/>'
    lf=lambda x,y,a:f'<path transform="translate({x} {y}) rotate({a}) scale(1.35)" d="M0 -18C18 -8 18 10 0 18C-18 10 -18 -8 0 -18Z" fill="{AMB}"/>'
    s+=lf(44,204,-35)+lf(212,226,30)
    return svg(s)
def C2():
    # house in 3 tiers; roof tier shed (amber, detached)
    s=f'<path d="M6 134L128 40L250 134V250H6Z" fill="{ON}" stroke="{ON}" stroke-width="10" stroke-linejoin="round"/>' if False else ''
    s=f'<path d="M30 150H226V246H30Z" fill="{ON}" stroke="{ON}" stroke-width="12" stroke-linejoin="round"/>'
    s+=f'<path d="M14 136L128 52L242 136Z" fill="{ON}" stroke="{ON}" stroke-width="12" stroke-linejoin="round" transform="translate(0 0)"/>'
    s=f'<path d="M26 156H230V250H26Z" fill="{ON}"/><path d="M26 110H230V140H26Z" fill="{ON}"/>'
    s+=f'<path d="M16 86L128 6L240 86Z" fill="none" stroke="{AMB}" stroke-width="12" stroke-linejoin="round" stroke-dasharray="26 16"/>'
    return svg(s)
fs=[A2,B2,C2];out=Image.new("RGB",(900,640),"white")
for j,bg in enumerate(["#ffffff","#1b1f24"]):
    p=Image.new("RGBA",(900,320),bg)
    for i,f in enumerate(fs):
        s=f()
        for n,x,y in [(192,20,20),(48,230,20),(24,230,90)]: p.alpha_composite(r(s,n),(i*300+x,y))
    out.paste(p.convert("RGB"),(0,j*320))
out.save("/root/ci-env/brand-explore2.png")
