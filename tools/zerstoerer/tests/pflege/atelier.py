"""Boss groß ansehen, ohne zu spielen: python3 pflege/atelier.py aus.jpg <boss> <zustand,…> [Vergrößerung]
Zustände: ruhe · <angriff>:pre (Ausholen) · <angriff>:act (Schlag) · wahr (Ilvara enttarnt). Boss: Schlüssel aus Z.BOSSDEF oder
mb_ratten, mb_haeuptling, mb_kerker, mb_amboss, mb_salzbart, mb_laeuter, mb_dornvater, mb_weberin, mb_ilvara.
Beispiel: python3 pflege/atelier.py /tmp/b.jpg erzpriesterin ruhe,blitze:pre,speere:act 3.7   (Server und ZS_PORT wie bei den Tests)"""
import base64, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from gemeinsam import *
from playwright.sync_api import sync_playwright
ID=sys.argv[2]; ZU=sys.argv[3].split(','); S=float(sys.argv[4]) if len(sys.argv)>4 else 3.2
with sync_playwright() as p:
    b=browser_starten(p); T=Pruefung('g'); pg=T.seite(b,'b',1280,720); zum_lager(pg); pg.evaluate("Z.setGfx('preset',2)"); lauf_starten(pg)
    pg.evaluate("()=>{ Z.ui.modalOpen&&Z.ui.close(); __z.god(true); __z.area('wachturm'); }"); pg.wait_for_timeout(1500)
    d=pg.evaluate("""async ([ID,ZU,S])=>{ Z.ui.modalOpen&&Z.ui.close(); Z.paused=true; const lv=Z.level,T=Z.TILE,P=Z.player; Z.boss=null; lv.bossPending=false; Z.enemies.length=0; const s=lv.bossSpot,BG=Z.bossGestalt;
      const W=760,H=620,C=document.createElement('canvas'); C.width=W*Math.min(3,ZU.length); C.height=H*Math.ceil(ZU.length/3); const c=C.getContext('2d'); c.fillStyle='#352a30'; c.fillRect(0,0,C.width,C.height); let fe=[];
      for(let i=0;i<ZU.length;i++){ const [zu,ph]=ZU[i].split(':'); const e=Z.BOSSDEF[ID]?Z.spawnBoss(ID,s.x*T,(s.y+1)*T-2):Z.miniboss.spawn(ID.slice(3),s.x*T,(s.y+1)*T-2,{}); e.intro=0; e.idle=99; e.dir=1; e.vx=e.vy=0; e.grounded=true; e.onGround=true; e.spawnT=0; P.x=e.x+110; P.y=e.y+e.h-P.h; if(zu==='wahr') e.revealed=true; Z.enemies.length=0; let t=100;
        const u=document.createElement('canvas').getContext('2d'); const setz=()=>{ if(ph){ e.mv={id:zu,stage:ph,t:0.3}; e.tele=0.3; } else e.mv=null; };
        const ox=(i%3)*W+W*0.46, oy=Math.floor(i/3)*H+H-40; for(let k=0;k<70;k++){ setz(); t+=1/60; const g=k===69?c:u; g.save(); if(k===69){ g.beginPath(); g.rect((i%3)*W,Math.floor(i/3)*H,W,H); g.clip(); g.fillStyle='#4a3a40'; g.fillRect((i%3)*W,oy,W,40); g.translate(ox,oy); g.scale(S,S); g.translate(-(e.x+e.w/2),-(e.y+e.h)); } try{ BG.zeichne(g,e,t,k===69?{ps:S}:false); }catch(err){ fe.push(String(err)); } g.restore(); } }
      return [C.toDataURL('image/jpeg',0.9),fe.slice(0,3),BG.fehler]; }""",[ID,ZU,S])
    open(sys.argv[1],'wb').write(base64.b64decode(d[0].split(',')[1])); print(d[1:],T.fehler[:4])
