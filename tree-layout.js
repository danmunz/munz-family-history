/* Lays out a whole family on one fixed map: every person, whoever is in focus.
   P: people {id:{c:[birth family ids], f:[own family ids]}}, F: families {id:{h,w,k:[child ids]}}.
   root only decides which part of the map is laid out first. It has no special meaning on the page.
   closed: branch keys that are folded. A folded branch becomes a stub, so it never vanishes.
   Brothers and sisters with no family of their own on the map share one stack of small cards.
   Generations are numbered upwards, so parents are at g+1. Returns:
     nodes    id -> {id,x,g,w}, plus for a stack {col,row,rows,mid}: mid is the middle of the stack
     stubs    folded branches: {key,x,g,w,ids,at,up}
     links    {fam,parents:[ids],child?} (marriage lines have no child)
     folds    branches that can be folded: {key,at,up,size} */
(function(root,make){if(typeof module==='object')module.exports=make();else root.layoutTree=make()})(this,()=>function layoutTree(P,F,opt){
 const {root,closed=new Set(),width=()=>264,gap=28,stubW=200,foldMin=2,miniW=200,perCol=4}=opt;
 // two records for the same couple count as one family
 const canon={},byPair={},fam={};
 for(const [f,x] of Object.entries(F)){
  const key=x.h&&x.w?`${x.h}|${x.w}`:f;canon[f]=byPair[key]=byPair[key]||f;
  const t=fam[canon[f]]=fam[canon[f]]||{h:x.h,w:x.w,k:[]};x.k.forEach(k=>{if(P[k]&&!t.k.includes(k))t.k.push(k)});
 }
 const birth=p=>canon[(P[p].c||[])[0]],own=p=>[...new Set((P[p].f||[]).map(f=>canon[f]).filter(Boolean))];
 Object.keys(fam).forEach(f=>fam[f].k=fam[f].k.filter(k=>birth(k)===f));
 const seenP=new Set(),seenF=new Set(),stubs=[],folds=[];
 /* A block is a set of cards with its left and right edge in each generation. */
 const single=(it,g,w)=>{const n={...it,x:0,g,w};return {n:[n],lo:{[g]:-w/2},hi:{[g]:w/2},at:n}};
 const shift=(b,d)=>{b.n.forEach(n=>n.x+=d);for(const g in b.lo){b.lo[g]+=d;b.hi[g]+=d}};
 const clear=(a,b,dir)=>{let d=dir>0?-Infinity:Infinity;for(const g in b.lo)if(g in a.lo)d=dir>0?Math.max(d,a.hi[g]+gap-b.lo[g]):Math.min(d,a.lo[g]-gap-b.hi[g]);return d};
 const join=(a,b)=>{a.n.push(...b.n);for(const g in b.lo){a.lo[g]=Math.min(a.lo[g]??Infinity,b.lo[g]);a.hi[g]=Math.max(a.hi[g]??-Infinity,b.hi[g])}};
 // put b on side `dir` of a, as near to `want` as fits
 const place=(a,b,dir,want=dir>0?-Infinity:Infinity)=>{let d=clear(a,b,dir);d=dir>0?Math.max(d,want):Math.min(d,want);if(!isFinite(d))d=0;shift(b,d);join(a,b)};
 // everyone past a link, not going back through it
 function beyond(p,f){const s=new Set(),stop=new Set([p]);const go=x=>{const y=fam[x];if(!y||stop.has(x))return;stop.add(x);[y.h,y.w,...y.k].forEach(m=>{if(!m||!P[m]||stop.has(m)||seenP.has(m))return;stop.add(m);s.add(m);[birth(m),...own(m)].forEach(go)})};go(f);return s}
 const person=(p,g)=>{seenP.add(p);return single({id:p},g,width(p))};
 function fold(p,f,g,up){
  const ids=beyond(p,f);if(ids.size<foldMin)return null;
  const key=(up?'u:':'d:')+p+':'+f;folds.push({key,at:p,up,size:ids.size,fam:f});
  if(!closed.has(key))return null;
  seenF.add(f);ids.forEach(x=>seenP.add(x));const b=single({stub:key},g,stubW);b.at.stubOf={key,ids:[...ids],at:p,up,fam:f};stubs.push(b.at);return b;
 }
 const lone=k=>!own(k).length;
 // people as blocks: lone ones together in a stack, the rest one by one
 const stackOf=(ks,g)=>{ks.forEach(k=>seenP.add(k));const cols=Math.ceil(ks.length/perCol),b=single({stack:ks},g,cols*miniW+(cols-1)*10);b.at.cols=cols;return b};
 const upper=k=>own(k).some(f=>{const s=fam[f].h===k?fam[f].w:fam[f].h;return s&&birth(s)&&!seenP.has(s)});
 // marriages of p: spouse beside, children beneath. first: the side the first spouse goes on
 function marriages(core,p,g,first){
  const me=core.at;const sp=[];
  own(p).filter(f=>!seenF.has(f)).forEach((f,i)=>{
   const side=i%2?-first:first,x=fam[f],s=x.h===p?x.w:x.h;let mid=me.x;
   seenF.add(f);
   if(s&&P[s]&&!seenP.has(s)){const b=person(s,g);place(core,b,side);mid=(b.at.x-side*(b.at.w/2+gap/2));sp.push([s,b,side])}
   children(core,f,g,mid,side,p);
   if(sp.length&&sp.at(-1)[0]===s){const at=core.at;core.at=sp.at(-1)[1].at;marriages(core,s,g,side).forEach(t=>sp.push(t));core.at=at}
  });
  return sp;
 }
 function children(core,f,g,mid,side,via){
  const ks=fam[f].k.filter(k=>!seenP.has(k));if(!ks.length)return;
  seenF.delete(f);const st=fold(via,f,g-1,false);if(st){place(core,st,side,mid);return}seenF.add(f);
  // children whose spouse brings a family of their own go to the outside
  const far=ks.filter(upper),near=ks.filter(k=>!far.includes(k)),order=far.length>1?[far[0],...near,...far.slice(1)]:side<0?[...far,...near]:[...near,...far];
  const mini=order.filter(lone),rest=order.filter(k=>!lone(k)),stacked=mini.length>1;
  if(stacked){const i=far.length>1?1:side<0?far.length:0;rest.splice(i,0,mini)}
  let row=null;const at=[];
  (stacked?rest:order).forEach((k,i,order)=>{const b=Array.isArray(k)?stackOf(k,g-1):down(k,g-1,far.includes(k)?(i===0&&(far.length>1||side<0)&&order.length>1?-1:1):1);at.push(b.at);if(row)place(row,b,1);else row=b});
  const c=(Math.min(...at.map(n=>n.x))+Math.max(...at.map(n=>n.x)))/2;
  const same=Object.keys(row.lo).some(q=>q in core.lo);
  if(!same){shift(row,mid-c);join(core,row)}else place(core,row,side,mid-c);
 }
 // the parents of each husband or wife that marriages() placed. Without this they would be drawn apart, in the wrong generation
 const inlaws=(core,sp,g)=>sp.forEach(([s,b,side])=>attach(core,[{p:s,n:b.at,side,o:origins(s,g,side)}]));
 // p reached from the parents above
 function down(p,g,dir){
  const core=person(p,g),sp=marriages(core,p,g,dir);
  inlaws(core,sp,g);
  return core;
 }
 // the parents of p, with everything reached through them, and p's brothers and sisters
 function origins(p,g,side){
  const f=birth(p);if(!f||seenF.has(f))return null;
  const st=fold(p,f,g+1,true);if(st)return {q:st,mid:0,sibs:[],midOf:()=>st.at.x};
  seenF.add(f);const x=fam[f],sibs=x.k.filter(k=>k!==p&&!seenP.has(k));let q=null,mid=0;
  const h=x.h&&P[x.h]&&!seenP.has(x.h)?x.h:null,w=x.w&&P[x.w]&&!seenP.has(x.w)?x.w:null;
  // brothers and sisters first claim their places, so nobody is laid out twice
  const far=sibs.filter(upper),near=sibs.filter(k=>!far.includes(k));
  const mini=near.filter(lone),stacked=mini.length>1;
  const sb=[...(stacked?[[stackOf(mini,g),0]]:[]),...near.filter(k=>!stacked||!lone(k)).map(k=>[down(k,g,side),0]),...far.map(k=>[down(k,g,side),1])];
  if(h&&w){const a=person(h,g+1),b=person(w,g+1);q=a;place(q,b,1);mid=b.at.x-b.at.w/2-gap/2;
   const nh=a.at,nw=b.at,sp=[...marriages(Object.assign(q,{at:nh}),h,g+1,-1),...marriages(Object.assign(q,{at:nw}),w,g+1,1)];
   attach(q,[{p:h,n:nh,side:-1,o:origins(h,g+1,-1)},{p:w,n:nw,side:1,o:origins(w,g+1,1)}]);inlaws(q,sp,g+1);
  }else if(h||w){const o=h||w;q=person(o,g+1);const n=q.at,sp=marriages(q,o,g+1,side);attach(q,[{p:o,n,side,o:origins(o,g+1,side)}]);inlaws(q,sp,g+1)}
  const c0=q&&q.at.x;return {q,mid,sibs:sb,midOf:()=>q.at.x-c0+mid};
 }
 function attach(core,list){
  list=list.filter(t=>t.o);
  // brothers and sisters as one row, which goes under the parents; only p stays beside a husband or wife
  list.forEach(t=>{let row=null;const at=[];t.o.sibs.filter(s=>!s[1]).forEach(([b])=>{at.push(b.at);if(row)place(row,b,t.side);else row=b});t.row=row;t.xs=at;
   const w=row?Math.abs(at.at(-1).x-at[0].x)+at[0].w/2+at.at(-1).w/2+gap:0;t.want=t.n.x+t.side*w/2-t.o.mid});
  if(list.length===2&&list[0].o.q&&list[1].o.q){ // both families need room: each gives way by half
   const [a,b]=list;let need=-Infinity;for(const g in b.o.q.lo)if(g in a.o.q.hi)need=Math.max(need,a.o.q.hi[g]+a.want+gap-(b.o.q.lo[g]+b.want));
   if(need>0){a.want-=need/2;b.want+=need/2}
  }
  list.forEach(t=>{if(t.o.q)place(core,t.o.q,t.side,t.want);
   if(t.row){const xs=t.xs.map(n=>n.x),c=(Math.min(...xs)+Math.max(...xs))/2,mid=t.o.q?t.o.midOf():t.n.x;place(core,t.row,t.side,mid-c)}});
  list.forEach(t=>t.o.sibs.filter(s=>s[1]).forEach(([b])=>place(core,b,t.side)));
 }
 let all=null;
 for(const p of [root,...Object.keys(P)]){
  if(!P[p]||seenP.has(p))continue;
  const c=person(p,0),n=c.at,sp=marriages(c,p,0,1);
  attach(c,[{p,n,side:-1,o:origins(p,0,-1)},...sp.slice(0,1).map(([s,b,side])=>({p:s,n:b.at,side,o:origins(s,0,side)}))]);
  sp.slice(1).forEach(([s,b,side])=>attach(c,[{p:s,n:b.at,side,o:origins(s,0,side)}]));
  if(all)place(all,c,1);else all=c;
 }
 const nodes={};all.n.forEach(n=>{
  if(n.id)nodes[n.id]=n;
  if(n.stack){const rows=Math.ceil(n.stack.length/n.cols);n.stack.forEach((id,i)=>{const col=Math.floor(i/rows);nodes[id]={id,g:n.g,w:miniW,x:n.x-n.w/2+miniW/2+col*(miniW+10),col,row:i%rows,rows,mid:n.x}})}
 });
 const links=[];
 for(const [f,x] of Object.entries(fam)){
  const ps=[x.h,x.w].filter(p=>p&&nodes[p]);if(!ps.length)continue;
  if(ps.length===2)links.push({fam:f,parents:ps});
  x.k.forEach(k=>{if(nodes[k])links.push({fam:f,parents:ps,child:k})});
 }
 return {nodes,stubs:stubs.map(s=>({...s.stubOf,x:s.x,g:s.g,w:s.w})),links,folds,fam};
});
