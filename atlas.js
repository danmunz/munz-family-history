/* The story map's drawing: hills, woods, rivers, towns, streets and houses in quiet colors, so that the family's color is the only strong one.
   Shapes come from OpenStreetMap through OpenFreeMap, and the hills from the public terrain tiles on AWS. DESIGN.md section 5 is the rule. */
{
const MAPS={glyphs:'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
 shapes:{type:'vector',url:'https://tiles.openfreemap.org/planet'},
 hills:{type:'raster-dem',tiles:['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],tileSize:256,maxzoom:11,encoding:'terrarium'}};
const NAME=['coalesce',['get','name:en'],['get','name_en'],['get','name:latin'],['get','name']];
const z=(...p)=>['interpolate',['exponential',1.4],['zoom'],...p],V={source:'v'};
const line=(id,sl,filter,paint,o={})=>({id,type:'line',...V,'source-layer':sl,filter,layout:{'line-cap':'round','line-join':'round'},paint,...o});
const fill=(id,sl,filter,paint,o={})=>({id,type:'fill',...V,'source-layer':sl,filter,paint:{'fill-antialias':false,...paint},...o});
const txt=(id,sl,filter,font,size,color,halo,layout={},o={})=>({id,type:'symbol',...V,'source-layer':sl,filter,layout:{'text-field':NAME,'text-font':[font],'text-size':size,'text-max-width':7,'text-padding':5,...layout},paint:{'text-color':color,'text-halo-color':halo,'text-halo-width':1.6,'text-halo-blur':.4},...o});
const cls=(...c)=>['in',['get','class'],['literal',c]],all=(...f)=>['all',...f],LAND='#eef1e2',HALO='#f6f8ee',SEA='#8fc4e4',INK='#2b3030';
const big=cls('motorway','trunk','primary'),mid=cls('secondary','tertiary'),small=cls('minor','service','pedestrian','path');
window.ATLAS={version:8,glyphs:MAPS.glyphs,
 sources:{v:{...MAPS.shapes,attribution:'<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://openmaptiles.org">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'},
  h:{...MAPS.hills,attribution:'Terrain: <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Mapzen, Tilezen</a>'}},
 layers:[{id:'background',type:'background',paint:{'background-color':LAND}},
  fill('town','landuse',cls('residential','suburb','commercial','industrial','retail','neighbourhood'),{'fill-color':'#e2ddd2','fill-opacity':z(5,.5,9,.9,14,1)}),
  fill('grass','landcover',cls('grass','farmland'),{'fill-color':'#dfe8c6'}),
  fill('wood','landcover',cls('wood'),{'fill-color':'#aecb8f','fill-opacity':z(4,.85,9,.8)}),
  fill('ice','landcover',cls('ice'),{'fill-color':'#ffffff'}),
  fill('green','landuse',cls('cemetery','park','pitch','stadium'),{'fill-color':'#c6dba6'}),
  fill('park','park',['has','class'],{'fill-color':'#c3daa2','fill-opacity':.8},{minzoom:10}),
  {id:'hills',type:'hillshade',source:'h',maxzoom:13,paint:{'hillshade-exaggeration':['interpolate',['linear'],['zoom'],2,.55,6,.6,10,.5,13,.2],'hillshade-shadow-color':'#5d6a4c','hillshade-highlight-color':'#ffffff','hillshade-accent-color':'#8a8f6c','hillshade-illumination-direction':315}},
  line('river-casing','waterway',cls('river','canal'),{'line-color':SEA,'line-width':z(4,.7,8,1.8,12,4,15,8)}),
  line('stream','waterway',cls('stream'),{'line-color':SEA,'line-width':z(10,.5,14,2)},{minzoom:10}),
  fill('water','water',['!=',['get','class'],'pool'],{'fill-color':SEA,'fill-antialias':true,'fill-outline-color':'#5d9fc6'}),
  fill('building','building',['!=',['get','hide_3d'],true],{'fill-color':'#cfc6b6','fill-antialias':true,'fill-outline-color':'#a79d8b'},{minzoom:13}),
  line('small-c','transportation',small,{'line-color':'#c9c3b6','line-width':z(12,.5,14,3.2,16,11)},{minzoom:12}),
  line('mid-c','transportation',mid,{'line-color':'#b9b2a4','line-width':z(9,.7,12,2.4,14,5.6,16,14)},{minzoom:9}),
  line('big-c','transportation',big,{'line-color':'#a49d8f','line-width':z(6,.5,9,1.7,12,3.8,14,7.6,16,18)},{minzoom:6}),
  line('rail','transportation',all(cls('rail','transit'),['!=',['get','brunnel'],'tunnel']),{'line-color':'#8b8a86','line-width':z(8,.4,12,.8,15,1.2),'line-dasharray':[3,2]},{minzoom:8}),
  line('small','transportation',small,{'line-color':'#fff','line-width':z(12,.2,14,2.2,16,9)},{minzoom:12.5}),
  line('mid','transportation',mid,{'line-color':'#fff','line-width':z(9,.3,12,1.5,14,4.4,16,12)},{minzoom:10}),
  line('big','transportation',big,{'line-color':'#fff','line-width':z(6,.2,9,.9,12,2.6,14,6.2,16,16)},{minzoom:7}),
  line('state','boundary',all(['==',['get','admin_level'],4],['!=',['get','maritime'],1]),{'line-color':'#8c9183','line-width':.8,'line-dasharray':[3,3]},{minzoom:5,maxzoom:11}),
  line('border-b','boundary',all(['==',['get','admin_level'],2],['!=',['get','maritime'],1]),{'line-color':'#fff','line-opacity':.75,'line-width':z(2,2,6,5,10,7)}),
  line('border','boundary',all(['==',['get','admin_level'],2],['!=',['get','maritime'],1]),{'line-color':'#5c6058','line-width':z(2,.6,6,1.3,10,2)}),
  txt('river-n','waterway',cls('river','canal'),'Noto Sans Italic',z(7,11,12,13.5),'#1f5f8a',SEA,{'symbol-placement':'line','symbol-spacing':420,'text-letter-spacing':.08},{minzoom:6}),
  txt('sea-n','water_name',['has','name'],'Noto Sans Italic',z(2,11,6,15,10,13),'#1f5f8a','#a9d3ec',{'text-letter-spacing':.1,'text-max-width':6}),
  txt('small-n','transportation_name',cls('minor','tertiary','secondary','pedestrian'),'Noto Sans Regular',z(13,11,15,13),INK,'#fff',{'symbol-placement':'line','symbol-spacing':260,'text-padding':3},{minzoom:13}),
  txt('big-n','transportation_name',big,'Noto Sans Regular',z(12,11,15,14),INK,'#fff',{'symbol-placement':'line','symbol-spacing':380},{minzoom:12}),
  txt('area-n','place',cls('suburb','neighbourhood','quarter'),'Noto Sans Italic',z(11,11.5,14,14),'#4f5650',HALO,{},{minzoom:11}),
  txt('village-n','place',cls('village','hamlet'),'Noto Sans Regular',z(9,10.5,13,14),INK,HALO,{},{minzoom:9}),
  {...txt('town-n','place',cls('town'),'Noto Sans Regular',z(7,11,12,16),INK,HALO,{'symbol-sort-key':['to-number',['get','rank'],20]},{minzoom:7})},
  {...txt('city-n','place',all(cls('city'),['<=',['to-number',['get','rank'],20],['step',['zoom'],3,4,5,5,7,6,9,7,12,8,20]]),'Noto Sans Regular',z(3,11,7,15,12,20),INK,HALO,{'icon-image':['step',['zoom'],'towndot',8.5,''],'text-variable-anchor':['top','bottom','left','right'],'text-radial-offset':.45,'symbol-sort-key':['to-number',['get','rank'],20]},{minzoom:3.4})},
  txt('country-n','place',all(['==',['get','class'],'country'],['<=',['to-number',['get','rank'],9],['step',['zoom'],1,3,2,4,4,5,6]]),'Noto Sans Bold',z(2,11,5,16,7,20),'#3c423b',HALO,{'text-transform':'uppercase','text-letter-spacing':.12,'symbol-sort-key':['to-number',['get','rank'],9]},{maxzoom:8})
 ]};
// the dot beside a city's name
window.atlasDot=map=>{const s=20,c=document.createElement('canvas');c.width=c.height=s;const x=c.getContext('2d');x.arc(s/2,s/2,6,0,7);x.fillStyle='#fff';x.fill();x.lineWidth=3;x.strokeStyle=INK;x.stroke();map.addImage('towndot',x.getImageData(0,0,s,s),{pixelRatio:2})};
}
