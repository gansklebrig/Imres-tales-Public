"""vergleich.py <portA> <portB> [preset] [bilder] [gebiete]: gleiche Uhr, gleicher Zufall, gleiche Eingaben – sind Zustand und Bild gleich?"""
import sys,time
import os; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
from gemeinsam import *
from playwright.sync_api import sync_playwright
A,B=sys.argv[1],sys.argv[2]; PRE=sys.argv[3] if len(sys.argv)>3 else '2'; N=int(sys.argv[4]) if len(sys.argv)>4 else 160
GEB=(sys.argv[5] if len(sys.argv)>5 else 'lager,torhof,keller,verlies,hallen,schmiede,see,schlund,glut,sturm,zinnen,stollen,themberchaud,demogorgon,labor').split(',')
INIT="""(()=>{window.AudioContext=undefined;window.webkitAudioContext=undefined;navigator.getGamepads=()=>[];let s=12345;const rnd=()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};Math.random=rnd;window.__saat=v=>{s=v;};
 let T=1000;const D0=1766400000000,OD=Date;performance.now=()=>T;const ND=function(...a){return a.length?new OD(...a):new OD(D0+T);};ND.now=()=>D0+T;ND.parse=OD.parse;ND.UTC=OD.UTC;ND.prototype=OD.prototype;window.Date=ND;
 let id=1;const Q=new Map();let R=[];window.__echt=window.setTimeout.bind(window);
 window.setTimeout=(f,ms,...a)=>{Q.set(++id,{t:T+Math.max(1,ms||0),f,a});return id;};window.clearTimeout=i=>{Q.delete(i);};window.setInterval=(f,ms,...a)=>{Q.set(++id,{t:T+Math.max(4,ms||0),f,a,iv:Math.max(4,ms||0)});return id;};window.clearInterval=i=>{Q.delete(i);};
 window.requestAnimationFrame=f=>{R.push([++id,f]);return id;};window.cancelAnimationFrame=i=>{R=R.filter(x=>x[0]!==i);};window.requestIdleCallback=(f)=>window.setTimeout(()=>f({didTimeout:false,timeRemaining:()=>8}),1);
 window.__vor=n=>{for(let k=0;k<n;k++){T+=1000/60;const due=[...Q.entries()].filter(e=>e[1].t<=T).sort((a,b)=>a[1].t-b[1].t||a[0]-b[0]);for(const [i,q] of due){if(!Q.has(i))continue;if(q.iv)q.t=T+q.iv;else Q.delete(i);try{typeof q.f==='function'?q.f(...q.a):0;}catch(e){window.__f=(window.__f||[]);window.__f.push(String(e));}}const r=R;R=[];for(const [,f] of r){try{f(T);}catch(e){window.__f=(window.__f||[]);window.__f.push(String(e));}}}};
 window.__hash=()=>{const h=a=>{let x=2166136261;for(let i=0;i<a.length;i++){x^=a[i];x=Math.imul(x,16777619);}return(x>>>0).toString(36);};const c=document.getElementById('cv'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;const P=Z.player,z=[P&&[P.x,P.y,P.vx,P.vy,P.hp],Z.enemies.map(e=>[e.x,e.y,e.hp,e.act&&e.act.phase]),Z.projs.map(p=>[p.x,p.y]),(Z.fx.parts||[]).length,Z.cam.x,Z.cam.y,Z.boss&&Z.boss.mv&&Z.boss.mv.id];const j=JSON.stringify(z);return[h(d),h(Array.from(j,q=>q.charCodeAt(0))),j.slice(0,160)];};})();"""
def lauf(b,port):
    ctx=b.new_context(viewport={'width':640,'height':360}); pg=ctx.new_page(); F=[]; pg.on('pageerror',lambda e:F.append(str(e)[:160])); pg.add_init_script(INIT)
    pg.goto(f'http://127.0.0.1:{port}/zerstoerer.html'); time.sleep(2.5)
    pg.evaluate("__vor(60)"); time.sleep(1.5); pg.evaluate("__vor(30)")
    pg.evaluate("document.querySelector('#t-play').click()"); pg.evaluate("__vor(40)"); time.sleep(1)
    pg.evaluate("(p)=>{Z.settings.takt104=false;Z.ui.modalOpen&&Z.ui.close();Z.meta.tut=true;Z.setGfx('preset',p);__saat(77);}",PRE); pg.evaluate("__vor(10)")
    out={}
    for g in GEB:
        if g!='lager': pg.evaluate("(g)=>{Z.ui.modalOpen&&Z.ui.close();__saat(4242);if(!Z.run){Z.newRun();Z.run.seed=99;}__z.god(true);__z.area(g);}",g)
        pg.evaluate("__vor(12)"); time.sleep(0.8)
        pg.evaluate("()=>{Z.ui.modalOpen&&Z.ui.close();__saat(999);const P=Z.player;const e=Z.enemies.filter(e=>!e.dead&&!(e.def||{}).boss)[2];if(e&&!Z.level.arena&&!Z.level.hub){P.x=e.x-60;P.y=e.y+e.h-P.h-1;Z.unstick(P);}if(Z.level.arena)P.x=9*16;}")
        r=[]
        for k in range(N//10):
            r.append(pg.evaluate("""(k)=>{const H=Z.input.held,p=Z.input.pressed;H.right=k%4<2;H.left=k%4===3;if(k%3===0)p.jump=true;H.jump=k%3===0;if(k%2)p.a1=true;if(k%5===4)p.roll=true;if(Z.ui.modalOpen)Z.ui.close();__vor(10);return __hash();}""",k))
        out[g]=r
    f=pg.evaluate("(window.__f||[]).slice(0,5)"); ctx.close(); return out,F+f
with sync_playwright() as p:
    b=browser_starten(p); a,fa=lauf(b,A); n,fn=lauf(b,B); gut=0
    for g in GEB:
        bild=sum(x[0]==y[0] for x,y in zip(a[g],n[g])); zust=sum(x[1]==y[1] for x,y in zip(a[g],n[g])); print(f'{g:14s} Bild {bild}/{len(a[g])}  Zustand {zust}/{len(a[g])}')
        if zust<len(a[g]):
            i=next(i for i,(x,y) in enumerate(zip(a[g],n[g])) if x[1]!=y[1]); print('   ab',i,a[g][i][2][:110],'||',n[g][i][2][:110])
    print('Fehler',fa[:3],fn[:3])
