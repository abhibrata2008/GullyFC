"use strict";
option(84,'Pitch wear');
option(86,'Chalked grass');
// R = exposed earth, G = growth variation, B = stud scuffs.
// Texture coordinates run from -32 to 32 metres along both axes.
const turfSize=512,texels=turfSize/64;
function turfMap(){
 const map=new T.DataTexture(new Uint8Array(turfSize*turfSize*4),turfSize,turfSize);
 map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;return map
}
const historyMap=turfMap();
const turfUniforms={chalkMap:{value:chalkMap},chalkOn:{value:1},historyMap:{value:historyMap},wearOn:{value:1}};
let turfSeed=4719;
function turfRandom(){turfSeed=turfSeed*16807%2147483647;return turfSeed/2147483647}
function scar(x,z,dx,dz,length,width,amount){
 const pixels=historyMap.image.data;
 const ix=(x+32)*texels,iz=(z+32)*texels,reach=Math.ceil(length*texels);
 for(let j=Math.max(0,Math.floor(iz)-reach);j<=Math.min(turfSize-1,iz+reach);j++)
 for(let i=Math.max(0,Math.floor(ix)-reach);i<=Math.min(turfSize-1,ix+reach);i++){
  const u=(i+.5-ix)/texels,v=(j+.5-iz)/texels;
  const weight=1-((u*dx+v*dz)/length)**2-((u*dz-v*dx)/width)**2;
  if(weight<=0)continue;
  const k=4*(j*turfSize+i)+2;
  pixels[k]=Math.min(255,pixels[k]+weight*amount*(.56+.44*turfRandom()))
 }
 historyMap.needsUpdate=true
}
function makeWear(){
 const pixels=historyMap.image.data;
 for(let i=0;i<pixels.length;i+=4){
  const x=((i/4)%turfSize+.5)/texels-32,z=(Math.floor(i/4/turfSize)+.5)/texels-32;
  const patch=.36*sin(x*.87+sin(z*1.31))+.27*sin(z*.6+x*.52)+.18*cos(x*3.4-z*2.1)+.19*sin(z*5+x*7);
  const noise=turfRandom()-.5;
  const goal=Math.exp(-((x/3.4)**2+((Math.abs(z)-Z+1.18)/2.05)**2));
  const centre=Math.exp(-.22*(x*x+z*z));
  const spot=Math.exp(-1.85*(x*x+(Math.abs(z)-Z+5)**2));
  const worn=1.22*goal+.66*centre+.7*spot+patch*.24+noise*.35;
  pixels[i]=255*T.MathUtils.smoothstep(worn,.17,1.13);
  pixels[i+1]=255*T.MathUtils.clamp(.5+patch*.53+noise*.15,0,1);
  pixels[i+3]=255
 }
 for(let n=0;n<620;n++){
  const tight=n<310,angle=turfRandom()*pi;
  scar((turfRandom()-.5)*(tight?10:2*X),(turfRandom()-.5)*(tight?9:2*Z)+(tight?(n%2?1:-1)*(Z-2.5):0),
   sin(angle),cos(angle),.18+turfRandom()*.32,.084+turfRandom()*.06,60+turfRandom()*166)
 }
}
makeWear();
const originalTurf=historyMap.image.data.slice();
function resetTurf(){
 resetTracks();
 historyMap.image.data.set(originalTurf);historyMap.needsUpdate=true;
}
function turfStep(dt){
 turfUniforms.chalkOn.value=Number(features[86]);
 turfUniforms.wearOn.value=Number(features[84]);
 interact(dt);
 if(restart||paused||mode!=='play')return;
 for(const p of players){
  for(const f of p.motion.feet){
   if(f.locked&&!f.wasPlanted&&p.vel.lengthSq()>13&&features[84])
    scar(f.anchor.x,f.anchor.z,p.dir.x,p.dir.z,.2,.095,p.cut?176:58);
   f.wasPlanted=f.locked
  }
 }
}
function turfShader(shader,canopy){
 Object.assign(shader.uniforms,turfUniforms);
 const declarations='uniform sampler2D historyMap,tracks,chalkMap;uniform float wearOn,interactOn;uniform float chalkOn;\n'+(canopy?'':'varying float bladeHeight;\n');
 if(!canopy){
  shader.vertexShader=declarations+shader.vertexShader.replace('vec2 tangent=',`
   bladeHeight=position.y;
   vec4 pressed=texture2D(tracks,root/64.+.5);
   float bendAmount=pressed.r*interactOn;
   vec2 forceDir=normalize(pressed.gb*2.-1.+vec2(.001));
   transformed.xz=mix(transformed.xz,position.xz+vec2(dot(axisX,forceDir),dot(axisZ,forceDir))*.89*position.y,bendAmount);
   transformed.y*=1.-.83*bendAmount;
   vec3 history=texture2D(historyMap,root/64.+.5).rgb;
   transformed*=1.-wearOn*clamp(history.r*.84+history.b*.56,0.,.97);
   vec2 tangent=`)
 }
 shader.fragmentShader=declarations+shader.fragmentShader.replace('#include <color_fragment>',`
  #include <color_fragment>
  vec3 marks=texture2D(historyMap,vGround/64.+.5).rgb;
  float gouge=texture2D(tracks,vGround/64.+.5).a*interactOn;
  float worn=clamp(marks.r+.87*marks.b,0.,1.);
  vec3 soil=mix(vec3(.34,.195,.08),vec3(.16,.082,.035),marks.b);
  vec3 growthColor=diffuseColor.rgb*mix(vec3(.69,.84,.76),vec3(1.45,1.12,.92),marks.g);
  diffuseColor.rgb=mix(diffuseColor.rgb,mix(growthColor,soil,worn*.94),wearOn);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.14,.078,.029),gouge*.87);
  // The blade's root keeps its coverage through wind and trampling.
  float powder=texture2D(chalkMap,vec2(.5)+vGround*vec2(1.,-1.)/64.).a;
  float grain=fract(sin(dot(floor(vGround*174.),vec2(17.91,48.57)))*15623.23);
  float pigment=powder*(1.-.75*gouge)*(1.-wearOn*marks.b*.44);
  ${canopy?`
   float coat=mix(.92*powder,pigment*(.66+.23*grain),chalkOn);
  `:`
   float coat=chalkOn*pigment*(.83+.17*grain)*smoothstep(.04,.6,bladeHeight);
  `}
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.94,.928,.815),coat);
 `)
}

