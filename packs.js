"use strict";
// Use the existing match skeleton for contact IK, replays and remote pose snapshots.
const packTextures={},packParts={};
function bufferFrom(text,Type=Float32Array){
 const raw=atob(text),bytes=new Uint8Array(raw.length);
 for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i);
 return new Type(bytes.buffer)
}
function packTexture(name,linear=false){
 if(!packTextures[name]){
  const map=new T.TextureLoader().load(surfaceImages[name]);
  if(!linear)map.colorSpace=T.SRGBColorSpace;
  if(name.startsWith('kit'))map.flipY=false;
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;packTextures[name]=map
 }
 return packTextures[name]
}
function partGeometry(data){
 const [points,uv,index,links,weights]=data,geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(bufferFrom(points),3));
 geo.setAttribute('uv',new T.BufferAttribute(bufferFrom(uv),2));
 if(index)geo.setIndex(new T.BufferAttribute(bufferFrom(index,Uint32Array),1));
 if(links){
  geo.setAttribute('skinIndex',new T.BufferAttribute(bufferFrom(links,Uint8Array),4));
  geo.setAttribute('skinWeight',new T.BufferAttribute(bufferFrom(weights),4))
 }
 geo.computeVertexNormals();return geo
}
function installPacks(){
 if(!renderer.getContext)return;
 players.forEach(fullPlayer);
 const geo=partGeometry(matchBall);geo.center();geo.computeBoundingSphere();
 const football=new T.Mesh(geo,new T.MeshStandardMaterial({map:packTexture('ballBC'),normalMap:packTexture('ballN',true),roughnessMap:packTexture('ballR',true),aoMap:packTexture('ballAO',true)}));
 football.scale.setScalar(ballRadius/geo.boundingSphere.radius);football.castShadow=football.receiveShadow=true;
 ball.add(football);shell.visible=false;leather.push(football.material);

 installVenue();
 installStreet();
}

// MrJaneLAB's Dirt_Field_Scene. Expand the playing area while leaving the
// buildings outside the touchlines at their original scale.
function streetPosition(x,z){
 const extend=(v,half,target)=>v+clamp(v/half,-1,1)*(target-half);
 return [extend(x,11,X),extend(z,18,Z)]
}
function installStreet(){
 const homes=new T.Group();homes.name='Neighbourhood';scene.add(homes);
 for(const [name,color,data] of neighbourhood){
  const geo=partGeometry(data),pos=geo.attributes.position;
  if(name==='Pane')windowDetails(homes,pos);
  for(let i=0;i<pos.count;i++){
   const [x,z]=streetPosition(pos.getX(i),pos.getZ(i));
   pos.setXYZ(i,x,pos.getY(i),z)
  }
  geo.computeVertexNormals();
  const mat=sourceMaterial(name);
  if(!mat.map)mat.color.fromArray(color);
  if(!mat.map)finishHouse(name,geo,mat);
  if(name==='Lamp_Bulb')mat.emissive.setHex(0xfff5d3);
  const object=new T.Mesh(geo,mat);
  object.name=name;object.castShadow=name!=='Red_Dirt';object.receiveShadow=true;
  if(['Red_Dirt','Flip_Flops_Blue','Floodlight','Lamp_Glass','Lamp_Bulb'].includes(name))scene.add(object);
  else homes.add(object)
 }
 const opposite=homes.clone();
 opposite.rotation.y=pi;opposite.scale.y=.89;
 const finishes=[0x96a89b,0xe3cbaf,0xc0bfad,0xb0836d,0xc49d72,0x8eabae,0xc1b5ac];
 let paint=0;
 for(const building of opposite.children){
  if(!/^(Wall_|Water_Tank|Door_|Fibre_Cement|Zinc_Roof)/.test(building.name))continue;
  const finish=building.material;
  building.material=finish.clone();
  building.material.onBeforeCompile=finish.onBeforeCompile;
  if(building.name==='Water_Tank')building.material.color.setHex(0x4d5556);
  else if(building.name.endsWith('Roof')||building.name==='Fibre_Cement')building.material.color.setHex(0x746e67);
  else building.material.color.setHex(finishes[paint++%finishes.length])
 }
 scene.add(opposite);
 const matrix=new T.Matrix4();
 for(const [data,transforms] of tufts){
  const blades=new T.InstancedMesh(partGeometry(data),sourceMaterial('Grass_Blades'),transforms.length);
  transforms.forEach((t,i)=>{
   matrix.set(...t);
   const [x,z]=streetPosition(t[3],t[11]);
   matrix.setPosition(x,t[7],z);blades.setMatrixAt(i,matrix)
  });
  blades.receiveShadow=true;scene.add(blades)
 }
}
