const http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),crypto=require('crypto');
const PORT=process.env.PORT||3000,PUB=path.join(__dirname,'public'),FAST=!!process.env.FAST;
const DICT=new Set(fs.readFileSync(path.join(__dirname,'words.txt'),'utf8').split('\n'));
const MIME={'.html':'text/html;charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const BN=['Ana','Ben','Cris','Dino','Ella','Fe'],rooms={};
const shuf=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const rnd=a=>a[Math.floor(Math.random()*a.length)];
const urls=()=>Object.values(os.networkInterfaces()).flat().filter(a=>a.family==='IPv4'&&!a.internal).map(a=>`http://${a.address}:${PORT}`);
function mkDeck(){let id=0,d=[];const add=(t,k,p,n=1)=>{for(let i=0;i<n;i++)d.push({id:id++,t,k,p})};
 const S={A:3,E:4,I:2,O:2,U:1,S:3,T:2,N:2,R:2,L:2,D:2,P:1,B:1,C:1,M:1,H:1};
 for(const c in S)add(c,'s','PBCMH'.includes(c)?2:1,S[c]);
 ['TH','IN','ER','AN','RE','ST'].forEach(t=>add(t,'c2',3,2));add('ING','c2',4,2);add('ED','c2',3);
 ['STAND','LIGHT','PLANT','SCORE','CLEAN','POINT','DREAM'].forEach(t=>add(t,'c5',10));
 add('BOMB','B',0,3);add('STEAL','X',0,3);add('SWAP','W',0,2);return d}
const mkP=(name,bot)=>({name,bot,token:crypto.randomBytes(8).toString('hex'),res:[],discAt:0,hand:[],score:0,rs:0,last:'',long:0,best:0,note:''});
const say=(R,s)=>{R.lg.push(s);if(R.lg.length>3)R.lg.shift()};
const draw=(R,p,k)=>{while(k-->0&&R.pile.length)p.hand.push(R.pile.pop());if(!R.pile.length&&R.cd===null)R.cd=R.players.length-1};
function ev(seq,bl){const w=seq.map(c=>c.k==='B'?bl:c.t).join('').toLowerCase();let sc=seq.reduce((a,c)=>a+c.p,0);if(seq.some(c=>c.k==='B'))sc*=2;return{ok:w.length>=3&&DICT.has(w),sc,w}}
function findPlays(hand){const cards=hand.filter(c=>c.k!=='X'&&c.k!=='W'),out=[],used=new Set();
 (function go(seq,w,sc,bomb,bl){if(w.length>=3&&DICT.has(w))out.push({seq:seq.slice(),bl,sc:bomb?sc*2:sc,w});
  for(const c of cards){if(used.has(c.id))continue;used.add(c.id);seq.push(c);
   if(c.k==='B'){if(!bomb)for(const ch of 'abcdefghijklmnopqrstuvwxyz')go(seq,w+ch,sc,true,ch)}else go(seq,w+c.t.toLowerCase(),sc+c.p,bomb,bl);
   seq.pop();used.delete(c.id)}})([],'',0,false,'');return out.sort((a,b)=>b.sc-a.sc||b.w.length-a.w.length)}
function startRound(R){const n=R.players.length;R.pile=shuf(mkDeck());R.hs=n>4?6:7;R.cd=null;R.cur=(R.r-1)%n;R.used=false;R.mode='play';R.need=0;R.phase='play';R.summary=null;
 R.players.forEach(p=>{p.hand=[];p.rs=0;p.last='';p.note='';draw(R,p,R.hs)});R.lg=['Round '+R.r+' — simula na!']}
function endRound(R,out){const rows=R.players.map(p=>{let adj=p===out?5:0;p.hand.forEach(c=>adj-=c.k==='B'?8:1);p.score+=adj;return{name:p.name,rs:p.rs,adj,score:p.score}});
 R.phase='round';R.summary={out:out?out.name:null,last:R.r>=3,rows}}
function endTurn(R){R.players[R.cur].note='';if(R.cd!==null){if(R.cd<=0)return endRound(R,null);R.cd--}R.cur=(R.cur+1)%R.players.length;R.used=false;R.mode='play'}
function playWord(R,p,seq,bl){const e=ev(seq,bl);seq.forEach(c=>p.hand.splice(p.hand.indexOf(c),1));
 p.score+=e.sc;p.rs+=e.sc;p.last=e.w.toUpperCase()+' +'+e.sc;p.long=Math.max(p.long,e.w.length);p.best=Math.max(p.best,e.sc);
 say(R,`${p.name}: ${e.w.toUpperCase()} +${e.sc}`);draw(R,p,R.hs-p.hand.length);if(!p.hand.length)endRound(R,p);else endTurn(R)}
function doSteal(R,p,t,card){p.hand.splice(p.hand.indexOf(card),1);const c=t.hand.splice(Math.floor(Math.random()*t.hand.length),1)[0];p.hand.push(c);
 say(R,`${p.name} ay nag-STEAL kay ${t.name}`);if(!p.bot)p.note='Nakuha mo: '+c.t;R.used=true}
function doSwap(R,p,t,card){p.hand.splice(p.hand.indexOf(card),1);[p.hand,t.hand]=[t.hand,p.hand];say(R,`${p.name} ay nag-SWAP ng kamay kay ${t.name}!`);R.used=true}
function drawCycle(R,p,auto){draw(R,p,2);const ex=p.hand.length-R.hs;say(R,`${p.name}: Draw 2`);
 if(ex>0&&!auto){R.mode='discard';R.need=ex;return}
 for(let i=0;i<ex;i++){const o=p.hand.filter(c=>c.k!=='B'),c=rnd(o.length?o:p.hand);p.hand.splice(p.hand.indexOf(c),1)}endTurn(R)}
function botMove(R){const p=R.players[R.cur];
 if(R.mode==='discard'){while(R.need-->0){const o=p.hand.filter(c=>c.k!=='B');p.hand.splice(p.hand.indexOf(rnd(o.length?o:p.hand)),1)}R.mode='play';return endTurn(R)}
 const opps=R.players.filter(x=>x!==p&&x.hand.length),X=p.hand.find(c=>c.k==='X'),W=p.hand.find(c=>c.k==='W');
 if(X&&opps.length&&Math.random()<.6)doSteal(R,p,[...opps].sort((a,b)=>b.score-a.score)[0],X);
 let plays=findPlays(p.hand);
 if(W&&opps.length&&(!plays.length||plays[0].sc<7)&&Math.random()<.7){doSwap(R,p,rnd(opps),W);plays=findPlays(p.hand)}
 if(plays.length){const k=R.diff==='h'?2:6,pk=plays[Math.floor(Math.random()*Math.min(k,plays.length))];playWord(R,p,pk.seq,pk.bl)}else drawCycle(R,p,true)}
function view(R,i){const me=R.players[i];return{code:R.code,phase:R.phase,r:R.r,me:i,cur:R.cur,pile:R.pile?R.pile.length:0,lg:R.lg,mode:R.mode,need:R.need,used:R.used,note:me.note,
 urls:R.phase==='lobby'?urls():[],players:R.players.map(p=>({name:p.name,bot:p.bot,on:p.bot||p.res.length>0,score:p.score,n:p.hand.length,last:p.last})),hand:me.hand,summary:R.summary,final:R.final}}
function push(R){R.nextAt=Date.now()+(FAST?0:1300);R.players.forEach((p,i)=>{if(p.res.length){const m=`data:${JSON.stringify(view(R,i))}\n\n`;p.res.forEach(r=>r.write(m))}})}
const clean=s=>String(s||'').replace(/[<>&"'`\\]/g,'').trim().slice(0,12)||'Player';
function api(name,j){
 if(name==='create'){let code;do code=Array.from({length:4},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random()*24)]).join('');while(rooms[code]);
  const p=mkP(clean(j.name),false);rooms[code]={code,players:[p],phase:'lobby',r:1,lg:[],diff:'e',hb:0,act:Date.now(),nextAt:0};return{room:code,token:p.token}}
 if(name==='join'){const R=rooms[String(j.code||'').toUpperCase()];if(!R)return{err:'Walang room na may ganyang code.'};if(R.phase!=='lobby')return{err:'Nagsimula na ang laro.'};if(R.players.length>=6)return{err:'Puno na ang room.'};
  const p=mkP(clean(j.name),false);let n=p.name,k=2;while(R.players.some(x=>x.name===n))n=p.name+k++;p.name=n;R.players.push(p);push(R);return{room:R.code,token:p.token}}
 if(name!=='act')return{err:'?'};
 const R=rooms[j.room],i=R?R.players.findIndex(p=>p.token===j.token):-1;if(i<0)return{err:'Hindi mahanap ang room.'};
 R.act=Date.now();const me=R.players[i],t=j.type,turn=R.phase==='play'&&R.cur===i;
 const bad=()=>({err:'Hindi mo turn.'}),host=i===0;
 if(t==='addbot'&&host&&R.phase==='lobby'&&R.players.length<6){const b=mkP(BN.find(n=>!R.players.some(p=>p.name===n))||'Bot',true);R.players.push(b)}
 else if(t==='rmbot'&&host&&R.phase==='lobby'&&R.players[j.i]&&R.players[j.i].bot)R.players.splice(j.i,1);
 else if(t==='start'&&host&&R.phase==='lobby'){if(R.players.length<2)return{err:'Kailangan ng 2+ players.'};R.diff=j.diff==='h'?'h':'e';R.r=1;R.players.forEach(p=>Object.assign(p,{score:0,long:0,best:0}));startRound(R)}
 else if(t==='leave'){if(R.phase==='lobby'&&i>0)R.players.splice(i,1);else if(R.phase==='lobby')delete rooms[R.code];return{ok:1,...(rooms[R.code]&&push(R),{})}}
 else if(t==='hint'){if(!turn||R.mode!=='play')return bad();const pl=findPlays(me.hand);return pl.length?{ids:pl[0].seq.map(c=>c.id),bl:pl[0].bl}:{err:'Walang mabuong word — subukan ang Draw 2 o SWAP.'}}
 else if(t==='play'){if(!turn||R.mode!=='play')return bad();
  const seq=(j.ids||[]).map(id=>me.hand.find(c=>c.id===id));if(!seq.length||seq.some(c=>!c||c.k==='X'||c.k==='W')||new Set(j.ids).size!==seq.length||seq.filter(c=>c.k==='B').length>1)return{err:'Maling pagpili.'};
  const bl=String(j.bl||'').toLowerCase().slice(0,1);if(seq.some(c=>c.k==='B')&&!/[a-z]/.test(bl))return{err:'Ilagay ang letter ng BOMB.'};
  const e=ev(seq,bl);if(!e.ok)return{err:`Hindi valid ang "${e.w.toUpperCase()}".`};playWord(R,me,seq,bl)}
 else if(t==='draw'){if(!turn||R.mode!=='play')return bad();drawCycle(R,me,false)}
 else if(t==='discard'){if(!turn||R.mode!=='discard')return bad();const c=me.hand.find(x=>x.id===j.id);if(!c)return{err:'?'};me.hand.splice(me.hand.indexOf(c),1);if(--R.need<=0){R.mode='play';endTurn(R)}}
 else if(t==='stinger'){if(!turn||R.mode!=='play')return bad();const c=me.hand.find(x=>x.id===j.card&&(x.k==='X'||x.k==='W')),tg=R.players[j.target];
  if(!c||R.used||!tg||tg===me)return{err:'Isang Stinger lang bawat turn.'};if(c.k==='X'&&!tg.hand.length)return{err:'Walang card ang kalaban.'};c.k==='X'?doSteal(R,me,tg,c):doSwap(R,me,tg,c)}
 else if(t==='next'&&R.phase==='round'){if(R.r>=3){R.phase='final';R.final=[...R.players].sort((a,b)=>b.score-a.score||b.long-a.long||b.best-a.best).map(p=>({name:p.name,score:p.score}))}else{R.r++;startRound(R)}}
 else if(t==='again'&&R.phase==='final'){R.phase='lobby';R.players=R.players.filter(p=>p.bot||p.res.length);R.players.forEach(p=>p.hand=[])}
 else return{err:'?'};
 push(R);return{ok:1}}
http.createServer(async(req,res)=>{const u=new URL(req.url,'http://x');
 if(u.pathname==='/api/events'){const R=rooms[u.searchParams.get('room')],i=R?R.players.findIndex(p=>p.token===u.searchParams.get('token')):-1;if(i<0){res.writeHead(404);return res.end()}
  res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache',Connection:'keep-alive','X-Accel-Buffering':'no'});
  const p=R.players[i];p.res.push(res);req.on('close',()=>{p.res=p.res.filter(x=>x!==res);if(!p.res.length)p.discAt=Date.now();push(R)});return push(R)}
 if(req.method==='POST'&&u.pathname.startsWith('/api/')){let b='';for await(const c of req)b+=c;let j={};try{j=JSON.parse(b||'{}')}catch(e){}
  res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify(api(u.pathname.slice(5),j)))}
 const fp=path.join(PUB,path.normalize(u.pathname==='/'?'/index.html':u.pathname));
 if(!fp.startsWith(PUB)||!fs.existsSync(fp)||fs.statSync(fp).isDirectory()){res.writeHead(404);return res.end('Not found')}
 res.writeHead(200,{'Content-Type':MIME[path.extname(fp)]||'application/octet-stream'});fs.createReadStream(fp).pipe(res)
}).listen(PORT,'0.0.0.0',()=>{console.log('LeTricks server ready.\nBuksan sa browser ng host: http://localhost:'+PORT+'\nSa ibang device sa parehong wifi:\n  '+(urls().join('\n  ')||'(walang nakitang network)'))});
setInterval(()=>{const now=Date.now();for(const c in rooms){const R=rooms[c];if(now-R.act>6*3600e3){delete rooms[c];continue}
 if(R.phase==='play'&&now>=R.nextAt){const p=R.players[R.cur];if(p.bot||(!p.res.length&&now-p.discAt>(FAST?0:15000))){botMove(R);push(R)}}
 if(++R.hb%15===0)R.players.forEach(q=>q.res.forEach(r=>r.write(':\n\n')))}},FAST?30:1000);
