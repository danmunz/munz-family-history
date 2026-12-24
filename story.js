/* Everything a story page does: the map that follows the text, source cards, the family diagram's lines and the section bar.
   The story itself (places, routes, map steps, sources) comes from the page's own data, made by site/build/story.py. Nothing here is about one family. */
{
const $=id=>document.getElementById(id);
const D=JSON.parse($('story-data').textContent);
const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- map ----------
 Every move: north up, no tilt, same steady speed (out, across, in).
 A step changes when its paragraph crosses the middle of the screen (on phones, of the text below the map).
 A link to a heading opens on that heading's step. Zoom comes from the kind of place: see ZOOM in build/story.py. */
const PL=D.places;                                  // key: [longitude, latitude, label, what it was to the family, zoom]
const ROUTES=D.routes,RI=Object.fromEntries(ROUTES.map((r,i)=>[r.id,i]));
const STEPS=Object.fromEntries(D.stops.map(s=>[s.id,s])),ORDER=D.stops.map(s=>s.id);
/* colors for each mode: route lines, by the name a story gives them, and the basemap */
const DARK=matchMedia('(prefers-color-scheme: dark)');
const RC={light:{slate:'#5b7083',rust:'#c0532a',blue:'#1d6a86',gold:'#b8862b',green:'#2a8466',plum:'#8a3d8f'},dark:{slate:'#a3b3c2',rust:'#e98a62',blue:'#86c0dc',gold:'#eaa95e',green:'#6cc7a8',plum:'#e3b0e6'}};
const BASE={light:{land:'#fbfaf6',green:'#eef2ea',sea:'#cfe1e9',border:'#8d9ea9',road:'#e4e1da',building:'#ebe8e1',label:'#41525f',halo:'#fbfaf6'},
            dark:{land:'#33444f',green:'#33464f',sea:'#1a2630',border:'#7a8b98',road:'#41545f',building:'#3b4c58',label:'#d8d0c2',halo:'#1f2b35'}};
const mode=()=>DARK.matches?'dark':'light';
ROUTES.forEach(r=>r.c=RC[mode()][r.color]);
function themeMap(){
 const m=mode(),B=BASE[m];ROUTES.forEach(r=>r.c=RC[m][r.color]);
 if(!ready&&!map?.isStyleLoaded?.())return;
 const set=(id,p,v)=>{try{map.setPaintProperty(id,p,v)}catch(e){}};
 map.getStyle().layers.forEach(l=>{const id=l.id;
  if(/shield/.test(id)){map.setLayoutProperty(id,'visibility','none');return}       // road numbers mean nothing here, and their signs come out as empty boxes
  if(l.type==='background')set(id,'background-color',B.land);
  else if(l.type==='fill'){if(/water|ocean|sea|lake/.test(id))set(id,'fill-color',B.sea);else if(/building/.test(id))set(id,'fill-color',B.building);else set(id,'fill-color',B.green)}
  else if(l.type==='line'){if(/water|river/.test(id))set(id,'line-color',B.sea);else if(/boundary|admin/.test(id))set(id,'line-color',B.border);else set(id,'line-color',B.road)}
  else if(l.type==='symbol'&&l.layout&&l.layout['text-field']){set(id,'text-color',B.label);set(id,'text-halo-color',B.halo)}
  else if(l.type==='fill-extrusion')set(id,'fill-extrusion-color',B.building);
 });
 ROUTES.forEach(r=>set('r-'+r.id,'line-color',r.c));
}
DARK.addEventListener('change',()=>{themeMap();if(ready)setCap(want)});
const arc=(a,b)=>{const f=d3.geoInterpolate(a,b),n=64;return d3.range(n+1).map(i=>f(i/n))};
const routeCoords=r=>r.stops.slice(1).flatMap((k,i)=>arc(PL[r.stops[i]].slice(0,2),PL[k].slice(0,2)).slice(i?1:0));
let map=null,markers=[],ready=false,want=ORDER[0];
function title(kick,head,extra=''){
 const el=$('mcap');el.classList.remove('in');void el.offsetWidth;
 el.innerHTML=`<div class="k">${kick}</div><h3>${head}</h3>${extra}`;el.classList.add('in');
}
function legend(st){
 $('mleg').innerHTML=ROUTES.map((r,i)=>{const on=(st.routes||[]).includes(r.id),past=!on&&i<=st.upto;
  return `<span class="${r.dashed?'d ':''}${on?'on':past?'past':'later'}" style="--c:${r.c}">${r.label}</span>`}).join('');
}
function setCap(key){
 const st=STEPS[key],n=ORDER.indexOf(key)+1,m=st.title.match(/^([^:]{2,30}): (.*)$/);
 title(`Map ${n} of ${ORDER.length}${m?' · '+m[1]:''}`,m?m[2].charAt(0).toUpperCase()+m[2].slice(1):st.title);legend(st);
}
function bounds(ids){const b=new maplibregl.LngLatBounds();ids.forEach(id=>routeCoords(ROUTES[RI[id]]).forEach(c=>b.extend(c)));return b}
/* Pins. Labels never cover each other: each one takes the nearest free spot around its dot, with a
 thin line back to the dot when it has to sit further off. The basemap's own labels are kept clear by
 invisible boxes of the same size in the map's collision index ('pin-boxes'). */
const SPOTS=[8,30,54,80,110,145,185].flatMap((d,i)=>[[0,-1],[0,1],[1,0],[-1,0],[.7,-.7],[-.7,-.7],[.7,.7],[-.7,.7]].map(([x,y],j)=>({x,y,d,cost:i*10+j})));
const GAP=5;
const hit=(a,b)=>a.x0<b.x1+GAP&&b.x0<a.x1+GAP&&a.y0<b.y1+GAP&&b.y0<a.y1+GAP;
// would the line from dot p to spot s run past another pin's dot d? (dots that already touch, like Cologne and Antwerp on a world map, can't be told apart anyway)
const near=(p,s,d)=>{if(s.d<=8||Math.hypot(p.x-d.x,p.y-d.y)<12)return false;const n=Math.hypot(s.x,s.y),t=Math.max(0,Math.min(s.d,((d.x-p.x)*s.x+(d.y-p.y)*s.y)/n));return Math.hypot(p.x+s.x/n*t-d.x,p.y+s.y/n*t-d.y)<10};
let pinKey='';
function setPins(keys){
 markers.forEach(m=>m.remove());pinKey='';
 const one=keys.length===1;
 markers=keys.map(k=>{
  const el=document.createElement('div');el.className='pin';
  el.innerHTML=`<i class="lead"></i><i class="dot"></i><div class="mk${one?' big':''}">${PL[k][2]}${one&&PL[k][3]?`<small> · ${PL[k][3]}</small>`:''}</div>`;
  const m=new maplibregl.Marker({element:el,anchor:'top-left'}).setLngLat(PL[k].slice(0,2)).addTo(map);
  m.at=PL[k].slice(0,2);m.box=el.querySelector('.mk');m.lead=el.querySelector('.lead');m.spot=null;return m});
 layoutPins(true);
}
function layoutPins(fresh){
 if(!markers.length)return;
 const c=map.getContainer(),W=c.clientWidth,H=c.clientHeight,frame=c.getBoundingClientRect();
 const dots=markers.map(m=>{const p=map.project(m.at);return{x0:p.x-6,x1:p.x+6,y0:p.y-6,y1:p.y+6,x:p.x,y:p.y}});
 // the map's own buttons and credit line count as taken
 const taken=[...c.querySelectorAll('.maplibregl-ctrl')].map(e=>{const r=e.getBoundingClientRect();return{x0:r.left-frame.left,x1:r.right-frame.left,y0:r.top-frame.top,y1:r.bottom-frame.top}});
 const ways=markers.map((m,i)=>{
  const w=m.box.offsetWidth,h=m.box.offsetHeight,p=dots[i],inView=p.x>=0&&p.x<=W&&p.y>=0&&p.y<=H;
  const box=s=>{const cx=p.x+s.x*s.d+Math.sign(s.x)*w/2,cy=p.y+s.y*s.d+Math.sign(s.y)*h/2;return{x0:cx-w/2,x1:cx+w/2,y0:cy-h/2,y1:cy+h/2}};
  const free=(s,edge,used)=>{const b=box(s);return !(edge&&inView&&(b.x0<4||b.x1>W-4||b.y0<4||b.y1>H-4))&&!used.some(t=>hit(b,t))&&!dots.some((d,j)=>j!==i&&(hit(b,d)||(edge&&near(p,s,d))))};
  return {w,h,p,box,free};
 });
 // place the labels one after another. When a label is left without a good spot, another order may still fit them all
 const place=order=>{
  const used=[...taken],spots=[];let bad=0;
  for(const i of order){
   const {box,free}=ways[i],m=markers[i];
   // while the map moves, stay put unless the spot is no longer free, so labels don't flicker
   let s=(!fresh&&m.spot&&free(m.spot,true,used)&&m.spot)||SPOTS.find(s=>free(s,true,used));
   if(!s){bad++;s=SPOTS.find(s=>free(s,false,used))||SPOTS[0]}
   spots[i]=s;used.push(box(s));
  }
  return {spots,bad};
 };
 const all=markers.map((_,i)=>i),by=f=>[...all].sort((a,b)=>f(dots[a])-f(dots[b]));
 let best=place(all);
 for(const order of [[...all].reverse(),by(d=>d.x),by(d=>-d.x),by(d=>d.y),by(d=>-d.y)]){if(!best.bad)break;const t=place(order);if(t.bad<best.bad)best=t}
 markers.forEach((m,i)=>{
  const {w,h,p,box}=ways[i],s=m.spot=best.spots[i],b=box(s);
  const ox=b.x0-p.x,oy=b.y0-p.y;m.box.style.transform=`translate(${ox}px,${oy}px)`;
  m.lead.style.width=(s.d>8?s.d:0)+'px';m.lead.style.transform=`rotate(${Math.atan2(s.y,s.x)}rad)`;
  m.mid=[ox+w/2,oy+h/2];m.size=[w,h];
 });
 const key=markers.map(m=>[m.at,m.mid,m.size].join()).join('|');
 if(key===pinKey||!map.getSource('pin-boxes'))return;pinKey=key;
 const blank=(w,h)=>{const id=`blank-${w}x${h}`;if(!map.hasImage(id))map.addImage(id,{width:w,height:h,data:new Uint8Array(w*h*4)});return id};
 const f=(at,img,off)=>({type:'Feature',properties:{img,off},geometry:{type:'Point',coordinates:at}});
 map.getSource('pin-boxes').setData({type:'FeatureCollection',features:markers.flatMap(m=>[f(m.at,blank(...m.size),m.mid),f(m.at,blank(10,10),[0,0])])});
}
function go(key,jump){
 const st=STEPS[key];if(!st)return;want=key;setCap(key);document.querySelectorAll('.pl.on').forEach(x=>x.classList.remove('on'));
 if(!ready)return;
 if(map.getCanvas().clientHeight!==map.getContainer().clientHeight)map.resize();      // a longer title leaves the map less room
 const w=map.getContainer().clientWidth,pad=Math.min(70,w*.08);
 let cam;
 if(st.routes){cam=map.cameraForBounds(bounds(st.routes),{padding:pad});cam.zoom=Math.min(cam.zoom,5)}
 else cam={center:PL[st.place].slice(0,2),zoom:PL[st.place][4]-(w<500?0.6:0)};
 // several pins on one map: centered on all of them, and further out if they and their labels would not fit
 if(st.pins?.length>1&&!st.routes){const b=new maplibregl.LngLatBounds();st.pins.forEach(k=>b.extend(PL[k].slice(0,2)));
  const fit=map.cameraForBounds(b,{padding:{top:38,bottom:38,left:60,right:60}});if(fit)cam={center:fit.center,zoom:Math.min(fit.zoom,cam.zoom)}}
 if(jump||calm())map.jumpTo({...cam,bearing:0,pitch:0});
 else map.flyTo({...cam,bearing:0,pitch:0,speed:0.9,curve:1.5,maxDuration:5000,essential:true});
 ROUTES.forEach((r,i)=>map.setPaintProperty('r-'+r.id,'line-opacity',(st.routes||[]).includes(r.id)?1:i<=st.upto?0.3:0));
 setPins(st.pins||[st.place]);
}
setCap(want);
try{
 map=new maplibregl.Map({container:'smap',style:'https://tiles.openfreemap.org/styles/positron',attributionControl:{compact:true},center:[20,50],zoom:2,cooperativeGestures:true,dragRotate:false,pitchWithRotate:false});
 map.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-right');
 // the credits start folded behind the "i" button. MapLibre opens them once, when they arrive
 {const box=$('smap'),fold=()=>{const c=box.querySelector('.maplibregl-compact-show');if(c){c.classList.remove('maplibregl-compact-show');c.removeAttribute('open');seen.disconnect()}},seen=new MutationObserver(fold);seen.observe(box,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});fold()}
 map.on('load',()=>{
  map.getStyle().layers.forEach(l=>{if(l.type==='symbol'&&l.layout&&l.layout['text-field'])map.setLayoutProperty(l.id,'text-field',['coalesce',['get','name:en'],['get','name_en'],['get','name:latin'],['get','name']])});
  map.addSource('routes',{type:'geojson',data:{type:'FeatureCollection',features:ROUTES.map(r=>({type:'Feature',properties:{id:r.id},geometry:{type:'LineString',coordinates:routeCoords(r)}}))}});
  // routes go under the basemap's labels, so a line never runs through a name
  const ls=map.getStyle().layers,under=ls[ls.findLastIndex(l=>l.type!=='symbol')+1]?.id;
  ROUTES.forEach(r=>map.addLayer({id:'r-'+r.id,type:'line',source:'routes',filter:['==',['get','id'],r.id],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':r.c,'line-width':r.wide?4.5:3,'line-opacity':0,'line-opacity-transition':{duration:700},...(r.dashed?{'line-dasharray':[2,1.6]}:{})}},under));
  map.addSource('pin-boxes',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  map.addLayer({id:'pin-boxes',type:'symbol',source:'pin-boxes',layout:{'icon-image':['get','img'],'icon-offset':['get','off'],'icon-allow-overlap':true,'icon-padding':4}});
  ready=true;themeMap();
  map.on('move',()=>layoutPins());map.on('moveend',()=>layoutPins(true));map.on('resize',()=>layoutPins(true));
  document.fonts?.ready.then(()=>layoutPins(true));
  // the map title can take one line or two, which changes the map's height: keep the drawing the same size as its box
  let rt;new ResizeObserver(()=>{clearTimeout(rt);rt=setTimeout(()=>{if(map.getCanvas().clientHeight!==map.getContainer().clientHeight)map.resize()},150)}).observe(map.getContainer());
  go(want,true);
 });
}catch(e){$('smap').textContent='The map could not load in this browser.'}
function showPlace(k,el){
 if(!PL[k])return;document.querySelectorAll('.pl.on').forEach(x=>x.classList.remove('on'));if(el)el.classList.add('on');
 const n=ORDER.indexOf(want)+1;
 title(`Place in the text${PL[k][3]?' · '+PL[k][3]:''}`,PL[k][2],`<button type="button" class="back">Back to map ${n} of ${ORDER.length}</button>`);
 $('mcap').querySelector('.back').onclick=()=>go(want);
 if(!ready)return;
 const w=map.getContainer().clientWidth;
 const cam={center:PL[k].slice(0,2),zoom:PL[k][4]-(w<500?0.6:0),bearing:0,pitch:0};
 if(calm())map.jumpTo(cam);else map.flyTo({...cam,speed:0.9,curve:1.5,maxDuration:4000,essential:true});
 setPins([k]);
}
document.querySelectorAll('.pl[data-pl]').forEach(el=>{el.tabIndex=0;el.setAttribute('role','button');el.title='Show on the map'});
document.addEventListener('click',e=>{const p=e.target.closest('.pl[data-pl]');if(p){e.preventDefault();showPlace(p.dataset.pl,p)}});
document.addEventListener('keydown',e=>{const p=e.target.closest&&e.target.closest('.pl[data-pl]');if(p&&(e.key==='Enter'||e.key===' ')){e.preventDefault();showPlace(p.dataset.pl,p)}});
// highlight sweep as each place scrolls into view
const lio=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){x.target.classList.add('lit');lio.unobserve(x.target)}}),{rootMargin:'0px 0px -25% 0px'});
document.querySelectorAll('.pl[data-pl]').forEach(el=>lio.observe(el));
/* Next buttons: move the map, then bring the next section's heading to the middle of the screen */
document.addEventListener('click',e=>{const b=e.target.closest('button.next[data-go]');if(!b)return;
 const sec=document.getElementById(b.dataset.go),h=sec.querySelector('[data-stop]');
 hold(h,1400);go(b.dataset.stopGo);
 const mc=document.querySelector('.mapcol'),top=innerWidth<=900&&mc?parseFloat(getComputedStyle(mc).top)+mc.offsetHeight:56;       // where the map will end once it has stuck to the top
 const y=h.getBoundingClientRect().top+scrollY-top-(innerHeight-top)*.12-(sec.querySelector('.when')?.offsetHeight||0);
 scrollTo({top:y,behavior:calm()?'auto':'smooth'});
 h.setAttribute('tabindex','-1');setTimeout(()=>h.focus({preventScroll:true}),900);
});
/* ---------- source cards ---------- */
const REPO='https://github.com/danmunz/munz-family-tree/blob/main/';
const GRADE=Object.fromEntries(Object.entries(D.labels).map(([k,v])=>[`t-${k}`,v]));
let pop=null,popBtn=null;
function closePop(){if(pop){pop.remove();pop=null;popBtn&&popBtn.setAttribute('aria-expanded','false');popBtn=null}}
document.addEventListener('click',e=>{
 const b=e.target.closest('button.tag[data-src]');
 if(!b){if(pop&&!e.target.closest('.srcpop,a.who'))closePop();if(e.target.closest('.srcpop .x'))closePop();return}
 if(popBtn===b){closePop();return}closePop();
 const x=D.sources[+b.dataset.src],g=Object.keys(GRADE).find(c=>b.classList.contains(c));
 const lk=[x.u&&`<a href="${x.u}" target="_blank" rel="noopener">${x.ul||(b.classList.contains('t-ctx')?'Read the source':'See the record')}</a>`,x.m&&`<a href="${REPO+x.m}" target="_blank" rel="noopener">Saved copy</a>`,x.n&&`<a href="${REPO+x.n}${x.h?'#'+x.h:''}" target="_blank" rel="noopener">Research note</a>`].filter(Boolean).join('');
 pop=document.createElement('div');pop.className='srcpop';pop.setAttribute('role','dialog');pop.setAttribute('aria-label','Source');
 pop.innerHTML=`<button type="button" class="x" aria-label="Close">×</button><div class="g">${GRADE[g]||''}</div><p>${x.c}</p><div class="lk">${lk}</div>`;
 document.body.appendChild(pop);popBtn=b;b.setAttribute('aria-expanded','true');
 const r=b.getBoundingClientRect(),pw=Math.min(380,innerWidth-24);pop.style.width=pw+'px';
 pop.style.left=Math.max(12,Math.min(r.left+scrollX,scrollX+innerWidth-pw-12))+'px';pop.style.top=(r.bottom+scrollY+8)+'px';
 pop.querySelector('a')?.focus({preventScroll:true});
});
/* a name opens a card that says who the person is. The link in the card goes to the tree, which then offers the way back here */
const text=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const keep=(k,v)=>{try{v===undefined?sessionStorage.removeItem(k):sessionStorage.setItem(k,JSON.stringify(v))}catch(e){}},kept=k=>{try{return JSON.parse(sessionStorage.getItem(k))}catch(e){return null}};
const NAMES=[...document.querySelectorAll('a.who[data-who]')];
document.addEventListener('click',e=>{
 const a=e.target.closest('a.who[data-who]'),x=a&&D.people[a.dataset.who];if(!x||e.metaKey||e.ctrlKey||e.shiftKey)return;
 e.preventDefault();if(popBtn===a){closePop();return}closePop();
 pop=document.createElement('div');pop.className='srcpop whocard';pop.setAttribute('role','dialog');pop.setAttribute('aria-label',x.n);
 pop.innerHTML=`<button type="button" class="x" aria-label="Close">×</button><h3>${text(x.n)}</h3>${x.also?`<div class="soft">Also listed as ${text(x.also)}</div>`:''}${x.years?`<div class="soft">${text(x.years)}</div>`:''}${x.who?`<p>${text(x.who)}</p>`:''}<div class="lk"><a class="totree" href="${a.getAttribute('href')}">See ${text(x.n.split(' ')[0])} on the tree</a></div>`;
 document.body.appendChild(pop);popBtn=a;a.setAttribute('aria-expanded','true');
 const r=a.getBoundingClientRect(),pw=Math.min(340,innerWidth-24);pop.style.width=pw+'px';
 pop.style.left=Math.max(12,Math.min(r.left+scrollX,scrollX+innerWidth-pw-12))+'px';
 pop.style.top=(r.bottom+8+pop.offsetHeight>innerHeight&&r.top-8-pop.offsetHeight>50?r.top-8-pop.offsetHeight:r.bottom+8)+scrollY+'px';
 pop.querySelector('.totree').onclick=()=>keep('from',{href:location.pathname.split('/').pop(),name:D.back,n:NAMES.indexOf(a),top:a.getBoundingClientRect().top});
 pop.querySelector('.totree').focus({preventScroll:true});
});
// back from the tree: the name that was tapped is where it was on the screen
{const f=kept('from'),a=f&&kept('return')&&f.href===location.pathname.split('/').pop()&&NAMES[f.n];keep('from');keep('return');
 if(a){const put=()=>scrollTo({top:a.getBoundingClientRect().top+scrollY-f.top,behavior:'instant'});put();document.fonts?.ready.then(put)}}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&pop){const b=popBtn;closePop();b?.focus({preventScroll:true})}});
