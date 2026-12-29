"use strict";
const venueNets=[],goalFrames=[];
function clearGoalView(side){
 for(const frame of goalFrames){
  const fade=frame.side===side;
  if(frame.faded===fade)continue;
  frame.faded=fade;
  frame.mat.transparent=fade;
  frame.mat.opacity=fade?.14:1;
  frame.mat.depthWrite=!fade;
  frame.mat.needsUpdate=true
 }
}
function sourceMaterial(name){
 const key=name.replace(/^(Court|Steel_Goals|Flip_Flops)_.+$/,'$1');
 const mat=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.84});
 if(pitchTextures[name])mat.map=packTexture(name);
 if(pitchTextures[key+'_Normal'])mat.normalMap=packTexture(key+'_Normal',true);
 if(pitchTextures[key+'_ORM']){
  const orm=packTexture(key+'_ORM',true);
  mat.aoMap=mat.roughnessMap=mat.metalnessMap=orm;
  mat.roughness=mat.metalness=1
 }
 if(name==='Grass_Blades')mat.alphaTest=.36;
 return mat
}
function installVenue(){
 Object.assign(surfaceImages,pitchTextures);
 const key=globalThis.fixture?.pitch;
 const [objects,w,d,base,width,depth,height,front]=key==='Court'?[Court,7.5,14,.12,3.07,1.02,2.04,14]:key==='Dirt_Field'?[Dirt_Field,11,18,0,3.8,1.3,2.24,18]:[Grass_Field,15,25,0,5.1,1.5,2.26,25.05];
 field.visible=false;
 for(const tile of turfTiles)tile.visible=false;
 for(const net of nets)net.mesh.visible=false;
 for(const [name,material,data] of objects){
  const geo=partGeometry(data),pos=geo.attributes.position;
  const goal=name.includes('_Goal'),net=material==='Goal_Net';
  const line=name.includes('_Line'),patch=name.includes('_Patch');
  for(let i=0;i<pos.count;i++){
   const x=-pos.getX(i),y=pos.getY(i)-base,z=-pos.getZ(i);
   if(goal)pos.setXYZ(i,x*4.9/width,y*2.24/height,Math.sign(z)*(Z+(Math.abs(z)-front)*1.3/depth));
   else pos.setXYZ(i,x*X/w,y+(line?.006:patch?.002:0),z*Z/d)
  }
  geo.computeVertexNormals();
  const mat=sourceMaterial(material);
  Object.assign(mat,{
   transparent:line||patch,depthWrite:!line&&!patch,polygonOffset:line||patch,polygonOffsetFactor:line?-3:-1,polygonOffsetUnits:-1,
   alphaTest:net||material==="Chain_Link"?.23:.015});
  if(name.includes('_Ground')){
   fitSurface(geo);
   mat.onBeforeCompile=shader=>{
    shader.uniforms.contactMap={value:contactMap.texture};
    shader.uniforms.tracks=turfUniforms.tracks;
    shader.uniforms.interactOn=turfUniforms.interactOn;
    shader.vertexShader='varying vec2 surfaceXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsurfaceXZ=position.xz;');
    shader.fragmentShader='varying vec2 surfaceXZ; uniform sampler2D contactMap,tracks; uniform float interactOn;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec2 uvContact=.5+surfaceXZ/vec2(${2*(X+2)}.,${2*(Z+2)}.);
     outgoingLight*=1.-.92*texture2D(contactMap,uvContact).r;
     outgoingLight*=1.-.46*texture2D(tracks,surfaceXZ/64.+.5).a*interactOn;
     #include <opaque_fragment>`)
   }
  }
  const mesh=new T.Mesh(geo,mat);mesh.name=name;
  if(goal)goalFrames.push({mat,side:Math.sign(pos.getZ(0)),faded:false});
  mesh.receiveShadow=true;mesh.castShadow=!line&&!patch&&!name.includes('Ground')&&!net;
  mesh.renderOrder=line?3:patch?2:0;scene.add(mesh);
  if(net){
   const target=nets[pos.getZ(0)<0?0:1],indices=[];
   target.mesh.visible=false;
   for(let i=0;i<pos.count;i++){
    let best=Infinity;
    for(let k=0;k<target.rest.length;k+=3){
     const dist=(pos.getX(i)-target.rest[k])**2+(pos.getY(i)-target.rest[k+1])**2+(pos.getZ(i)-target.rest[k+2])**2;
     if(dist<best){best=dist;indices[i]=k}
    }
   }
   venueNets.push({pos,indices,origin:pos.array.slice(),target})
  }
 }
}
// Sample the imported triangles on the same height grid used by boots and ball.
function fitSurface(geo){
 const xyz=geo.attributes.position,ids=geo.index.array;
 for(let i=0;i<ids.length;i+=3){
  const a=ids[i],b=ids[i+1],c=ids[i+2];
  const x=xyz.getX(a),z=xyz.getZ(a);
  const u=xyz.getX(b)-x,v=xyz.getZ(b)-z,s=xyz.getX(c)-x,t=xyz.getZ(c)-z;
  const det=u*t-v*s;if(Math.abs(det)<1e-8)continue;
  const left=Math.max(0,Math.ceil((32+x+Math.min(0,u,s))*4)),right=Math.min(grid,(32+x+Math.max(0,u,s))*4);
  const top=Math.max(0,Math.ceil((32+z+Math.min(0,v,t))*4)),bottom=Math.min(grid,(32+z+Math.max(0,v,t))*4);
  for(let j=top;j<=bottom;j++)for(let k=left;k<=right;k++){
   const dx=k*.25-32-x,dz=j*.25-32-z;
   const h=(dx*t-dz*s)/det,l=(dz*u-dx*v)/det;
   if(h>=-1e-5&&l>=-1e-5&&h+l<=1.00001)pitchVertices.setY(j*(grid+1)+k,(1-h-l)*xyz.getY(a)+h*xyz.getY(b)+l*xyz.getY(c))
  }
 }
}
function updateVenueNets(){
 for(const {pos,indices,origin,target} of venueNets){
  for(let i=0;i<indices.length;i++)for(let j=0;j<3;j++){
   const k=indices[i]+j;pos.array[3*i+j]=origin[3*i+j]+target.xyz[k]-target.rest[k]
  }
  pos.needsUpdate=true
 }
}