option(85,'Turf interaction');
const tracks=turfMap(),bent=new Set();
turfUniforms.tracks={value:tracks};turfUniforms.interactOn={value:1};
const chunks=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:1}),96);
chunks.frustumCulled=false;chunks.count=0;scene.add(chunks);
const flying=[],chunkPose=new T.Object3D();
let trackClock=0;
function resetTracks(){
 tracks.image.data.fill(0);tracks.needsUpdate=true;
 bent.clear();flying.length=chunks.count=0;trackClock=0
}
function pressGrass(x,z,dir,radius,slide){
 const data=tracks.image.data,u=(x+32)*texels,v=(z+32)*texels,r=radius*texels;
 for(let j=Math.max(0,Math.floor(v-r));j<Math.min(turfSize,v+r);j++)
 for(let i=Math.max(0,Math.floor(u-r));i<Math.min(turfSize,u+r);i++){
  const w=1-((i+.5-u)**2+(j+.5-v)**2)/(r*r);
  if(w<=0)continue;
  const k=(j*turfSize+i)*4;
  data[k]=Math.max(data[k],w*255);data[k+1]=127+126*dir.x;data[k+2]=127+126*dir.z;
  if(slide)data[k+3]=Math.max(data[k+3],w*(112+140*turfRandom()));
  bent.add(k)
 }
}
function scatter(point,dir,n){
 for(let i=0;i<n&&flying.length<96;i++){
  const sideways=turfRandom()*3.6-1.8;
  const speed=-.35-turfRandom()*2.7;
  flying.push({
   pos:new V(point.x,groundHeight(point.x,point.z)+.06,point.z),
   vel:new V(dir.x*speed-dir.z*sideways,1.2+turfRandom()*2.25,dir.z*speed+dir.x*sideways),
   size:.017+.035*turfRandom(),angle:pi*turfRandom(),
   color:new T.Color(turfRandom()<.48?0x704324:0x597e26)
  })
 }
}
function interact(dt){
 const on=features[85];turfUniforms.interactOn.value=Number(on);chunks.visible=on;
 if(paused)return;
 trackClock+=dt;
 const stamp=trackClock>=.042,hadBends=bent.size>0;
 if(stamp){
  for(const k of bent){
   const data=tracks.image.data;
   data[k]=Math.max(0,data[k]-trackClock*(data[k+3]?29:215));
   if(!data[k])bent.delete(k)
  }
  trackClock=0
 }
 if(on&&!restart&&mode==='play')for(const p of players){
  const a=p.action;
  if(a?.kind==='slide'&&a.age<.62){
   const dir=a.line||p.dir;
   if(!a.lastMark||a.lastMark.distanceTo(p.pos)>.075){
    const from=a.lastMark||p.pos,steps=Math.max(1,Math.ceil(from.distanceTo(p.pos)/.09));
    for(let i=1;i<=steps;i++){
     const point=from.clone().lerp(p.pos,i/steps);
     pressGrass(point.x,point.z,dir,.34,true)
    }
    a.lastMark=p.pos.clone();scatter(p.pos,dir,3)
   }
  }
  if(p.warp&&p.warp.time>=0&&!p.warp.turf){
   scatter(p.warp.touch,p.dir,p.warp.pass?3:10);p.warp.turf=true
  }
  if(p.cut&&!p.cut.turf){scatter(p.cut.mark,p.dir,5);p.cut.turf=true}
  if(stamp)for(const f of p.motion.feet)if(f.locked)pressGrass(f.anchor.x,f.anchor.z,p.dir,.21,false)
 }
 if(stamp&&(hadBends||bent.size))tracks.needsUpdate=true;
 for(let i=flying.length-1;i>=0;i--){
  const c=flying[i];c.vel.y-=9.81*dt;c.pos.addScaledVector(c.vel,dt);
  if(c.pos.y<groundHeight(c.pos.x,c.pos.z))flying.splice(i,1)
 }
 chunks.count=flying.length;
 flying.forEach((c,i)=>{
  c.angle+=dt*15;chunkPose.position.copy(c.pos);chunkPose.rotation.set(c.angle,c.angle*.8,0);
  chunkPose.scale.set(c.size,c.size*.52,c.size*1.36);chunkPose.updateMatrix();
  chunks.setMatrixAt(i,chunkPose.matrix);chunks.setColorAt(i,c.color)
 });
 if(chunks.count){chunks.instanceMatrix.needsUpdate=true;chunks.instanceColor.needsUpdate=true}
}