/* ---------- family diagram ---------- */
/*: descent lines run from the middle of a couple to each child's own card, not to the spouse's */
function famLines(){const ft=document.querySelector('.ft');if(!ft)return;ft.querySelector('.ftl')?.remove();if(innerWidth<1000)return;
 const o=ft.getBoundingClientRect(),own=li=>li.querySelector(':scope>.cpl>.fp').getBoundingClientRect();let d='';
 ft.querySelectorAll('li').forEach(li=>{const kids=[...li.querySelectorAll(':scope>ul>li')];if(!kids.length)return;
  const m=li.querySelector(':scope>.cpl>b'),r=own(li),q=m?m.getBoundingClientRect():null;
  const x=(q?q.left+q.width/2:r.left+r.width/2)-o.left,y=(q?q.top:r.bottom)-o.top,xs=kids.map(k=>{const c=own(k);return [c.left+c.width/2-o.left,c.top-o.top]}),bar=Math.min(...xs.map(c=>c[1]))-15;
  d+=`M${x} ${y}V${bar}`+xs.map(c=>`M${x} ${bar}H${c[0]}V${c[1]}`).join('')});
 ft.insertAdjacentHTML('beforeend',`<svg class="ftl" aria-hidden="true"><path d="${d}"/></svg>`)}
{const b=document.querySelector('.who-in');b.onclick=()=>b.setAttribute('aria-expanded',b.parentNode.classList.toggle('open'))}
famLines();addEventListener('resize',famLines);document.fonts?.ready.then(famLines);
/* Which step the text is at: the last [data-stop] above the reading line. After a jump to a heading
 (a link into the page, or a Next button) that heading's step holds until the reader scrolls on. */
