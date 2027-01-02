/* The family tree: the home page. Everything about this family comes from two files the build makes: people.json (the tree, with only
   what may be shown) and site.json (families, stories, portraits, notes, other names, surnames). New families and stories are added in
   site/register.json, not here. tree-kin.js works out who is who to whom, and where each card goes.
   Color only ever means family. Nobody ever disappears: someone who isn't on the page is counted in a + button on the way to them. */
Promise.all(['people.json','site.json'].map(f=>fetch(f).then(r=>r.json()))).then(([{p:P,f:F,links},SITE])=>{
const LN=SITE.lines,K=Kin(P,F,LN),$=s=>document.querySelector(s),panel=$('#panel'),chooser=$('#chooser'),welcome=$('#welcome')
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const COL=LN.map(l=>l.c),side=i=>K.SIDE[i]
const SHAPES={circle:'<circle cx="10" cy="10" r="8"/>',square:'<rect x="2.5" y="2.5" width="15" height="15"/>',triangle:'<path d="M10 2 18.5 17.5h-17z"/>',cross:'<path d="M7 2h6v5h5v6h-5v5H7v-5H2V7h5z"/>',diamond:'<path d="M10 1 19 10 10 19 1 10z"/>',ring:'<path fill-rule="evenodd" d="M10 1.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zm0 5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z"/>',half:'<path d="M4 2h3a8 8 0 0 1 0 16H4z"/>',bars:'<path d="M2 3h16v5H2zM2 12h16v5H2z"/>'}
const keep=(k,v)=>{try{v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}}
// me: whose family it is drawn for. known: that they said so. who: the person whose card is open. only: the family that is lit. named: the surname that is lit
let me=SITE.start,known=false,who=null,mode='closest',extra=[],only=null,named=null,over=null,V
try{const m=localStorage.getItem('viewer');if(P[m]){me=m;known=true}}catch{}

// ---- small facts
const unknown=i=>/^(name not known|unknown)$/i.test(P[i].n.trim())
const bare=i=>P[i].n.replace(/^(Rev\.|Cpl\.)\s+/,''),first=i=>{const w=bare(i).split(' ');return unknown(i)?'Name not known':w[0].length<3?bare(i):w[0]}
const short=i=>{if(unknown(i))return 'Name not known';const w=bare(i).replace(/"[^"]*"|\([^)]*\)/g,'').split(/\s+/).filter(Boolean);return w.length<3?w.join(' '):w[0]+' '+w[w.length-1]}
const about=s=>/^(abt|about|bet|bef|aft)/i.test(s||'')
const yy=s=>{const y=K.year(s);return y?(/^bef/i.test(s)?'before ':/^aft/i.test(s)?'after ':about(s)?'c. ':'')+y:null}
function life(i){const p=P[i],b=yy(p.b),d=yy(p.d);if(p.l)return b?'born '+b:p.l===2?'living':'dates not recorded';return !b&&!d?'dates unknown':(b||'?')+'–'+(d||'?')}
function tile(i,Vw=V){
 // a paper card in a family-colored frame: the photograph if there is one, otherwise the initial. Several families share the frame.
 const t=Vw.info[i].tags,c=t.length?t.map(x=>COL[x]):[COL[side(i)]||'#8a8f92'],n=c.length
 const fr='linear-gradient(90deg,'+c.map((x,k)=>x+' '+100*k/n+'% '+100*(k+1)/n+'%').join(',')+')'
 return '<span class="tile" style="--fr:'+fr+'">'+(SITE.faces[i]?'<img src="'+SITE.faces[i]+'" alt="">':'<i>'+esc(unknown(i)?'?':first(i)[0])+'</i>')+'</span>'}
const rel=i=>V.info[i].rel,cap=s=>s?s[0].toUpperCase()+s.slice(1):s
const row=(i,em,small)=>'<button class="p" data-who="'+i+'">'+tile(i)+'<span><b>'+esc(short(i))+'</b><small>'+esc(small??(life(i)+(known?' · '+rel(i):'')))+'</small></span>'+(em?'<em>'+esc(em)+'</em>':'')+'</button>'


// ---- the address says who or what is chosen: #I123 a person, #line=ross a family, #name=Ader everyone with a surname.
// Each choice has its own, so Back undoes one at a time. Who the tree is drawn for is kept with it, not in it
const addr=()=>who?'#'+who:only!==null?'#line='+LN[only].k:named?'#name='+encodeURIComponent(named):''
function go(ch={}){if('me' in ch){if(ch.me!==me)extra=[];me=ch.me;known=true;keep('viewer',me)}
 if('who' in ch){who=ch.who;if(who)only=named=null}
 welcome.hidden=true;document.body.classList.remove('home')
 const h=addr(),s=known?me:null;if(location.hash!==h||(history.state?.me??null)!==s)history.pushState({me:s},'',h||location.pathname+location.search);render()}
function read(){const h=decodeURIComponent(location.hash.slice(1)),[k,v]=h.split('='),s=history.state
 if(s&&'me' in s){known=!!P[s.me];me=known?s.me:mode==='closest'?SITE.start:SITE.end}
 who=P[h]?h:null;only=named=null
 if(k==='line'){const t=LN.findIndex(l=>l.k===v);only=t<0?null:t}else if(k==='name'&&SITE.surnames[v])named=v
 // a link to a family or a surname opens the whole tree, so that all of them can be seen
 const arrived=!s&&(only!==null||!!named);if(arrived&&mode!=='everyone'){mode='everyone';extra=[];if(!known)me=SITE.end}
 const all=!who&&only===null&&!named&&!s;welcome.hidden=!all;document.body.classList.toggle('home',all)
 return arrived}
function arrive(){const a=read();render();if(a)only!==null?toLine(only):toIds(SITE.surnames[named])}
let shown=''
function render(){
 V=K.view(me);$('#who').innerHTML=known?tile(me)+'<span><small>Seen by</small>'+esc(first(me))+'</span>':'<span>Who are you?</span>'
 const key=me+known+mode;if(key!==shown){shown=key;cards={};$('#cards').innerHTML='';size=null;draw(true)}
 // whoever is chosen is on the page: open the way to them if they are behind a + button
 if(who&&!spot[who]){unhide(who);draw(false);centerOn(who)}
 person();if(who){reveal(who);paint()}mark()}
const close=i=>V.info[i].path.length+(V.info[i].blood?0:20)

// ---- tree
const MODES=[['closest','Closest'],['ancestors','Ancestors'],['relatives','Relatives'],['everyone','Everyone']]
const SAY={closest:'Parents, grandparents, brothers and sisters.',ancestors:()=>known?'Everyone you come from, generation by generation.':'The direct line of all eight families, generation by generation.',relatives:()=>known?'Everyone you share blood with.':'The direct line, with every brother, sister and cousin.',everyone:'The whole family, with everyone who married in.'}
const say=()=>$('#say').textContent=named?'Everyone on the tree named '+named+'.':only!==null?LN[only].n+' family: everyone they come from, and all their descendants.':typeof SAY[mode]==='string'?SAY[mode]:SAY[mode]()
let cam={x:0,y:0,k:1},spot={},M,lines=[],rows={},W=132,tT=60,size=null,cards={}
const ro=new ResizeObserver(()=>{const st=$('#stage');const w=st.clientWidth;if(size&&Math.abs(size-w)>1){const was=size;size=w;if((was<700)!==(w<700))return draw(true);cam.x+=(w-was)/2;if(who)reveal(who);paint()}})
// with no viewer chosen, a row is named by when its people were born
const born=r=>{const y=Object.keys(spot).filter(i=>spot[i].r===r).map(i=>K.year(P[i].b)).filter(Boolean).sort((a,b)=>a-b);return y.length?'Born around '+Math.round(y[y.length>>1]/10)*10:''}
const GEN=g=>!known?born(g):g===0?'Your generation':g===-1?'Parents':g===-2?'Grandparents':g===1?'Children':g===2?'Grandchildren':g<0?(g===-3?'Great-grandparents':(-g-2)+'× great-grandparents'):(g===3?'Great-grandchildren':(g-2)+'× great-grandchildren')
const sign=g=>({'Probable':'?','Family testimony':'F','Not independently assessed':'N'}[g]||'')
function draw(fresh,anchor){
 const st=$('#stage'),w=st.clientWidth;size=w;const narrow=w<700;W=narrow?94:132;tT=narrow?54:64
 const before=anchor&&spot[anchor]?{x:cam.x+spot[anchor].x*cam.k,y:cam.y+spot[anchor].y*ky()}:null
 M=K.members(V,mode,extra);const at=K.layout(me,M.set,W)
 document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));say();$('#fold').hidden=!extra.length
 const box=$('#cards');box.style.setProperty('--w',W+'px')
 const old=cards;cards={}
 for(const i in at){let c=old[i];const n=M.hidden[i],open=extra.some(x=>V.back[x]===i),x=V.info[i],r=!known?'':(x.parts>3?'related by marriage':x.rel)+(route(x.path).some(uncertain)?' ?':'')
  const html='<button data-who="'+i+'" aria-label="'+esc(P[i].n+(known?', '+x.rel+(route(x.path).some(uncertain)?', uncertain path':''):'')+', '+life(i))+'">'+tile(i)+'<span class="lab"><b>'+esc(short(i))+'</b><b class="fn">'+esc(first(i))+'</b><small>'+esc(life(i))+'</small>'+(r?'<small>'+esc(r)+'</small>':'')+(tells(i)?'<small class="st">Story</small>':'')+'</span></button>'+(n||open?'<button class="more" data-more="'+i+'" aria-label="'+(n?'Show '+n+' relatives behind ':'Fold the relatives behind ')+esc(short(i))+'"><span>'+(n?'+'+n:'−')+'</span></button>':'')
  if(!c){c=document.createElement('div');c.style.opacity=0}
  c.className='card'+(i===me&&known?' you':'');c.style.setProperty('--t',tT+'px');if(c.dataset.h!==html){c.innerHTML=html;c.dataset.h=html;c.querySelector('.tile').style.setProperty('--t',tT+'px')}
  cards[i]=c;if(!c.parentNode)box.append(c)}
 for(const i in old)if(!cards[i])old[i].remove()
 // read every label height once, then set the rows
 const hgt={};for(const i in cards)hgt[i]=cards[i].firstChild.offsetHeight
 const byRow={};for(const i in at)(byRow[at[i][1]]??=[]).push(i)
 const gs=Object.keys(byRow).map(Number).sort((a,b)=>a-b)
 // family lines: one lane per family in the gap under each row
 const fams=[];for(const f in F){const ps=[F[f].h,F[f].w].filter(i=>at[i]),ks=F[f].k.filter(k=>at[k]);if(!ps.length||!ks.length&&ps.length<2)continue
  const r=at[ps[0]][1],xs=ps.map(i=>at[i][0]),side=ps.length===2&&Math.abs(xs[0]-xs[1])<W+2,mid=(xs[0]+(xs[1]??xs[0]))/2
  const all=[...(side?[mid]:xs),...ks.map(k=>at[k][0])];fams.push({f,ps,ks,r,side,mid,a:Math.min(...all),b:Math.max(...all),n:Math.max(1,...ks.map(k=>V.info[k].tags.length))})}
 const gap={};for(const r of gs){const l=fams.filter(x=>x.r===r&&x.ks.length).sort((a,b)=>(a.b-a.a)-(b.b-b.a)),lanes=[];for(const x of l){let n=lanes.findIndex(L=>L.every(y=>y.b<x.a-14||y.a>x.b+14));if(n<0){n=lanes.length;lanes.push([])}lanes[n].push(x);x.lane=n}gap[r]=lanes.length}
 const SW=narrow?4:5,thick=n=>n>4?SW*.68:SW,LH=SW*5+8;let y=0;rows={};for(const r of gs){rows[r]=y;const h=Math.max(...byRow[r].map(i=>hgt[i]));rows[r+'b']=y+h;y+=h+26+Math.min(gap[r],12)*LH*.8+16}
 spot={};for(const i in at)spot[i]={r:at[i][1],x:at[i][0],y:rows[at[i][1]],b:rows[at[i][1]]+hgt[i]}
 for(const i in cards){const c=cards[i],s=spot[i],tr='translate('+s.x+'px,'+s.y+'px)';if(c.style.opacity==='0'){const from=before&&anchor?spot[anchor]:s;c.style.transform='translate('+from.x+'px,'+from.y+'px)';requestAnimationFrame(()=>{c.style.transform=tr;c.style.opacity=''})}else c.style.transform=tr}
 // each strand is one grandparent's color, and strands that travel together stay side by side
 let out='';lines=[];const line=(d,t,own,far,w=SW)=>{const s=t===null?own.map(side).find(s=>s<8):t;lines.push({own,t:s,plain:t===null});out+='<path'+(far?' class="gapfill"':'')+' data-l="'+(lines.length-1)+'" d="'+d+'" stroke="'+(COL[s]||'#8a8f92')+'" stroke-width="'+(t===null?2:w)+'"/>'}
 for(const x of fams){const top=rows[x.r]+tT/2,ly=rows[x.r+'b']+18+(x.lane%12||0)*LH*.8+LH/2
  if(!x.ks.length)continue
  for(const k of x.ks){const kt=V.info[k].tags,sk=spot[k],n=kt.length||1,sw=thick(n),off=t=>(kt.indexOf(t)-(n-1)/2)*sw
   for(const p of x.ps){const pt=V.info[p].tags.filter(t=>kt.includes(t));if(!pt.length){if(x.ps.every(q=>!V.info[q].tags.some(t=>kt.includes(t))))pt.push(null);if(!pt.length)continue}
    for(const t of pt){const o=t===null?0:off(t),s=Math.sign(spot[p].x-x.mid),pts=x.side?[[x.mid,top],[x.mid,ly],[sk.x,ly],[sk.x,sk.y-24]]:[[spot[p].x,spot[p].b+4],[spot[p].x,ly],[sk.x,ly],[sk.x,sk.y-24]];line(path(pts,o),t,[p,k],0,sw);if(!x.side)line('M'+(spot[p].x+o)+' '+(spot[p].y+tT)+'V'+(spot[p].b+6),t,[p,k],1,sw)}}}}
 // Split the shared route at the child. Each stem has its own grade and target.
 const stem=(key,d,own,t,x,y)=>{
  const g=links[key].grade, dash=g==='Provisional'?'6 4':g==='Possible'?'1 5':'none'
  const symbol=sign(g)
  lines.push({own,t,plain:true})
  out+='<path data-l="'+(lines.length-1)+'" data-key="'+key+'" d="'+d+'" stroke="'+(COL[t]||'#555')+'" stroke-width="3" stroke-dasharray="'+dash+'" stroke-linecap="round"/>'
  if(symbol)out+='<text data-l="'+(lines.length-1)+'" x="'+x+'" y="'+y+'">'+symbol+'</text>'
 }
 for(const {f,ps,ks,side:beside} of fams){
  const sorted=[...ps].sort((a,b)=>spot[a].x-spot[b].x)
  if(beside){
   const [a,b]=sorted,y=spot[a].y+tT/2,left=spot[a].x+tT*.48,right=spot[b].x-tT*.48
   stem(f+':couple','M'+left+' '+y+'H'+right,ps,side(a),(left+right)/2,y-4)
  }
  for(const k of ks)sorted.forEach((p,n)=>{
   const {x,y}=spot[k],dx=sorted.length===1?0:n?10:-10
   stem(f+':'+k+':'+p,'M'+x+' '+(y-24)+'l'+dx+' 5v18',[p,k],side(p),x+dx+(dx<0?-8:8),y-6)
  })
 }
 $('#lines').innerHTML=out
 if(fresh){frame()}else if(before){cam.x=before.x-spot[anchor].x*cam.k;cam.y=before.y-spot[anchor].y*ky()}
 if(who&&spot[who]&&!fresh)reveal(who);paint();mark()}
// a route of right angles with round corners; o pushes it sideways so parallel strands never cross
function path(pts,o){const q=pts.map(p=>[...p]);for(let n=0;n<pts.length-1;n++){const a=pts[n],b=pts[n+1];if(a[0]===b[0]){q[n][0]=a[0]+o;q[n+1][0]=b[0]+o}}
 for(let n=0;n<pts.length-1;n++){const a=pts[n],b=pts[n+1];if(a[1]===b[1]){const d=b[0]>a[0]?-o:o;q[n][1]=a[1]+d;q[n+1][1]=b[1]+d}}
 const u=q.filter((p,n)=>!n||Math.hypot(p[0]-q[n-1][0],p[1]-q[n-1][1])>.5);let d='M'+u[0].map(r1);for(let n=1;n<u.length-1;n++){const [a,b,c]=[u[n-1],u[n],u[n+1]],l1=Math.hypot(b[0]-a[0],b[1]-a[1]),l2=Math.hypot(c[0]-b[0],c[1]-b[1]),r=Math.max(0,Math.min(14,l1/2,l2/2)),e=(p,l)=>[b[0]+(p[0]-b[0])/l*r,b[1]+(p[1]-b[1])/l*r].map(r1);d+='L'+e(a,l1)+'Q'+b.map(r1)+' '+e(c,l2)}
 return d+'L'+u[u.length-1].map(r1)}
// far out, rows keep their distance: the picture is stretched upward so that it fills the page
let tall=1
const stretch=()=>cam.k<.42?Math.min(.42/cam.k,Math.max(1,tall/cam.k)):1,ky=()=>cam.k*stretch()
const r1=n=>Math.round(n*10)/10
function bounds(){const s=Object.values(spot);return [Math.min(...s.map(p=>p.x))-W/2,Math.min(...s.map(p=>p.y))-22,Math.max(...s.map(p=>p.x))+W/2+16,Math.max(...s.map(p=>p.b))+14]}
function fit(min=0){const z=bounds();tall=($('#stage').clientHeight-50)/(z[3]-z[1]);const st=$('#stage'),[a,b,c,d]=bounds(),w=st.clientWidth,h=st.clientHeight,lab=w>=700?190:16,k=Math.min(1.1,(w-lab)/(c-a),(h-30)/(d-b));cam.k=Math.max(min,k);cam.x=(w>=700?w/2+80:w/2)-(a+c)/2*cam.k;cam.y=h/2-(b+d)/2*ky()}
function frame(){const st=$('#stage'),w=st.clientWidth,h=st.clientHeight;fit();if(mode==='closest'&&Object.keys(spot).length<26&&cam.k>=.43)return;const min=mode==='closest'&&Object.keys(spot).length<40?.43:w<700?.9:.74;if(cam.k<min){cam.k=min;const s=spot[me];cam.x=w/2-s.x*cam.k;cam.y=mode==='ancestors'?h-34-s.b*cam.k:h*.56-(s.y+50)*cam.k}}
function reveal(i){const s=spot[i],st=$('#stage');if(!s||!st)return;const w=st.clientWidth,h=st.clientHeight-(innerWidth<=720&&!panel.hidden?st.getBoundingClientRect().bottom-panel.getBoundingClientRect().top:0);if(cam.k<.42){cam.k=.74;cam.x=w/2-s.x*cam.k;cam.y=h/2-s.y*cam.k;return}
 const x=cam.x+s.x*cam.k,y=cam.y+s.y*ky(),b=cam.y+s.b*ky(),m=70,ml=w>=700?195:50;if(x<ml)cam.x+=ml-x;if(x>w-m)cam.x-=x-w+m;if(b>h-14)cam.y-=Math.min(b-h+14,y-26);else if(y<26)cam.y+=26-y}
function paint(){const wo=$('#world'),st=$('#stage');if(!wo)return;wo.style.transform='translate('+cam.x+'px,'+cam.y+'px) scale('+cam.k+','+ky()+')';st.classList.toggle('far',cam.k<.42);st.classList.toggle('mid',cam.k>=.42&&cam.k<.66);wo.style.setProperty('--fs',14/cam.k+'px');if(cam.k>=.42&&cam.k<.66)apart();const big=Math.min(1.9,Math.max(1,.38/cam.k));wo.style.setProperty('--bx',big);wo.style.setProperty('--by',big/stretch())
 const H=st.clientHeight,gs=Object.keys(rows).filter(r=>!r.endsWith('b')).map(Number);let last=-99;$('#gens').innerHTML=gs.sort((a,b)=>a-b).map(r=>{const y=cam.y+(rows[r]+tT/2)*ky()-11;if(y<2||y>H-20||y-last<24)return '';last=y;return '<span style="top:'+y+'px">'+GEN(r)+'</span>'}).join('')}
// what is lit: a whole family, or one person's own line from the oldest ancestor to the youngest descendant.
// Hover shows it for a moment; choosing a family or a person keeps it. Everything else stays in place, grayed.
function lit(){const o=over||(only!==null?{t:only}:named?{n:named}:who?{i:who}:null);if(!o)return null
 if('n' in o){const s=new Set(SITE.surnames[o.n]);return {on:i=>s.has(i),ok:()=>true}}
 if('t' in o)return {on:i=>V.info[i].tags.includes(o.t)||side(i)===o.t,ok:l=>l.t===o.t}
 const s=K.thread(o.i),t=V.info[o.i].tags,m=new Set(K.mates(o.i));return {on:i=>s.has(i)||m.has(i),ok:l=>l.own.every(i=>s.has(i))&&(l.plain||!t.length||t.includes(l.t))||l.plain&&l.own.includes(o.i)}}
function mark(){say();const L=lit();for(const i in cards){cards[i].classList.toggle('dim',!!L&&!L.on(i));cards[i].classList.toggle('sel',i===who&&!(known&&i===me))}
 $('#lines').querySelectorAll('[data-l]').forEach(p=>{const l=lines[p.dataset.l];p.classList.toggle('dim',!!L&&!(l.own.every(L.on)&&L.ok(l)))})
 document.querySelectorAll('[data-only]').forEach(b=>{const t=+b.dataset.only;b.setAttribute('aria-pressed',only===t);b.classList.toggle('dim',over&&'t' in over?over.t!==t:only!==null&&!over?only!==t:(over||who)?!V.info[over?over.i:who].tags.includes(t)&&side(over?over.i:who)!==t:false)})
 $('#stage').classList.toggle('some',!!L)}
let wait=0
function hover(o){const same=JSON.stringify(o)===JSON.stringify(over);if(same)return;clearTimeout(wait);wait=setTimeout(()=>{over=o;mark()},o?40:140)}
// a click can move things under a mouse that is at rest. That is not a hover
let rest='';document.addEventListener('click',e=>{rest=e.clientX+' '+e.clientY},true)
document.addEventListener('pointerover',e=>{if(e.clientX+' '+e.clientY===rest)return;rest='';if(e.pointerType==='touch'||dragged||e.buttons)return
 const l=e.target.closest?.('#lines path'),c=e.target.closest?.('.card>button[data-who]'),f=e.target.closest?.('[data-only]')
 hover(c?{i:c.dataset.who}:f?{t:+f.dataset.only}:l&&lines[l.dataset.l].t!==undefined?{t:lines[l.dataset.l].t}:null)})
document.addEventListener('focusin',e=>{if(!e.target.matches?.(':focus-visible'))return;const c=e.target.closest('.card>button[data-who]'),f=e.target.closest('[data-only]');hover(c?{i:c.dataset.who}:f?{t:+f.dataset.only}:null)})
// bring a family into view when it is chosen
function toLine(t){const s=Object.keys(spot).filter(lit().on),st=$('#stage'),seen=i=>{const x=cam.x+spot[i].x*cam.k,y=cam.y+spot[i].y*ky();return x>0&&x<st.clientWidth&&y>-20&&y<st.clientHeight-40};if(mode!=='closest'||!s.some(seen))toIds(s)}
function toIds(ids){const s=ids.map(i=>spot[i]).filter(Boolean);if(!s.length)return
 const st=$('#stage'),w=st.clientWidth,h=st.clientHeight,lab=w>=700?190:10,a=Math.min(...s.map(p=>p.x))-W/2,c=Math.max(...s.map(p=>p.x))+W/2,b=Math.min(...s.map(p=>p.y)),d=Math.max(...s.map(p=>p.b))
 cam.k=Math.min(1,(w-lab-10)/(c-a),(h-40)/(d-b));cam.x=lab+(w-lab)/2-(a+c)/2*cam.k;cam.y=h/2-(b+d)/2*ky();paint()}
// first names stand at reading size when cards are small; neighbors that would touch are nudged apart
let apartFor='';function apart(){const key=cam.k.toFixed(2)+Object.keys(spot).join();if(key===apartFor)return;apartFor=key;const rows={};for(const i in spot)(rows[spot[i].r]??=[]).push(i)
 for(const r in rows){const l=rows[r].sort((a,b)=>spot[a].x-spot[b].x),off=l.map(()=>0),wd=i=>Math.min(first(i).length*8/cam.k+6,W-4);for(let n=0;n<8;n++)for(let j=1;j<l.length;j++){const o=(wd(l[j-1])+wd(l[j]))/2-(spot[l[j]].x+off[j]-spot[l[j-1]].x-off[j-1]);if(o>0){off[j-1]-=o/2;off[j]+=o/2}}
  l.forEach((i,j)=>{const f=cards[i].querySelector('.fn');if(f)f.style.transform='translateX('+Math.max(-40,Math.min(40,off[j]))+'px)'})}}
let dragged=false
function hand(st){const pts=new Map;let d0=0
 const zoom=(f,x,y)=>{const k=Math.min(2.2,Math.max(.04,cam.k*f)),g=k/cam.k,was=ky();cam.x=x-(x-cam.x)*g;cam.k=k;cam.y=y-(y-cam.y)*ky()/was;paint()}
 st.zoom=zoom
 st.onpointerdown=e=>{pts.set(e.pointerId,[e.clientX,e.clientY]);dragged=false;d0=0}
 st.onpointermove=e=>{const p=pts.get(e.pointerId);if(!p)return;const r=st.getBoundingClientRect()
  if(pts.size===1){const dx=e.clientX-p[0],dy=e.clientY-p[1];if(!dragged&&Math.hypot(dx,dy)<6)return;if(!dragged){dragged=true;st.setPointerCapture(e.pointerId)}cam.x+=dx;cam.y+=dy;pts.set(e.pointerId,[e.clientX,e.clientY]);paint()}
  else{pts.set(e.pointerId,[e.clientX,e.clientY]);dragged=true;const [a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(d0)zoom(d/d0,(a[0]+b[0])/2-r.left,(a[1]+b[1])/2-r.top);d0=d}}
 st.onpointerup=st.onpointercancel=e=>{pts.delete(e.pointerId);d0=0};st.onpointerleave=e=>{if(!dragged)pts.delete(e.pointerId)}
 st.addEventListener('wheel',e=>{e.preventDefault();const r=st.getBoundingClientRect();if(e.ctrlKey||e.metaKey||Math.abs(e.deltaY)>=90&&!e.deltaX)zoom(Math.exp(-e.deltaY*(e.ctrlKey?.01:.002)),e.clientX-r.left,e.clientY-r.top);else{cam.x-=e.deltaX;cam.y-=e.deltaY;paint()}},{passive:false})}
function unfold(i){if(!M.hidden[i]){const under=j=>{while(j){j=V.back[j];if(j===i)return true}return false};extra=extra.filter(x=>!under(x))}else extra.push(...(M.next[i]||[]));draw(false,i)}
function unhide(i){if(!K.members(V,mode,extra).set.has(i))for(let j=i;j;j=V.back[j])if(!extra.includes(j))extra.push(j)}
function centerOn(i){const s=spot[i],st=$('#stage');if(!s)return;cam.k=Math.max(.74,cam.k);cam.x=st.clientWidth/2-s.x*cam.k;cam.y=st.clientHeight*.45-s.y*cam.k;paint()}
function inTree(i){go({who:i});if(innerWidth<=720){panel.hidden=true;document.body.classList.remove('open')}centerOn(i)}

// ---- one person
// the stories that tell about someone: their own spotlight first, then their family's story, then a relative's spotlight, which says whose it is
const about_=i=>(SITE.told[i]||[]).map(([n,a])=>({...SITE.pages[n],a})).sort((x,y)=>(x.person===i?0:x.kind==='story'?1:2)-(y.person===i?0:y.kind==='story'?1:2))
const tells=i=>about_(i).some(s=>s.kind==='story'||s.person===i)
function invite(s,i){if(s.kind==='story')return 'Read the story: '+s.title;if(s.person===i)return 'Read their story: '+s.title
 const r=K.view(i).info[s.person],k=r&&r.parts===1&&!/’s /.test(r.rel)?({M:'his',F:'her'}[P[i].s]||'their')+' '+r.rel+' ':'';return 'Read about '+k+first(s.person)}
const MON='January February March April May June July August September October November December'.split(' ')
const date=s=>(s||'').trim().replace(/^(\d\d) (\d\d) (\d{4})$/,(x,m,d,y)=>+m<13?+d+' '+MON[m-1]+' '+y:x).replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b\.?/gi,m=>MON.find(x=>x.slice(0,3).toLowerCase()===m.slice(0,3).toLowerCase())).replace(/\b0(\d)\b/g,'$1').replace(/\b(\d{1,2}) ([A-Z][a-z]{2,}) (\d{4})\b/g,'$2 $1, $3')
 .replace(/^(abt|about)\.?\s+/i,'about ').replace(/^(bef|before)\.?\s+/i,'before ').replace(/^(aft|after)\.?\s+/i,'after ').replace(/^bet\.? (.*?) and /i,'between $1 and ').replace(/^from (.*?) to /i,'$1 to ')
const place=s=>(s||'').replace(/, (USA|United States of America|United States)$/,'')
// Use the exact steps selected by Kin, including marriage steps.
const stepFamily={},adjacent={},pair=(a,b)=>[a,b].sort().join(':')
for(const [key,link] of Object.entries(links)){
 const [f,c,p]=key.split(':'),[a,b]=p?[c,p]:[F[f].h,F[f].w]
 link.key=key;link.a=a;link.b=b
 if(link.role){
  for(const i of [a,b])(stepFamily[i]??=[]).push(link)
 }else (adjacent[pair(a,b)]??=[]).push(link)
}
const route=path=>path.slice(1).flatMap((q,n)=>adjacent[pair(path[n].i,q.i)]||[])
const uncertain=l=>['Probable','Provisional','Possible'].includes(l.grade)
const sample=g=>'<span aria-hidden="true" class="sample '+g.split(' ')[0]+'"></span>'
function linkDetails(l,label){
 return '<details class="proof" data-key="'+l.key+'"><summary>'+esc(label)+' '+sample(l.grade)+esc(l.grade)+'</summary><p>'+esc(SITE.grades[l.grade])+(l.text?' '+esc(l.text):'')+'</p></details>'
}
function pathEvidence(path){
 const steps=route(path),unsettled=steps.some(uncertain)
 if(!steps.length||steps.every(l=>l.grade==='Proven'))return ''
 return '<div class="route-proof"><b>'+(unsettled?'This path includes an uncertain link.':'How we know this path')+'</b>'+
 steps.filter(l=>l.grade!=='Proven').map(l=>linkDetails(l,short(l.a)+' and '+short(l.b))).join('')+'</div>'
}
function keyDialog(){
 chooser.setAttribute('aria-label','Line key')
 chooser.innerHTML='<h2>Line key</h2><p>Colors show families. Read each parent’s line just above the child, and the couple’s line between partners. Shared stretches show the route. Choose a person to check each link.</p>'+
 Object.entries(SITE.grades).map(([g,d])=>'<p>'+sample(g)+'<b>'+esc(g)+'</b> '+esc(d)+'</p>').join('')+
 '<div class="x"><button class="link" data-close>Close</button></div>'
 chooser.showModal()
}
function person(){
 if(!who){panel.hidden=true;document.body.classList.remove('open');return}
 const i=who,p=P[i],x=V.info[i],sec=(t,l)=>l.length?'<h3>'+t+'</h3>'+l.map(j=>row(j)+(adjacent[pair(i,j)]||[]).map(l=>linkDetails(l,short(j))).join('')).join(''):'',sibs=K.sib(i).sort(K.byBirth),mates=[...new Set(K.mates(i))],c=x.tags[0]??side(i)
 const ev=[['Born',date(p.b),place(p.bp)],...p.f.filter(f=>F[f].m).map(f=>{const j=F[f].h===i?F[f].w:F[f].h;return ['Married'+(P[j]?' '+short(j):''),date(F[f].m),'']}),['Died',date(p.d),place(p.dp)]].filter(e=>e[1]||e[2])
 panel.innerHTML='<div class="shut"><button class="link" data-shut>Close</button></div><div class="top">'+tile(i)+'<div><h2>'+esc(p.n)+'</h2>'+(SITE.also[i]?'<p class="also">Also listed as '+esc(SITE.also[i])+'</p>':'')+'<p>'+esc(life(i))+'</p><p><b>'+esc(!known?(x.tags.length?x.tags.map(t=>LN[t].n).join(', '):LN[side(i)]?'Married into the '+LN[side(i)].n+' family':''):i===me?'This is you':cap(x.rel))+'</b></p></div></div>'
 +(known&&i!==me&&x.path.length?'<div class="way" aria-label="How you are related">'+x.path.map(q=>'<button data-who="'+q.i+'">'+tile(q.i)+esc(first(q.i))+'</button>').join('')+'</div><p class="s">'+esc(x.steps+(x.formal?' In a genealogy book: '+x.formal+'.':''))+'</p>':'')
 +(known&&i!==me?pathEvidence(x.path):'')
 +about_(i).map(s=>'<a class="chap'+(s.kind==='spotlight'&&s.person!==i?' other':'')+'" href="'+esc(s.href)+'#'+esc(s.a)+'">'+esc(invite(s,i))+'</a>').join('')
 +'<div class="row"><button class="btn fill" data-intree="'+i+'">Show in tree</button>'+(M.hidden[i]?'<button class="btn" data-open="'+i+'">Open '+M.hidden[i]+' more</button>':'')+(i!==me||!known?'<button class="btn" data-as="'+i+'">See it as '+esc(unknown(i)?'them':first(i))+'</button>':'')+'</div>'
 +'<h3>Life</h3>'+(ev.map(e=>'<div class="ev"><span>'+esc(e[1]||'No date')+'</span><span>'+esc(e[0])+(e[2]?'<br>'+esc(e[2]):'')+'</span></div>').join('')||'<p>'+(p.l===2?'Dates are not shown.':'We don’t know '+({M:'his',F:'her'}[p.s]||'their')+' dates.')+'</p>')
 +(SITE.notes[i]?'<p class="note">'+esc(SITE.notes[i])+'</p>':'')
 +(stepFamily[i]?'<h3>Stepfamily</h3>'+stepFamily[i].map(l=>linkDetails(l,short(l.b)+(l.role==='step-parent'?' is a stepparent of ':' is a parent of ')+short(l.a))).join(''):'')
 +sec('Parents',K.parents(i))+sec(mates.length>1?'Partners':'Partner',mates)+sec('Children',[...new Set(K.kids(i))].sort(K.byBirth))+sec('Brothers and sisters',sibs)
 +(p.l===2?'':'<p class="more-about"><a href="how.html#memories">Do you know more about '+esc(unknown(i)?'this person':first(i))+'?</a></p>')
 panel.style.setProperty('--fam',COL[c]||'var(--ink)');panel.style.setProperty('--on',LN[c]?.on==='dark'?'var(--ink)':'#fff')
 panel.hidden=false;document.body.classList.add('open');panel.scrollTop=0}

// ---- finding people
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/gi,'l').toLowerCase().trim()
const WORDS=Object.fromEntries(Object.keys(P).map(i=>[i,norm([P[i].n,SITE.also[i],P[i].bp,P[i].dp].filter(Boolean).join(' '))]))
const hits=q=>{const w=norm(q).split(/\s+/).filter(Boolean);return Object.keys(P).filter(i=>w.every(x=>WORDS[i].includes(x)))}
// ---- dialogs: find someone, say who you are, read a story
function choose(as){chooser.setAttribute('aria-label',as?'Who are you?':'Find someone');const quick=as?[...new Set([...(known?[me]:[]),SITE.start,...K.mates(SITE.start),...K.parents(SITE.start),...K.mates(SITE.start).flatMap(K.parents),...K.mates(SITE.start).flatMap(K.sib)])]:LN.map(l=>l.anchor)
 chooser.innerHTML='<h2>'+(as?'Who are you?':'Find someone')+'</h2><p class="mute" style="margin-top:6px">'+(as?'Choose yourself, and every card says how that person is related to you. Or choose anyone else to see the family from where they stand.':'Search '+Object.keys(P).length+' people by first name, surname or town. Stories come up too.')+'</p><div class="tools"><input class="field" id="pick" type="text" enterkeyhint="search" autocomplete="off" aria-label="Search for a person" placeholder="Name or place"></div><div id="picks"></div><div class="x">'+(as&&known?'<button class="link" data-nobody>Nobody in particular</button>':'')+'<button class="link" data-close>Close</button></div>'
 const tales=q=>as||!q?'':SITE.pages.filter(s=>norm(s.title+' '+s.about).includes(norm(q))).map(s=>'<a class="p" href="'+esc(s.href)+'"><span><b>'+esc(s.title)+'</b><small>'+(s.kind==='spotlight'?'Spotlight':'Story')+' · '+esc(s.about)+'</small></span></a>').join('')
 const show=(l,q)=>$('#picks').innerHTML=tales(q)+l.slice(0,40).map(i=>as?row(i).replace('data-who','data-as'):row(i).replace('data-who','data-intree')).join('')||tales(q)||'<p>Nobody matches that. Try one word.</p>';show(quick);$('#pick').oninput=e=>{const q=e.target.value.trim();show(q?hits(q).sort((a,b)=>close(a)-close(b)):quick,q)};if(!chooser.open)chooser.showModal()}

