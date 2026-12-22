"""trefferprobe.py <portA> <portB> <runden>: ausgewürfelte (gesetzte) Treffer und Verletzungen mit Runen, Paarungen, Gaben, Zuständen und
Eliten auf zwei Ständen des Spiels – Schaden, Leben, Zustände und alle Statistiken müssen gleich sein (eine Runde ≈ 140 Treffer, 40 Wunden)"""
import sys,time,json,re,os
HIER=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,os.path.join(HIER,'..'))
INIT=re.search(r'INIT="""(.*?)"""',open(os.path.join(HIER,'vergleich.py')).read(),re.S).group(1)  # angehaltene Uhr, gesetzter Zufall
from gemeinsam import *
from playwright.sync_api import sync_playwright
N=int(sys.argv[3])
JS="""(n)=>{ __saat(31337+n); const R=Math.random, w=a=>a[(R()*a.length)|0], P=Z.player, L=[]; const WA=Object.keys(Z.WEAPONS), RU=Object.keys(Z.RUNES||{}), MU=Object.keys((Z.MUTS||Z.MUTATIONEN||(Z.mut&&Z.mut.MUTS)||{})), GI=['goblin','skelett','bugbearling','drow','spinne','ork','zombie','duergar'].filter(k=>Z.FOES?Z.FOES[k]:true);
 for(let i=0;i<14;i++){
  P.slots.a1=Z.makeItem(w(WA),(R()*4)|0,(R()*4)|0); P.slots.a2=Z.makeItem(w(WA),(R()*4)|0,(R()*4)|0); for(const s of ['a1','a2']){ const it=P.slots[s]; it.runes=[]; for(let k=0;k<3;k++) if(RU.length&&R()<.7) it.runes.push(w(RU)); }
  P.mut=[]; const mk=Z.mut&&Z.mut.wirkung?Object.keys(Z.mut.wirkung):[]; for(let k=0;k<3;k++) if(mk.length) P.mut.push(w(mk)); P.hp=P.hpMax*(.2+.8*R()); P.stats&&0; Z.recalcPlayer(); __vor(26);__saat(n*100+i);
  Z.enemies.length=0; const es=[]; for(let k=0;k<3;k++){ let e=null; try{ e=Z.spawnEnemy(w(GI),P.x+40+k*30,P.y+P.h-2,{}); }catch(x){} if(e){ e.hp=e.hpMax=400+R()*900; e.spawnT=0; if(R()<.3)e.elite=w(['schildwall','spiegelnd','flammend','eilig']); es.push(e);} }
  const st=['burn','poison','bleed','root','slow','weak','stun','hmark','sunder'];
  for(let k=0;k<9;k++){ const e=w(es); if(!e||e.dead)continue; for(const q of st) if(R()<.22) e.st[q]=1+R()*3; if(R()<.15)e.frozenT=1; if(R()<.15)e.acidT=1; if(R()<.1)e.sleep=true; if(R()<.2)e.kbT=.2; e.face=R()<.5?1:-1;
   const src=w(['melee','melee','ranged','skill','trap','parry','dive','koop',undefined,'riss']), it=R()<.7?w([P.slots.a1,P.slots.a2]):undefined, o={src,it,kb:R()*200,dir:R()<.5?1:-1}; if(R()<.3)o.crit=true; if(R()<.2)o.heavy=true; if(R()<.15){o.dot=true;o.col=w(['#ff8a3a','#9ad04a'])} if(R()<.2)o.eff={burn:2}; o.wallOk=true;
   P.onGround=R()<.6; const n=Z.hitEnemy(e,5+R()*60,o); L.push([n,src+' '+(it?it.id+':'+it.runes+':'+(it.power||''):'-')+' '+(o.dot?'dot ':'')+e.id+' '+(e.elite||'')+' ['+P.mut+'] '+JSON.stringify(P.stats||{}),+e.hp.toFixed(3),!!e.dead,+P.hp.toFixed(2),Object.keys(e.st).map(q=>q+(+e.st[q]).toFixed(2)).join(),es.map(x=>+x.hp.toFixed(2)).join(),!!o.crit,P.gold|0]); __saat(n*1000+i*20+k);if(R()<.4){ const g=Z.godMode; Z.godMode=false; P.iframe=0; P.dead=false; P.hpMax=400; P.hp=400*(.3+.7*R()); P.curse=0;R(); const at=es.filter(x=>!x.dead)[0], q=R(), o2=q<.5&&at?{attacker:at,x:at.x,kb:150}:q<.65?{hazard:true}:q<.8?{spike:true,x:P.x+4}:q<.9?{trap:true,force:true}:{proj:{},x:P.x-20}; if(at&&R()<.3)at.elite=w(['giftig','eisig','flammend']); const r2=Z.hurtPlayer(3+R()*14,o2); L.push(['wunde',JSON.stringify(Object.keys(o2)),r2,+P.hp.toFixed(3),+P.iframe.toFixed(3),Object.keys(P.st).map(q=>q+(+P.st[q]).toFixed(2)).join()]); P.hp=Math.max(P.hp,P.hpMax*.3); Z.godMode=g; }
   __saat(n*1000+i*20+k+500);if(k%3===2){__vor(9);__saat(n*1000+i*20+k);}
  } }
 return L.map(x=>x.join('|')); }"""