const stops=[...document.querySelectorAll('[data-stop]')].filter(el=>STEPS[el.dataset.stop]);
let held=null,at=want;
function hold(el,ms){const h=held={el,y:null};at=el.dataset.stop;setTimeout(()=>settle(h),ms)}
function settle(h=held){if(h&&h.y===null)h.y=h.el.getBoundingClientRect().top}
function sync(){
 if(held){if(held.y===null||Math.abs(held.el.getBoundingClientRect().top-held.y)<60)return;held=null}
 const mc=document.querySelector('.mapcol'),top=innerWidth<=900&&mc?Math.max(0,mc.getBoundingClientRect().bottom):0,line=top+(innerHeight-top)/2;
 // the first section waits until its heading is near the top, so the map of the whole journey is seen first
 const el=stops.filter((x,i)=>x.getBoundingClientRect().top<=(i===1?top+(innerHeight-top)*.25:line)).pop()||stops[0];
 if(el&&el.dataset.stop!==at){at=el.dataset.stop;if(at!==want)go(at)}
}
function fromHash(){
 let id=location.hash.slice(1);try{id=decodeURIComponent(id)}catch(e){}
 const t=id&&document.getElementById(id);if(!t)return false;
 const el=stops.find(x=>t===x||t.contains(x))||stops.filter(x=>t.compareDocumentPosition(x)&Node.DOCUMENT_POSITION_PRECEDING).pop();
 if(!el||!t.closest('.story'))return false;
 hold(el,1400);go(el.dataset.stop,!ready);return true;
}
['wheel','touchmove','keydown'].forEach(t=>addEventListener(t,()=>settle(),{passive:true}));
let tick=0;addEventListener('scroll',()=>{if(!tick)tick=requestAnimationFrame(()=>{tick=0;sync()})},{passive:true});
addEventListener('resize',sync);addEventListener('hashchange',()=>{fromHash()});
if(!fromHash())sync();

