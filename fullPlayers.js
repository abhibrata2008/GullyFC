"use strict";
// The three scanned outfits have no armature. Bind each in its supplied stance.
const fullShapes={},fullSamples={},restPoints=originalKit.rig.map(b=>new V(...b[2]));
function bindScan(style){
 const geometry=partGeometry([playerShape0,null,playerShape2,playerShape3][style]);
 const pos=geometry.attributes.position, horizontal=style===3, dark=style===0;
 const weights=[],links=[],shirt=[],armMask=[];
 const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
 const shoulder=horizontal?.185:dark?.18:.19;
 const slope=horizontal?0:dark?.22:.105;
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),a=Math.abs(x),y=pos.getY(i),leg=x<0?55:60,arm=x<0?8:32;
  const outside=horizontal?a>.18&&y>1.27&&y<1.54:
   y>(dark?.775:.731)&&y<1.49&&a>(y>1.255?.15:dark?.181+(1.12-y)*.106:.166+.042*(1-smooth(y,.9,1.08)));
  armMask.push(outside);
  const sleeve=horizontal?a<.355:y>(dark?1.245:1.17);
  shirt.push(outside?+sleeve:+(y>(horizontal?.895:dark?.87:.814)&&y<1.515&&!(a<.068&&y>1.467)));
  let l,r,t;
  if(outside){
   const d=horizontal?a-shoulder:1.435-y;
   if(d<.14){l=3;r=arm;t=horizontal?smooth(a,.145,.22):smooth(a,.128,.204)}
   else if(d<.43){l=arm;r=arm+1;t=smooth(d,.225,.355)}
   else{l=arm+1;r=arm+2;t=smooth(d,.49,.59)}
  }else if(y<.3){l=leg+2;r=leg+1;t=smooth(y,.08,.2)}
  else if(y<.708){l=leg+1;r=leg;t=smooth(y,.42,.6)}
  else if(y<.96){l=leg;r=0;t=Math.max(smooth(y,.77,.965),1-smooth(a,.008,.068))}
  else if(y<1.14){l=0;r=1;t=smooth(y,.96,1.14)}
  else if(y<1.29){l=1;r=2;t=smooth(y,1.14,1.29)}
  else if(y<1.47){l=2;r=3;t=smooth(y,1.29,1.395)}
  else{l=3;r=5;t=smooth(y,1.47,1.54)}
  links.push(l,r,0,0);weights.push(1-t,t,0,0)
 }
 geometry.setAttribute('skinIndex',new T.Uint8BufferAttribute(links,4));
 geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
 geometry.setAttribute('fabric',new T.Float32BufferAttribute(shirt,1));
 if(!horizontal){
  // Split fused hand/hip seams so arm motion cannot pull the shorts along.
  // The dark outfit also contains a display ball between the boots.
  const ids=geometry.index.array,kept=[];
  for(let i=0;i<ids.length;i+=3){
   const j=ids[i],k=ids[i+1],l=ids[i+2];
   if(dark&&pos.getY(j)<.3&&Math.hypot(pos.getX(j)-.007,pos.getY(j)-.147,pos.getZ(j)+.023)<.153)continue;
   if(pos.getY(j)<1.205&&(armMask[j]!==armMask[k]||armMask[j]!==armMask[l]))continue;
   kept.push(j,ids[i+1],ids[i+2])
  }
  geometry.setIndex(kept)
 }
 const inverses=restPoints.map((point,i)=>{
  const matrix=new T.Matrix4().makeTranslation(-point.x,-point.y,-point.z);
  const side=point.x<0?-1:1;
  if(i>=8&&i<=10||i>=32&&i<=34){
   const pivot=restPoints[side<0?8:32];
   matrix.multiply(new T.Matrix4().makeTranslation(pivot.x,pivot.y,pivot.z))
    .multiply(new T.Matrix4().makeRotationZ(horizontal?0:side*Math.atan2(1,slope)))
    .multiply(new T.Matrix4().makeTranslation(-side*shoulder,-1.425,horizontal?-.048:-.06))
  }else if(i>=55){
   const offset=(dark?.061:horizontal?-.043:0)*Math.min(1,(.89-point.y)/.4);
   matrix.elements[12]-=side*offset
  }
  return matrix
 });
 return {geometry,inverses}
}
function fullPlayer(p){
 const style=[1,2,3,0,2,1,3,0,1,2,0,3][p.rig.index];
 const body=new T.Group(),bones=restPoints.map(()=>new T.Bone());
 p.root.add(body);
 originalKit.rig.forEach(([name,parent],i)=>{
  const bone=bones[i];bone.name=name;bone.position.copy(restPoints[i]);
  if(parent>=0){bone.position.sub(restPoints[parent]);bones[parent].add(bone)}
  else body.add(bone)
 });
 const scan=style===1?null:(fullShapes[style]??=bindScan(style));
 const sk=new T.Skeleton(bones,scan?.inverses||restPoints.map(q=>new T.Matrix4().makeTranslation(-q.x,-q.y,-q.z)));
 function add(geo,mat){
  const mesh=new T.SkinnedMesh(geo,mat);mesh.bind(sk,new T.Matrix4());
  mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;body.add(mesh)
 }
 if(scan){
  const mat=new T.MeshStandardMaterial({map:packTexture('player'+style),side:T.DoubleSide,roughness:.78});
  mat.onBeforeCompile=s=>{
   s.uniforms.kitTint={value:new T.Color(p.rig.kit)};
   s.vertexShader='attribute float fabric; varying float vFabric;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFabric=fabric;');
   s.fragmentShader='uniform vec3 kitTint; varying float vFabric;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec3 rgb=diffuseColor.rgb;
    float shade=max(rgb.r,max(rgb.g,rgb.b));
    float textile=vFabric;
    diffuseColor.rgb=mix(rgb,kitTint*(0.32+shade*1.3),smoothstep(.05,.68,textile)*(1.0-smoothstep(.42,.88,min(rgb.r,min(rgb.g,rgb.b)))));`)
  };
  add(scan.geometry,mat)
 }else for(const [name,data] of Object.entries(originalKit.parts)){
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.76});
  const hair=name==='Hair'||name==='Eyelashes';
  mat.map=packTexture(hair?'hair':'kitBody');
  mat.normalMap=packTexture(hair?'kitHairNormal':'kitNormals',true);
  mat.normalScale.set(.64,-.64);
  if(hair)mat.alphaTest=.4;
  else mat.roughnessMap=packTexture('kitRough',true);
  if(name==='Shirt'||name==='Socks'){
   mat.onBeforeCompile=s=>{
    s.uniforms.kitTint={value:new T.Color(p.rig.kit)};
    s.fragmentShader='uniform vec3 kitTint;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
     vec3 cloth=diffuseColor.rgb;
     diffuseColor.rgb=kitTint*(.55+.65*max(cloth.r,max(cloth.g,cloth.b)));`)
   }
  }
  add(packParts[name]??=partGeometry(data),mat)
 }
 p.g.visible=false;
 p.full={body,bones,style,prior:bones.map(()=>new T.Quaternion()),clip:null};
}
const sourceQ=new T.Quaternion(),sourceZ=new V(0,0,1);
function displaySourcePlayers(dt){
 for(const p of players){
  if(!p.full)continue;
  const {body,bones,prior}=p.full;
  body.visible=p.g.parent.visible;
  const [name,phase]=p.sourcePose||['Idle',0];
  const clip=sourceClips[name],hips=bones[0];
  if(name!==p.full.clip){
   p.full.mix=p.full.clip===null?1:0;p.full.clip=name;
   bones.forEach((b,i)=>prior[i].copy(b.quaternion));p.full.height=hips.position.y
  }
  p.full.mix=Math.min(1,p.full.mix+dt*9);
  body.quaternion.identity();body.position.set(0,0,0);
  if(clip){
   const samples=fullSamples[name]??=bufferFrom(clip[2]);
   const u=clamp(phase,0,1)*(clip[1]-1),frame=Math.floor(u);
   const a=frame*263,b=Math.min(frame+1,clip[1]-1)*263;
   for(let i=0;i<bones.length;i++){
    const j=3+4*i;
    bones[i].quaternion.fromArray(samples,a+j).slerp(sourceQ.fromArray(samples,b+j),u-frame)
   }
   hips.position.y=samples[a+1]+(samples[b+1]-samples[a+1])*(u-frame);
   if(!['Jump','Dance_Loop'].includes(name)){
    body.updateMatrix();body.matrixWorld.copy(body.matrix);hips.updateMatrixWorld(true);
    let sole=Infinity;
    for(const j of [57,58,62,63])sole=Math.min(sole,bones[j].matrixWorld.elements[13]-(j===57||j===62?.097:.04));
    hips.position.y-=sole
   }
   body.position.y=groundHeight(p.pos.x,p.pos.z)
  }else{
   // Match contact frames driven by the existing ball/foot IK.
   body.position.copy(p.g.position);body.quaternion.copy(p.g.quaternion);
   bones.forEach(b=>b.quaternion.identity());hips.position.copy(restPoints[0]);
   bones[1].quaternion.copy(p.upper.quaternion);
   for(let i=0;i<2;i++){
    const a=8+24*i;
    sourceQ.setFromAxisAngle(sourceZ,(i?-1:1)*Math.PI/2);
    bones[a].quaternion.copy(p.arms[i].quaternion).multiply(sourceQ);
    bones[a+1].quaternion.copy(sourceQ).invert().multiply(p.arms[i].userData.elbow.quaternion).multiply(sourceQ);
    for(let j=0;j<3;j++)bones[55+i*5+j].quaternion.copy(p.legs[i][j].quaternion)
   }
  }
  if(p.full.mix<1){
   bones.forEach((b,i)=>b.quaternion.slerp(prior[i],1-p.full.mix));
   hips.position.y+=(p.full.height-hips.position.y)*(1-p.full.mix)
  }
 }
}
