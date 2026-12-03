const chapters = [
  {id:'meccanicismo',p:[0,1.62,-9.8],yaw:0,sub:'L’approdo e la macchina celeste'},
  {id:'fratture',p:[0,2.08,86.48],yaw:0,sub:'Le finestre della vita'},
  {id:'illusioni',p:[0,.14,115.8],yaw:0,sub:'Il giardino e il Tempio'},
  {id:'poetica',p:[0,1.69,-17.85],yaw:0,sub:'La piazza dei quattro sentieri'},
  {id:'ortis',p:[0,.10,-5.9],yaw:0,sub:'Jacopo, le lettere e l’incontro con Parini'},
  {id:'grazie',p:[0,1.52,-11],yaw:0,sub:'Il teatro sul mare'},
  {id:'sepolcri',p:[44,4.02,276],yaw:0,sub:'Il cammino tra i due cimiteri'},
  {id:'sera',p:[102,4.06,236],yaw:Math.PI/2,sub:'Il tramonto sulla riva'}
];
const chapterReturns={
  ortis:[-21.45,.13,5.73,116.56],grazie:[-16.9,.13,12.43,131.5],
  sepolcri:[16.9,.13,12.43,-131.5],sera:[21.45,.13,5.73,-116.56],
  poetica:[14.4,1.25,160.5,180]
};
let changingChapter=false, currentChapter=null, chapterObjects=[], gateTargets=[], gateLeaves=[], seatedReader=null, crossing=null;
const assetLists=['meshes','transformNodes','lights','geometries','materials','multiMaterials','textures'];
function chapterInventory(){return new Set(assetLists.flatMap(key=>scene[key]||[]));}
function releaseChapter(){
  stopAll();
  if(xr?.teleportation)for(const mesh of collisions){
    if(mesh.metadata.walkable)xr.teleportation.removeFloorMesh(mesh);
    else xr.teleportation.removeBlockerMesh(mesh);
  }
  for(const obj of chapterObjects)if(obj.dispose&&!(typeof obj.isDisposed==='function'&&obj.isDisposed()))obj.dispose();
  chapterObjects=[];gateTargets=[];gateLeaves=[];seatedReader=null;crossing=null;
  for(const arr of [materialList,collisions,floors,cycles,flames,interactions,portals,textMeshes,lights,waterMaterials])arr.length=0;
  for(const map of [nodes,nodeData,meshes,geometries,dynamicNodes,textureCache,avatars,windows,attempted])map.clear();
  activeTarget=null;nextZone=0;pressed.clear();$('interaction').hidden=true;
}
function sceneGate(point,next,radius=1.35){gateTargets.push({point,next,radius});}
function chapterFeatures(id){
  const figures=new Set([...avatars.values()].map(a=>a.portrait).filter(Boolean));
  for(const c of comp('GiardinoOrtis'))figures.add(c.fields.jacopo);
  for(const ref of figures)for(const mesh of renderOf(ref)){
    mesh.unfreezeWorldMatrix();mesh.setParent(null);
    mesh.rotationQuaternion=null;mesh.rotation.setAll(0);mesh.billboardMode=B.Mesh.BILLBOARDMODE_Y;
  }
  for(const c of comp('HarborWheel')){
    const node=nodes.get(c.fields.wheel);if(node)cycles.push({node,axis:B.Axis.Z,speed:c.fields.speed*Math.PI/180});
    for(const m of renderOf(c.fields.replacement))m.setEnabled(false);
  }
  for(const c of comp('OrbitaLenta'))cycles.push({node:nodes.get(c.node),axis:B.Axis.Z,speed:c.fields.degreesPerSecond*Math.PI/180});
  for(const c of comp('HarborThreshold'))sceneGate(pos(c.node),id==='meccanicismo'?'fratture':'illusioni',1.15);
  if(id==='illusioni')sceneGate(V([14.4,1.25,163]),'poetica');
  if(id==='poetica')sceneGate(V([0,1.69,-23]),'illusioni');
  for(const c of comp('IngressoOrtis')){
    const f=c.fields,next=f.versoSera?'sera':f.versoSepolcri?'sepolcri':f.versoGrazie?'grazie':'ortis';
    sceneGate(pos(c.node),next);
    const gate=nodes.get(c.node),hinge=new B.TransformNode('Cardine',scene);
    hinge.parent=gate;hinge.position.x=-1.35;hinge.computeWorldMatrix(true);
    for(const part of [f.ferro,f.ottone])nodes.get(part)?.setParent(hinge);
    gateLeaves.push({hinge,point:pos(c.node)});
  }
  const exit={ortis:[0,.1,-8.95],grazie:[0,1.5,-13.65],sepolcri:[44,4,273.2],sera:[100,4,236]}[id];
  if(exit)sceneGate(V(exit),'poetica',.9);
  if(id==='sera') {
    const {poemSurface,portrait}=comp('AllaSeraExperience')[0].fields;
    const seat=pos(comp('RivaAllaSera')[0].fields.seduta);
    const anchor=nodes.get(poemSurface),mesh=new B.Mesh('Foscolo sulla seduta',scene),vertices=new B.VertexData();
    const rows=[0,.17,.26,.34,1],depth=[-.43,-.38,-.17,0,0];
    vertices.positions=[];vertices.uvs=[];vertices.indices=[];
    rows.forEach((v,i)=>{vertices.positions.push(-.5,v-.5,depth[i],.5,v-.5,depth[i]);vertices.uvs.push(0,v,1,v);
      if(i<4){const a=i*2;vertices.indices.push(a,a+2,a+1,a+1,a+2,a+3);}});
    vertices.applyToMesh(mesh);mesh.setEnabled(false);
    const scale=new B.Vector3(),rot=new B.Quaternion(),offset=new B.Vector3();
    anchor.getWorldMatrix().decompose(scale,rot,offset);mesh.scaling.copyFrom(scale);
    seatedReader={mesh,seat,portrait};
  }
}
function updateChapterObjects(p,dt) {
  if(crossing){
    if($('menu').open||$('help').open)return;
    crossing.elapsed+=dt;
    const f=Math.min(1,crossing.elapsed/24),t=f*f*(3-2*f),boat=crossing.boat;
    boat.position.set(Math.sin(Math.PI*t)*1.4,.16+Math.sin(crossing.elapsed*1.2)*.045,-65+47.35*t);
    const cam=activeCamera(),delta=boat.position.subtract(crossing.last);
    cam.position.addInPlace(delta);crossing.last.copyFrom(boat.position);
    if(f===1){crossing=null;save.landed=true;persist();placeInChapter(chapters[0],null);if(APP.touch)toast('Tocca il pontile per camminare. Trascina per guardarti intorno.',6);}
  }
  for(const gate of gateLeaves){const target=flatDistance(p,gate.point)<3.8?-1.74:0;gate.hinge.rotation.y+=Math.sign(target-gate.hinge.rotation.y)*Math.min(Math.abs(target-gate.hinge.rotation.y),dt*3);}
  if(seatedReader&&seatedReader.mesh.isEnabled()){
    const {mesh,seat}=seatedReader;
    const angle=Math.atan2(seat.x-p.x,seat.z-p.z),right=new B.Vector3(Math.cos(angle),0,-Math.sin(angle)),away=new B.Vector3(Math.sin(angle),0,Math.cos(angle));
    mesh.rotation.y=angle;
    mesh.position.copyFrom(seat).addInPlace(away.scale(-.31)).addInPlace(right.scale(.16*mesh.scaling.x));
    mesh.position.y+=.16*mesh.scaling.y;
  }
}
function placeInChapter(dest,previous){
  const arrival=((dest.id==='poetica'&&previous!=='illusioni')||(dest.id==='illusioni'&&previous==='poetica'))?chapterReturns[previous]:null;
  const position=arrival||dest.p,cam=activeCamera();groundY=position[1];
  cam.position.set(position[0],groundY+(APP.xr?xrPhysicalHeight+heightOffset:1.58),position[2]);
  const yaw=arrival?arrival[3]*Math.PI/180:dest.yaw;
  if(APP.xr){
    const forward=cam.getForwardRay().direction,turn=B.Quaternion.RotationAxis(B.Axis.Y,yaw-Math.atan2(forward.x,forward.z));
    cam.rotationQuaternion=turn.multiply(cam.rotationQuaternion);
  }else camera.rotation.set(dest.id==='grazie'?.066:dest.id==='sepolcri'?-.039:0,yaw,0);
  camera.fov=(dest.id==='sera'?48:53)*Math.PI/180;
}
async function fetchChapter(id){
  const data=await json('chapters/'+id+'/scene.json');
  const res=await fetch(data.geometryUrl);
  if(!res.ok)throw Error('Geometrie '+id+': '+res.status);
  let buffer;
  if(typeof DecompressionStream==='function' && res.body?.pipeThrough){
    buffer=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }else{
    const {gunzipSync}=await import('./vendor/fflate-0.8.2.js');
    const bytes=gunzipSync(new Uint8Array(await res.arrayBuffer()));
    buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
  }
  if(buffer.byteLength!==data.geometryBytes)throw Error('Geometrie incomplete: '+id);
  return {data,buffer};
}
async function changeChapter(id,initial=false){
  const dest=chapters.find(d=>d.id===id);if(!dest||changingChapter)return;
  resetTouchNavigation();
  const previous=currentChapter;
  if(previous===id){
    $('menu').close();
    if(crossing){crossing.boat.position.set(0,.16,-17.65);crossing=null;save.landed=true;persist();}
    placeInChapter(dest,null);return;
  }
  changingChapter=true;
  if(APP.touch){clearTimeout(toast.timer);$('toast').hidden=true;}
  $('menu').close();$('fade').textContent='Verso '+titles[id]+'…';$('fade').style.opacity='1';
  if(APP.xr)toast('Caricamento: '+titles[id]);
  try{
    status('Caricamento: '+titles[id],12);
    const {data,buffer}=await fetchChapter(id);
    APP.ready=false;
    if(previous)releaseChapter();
    const existing=chapterInventory();
    try{
      world=data;APP.world=data;
      scene.fogColor=C(world.fog.color);scene.fogDensity=world.fog.density;
      await buildChapter(buffer);
      chapterFeatures(id);
      if(xr?.teleportation)for(const mesh of collisions){
        if(mesh.metadata.walkable)xr.teleportation.addFloorMesh(mesh);
        else xr.teleportation.addBlockerMesh(mesh);
      }
      await scene.whenReadyAsync();
    }finally{chapterObjects=[...chapterInventory()].filter(obj=>!existing.has(obj));}
    currentChapter=id;APP.location=id;save.chapter=id;persist();
    placeInChapter(dest,previous);APP.ready=true;
    if(id==='meccanicismo'){
      const boat=nodes.get(comp('HarborArrival')[0].fields.boat);
      boat.position.set(0,.16,-17.65);
      if(initial&&!save.landed){
        boat.position.z=-65;activeCamera().position.set(0,.82+1.58,-66.8);
        crossing={boat,last:boat.position.clone(),elapsed:0};
      }
    }
    $('place').textContent=titles[id].toUpperCase();setTexts(showTexts);
  }catch(e){
    if(initial)throw e;
    APP.errors.push(String(e));toast('Impossibile aprire '+titles[id]+'. Puoi riprovare dal menu.',10);
    if(!APP.ready){releaseChapter();currentChapter=null;APP.ready=false;}
    openDialog('menu');
  }finally{changingChapter=false;$('fade').style.opacity='0';$('fade').textContent='';}
}
function chapterLabel(d){
  const anchor=nodes.get(d.node);if(!anchor||!d.enabled)return;
  const lines=d.text.split('\n'),font=80,canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  ctx.font=font+'px Georgia';
  const width=Math.max(2,...lines.map(l=>ctx.measureText(l).width))+12;
  const height=Math.max(1,lines.length)*104+8,ratio=Math.min(1,2048/width,2048/height);
  canvas.width=Math.ceil(width*ratio);canvas.height=Math.ceil(height*ratio);
  ctx.scale(ratio,ratio);ctx.font=font+'px Georgia';ctx.textBaseline='top';ctx.fillStyle='#fff0ce';
  ctx.shadowColor='#211a13';ctx.shadowBlur=3;lines.forEach((s,i)=>ctx.fillText(s,6,i*104+4));
  const texture=new B.DynamicTexture('Lettere',canvas,scene,false);texture.hasAlpha=true;texture.update();
  const mat=new B.StandardMaterial('Iscrizione',scene);mat.diffuseTexture=texture;mat.useAlphaFromDiffuseTexture=true;mat.disableLighting=true;mat.emissiveColor=B.Color3.White();mat.backFaceCulling=false;
  const factor=d.size*(d.font||16)*.1/font,w=width*factor,h=height*factor;
  const mesh=B.MeshBuilder.CreatePlane(d.text,{width:w,height:h,sideOrientation:B.Mesh.DOUBLESIDE},scene);mesh.parent=anchor;
  mesh.position.set((1-d.anchor%3)*w/2,(Math.floor(d.anchor/3)-1)*h/2,0);mesh.material=mat;mesh.isPickable=false;
  textMeshes.push({mesh,node:d.node,optional:d.text.length>90,invitation:false});
}
