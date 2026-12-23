"""todprobe.py <portA> <portB>: jeder Gegner stirbt auf jede Art (Elite, beschworen, Selbstzerstörung, zertrümmert) auf zwei Ständen des
Spiels – Beute, Brut, Gefahren, Kills, Leben und die Zufallsfolge danach müssen gleich sein (rund 1800 Tode)"""
import os,re,sys,time
HIER=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,os.path.join(HIER,'..'))
INIT=re.search(r'INIT="""(.*?)"""',open(os.path.join(HIER,'vergleich.py')).read(),re.S).group(1)  # angehaltene Uhr, gesetzter Zufall
from gemeinsam import *
from playwright.sync_api import sync_playwright
JS="""()=>{ Z.paused=true; const P=Z.player,L=[]; const EL=[null,'beschwoerer','feurig',Object.keys(Z.ELITE)[0]]; let n=0;
 for(const id in Z.ENEMIES) { const d=Z.ENEMIES[id]; if(/^nm|^mb_/.test(id)||d.boss) continue; for(const el of EL) for(const m of [0,1]) for(const o of [{},{self:true},{heavy:true,crit:true}]) { __saat(++n*77+5); Z.enemies.length=0; Z.pickups.length=0; Z.hazards.length=0; Z.projs.length=0; let e=null; try{ e=Z.spawnEnemy(id,P.x+50,P.y+P.h-2,{}); }catch(x){} if(!e) continue; if(el&&Z.ELITE[el]) e.elite=el; if(m) e.master=P; P.curse=n%5===0?1:0; P.act=n%3?{slot:'a1',type:'melee'}:null; P.slots.a1=Z.makeItem(n%4?'kurzschwert':(Z.WEAPONS.dawnbringer?'dawnbringer':'kurzschwert'),0,1); P.hp=P.hpMax*.5; e.st.burn=n%2; const k0=P.kills; __saat(n*13);
   try{ Z.killEnemy(e,o); }catch(x){ L.push(id+' FEHLER '+x); continue; }
   L.push(id+'|'+el+'|'+m+'|'+JSON.stringify(o)+'|'+[e.dead,P.kills-k0,Math.round(P.hp*100),P.curse,Z.enemies.map(q=>[q.id,Math.round(q.x),q.vx,q.vy,q.aware]).join(';'),Z.pickups.map(q=>[q.kind,Math.round(q.x*10),Math.round((q.n||q.v||q.val||0)*100),q.it&&q.it.id]).join(';'),Z.hazards.map(q=>[q.kind,q.x,q.dmg]).join(';'),Math.random()].join('/')); } } return L; }"""
R=[]
with sync_playwright() as p:
    b=browser_starten(p)
    for port in sys.argv[1:3]:
        ctx=b.new_context(viewport={'width':640,'height':360}); pg=ctx.new_page(); pg.add_init_script(INIT); pg.goto(f'http://127.0.0.1:{port}/zerstoerer.html'); time.sleep(3)
        pg.evaluate("__vor(60)"); time.sleep(1.5); pg.evaluate("__vor(30)"); pg.evaluate("document.querySelector('#t-play').click()"); pg.evaluate("__vor(60)"); time.sleep(1); pg.evaluate("__vor(30)")
        pg.evaluate("()=>{Z.ui.modalOpen&&Z.ui.close();Z.meta.tut=true;__saat(77);Z.newRun();Z.run.seed=99;__z.area('torhof');}"); pg.evaluate("__vor(30)"); time.sleep(.5); pg.evaluate("__vor(10)")
        R.append(pg.evaluate(JS)); ctx.close()
a,c=R; d=[(x,y) for x,y in zip(a,c) if x!=y]; print(len(a),len(c),'verschieden',len(d),'Fehler',sum('FEHLER' in x for x in a),len(set(x.split('/')[5] for x in a if x.count('/')>5)))
for x,y in d[:4]: print(x[:260]); print(y[:260])
