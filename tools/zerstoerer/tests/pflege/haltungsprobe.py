"""haltungsprobe.py <portA> <portB>: der Held in jeder Schlaghaltung jeder Nahkampfwaffe (Ausholen, Schlag, Nachschwung, Boden und Luft) –
die Bilder zweier Stände des Spiels müssen Punkt für Punkt gleich sein (rund 1200 Bilder)"""
import os,re,sys,time
HIER=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,os.path.join(HIER,'..'))
INIT=re.search(r'INIT="""(.*?)"""',open(os.path.join(HIER,'vergleich.py')).read(),re.S).group(1)  # angehaltene Uhr, gesetzter Zufall
from gemeinsam import *
from playwright.sync_api import sync_playwright
R=[]
with sync_playwright() as p:
    b=browser_starten(p)
    for port in sys.argv[1:3]:
        ctx=b.new_context(viewport={'width':640,'height':360}); pg=ctx.new_page(); pg.add_init_script(INIT); pg.goto(f'http://127.0.0.1:{port}/zerstoerer.html'); time.sleep(3)
        pg.evaluate("__vor(60)"); time.sleep(1.5); pg.evaluate("__vor(30)"); pg.evaluate("document.querySelector('#t-play').click()"); pg.evaluate("__vor(60)"); time.sleep(1); pg.evaluate("__vor(30)")
        r=pg.evaluate("""async()=>{ __z.start&&0; if(!Z.player) Z.startRun&&Z.startRun();  Z.paused=true; const P0=Z.player, cv=document.createElement('canvas'); cv.width=cv.height=240; const c=cv.getContext('2d',{willReadFrequently:true}); const o={}; const mr=Math.random; __saat(5); let tm=100; __saat(5);
          for(const id in Z.WEAPONS){ const d=Z.WEAPONS[id]; if(d.kind!=='melee') continue; const L=(d.combo||d.steps||d.atks||[]); L.concat(d.up?[d.up]:[]).forEach((def,step)=>{ if(!def||def.pre==null) return; for(const ph of ['pre','act','post']) for(const k of [0.2,0.6,0.95]) for(const boden of [true,false]) { const P=Object.assign(Object.create(Object.getPrototypeOf(P0)),P0); P.cape=null; P.x=2000; P.y=400; P.face=1; P.anim=Object.assign({},P0.anim,{t:1,run:0}); P.slots={}; P.slots.a1={id,rar:0,plus:0,type:'weapon'}; P.onGround=boden; P.vx=0; P.vy=boden?0:-50; P.plunge=false; P.hurtT=0; P.iframe=0; P.rollT=0; P.act={type:'melee',d,def,phase:ph,t:k*(def[ph]||0.1),step,item:P.slots.a1}; tm=100; __saat(5); 
            for(let q=0;q<3;q++){ tm+=0.1; c.setTransform(1,0,0,1,0,0); c.clearRect(0,0,240,240); c.setTransform(4,0,0,4,120-(P.x+P.w/2)*4,190-(P.y+P.h)*4); Z.drawPlayer(c,P,tm); } const D=c.getImageData(0,0,240,240).data; let h=0; for(let i=0;i<D.length;i+=1) h=(Math.imul(h,31)+D[i])|0; o[id+'/'+step+'/'+ph+k+boden]=h; } }); }
           return o; }""")
        R.append(r); pg.close()
a,b2=R; print(len(a),len(b2)); d=[k for k in a if a[k]!=b2.get(k)]; print('verschieden',len(d),d[:12])
