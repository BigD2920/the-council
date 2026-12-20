#!/usr/bin/env python3
# Genereert de skins (volledige app-transformaties) voor app/src/style.css.
# Gebruik: python3 scripts/gen-skins.py /tmp/skins.css  en plak tussen SKINS-START en SKINS-END.
import re,sys
def h2r(h): h=h.lstrip('#'); return [int(h[i:i+2],16) for i in (0,2,4)]
def r2h(c): return '#'+''.join('%02x'%max(0,min(255,round(x))) for x in c)
def mix(a,b,t): A,B=h2r(a),h2r(b); return r2h([A[i]*(1-t)+B[i]*t for i in range(3)])
def lum(h):
    c=[x/255 for x in h2r(h)]; c=[x/12.92 if x<=0.03928 else ((x+0.055)/1.055)**2.4 for x in c]; return .2126*c[0]+.7152*c[1]+.0722*c[2]
def cr(a,b): la,lb=sorted([lum(a),lum(b)]); return (lb+.05)/(la+.05)
SANS='"Segoe UI",Inter,Arial,sans-serif'; SERIF='Georgia,"Times New Roman",serif'; PAL='"Palatino Linotype",Palatino,Georgia,serif'; MONO='Consolas,"Cascadia Mono","Courier New",monospace'
# id: (bg, text, accent, accent2, font, radius, border, flags, pattern, stripe)
S={
"ninja":("#16120f","#f5efe6","#ff7a1a","#2b2b2b",SANS,"3px","solid","caps","repeating-linear-gradient(135deg,#ff7a1a0a 0 2px,transparent 2px 14px)",None),
"saiyan":("#1d1306","#ffe9a8","#ffb000","#ff6a00",'"Arial Black",Impact,sans-serif',"12px","solid","glow caps","radial-gradient(ellipse at 50% -10%,#ffb00033,transparent 55%)",None),
"vlaamse-leeuw":("#11100c","#f5f1e6","#f2c500","#000000",SERIF,"2px","solid","caps",None,"#000000,#000000 50%,#f2c500 50%"),
"belgie":("#111111","#f2f2f2","#f2c500","#e8453c",SANS,"2px","solid","",None,"#000000 0 33%,#f2c500 33% 66%,#e8453c 66%"),
"kalmthout":("#1f2a1c","#eadfc8","#b59ae0","#d8c7a8",PAL,"14px","solid","","radial-gradient(circle at 20% 20%,#8b6fb822 0 30%,transparent 31%),radial-gradient(circle at 80% 70%,#d8c7a815 0 30%,transparent 31%)",None),
"stripheld":("#fff6c9","#1f2a44","#e8453c","#2f6fb3",'"Comic Sans MS","Segoe Print",cursive',"18px","solid","thick","radial-gradient(#2f6fb318 1.5px,transparent 1.5px)",None),
"viking":("#18212a","#e8eef2","#c98b3a","#7fb2d0",SERIF,"2px","double","caps","repeating-linear-gradient(90deg,#ffffff06 0 1px,transparent 1px 22px)",None),
"gallisch":("#1d2619","#eef3e6","#c9a227","#6b8f3a",PAL,"6px","solid","",None,None),
"keltisch":("#122019","#e9f2ec","#3fbf7f","#b87333",'"Bookman Old Style",Georgia,serif',"9px","double","","repeating-linear-gradient(45deg,#3fbf7f0c 0 3px,transparent 3px 16px),repeating-linear-gradient(-45deg,#3fbf7f0c 0 3px,transparent 3px 16px)",None),
"coding":("#0a0f0a","#c9f7c9","#39d353","#1f6f2b",MONO,"2px","solid","mono",None,None),
"gaming":("#0d0b1a","#e9e4ff","#ff2bd6","#2bd9ff",SANS,"10px","solid","glow caps","linear-gradient(120deg,#ff2bd60f,#2bd9ff0f,#7bff2b0f)","#ff2bd6,#2bd9ff,#7bff2b"),
"kruisvaarder":("#f3ead7","#2a2018","#b3121f","#8a6d3b",SERIF,"3px","double","caps",None,None),
"lola":("#2b1f24","#fde8ef","#f29cb7","#ffd1a8",SANS,"20px","solid","soft","radial-gradient(#f29cb71a 2px,transparent 2px)",None),
"rust":("#1f2326","#e6e1dc","#e2583e","#8b9299",SANS,"4px","solid","",None,None),
"samurai":("#0d0d0d","#f2e9e1","#ff3b3b","#a00012",'"Yu Gothic UI","Segoe UI",sans-serif',"2px","solid","caps","linear-gradient(180deg,#ff3b3b0d,transparent 40%)",None),
"spartaans":("#231a14","#ecd9b8","#d4683f","#c9a227",'"Trajan Pro",Georgia,serif',"2px","solid","caps",None,None),
"romeins":("#eeeae2","#2a2230","#6a2a7a","#b8902d",PAL,"4px","double","caps",None,None),
"piraat":("#2a1f14","#f1e4c7","#c9a35b","#7a5230",SERIF,"6px","dashed","","repeating-linear-gradient(0deg,#00000022 0 2px,transparent 2px 26px)",None),
"cyberpunk":("#12001f","#f6e8ff","#00f0ff","#ff4fd8",SANS,"0px","solid","glow caps","linear-gradient(#00f0ff0d 1px,transparent 1px)","#00f0ff,#ff4fd8"),
"ruimte":("#060b1f","#dfe6ff","#7aa2ff","#c099ff",SANS,"12px","solid","glow","radial-gradient(#ffffff2a 1px,transparent 1px),radial-gradient(#ffffff18 1px,transparent 1px)",None),
"retro-8bit":("#1a1c2c","#f4f4f4","#ffcc00","#38b764",'"Courier New",monospace',"0px","solid","thick caps mono",None,None),
"matrix":("#000000","#a6ffb8","#00ff41","#008f11",MONO,"0px","solid","glow mono","repeating-linear-gradient(90deg,#00ff410a 0 1px,transparent 1px 18px)",None),
"steampunk":("#241a12","#ecd8b5","#c98a3a","#8c6239",SERIF,"8px","double","","radial-gradient(circle,#c98a3a12 0 6px,transparent 7px)",None),
"militair":("#1e2117","#e3e6d6","#9fb06a","#5b6340",'"Segoe UI",Arial,sans-serif',"2px","solid","caps mono","repeating-linear-gradient(60deg,#9fb06a0a 0 18px,transparent 18px 36px)",None),
"arctisch":("#eef6fa","#1c2b33","#1677a8","#9fd3e8",SANS,"14px","solid","soft",None,None),
"woestijn":("#efe0c4","#3a2a1c","#a4471f","#d9a35f",PAL,"10px","solid","",None,None),
"oceaan":("#04202e","#d6f2f7","#1fb6c9","#1d6fa3",SANS,"16px","solid","soft","radial-gradient(ellipse at 50% 120%,#1fb6c926,transparent 60%)",None),
"bos":("#1b2416","#e4e8d8","#8bb34a","#7a5a3a",PAL,"10px","solid","",None,None),
"vulkaan":("#1a1414","#f3d9cf","#ff4b1f","#ffb000",SANS,"4px","solid","glow","radial-gradient(ellipse at 50% 110%,#ff4b1f33,transparent 55%)",None),
"goud-zwart":("#0b0b0b","#f5eccf","#d4af37","#8c7322",SERIF,"3px","solid","caps",None,"#d4af37,#8c7322,#d4af37"),
}
order=list(S)
css=["/* SKINS-START: gegenereerd door scripts/gen-skins.py — niet met de hand aanpassen. */","/* Een skin verandert de hele app: kleuren, lettertype, hoeken, randen, patroon en accenten. */"]
labels={}
out_sw={}
for sid,(bg,tx,ac,a2,font,rad,border,flags,pat,stripe) in S.items():
    light=lum(bg)>0.4
    panel=mix(bg,tx,.06 if not light else 0) if not light else mix(bg,"#ffffff",.6)
    side=mix(bg,"#000000",.25) if not light else mix(bg,tx,.05)
    p2=mix(bg,tx,.12); bg2=mix(bg,"#000000",.2) if not light else mix(bg,"#ffffff",.4)
    line=mix(bg,tx,.2); muted=mix(bg,tx,.62)
    soft=mix(ac,tx,.35)
    ink="#111111" if cr(ac,"#111111")>=cr(ac,"#ffffff") else "#ffffff"
    h1,h2,h3=mix(bg,ac,.10),mix(bg,a2,.14),mix(bg,ac,.22)
    v=f"--bg:{bg};--sidebar:{side};--panel:{panel};--panel-2:{p2};--bg-2:{bg2};--line:{line};--text:{tx};--muted:{muted};--accent:{ac};--accent-soft:{soft};--accent-ink:{ink};--hero-1:{h1};--hero-2:{h2};--hero-3:{h3};--skin-font:{font};--skin-radius:{rad};--skin-border:{border};--skin-accent-2:{a2};color-scheme:{'light' if light else 'dark'}"
    if border=="double": v+=";--skin-border-w:3px"
    if pat: v+=f";--skin-pattern:{pat}"
    if stripe: v+=f";--skin-stripe:linear-gradient(90deg,{stripe})"
    css.append(f':root[data-style="{sid}"]{{{v}}}')
    R=f':root[data-style="{sid}"]'
    f=flags.split()
    if "glow" in f: css.append(f'{R} .panel,{R} .settings article,{R} .stats article,{R} .hero,{R} button.primary{{box-shadow:0 0 0 1px {ac}55,0 0 18px {ac}33}}')
    if "caps" in f: css.append(f'{R} h1,{R} h2,{R} h3,{R} nav button,{R} .brand b{{text-transform:uppercase;letter-spacing:.08em}}')
    if "thick" in f: css.append(f'{R} .panel,{R} .settings article,{R} .stats article,{R} button{{border-width:2px!important;box-shadow:3px 3px 0 {tx}33}}')
    if "soft" in f: css.append(f'{R} .panel,{R} .settings article,{R} .stats article{{box-shadow:0 6px 24px #00000022}}')
    if "mono" in f: css.append(f'{R} h1::before,{R} h2::before{{content:"> ";color:var(--accent)}}')
    out_sw[sid]=[ac,bg,tx]
