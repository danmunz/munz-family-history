// The family graph: who is who to whom, which grandparent's side, and where each card goes.
// Nothing here knows about a central person. Every function takes the viewer as an argument.
//   Kin(P,F,lines): P and F are the people and families of people.json, and lines the families in the legend, each with its anchor
function Kin(P,F,lines){
const year=s=>{const m=/\b(1[5-9]\d\d|20\d\d)\b/.exec(s||'');return m?+m[1]:null}
const parents=i=>P[i].c.flatMap(f=>[F[f].h,F[f].w]).filter(j=>j&&P[j])
const kids=i=>P[i].f.flatMap(f=>F[f].k).filter(j=>P[j])
const mates=i=>P[i].f.flatMap(f=>[F[f].h,F[f].w]).filter(j=>j&&j!==i&&P[j])
const sib=i=>[...new Set(P[i].c.flatMap(f=>F[f].k).concat(parents(i).flatMap(kids)))].filter(j=>j!==i&&P[j])
const famOf=(a,b)=>P[a].f.find(f=>F[f].h===b||F[f].w===b)
const closure=(seed,next)=>{const s=new Set(seed);for(const i of s)for(const j of next(i))s.add(j);return s}
const byBirth=(a,b)=>(year(P[a].b)||9999)-(year(P[b].b)||9999)

// ---- words
const ord=n=>n+(['th','st','nd','rd'][n%100>10&&n%100<14?0:n%10]||'th')
const great=n=>n<=0?'':n===1?'great-':n===2?'great-great-':ord(n)+' great-'
const nth=n=>n===1?'':(['','','second','third','fourth','fifth','sixth','seventh'][n]||ord(n))+' '
const pick=(i,m,f,x)=>P[i].s==='M'?m:P[i].s==='F'?f:x||m
function half(a,b){const x=parents(a),y=parents(b);return x.length===2&&y.length===2&&x.filter(i=>y.includes(i)).length===1}
// ids: everyone along the way, from the starting person to the relative
function blood(u,d,ids){
 const end=ids[ids.length-1],at=n=>ids[n]
 if(u===0)return great(d-2)+pick(end,d>1?'grandson':'son',d>1?'granddaughter':'daughter',d>1?'grandchild':'child')
 if(d===0)return great(u-2)+pick(end,u>1?'grandfather':'father',u>1?'grandmother':'mother',u>1?'grandparent':'parent')
 if(u===1&&d===1)return (half(ids[0],end)?'half-':'')+pick(end,'brother','sister','sibling')
 if(u===1)return great(d-2)+pick(end,'nephew','niece')
 if(d===1)return great(u-2)+pick(end,'uncle','aunt')
 if(u===d)return nth(d-1)+'cousin'
 if(u>d)return blood(u-d,0,ids.slice(0,u-d+1))+'’s '+nth(d-1)+'cousin'
 return nth(u-1)+'cousin’s '+blood(0,d-u,ids.slice(2*u))
}
function formal(u,d){if(u<2||d<2||u===d)return '';const r=Math.abs(u-d);return ['first','second','third','fourth','fifth','sixth'][Math.min(u,d)-2]+' cousin, '+(r===1?'once':r===2?'twice':r+' times')+' removed'}
function words(path){ // path: [{i,s}] with s = 'u','d','s'
 const seg=[];let cur=null
 path.forEach((p,n)=>{if(!n)return;const from=path[n-1].i
  if(p.s==='s'){seg.push({t:'s',from,end:p.i});cur=null;return}
  if(!cur||p.s==='u'&&cur.d){cur={t:'b',u:0,d:0,ids:[from]};seg.push(cur)}
  cur[p.s]++;cur.ids.push(p.i);cur.end=p.i})
 const out=[]
 for(let n=0;n<seg.length;n++){const a=seg[n],b=seg[n+1]
  if(a.t==='b'&&b&&b.t==='s'){const e=b.end;let w
   if(a.u===1&&a.d===1)w=pick(e,'brother-in-law','sister-in-law')
   else if(a.u===0&&a.d===1)w=pick(e,'son-in-law','daughter-in-law')
   else if(a.d===1&&a.u>1)w=great(a.u-2)+pick(e,'uncle','aunt')+' by marriage'
   if(w&&!(a.d===1&&a.u>1&&n+2<seg.length)){out.push(w);n++;continue}}
  if(a.t==='s'&&b&&b.t==='b'){const e=b.end;let w
   if(b.u===1&&b.d===0)w=pick(e,'father-in-law','mother-in-law')
   else if(b.u===1&&b.d===1)w=pick(e,'brother-in-law','sister-in-law')
   else if(b.u===0&&b.d===1)w=pick(e,'stepson','stepdaughter')
   if(w){out.push(w);n++;continue}}
  out.push(a.t==='s'?(n&&seg[n-1].t==='s'?'other ':'')+pick(a.end,'husband','wife'):blood(a.u,a.d,a.ids))}
 return {text:out.join('’s '),parts:out.length,seg}
}
const num=n=>['zero','one','two','three','four','five','six','seven','eight','nine','ten'][n]||n
function steps(path){const o=[];for(const p of path.slice(1)){const l=o[o.length-1];l&&l[0]===p.s?l[1]++:o.push([p.s,1])}
 const cap=s=>s[0].toUpperCase()+s.slice(1)
 return o.map(([s,n])=>s==='s'?'Across by marriage.':cap((s==='u'?'up ':'down ')+num(n))+'.').join(' ')}

// ---- the family lines. They are the same for every viewer. A line is its anchor, everyone the anchor comes from, and all their descendants.
const LINE={};for(const i in P)LINE[i]=[]
lines.forEach((l,t)=>closure(closure([l.anchor],parents),kids).forEach(i=>LINE[i].push(t)))
// the one family to file someone under: their own if they have just one, or the nearest one for someone who only married in. 8 is several
const SIDE={};{const q=[];for(const i in P)if(LINE[i].length){SIDE[i]=LINE[i].length>1?8:LINE[i][0];q.push(i)}
 // brothers, sisters and parents of someone who married in follow them, so the walk goes outward from the families, singles first
 q.sort((a,b)=>(SIDE[a]===8)-(SIDE[b]===8));for(const i of q)for(const j of [...mates(i),...parents(i),...kids(i)])if(!(j in SIDE)){SIDE[j]=LINE[i][0]??SIDE[i];q.push(j)}}
// one person's own line: everyone above and everyone below
const thread=i=>new Set([...closure([i],parents),...closure([i],kids)])
// ---- everything about the family as one person sees it
const seenBy={}
function view(v){
 if(seenBy[v])return seenBy[v]
 // blood first: up to every ancestor, then down from each
 const up={[v]:[{i:v,s:''}]};let q=[v]
 for(const i of q)for(const p of parents(i))if(!up[p]){up[p]=[...up[i],{i:p,s:'u'}];q.push(p)}
 const path={};q.sort((a,b)=>up[a].length-up[b].length)
 const best={}
 for(const a of q){const d={[a]:up[a]},r=[a];for(const i of r)for(const k of kids(i))if(!d[k]){d[k]=[...d[i],{i:k,s:'d'}];r.push(k)}
  for(const i of r){const back=i!==a&&up[a].some(x=>x.i===i);if(!back&&(!best[i]||d[i].length<best[i].length))best[i]=d[i]}}
 Object.assign(path,best)
 const bloodSet=new Set(Object.keys(best))
 // then across marriages, nearest first
 const level=[];for(const i in path)(level[path[i].length]??=[]).push(i)
 for(let n=1;n<level.length||n<40;n++)for(const i of level[n]||[])for(const [s,list] of [['s',mates(i)],['u',parents(i)],['d',kids(i)]])for(const j of list)if(!path[j]){path[j]=[...path[i],{i:j,s}];(level[n+1]??=[]).push(j)}
 const mate=[...new Set(mates(v))]
 // a tree for "who is hidden behind whom"
 const back={[v]:null},depth={[v]:0};q=[v];for(const i of q)for(const j of [...parents(i),...kids(i),...mates(i)])if(!(j in back)){back[j]=i;depth[j]=depth[i]+1;q.push(j)}
 const gen=i=>path[i].reduce((s,p)=>s+(p.s==='d')-(p.s==='u'),0)
 const info={};for(const i in P){if(!path[i]){info[i]={tags:LINE[i],rel:'not connected yet',parts:9,gen:0,path:[]};continue}
  const w=words(path[i]),b=bloodSet.has(i),s=w.seg[0];info[i]={tags:LINE[i],rel:i===v?'you':w.text,parts:w.parts,blood:b,gen:gen(i),path:path[i],steps:i===v?'':steps(path[i]),formal:b&&s?formal(s.u,s.d):''}}
 return seenBy[v]={v,mate,info,back,blood:bloodSet}
}

// ---- who is on the page
function members(V,mode,extra){
 const v=V.v,s=new Set([v]),add=l=>l.forEach(i=>s.add(i))
 if(mode==='everyone')add(Object.keys(V.back))
 else if(mode==='relatives'){add(V.blood);add(V.mate)}
 else if(mode==='ancestors')add(closure([v],parents))
 else{add(parents(v));parents(v).forEach(p=>add(parents(p)));add(sib(v));sib(v).forEach(x=>add(kids(x)));add(V.mate);kids(v).forEach(k=>{s.add(k);add(mates(k));add(kids(k))});V.mate.forEach(m=>{add(parents(m));parents(m).forEach(p=>add(parents(p)));add(sib(m))})}
 add(extra)
 const hidden={},next={};for(const i in V.back)if(!s.has(i)){let j=i,l=i;while(!s.has(j)){l=j;j=V.back[j]}hidden[j]=(hidden[j]||0)+1;(next[j]??=new Set).add(l)}
 return {set:s,hidden,next}
}

// ---- where the cards go. A block is a set of placed cards plus the space they take in each row.
function layout(v,set,W){
 const via={[v]:null},claim={},q=[v]
 for(const i of q)for(const f of [...P[i].c,...P[i].f]){if(claim[f])continue;claim[f]=i;for(const j of [F[f].h,F[f].w,...F[f].k])if(j&&set.has(j)&&!(j in via)){via[j]=f;q.push(j)}}
 const mine=(f,i)=>claim[f]===i,later=[]
 // husbands stand on the left, so the lines keep their order whoever is looking
 const ms=P[v].f.filter(f=>mates(v).some(m=>set.has(m)&&(F[f].h===m||F[f].w===m))),face=ms.length&&F[ms[0]].w===v?-1:1
 const block=()=>({at:{},row:{}})
 const put=(B,i,x,r)=>{B.at[i]=[x,r];(B.row[r]??=[]).push([x-W/2,x+W/2])}
 const join=(B,C,dx)=>{for(const i in C.at)B.at[i]=[C.at[i][0]+dx,C.at[i][1]];for(const r in C.row){const l=(B.row[r]??=[]);for(const [a,b] of C.row[r])l.push([a+dx,b+dx])}}
 function near(B,C,dx,dir){for(let hit=1,n=0;hit&&n<4000;n++){hit=0;for(const r in C.row){const l=B.row[r];if(!l)continue;for(const [a,b] of C.row[r])for(const [c,d] of l)if(a+dx<d-.5&&b+dx>c+.5){dx=dir>0?d-a:c-b;hit=1}}}return dx}
 const has=(j,f)=>j&&set.has(j)&&via[j]===f
 function down(i,r,dir,ex,ghost){ // a person, partners, and everyone below
  const B=block();if(ghost)B.at[i]=[0,r];else put(B,i,0,r);let n=0
  for(const f of P[i].f){if(f===ex||!mine(f,i))continue
   const m=[F[f].h,F[f].w].find(j=>j!==i&&has(j,f)),ks=F[f].k.filter(k=>has(k,f)).sort(byBirth)
   if(m){n++;const x=near(B,{row:{[r]:[[-W/2,W/2]]}},dir*W*n,dir);put(B,m,x,r);later.push([m,f,dir])}
   if(ks.length){const K=block();ks.forEach(k=>{const C=down(k,r+1,1);join(K,C,near(K,C,0,1))})
    const a=K.at[ks[0]][0],b=K.at[ks[ks.length-1]][0],mid=m?(n>1?B.at[m][0]-dir*W/2:B.at[m][0]/2):0;join(B,K,near(B,K,mid-(a+b)/2,dir))}}
  return B}
 function up(i,r,sd,ex,ghost){ // the same, plus brothers and sisters and everyone above
  const B=down(i,r,ghost?sd:(i===v?face:sd),ex,ghost),f=P[i].c[0];if(!f||!mine(f,i))return B
  const ks=F[f].k.filter(k=>k!==i&&has(k,f)).sort(byBirth);for(const k of ks){const C=down(k,r,sd);join(B,C,near(B,C,sd*W,sd))}
  const xs=[0,...ks.map(k=>B.at[k][0])],c=(Math.min(...xs)+Math.max(...xs))/4
  const h=has(F[f].h,f)?F[f].h:null,w=has(F[f].w,f)?F[f].w:null
  if(h){const C=up(h,r-1,-1,f);join(B,C,near(B,C,w?c-W/2:c,w?-1:sd))}
  if(w){const C=up(w,r-1,1,f);join(B,C,near(B,C,h?c+W/2:c,h?1:sd))}
  return B}
 const B=up(v,0,-face,null)
 while(later.length){const [m,f,dir]=later.shift();const C=up(m,B.at[m][1],dir,f,true);delete C.at[m];if(!Object.keys(C.at).length)continue
  const x=B.at[m][0],a=near(B,C,x,1),b=near(B,C,x,-1);join(B,C,Math.abs(a-x)<=Math.abs(b-x)+1?a:b)}
 return B.at
}
return {LINE,SIDE,thread,view,members,layout,year,parents,kids,mates,sib,famOf,byBirth}
}
if(typeof module!=='undefined')module.exports=Kin
