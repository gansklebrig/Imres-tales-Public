// wieder.js [minLänge] [minAnzahl]: gleiche Ausdrücke/Anweisungen, die oft wiederkehren (nach eingesparten Zeichen sortiert)
const fs=require('fs'),A=require((process.env.ACORN_PFAD||'/tmp/werk')+'/node_modules/acorn');const D=require('path').join(__dirname,'../../../../zerstoerer/');const ML=+process.argv[2]||40,MN=+process.argv[3]||6;const M=new Map();
for(const f of fs.readdirSync(D).filter(f=>/\.js$/.test(f))){const s=fs.readFileSync(D+f,'utf8'),ast=A.parse(s,{ecmaVersion:2022,locations:true});
 const go=x=>{if(!x||typeof x!=='object')return;if(Array.isArray(x)){x.forEach(go);return;}if(!x.type)return;
  if(/Expression$|Statement$|VariableDeclaration/.test(x.type)&&x.type!=='BlockStatement'&&x.type!=='ObjectExpression'&&x.type!=='ArrayExpression'){const l=x.end-x.start;if(l>=ML&&l<400){const t=s.slice(x.start,x.end).replace(/\s+/g,' ');if(!M.has(t))M.set(t,[]);M.get(t).push(f+':'+x.loc.start.line);}}
  for(const k in x)if(k!=='type'&&k!=='loc')go(x[k]);};go(ast);}
const o=[...M].filter(e=>e[1].length>=MN).map(e=>[e[0].length*(e[1].length-1),e[1].length,new Set(e[1].map(q=>q.split(':')[0])).size,e[0]]).sort((a,b)=>b[0]-a[0]);
for(const r of o.slice(0,+process.argv[4]||70))console.log(r[0],r[1],r[2],r[3].slice(0,170));