css+=[
'/* Gedeelde toepassing van elke skin. */',
':root[data-style]:not([data-style="standaard"]){font-family:var(--skin-font)}',
':root[data-style]:not([data-style="standaard"]) body{font-family:var(--skin-font)}',
':root[data-style]:not([data-style="standaard"]) #app{background:var(--skin-pattern,none),radial-gradient(ellipse at 75% -20%,color-mix(in srgb,var(--accent) 22%,transparent),transparent 40%),var(--bg);background-size:auto,auto,auto}',
':root[data-style]:not([data-style="standaard"]) :is(button,.panel,.hero,.stats article,.seats article,.settings article,.candidate,.proposal,.chat-shell,.chat-msg,.search,.tab,.conn-card,.cov-card,.project-card,.score,.theme-option,.skin-picker,.skin-list,.pill,input,select,textarea){border-radius:var(--skin-radius)!important}',
':root[data-style]:not([data-style="standaard"]) :is(.panel,.hero,.stats article,.seats article,.settings article,.candidate,.proposal,.chat-shell){border-style:var(--skin-border);border-color:var(--line)}',
':root[data-style]:not([data-style="standaard"]) :is(.panel,.settings article,.stats article){border-width:var(--skin-border-w,1px)}',
':root[data-style]:not([data-style="standaard"]) nav button:hover,:root[data-style]:not([data-style="standaard"]) nav button.sel{background:color-mix(in srgb,var(--accent) 18%,transparent);color:var(--text)}',
':root[data-style]:not([data-style="standaard"]) nav button.sel{box-shadow:inset 3px 0 0 var(--accent)}',
':root[data-style]:not([data-style="standaard"]) .pill{border-color:var(--line);color:var(--text)}',
':root[data-style]:not([data-style="standaard"]) .search,:root[data-style]:not([data-style="standaard"]) .chat-empty h3{color:var(--text)}',
':root[data-style]:not([data-style="standaard"]) .hero{border-color:var(--line)}',
':root[data-style]:not([data-style="standaard"]) .hero small,:root[data-style]:not([data-style="standaard"]) .orb{color:var(--accent-soft);border-color:color-mix(in srgb,var(--accent) 45%,transparent)}',
':root[data-style]:not([data-style="standaard"]) .brand .logo{background:var(--accent);color:var(--accent-ink)}',
':root[data-style]:not([data-style="standaard"]) header{border-bottom:3px solid transparent;border-image:var(--skin-stripe,linear-gradient(90deg,var(--accent),var(--skin-accent-2))) 1}',
':root[data-style]:not([data-style="standaard"]) .tab.sel{box-shadow:inset 0 -2px 0 var(--accent)}',
':root[data-style]:not([data-style="standaard"]) footer{color:var(--muted)}',
'/* SKINS-END */']
open(sys.argv[1] if len(sys.argv)>1 else "/tmp/skin/skins.css","w").write("\n".join(css)+"\n")
import json; json.dump(out_sw,open("/tmp/skin/sw.json","w"))
# contrast report
for sid,(bg,tx,ac,*_) in S.items():
    if cr(bg,tx)<7 or cr(bg,ac)<3: print("contrast",sid,round(cr(bg,tx),1),round(cr(bg,ac),1))