def lauf(b,port):
    ctx=b.new_context(viewport={'width':640,'height':360}); pg=ctx.new_page(); F=[]; pg.on('pageerror',lambda e:F.append(str(e)[:160])); pg.on('console',lambda m:F.append(m.text[:200]) if m.type=='error' else 0); pg.add_init_script(INIT)
    pg.goto(f'http://127.0.0.1:{port}/zerstoerer.html'); time.sleep(2.5); pg.evaluate("__vor(60)"); time.sleep(1); pg.evaluate("__vor(30)"); pg.evaluate("document.querySelector('#t-play').click()"); pg.evaluate("__vor(40)"); time.sleep(.8)
    pg.evaluate("()=>{Z.settings.takt104=false;Z.ui.modalOpen&&Z.ui.close();Z.meta.tut=true;__saat(77);Z.newRun();Z.run.seed=99;__z.god(true);__z.area('hallen');Z.ui.modalOpen&&Z.ui.close();}"); pg.evaluate("__vor(20)")
    out=[]
    for i in range(N): out+=pg.evaluate(JS,i); pg.evaluate("Z.ui.modalOpen&&Z.ui.close()")
    global ST; ST=pg.evaluate('(()=>{const o={};const f=(p,x,t)=>{for(const k in x){const v=x[k];if(v&&typeof v==="object"){if(t<3)f(p+k+".",v,t+1);}else if(typeof v==="number")o[p+k]=+v.toFixed(2);}};f("s.",Z.stats||{},0);f("rb.",(Z.run&&Z.run._rb)||{},0);f("m.",Z.meta||{},0);return o;})()'); ctx.close(); return out,F
with sync_playwright() as p:
    b=browser_starten(p); a,fa=lauf(b,sys.argv[1]); sa=ST; n,fn=lauf(b,sys.argv[2]); sn=ST; g=sum(x==y for x,y in zip(a,n)); print('Treffer gleich',g,'/',len(a),len(n)); print('Wunden',sum(x.startswith('wunde') for x in a),'mit Verlust',sum(x.startswith('wunde') and '|true|' in x for x in a)); print('Statistik gleich',sa==sn,'' if sa==sn else [(k,sa.get(k),sn.get(k)) for k in sorted(set(sa)|set(sn)) if sa.get(k)!=sn.get(k)][:12]); print('mit Schaden',sum(1 for x in a if not x.startswith('0|')),'tot',sum('|true|' in x for x in a))
    for i,(x,y) in enumerate(zip(a,n)):
        if x!=y:
            for j in range(max(0,i-2),min(len(n),i+2)): print(j,a[j],'\n   ',n[j])
            break
    print('Fehler',list(dict.fromkeys(fa))[:4],list(dict.fromkeys(fn))[:4])