/* ---------- the page's own bar: which section you are in ---------- */
{const bar=document.querySelector('.secs'),btn=bar.querySelector('button'),links=[...bar.querySelectorAll('ol a')],parts=links.map(a=>$(a.hash.slice(1)));
 const open=o=>{bar.classList.toggle('open',o);btn.setAttribute('aria-expanded',o)};
 btn.onclick=()=>open(!bar.classList.contains('open'));bar.addEventListener('click',e=>{if(e.target.closest('a'))open(false)});
 document.addEventListener('click',e=>{if(!bar.contains(e.target))open(false)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&bar.classList.contains('open')){open(false);btn.focus()}});
 let now=-2;
 const where=()=>{const mc=innerWidth<=900?Math.max(0,document.querySelector(".mapcol").getBoundingClientRect().bottom):0,n=parts.findLastIndex(p=>p.getBoundingClientRect().top<=mc+(innerHeight-mc)*.5);if(n===now)return;now=n;
  links.forEach((a,i)=>i===n?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'));
  btn.querySelector('b').textContent=n<0?'Sections':links[n].textContent;
  const ol=bar.querySelector('ol'),a=links[Math.max(n,0)];if(ol.scrollWidth>ol.clientWidth)ol.scrollTo({left:a.offsetLeft-ol.clientWidth/2+a.offsetWidth/2})};
 let t=0;addEventListener('scroll',()=>{if(!t)t=requestAnimationFrame(()=>{t=0;where()})},{passive:true});addEventListener('resize',where);where()}
/* "How this works" used to be at the end of a story: old links to it still work */
if(location.hash==='#how')location.replace('how.html');
}
