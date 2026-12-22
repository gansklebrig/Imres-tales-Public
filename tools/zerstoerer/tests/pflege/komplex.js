const fs=require('fs'),A=require((process.env.ACORN_PFAD||'/tmp/werk')+'/node_modules/acorn');const D=require('path').join(__dirname,'../../../../zerstoerer/');const o=[];
for(const f of fs.readdirSync(D).filter(f=>/\.js$/.test(f))){const s=fs.readFileSync(D+f,'utf8'),ast=A.parse(s,{ecmaVersion:2022,locations:true});
 const go=(x,p,nm)=>{if(!x||typeof x!=='object')return;if(Array.isArray(x)){x.forEach(y=>go(y,p,nm));return;}if(!x.type)return;let n=nm;
  if(x.type==='VariableDeclarator'&&x.id.name)n=x.id.name;if(x.type==='AssignmentExpression'&&x.left.type==='MemberExpression')n=s.slice(x.left.start,x.left.end).slice(0,40);if(x.type==='Property'&&x.key.name)n=x.key.name;
  if(/Function/.test(x.type)){const name=(x.id&&x.id.name)||nm||'?';let c=1;const z=(y,t)=>{if(!y||typeof y!=='object')return;if(Array.isArray(y)){y.forEach(q=>z(q));return;}if(!y.type)return;if(/Function/.test(y.type)&&y!==x)return;if(/^(If|For|While|DoWhile|Conditional|SwitchCase|CatchClause|ForOf|ForIn)/.test(y.type)&&(y.type!=='SwitchCase'||y.test))c++;if(y.type==='LogicalExpression')c++;for(const k in y)if(k!=='type'&&k!=='loc')z(y[k]);};z(x);o.push([c,x.end-x.start,f+':'+x.loc.start.line,name]);n='';}
  for(const k in x)if(k!=='type'&&k!=='loc')go(x[k],x,n);};go(ast,null,'');}
o.sort((a,b)=>b[0]-a[0]);o.slice(0,+process.argv[2]||30).forEach(l=>console.log(l.join('  ')));