// ---- clicks
document.addEventListener('click',e=>{const b=e.target.closest('button');if(e.target===chooser)return chooser.close();if(!b){const target=e.target.closest('#lines [data-key]')
 if(target&&!dragged){const link=links[target.dataset.key];go({who:link.a})
 const item=panel.querySelector('details[data-key="'+link.key+'"]')
 if(item){item.open=true;item.querySelector('summary').focus();item.scrollIntoView({block:'nearest'})}
 return}
 if(e.target.closest('#stage')&&!dragged&&(only!==null||who||named||!welcome.hidden)){const l=e.target.closest('#lines path');if(l&&lines[l.dataset.l].t!==undefined){only=lines[l.dataset.l].t;named=null;go({who:null})}else{only=named=null;go({who:null})}}dragged=false;return}
 if(b.closest('#stage')&&dragged){dragged=false;return}const d=b.dataset
 if(b.id==='evidence')keyDialog()
 else if(b.id==='who')choose(true)
 else if(b.id==='find')choose(false)
 else if('hide' in d)go()
 else if('nobody' in d){known=false;mode='closest';me=SITE.start;shown='';extra=[];keep('viewer',null);chooser.close();go({})}
 else if(d.as){chooser.open&&chooser.close();go({me:d.as,who:null})}
 else if(d.who){go({who:d.who});reveal(d.who);paint()}
 else if(d.intree){chooser.open&&chooser.close();inTree(d.intree)}
 else if(d.open){unfold(d.open);person()}
 else if('shut' in d)go({who:null})
 else if('close' in d)chooser.close()
 else if(d.mode){mode=d.mode;extra=[];if(!known){me=mode==='closest'?SITE.start:SITE.end;V=K.view(me)}shown=me+known+mode;draw(true);if(who&&!spot[who]){unhide(who);draw(false);centerOn(who)}}
 else if('fold' in d){extra=[];if(who)go({who:null});draw(true)}
 else if(d.more)unfold(d.more)
 else if(d.only){const t=+d.only;over=null;only=only===t?null:t;named=null;go({who:null});if(only!==null)toLine(t)}
 else if(d.zoom){const st=$('#stage');if(d.zoom==='0'){fit();paint()}else st.zoom(+d.zoom,st.clientWidth/2,st.clientHeight/2)}})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!chooser.open&&!$('#menu:popover-open')&&(who||named||only!==null)){only=named=null;go({who:null})}})
addEventListener('popstate',arrive)
// Tree, pressed on the tree itself, starts over with the welcome
for(const a of document.querySelectorAll('.site a[href="index.html"]'))a.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault();history.pushState(null,'',location.pathname+location.search);arrive();fit();paint()})
$('#families').innerHTML=LN.map((l,t)=>'<button data-only="'+t+'" data-line="'+l.k+'" style="--fam:'+l.c+';--on:'+(l.on==='dark'?'var(--ink)':'#fff')+'"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">'+SHAPES[l.shape]+'</svg><b>'+esc(l.n)+'</b></button>').join('')
/* the way back to the story that led here. The story put its name and place in the tab's own storage */
{let f=null;try{f=JSON.parse(sessionStorage.getItem('from'))}catch{}
 if(f&&/^[\w-]+\.html$/.test(f.href)){const b=$('#from');b.hidden=false;b.href=f.href;b.textContent='← Back to '+f.name;b.onclick=()=>{try{sessionStorage.setItem('return','1')}catch{}}}}
hand($('#stage'));arrive();ro.observe($('#stage'))
})
