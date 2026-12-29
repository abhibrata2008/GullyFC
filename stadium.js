"use strict";
const terraces=group(),audience=[],fanTime={value:0},cheer={value:0};
let stadiumSeed=773;
function stadiumRand(){stadiumSeed=stadiumSeed*16807%2147483647;return stadiumSeed/2147483647}
function supporterGeometry(){
 const verts=[],parts=[],indices=[];
 function block(id,x,y,z,w,h,d){
  const n=verts.length/3;
  for(let i=0;i<8;i++){
   verts.push(x+(i&1?.5:-.5)*w,y+(i&2?.5:-.5)*h,z+(i&4?.5:-.5)*d);parts.push(id)
  }
  for(const i of [4,5,7,4,7,6,0,2,3,0,3,1,0,4,6,0,6,2,1,3,7,1,7,5,2,6,7,2,7,3,0,1,5,0,5,4])indices.push(n+i)
 }
 block(0,0,1.14,0,.39,.59,.23);
 block(1,0,1.575,.016,.219,.269,.228);
 block(2,0,1.71,0,.236,.095,.24);
 for(const s of [-1,1]){
  block(3,s*.104,.68,0,.158,.45,.189);
  block(4,s*.104,.224,0,.136,.448,.15);
  block(5,s*.24,1.075,.025,.104,.59,.118);
  block(6,s*.24,.78,.025,.1,.115,.11)
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 geo.setAttribute('part',new T.Float32BufferAttribute(parts,1));geo.setIndex(indices);
 return geo
}
const supporterMat=new T.ShaderMaterial({
 uniforms:{fanTime,cheer,daylight:{value:1}},
 vertexShader:`
 attribute float part;
 attribute vec4 personality;
 uniform float fanTime,cheer;
 varying vec3 tint;
 void main(){
  vec3 v=position;
  float phase=personality.x*6.283;
  float t=fanTime*(1.+personality.y*.42)+phase;
  float celebrate=smoothstep(personality.y*.32,.45+personality.y*.32,cheer);
  float stand=max(celebrate,smoothstep(.21,.54,sin(t*.35+phase)));
  float sit=1.-stand;
  vec3 skin=mix(vec3(.19,.063,.033),vec3(.87,.51,.30),personality.z);
  tint=instanceColor;
  if(part==1.||part==6.)tint=skin;
  if(part==2.){tint=personality.w>.85?instanceColor:vec3(.041,.025,.02);v.y+=.05*personality.w;}
  if(part==3.||part==4.)tint=vec3(.028,.045,.078)+.072*personality.y;
  if(part==3.){
   float a=sit*1.41;
   v.yz=mat2(cos(a),-sin(a),sin(a),cos(a))*(v.yz-vec2(.9,0.))+vec2(.9,0.);
  }
  if(part==4.){v.z+=.44*sit;v.y+=.38*sit;}
  if(part>=5.){
   float side=sign(v.x);
   float wave=smoothstep(.75,.98,sin(t*.54+side*phase*1.84));
   float a=.16+max(wave,celebrate)*(2.44+.33*sin(6.*t+side))+.17*sit;
   v.xy=mat2(cos(a),side*sin(a),-side*sin(a),cos(a))*(v.xy-vec2(side*.24,1.37))+vec2(side*.24,1.37);
  }
  v.y-=.38*sit;
  v.x+=max(0.,v.y-.7)*sin(2.*t)*.061;
  v.y+=celebrate*.23*abs(sin(t*5.));
  tint*=.68+.21*personality.x+.15*v.y;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(v,1.);
 }`,
 fragmentShader:`
 varying vec3 tint;
 uniform float daylight;
 void main(){gl_FragColor=vec4(tint*daylight,1.);}
 `
});
function addCrowd(parent,locations){
 const geo=supporterGeometry(),mesh=new T.InstancedMesh(geo,supporterMat,locations.length);
 const traits=[],temp=new T.Object3D();
 const colors=[0xead6bb,0x167b91,0xc6372e,0xf8d457,0xfbf2de,0x293353,0x3a7959,0xe17f35,0x8ab345];
 locations.forEach(([x,y,z],i)=>{
  temp.position.set(x,y,z);temp.rotation.y=(stadiumRand()-.5)*.5;
  temp.scale.set(.8+.26*stadiumRand(),.81+.24*stadiumRand(),1);temp.updateMatrix();
  mesh.setMatrixAt(i,temp.matrix);
  mesh.setColorAt(i,new T.Color(colors[Math.floor(stadiumRand()*colors.length)]));
  for(let k=0;k<4;k++)traits.push(stadiumRand())
 });
 geo.setAttribute('personality',new T.InstancedBufferAttribute(new Float32Array(traits),4));
 parent.add(mesh);audience.push(mesh)
}
function fillTerraces(){
 const end=[];
 for(let row=0;row<4;row++)for(let j=-17;j<=17;j++)if(Math.abs(j)%10)end.push([j*.58,1.62+row*.43,-Z-4.3-row*.76]);
 addCrowd(terraces,end);
 for(const s of [-1,1]){
  const stand=group(terraces,s*(X+4),0,0);stand.rotation.y=-s*pi/2;
  const seats=[],half=Math.floor((Z-1)/.6);
  for(let row=0;row<14;row++){
   const y=1.64+row*.43,z=-.79*row;
   const gap=s===1&&row<6?2.72:0;
   for(const sign of [-1,1]){
    const width=half*.61-gap,x=sign*(gap+width/2);
    box(stand,0x535d69,x,y-.23,z,width,.46,.81);
    box(stand,row%4===0?0x198586:0x173b4a,x,y+.24,z,width,.4,.41)
   }
   for(let j=-half;j<=half;j++)if(j%15&&!(s===1&&Math.abs(j)<=4&&row<6))seats.push([j*.6,y,z])
  }
  addCrowd(stand,seats)
 }
}
function updateStadium(dt){
 animateStaff();
 terraces.visible=features[87];fanTime.value=elapsed;
 venue.visible=features[88];boardMap.offset.x=features[88]?elapsed*.059%1:0;
 cheer.value=catchState?Math.min(1,catchState.age*2.5):Math.max(0,cheer.value-dt*1.7)
}

const venue=group();
let boardMap;
function architecture(){
 const beams=[],lights=[];
 function beam(x,y,z,w,h,d,color,angle=0,lit=false){
  const obj=new T.Object3D();obj.position.set(x,y,z);obj.rotation.x=angle;obj.scale.set(w,h,d);obj.updateMatrix();
  (lit?lights:beams).push([obj.matrix,new T.Color(color)])
 }
 const steel=0x344455,accent=0x1d7b82;
 for(const s of [-1,1]){
  const side=group(venue,s*X,0,0);side.rotation.y=-s*pi/2;
  const length=2*Z;
  beam(0,11,-10,length,.18,12,0x47596a);
  beam(0,10.7,-4,length,.62,.18,accent);
  beam(0,10.34,-4,length,.085,.18,0xf0e6bc);
  for(let j=-Z+2;j<=Z;j+=5){
   beam(j,5.4,-15.3,.21,10.8,.25,steel);
   beam(j,10.44,-10,.15,.36,11.8,steel);
   beam(j,9.74,-10,.12,.14,11.8,steel,.13);
   for(let u=-3;u<=3;u++)beam(j+u*.34,10.08,-4,.26,.18,.15,0xfff2d1,.35,true)
  }
  if(s===1){
   for(const k of [-1,1]){
    beam(k*2.61,1.8,-5.85,.2,3.6,6.3,steel);
    beam(k*2.45,1.68,-2.76,.13,3.36,.16,0xbbff49);
    beam(k*2.45,2.74,-5.6,.13,.05,5.5,0xffdfb4,0,true)
   }
   beam(0,1.75,-8.55,5.2,3.5,.18,0x09101b);
   beam(0,.02,-5,5.2,.06,7,0x304357);
   beam(0,3.45,-5.9,5.55,.23,6.45,steel);
   beam(0,3.31,-2.74,5.1,.11,.16,0xe9ffc7,0,true);
   for(const k of [-1,1]){
    beam(k*8,1,-2.84,6,2,.14,steel);
    beam(k*8,2.18,-2.2,6.2,.15,1.69,accent,-.19);
    for(const end of [-1,1])beam(k*8+end*3,1,-2.2,.14,2,1.45,steel);
    for(let n=-3;n<=3;n++){
     beam(k*8+n*.74,.48,-2.17,.59,.19,.56,0x182737);
     beam(k*8+n*.74,.91,-2.46,.58,.84,.13,k<0?0xaac832:0xd13c25,-.14)
    }
   }
  }
  const panels=s<0?[[0,2*Z-1]]:[[-(Z+12)/2,Z-12],[(Z+12)/2,Z-12]];
  for(const [x,width] of panels){
   const mat=new T.MeshStandardMaterial({map:boardMap,roughness:.26});reflectivePanel(mat);
   const geo=new T.PlaneGeometry(width,1.1);
   for(let i=0;i<4;i++)geo.attributes.uv.setX(i,geo.attributes.uv.getX(i)*width/14);
   const ad=new T.Mesh(geo,mat);ad.position.set(x,.77,-2.74);side.add(ad)
  }
  for(const [items,mat] of [[beams,new T.MeshStandardMaterial({roughness:.52,metalness:.32})],[lights,new T.MeshBasicMaterial({color:new T.Color(5,5,5)})]]){
   const mesh=new T.InstancedMesh(cube,mat,items.length);
   items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)});
   mesh.castShadow=items===beams;side.add(mesh);items.length=0
  }
 }
}

const staffGroup=group(),crew=[];
function recruit(role,x,z){
 const root=group(staffGroup,x,0,z);
 const photo=role==='photo',vest=role==='steward',height=photo?.65:.95;
 const skin=pickStaff([0xb97851,0x965333,0xe7ae83,0x693522]);
 const shirt=photo?0x37518a:vest?0xff7514:0x14243a;
 const dark=0x172032;
 function block(col,px,py,pz,w,h,d){
  const part=box(root,col,px,py,pz,w,h,d);
  part.castShadow=false;return part
 }
 block(shirt,0,height+.27,0,.39,.56,.232);
 block(vest?0xf6f2d8:0x24394a,0,height+.18,0,.403,.077,.24);
 block(skin,0,height+.69,0,.219,.267,.22);
 block(dark,0,height+.84,0,.24,.094,.24);
 if(vest||photo)block(dark,0,height+.813,.11,.245,.026,.181);
 const arms=[];
 for(const s of [-1,1]){
  const x=s*.109;
  block(dark,x,height*.5,photo?.03:0,.163,height,.19);
  block(0x1a2129,x,.062,.059,.174,.122,.29);
  const arm=block(shirt,s*.251,height+.28,0,.117,.44,.137);
  const hand=block(skin,s*.25,height+.05,0,.105,.18,.109);
  arms.push({arm,hand,s})
 }
 let flash=null;
 if(photo){
  block(dark,0,height+.68,.189,.32,.211,.14);
  block(0xd7d6c9,0,height+.66,.389,.161,.16,.32);
  block(dark,0,height+.66,.553,.177,.18,.07);
  flash=block(0xffffff,0,height+.846,.213,.121,.086,.087);
  flash.material=flashMaterial
 }
 crew.push({root,role,arms,flash,height,x,z,phase:stadiumRand()*6})
}
const flashMaterial=new T.MeshBasicMaterial({color:new T.Color(14,13,11)});
function pickStaff(colors){return colors[Math.floor(stadiumRand()*colors.length)]}
function staffSetup(){
 for(const s of [-1,1]){
  for(const x of [-8,-4.7,5.6,9.6])recruit('photo',x,s*(Z+2.15));
  for(const f of [-.8,-.58,.58,.8])recruit('steward',s*(X+1.9),Z*f);
  recruit('coach',X+.84,s*8)
 }
 // Instance the articulated parts by material, keeping the transforms for animation.
 for(const c of crew){
  c.parts=c.root.children.slice();c.root.visible=false
 }
 for(const flash of [false,true]){
  const count=crew.reduce((n,c)=>n+c.parts.filter(m=>(m.material===flashMaterial)===flash).length,0);
  const batch=new T.InstancedMesh(cube,flash?flashMaterial:new T.MeshStandardMaterial({roughness:.77}),count);
  batch.frustumCulled=false;staffGroup.add(batch);
  if(flash)crew.flashes=batch;else crew.bodies=batch
 }
}
function animateStaff(){
 staffGroup.visible=features[89];if(!staffGroup.visible)return;
 crew.bodies.count=crew.flashes.count=0;
 for(const c of crew){
  const {root,role,arms,height,phase}=c,t=elapsed+phase;
  const photo=role==='photo',coach=role==='coach';
  if(coach)root.position.z=c.z+1.72*sin(t*1.12);
  const facing=role==='steward'?0:bp.z;
  root.rotation.y=Math.atan2((role==='steward'?0:bp.x)-c.x,facing-root.position.z);
  for(const {arm,hand,s} of arms){
   const a=photo?1.84:coach&&s>0?.27+1.68*smoothPulse(t):.14+.12*sin(t*3+s);
   arm.rotation.x=-a;arm.position.set(s*.245,height+.46-.21*cos(a),.21*sin(a));
   hand.rotation.x=-a;hand.position.set(s*.234,height+.46-.48*cos(a),.48*sin(a))
  }
  root.updateMatrixWorld(true);
  if(camera.position.distanceTo(root.position)<2.6)continue;
  for(const part of c.parts){
   const flash=part===c.flash;
   if(flash&&(t*1.29)%(catchState?3.2:12)>.085)continue;
   const batch=flash?crew.flashes:crew.bodies,i=batch.count++;
   batch.setMatrixAt(i,part.matrixWorld);
   if(!flash)batch.setColorAt(i,part.material.color)
  }
 }
 crew.bodies.instanceMatrix.needsUpdate=crew.flashes.instanceMatrix.needsUpdate=true;
 if(crew.bodies.instanceColor)crew.bodies.instanceColor.needsUpdate=true
}
function smoothPulse(t){return T.MathUtils.smoothstep(sin(t*1.68),-.35,.6)}

const clothTime={value:0},skySetting={value:1};
let skyMode=-1,lastHDR,cloudDome;
function skySetup(){
 const cloth=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.83});
 cloth.onBeforeCompile=s=>{
  s.uniforms.waveTime=clothTime;
  s.vertexShader='uniform float waveTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float gust=waveTime*4.1+modelMatrix[3].x*.33+modelMatrix[3].z;
   transformed.z+=uv.x*(.085*sin(uv.x*8.-gust)+.036*cos(uv.y*4.+gust));
   transformed.y+=uv.x*.038*sin(gust*1.7-uv.x*6.);
  `)
 };
 const flag=new T.PlaneGeometry(1,.62,13,5);flag.translate(.5,0,0);
 for(const s of [-1,1])for(const e of [-1,1]){
  for(let i=0;i<4;i++){
   const corner=i===0;
   const x=corner?s*X:s*(X+4),z=corner?e*Z:e*(i*Z/4);
   const y=corner?1.28:11.9;
   if(!corner)box(venue,0x445464,x,11.65,z,.057,1.8,.057);
   const m=cloth.clone();m.onBeforeCompile=cloth.onBeforeCompile;
   m.color.setHex(corner?0xff4a1e:(i%2?0xbbee37:0x168888));
   const f=new T.Mesh(flag,m);f.position.set(x,y,z);
   f.scale.setScalar(corner?.42:1.66);f.rotation.y=corner?.29:1.28;
   (corner?scene:venue).add(f)
  }
 }
 cloudDome=new T.Mesh(sky.geometry,new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{phase:clothTime,setting:skySetting,env:{value:null},hdr:{value:false}},
  vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`
  varying vec3 ray;
  uniform float phase,setting;
  uniform bool hdr;
  uniform sampler2D env;
  float hash(vec2 p){return fract(sin(dot(p,vec2(39.7,73.3)))*18972.53);}
  float noise(vec2 v){
   vec2 f=fract(v),i=floor(v);f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  void main(){
   vec3 d=normalize(ray);
   float h=smoothstep(.0,.7,d.y);
   vec2 p=d.xz*1.2/max(.16,d.y+.17)+phase*vec2(.028,.009);
   float clouds=smoothstep(.4,.77,.56*noise(p)+.29*noise(p*2.16)+.15*noise(p*5.4));
   vec3 base=mix(vec3(1.08,1.38,1.64),vec3(.065,.32,.82),h);
   vec3 cloud=vec3(1.8,1.68,1.58);
   if(setting==1.){
    base=mix(vec3(.36,.69,1.05),vec3(.055,.28,.68),sqrt(h));
    cloud=vec3(1.38,1.29,1.18);clouds*=.64;
   }else if(setting==2.){
    base=mix(vec3(.057,.068,.15),vec3(.003,.009,.031),h);
    cloud=vec3(.061,.082,.14);
   }
   if(hdr&&setting!=2.){
    vec2 uvSky=vec2(atan(d.z,d.x)*.15915494+.5,asin(max(.005,d.y))*.31830989+.5);
    vec3 clearSky=texture2D(env,uvSky).rgb;
    base=clearSky*(setting==1.?vec3(.89,.78,.67):vec3(1.));
    clouds=0.;
   }
   gl_FragColor=vec4(mix(base,cloud,clouds*.83),1.);
  }`
 }));
 cloudDome.renderOrder=-10;cloudDome.frustumCulled=false;scene.add(cloudDome)
}
function weather(){
 const living=features[90],modeId=living?matchDefaults.daytime:1;
 clothTime.value=living?elapsed:0;
 skySetting.value=modeId;
 cloudDome.position.copy(camera.position);cloudDome.visible=living;
 const u=cloudDome.material.uniforms;
 u.hdr.value=!!sunset&&features[77];u.env.value=sunset||null;
 sky.visible=!living&&!u.hdr.value;
 scene.background=(!living&&u.hdr.value)?sunset:null;
 if(skyMode===modeId&&lastHDR===features[77])return;
 skyMode=modeId;lastHDR=features[77];
 sun.position.set(-12,[37,21,34][skyMode],[-19,-35,-16][skyMode]);
 sun.intensity=[3.05,2.35,1.28][skyMode];
 sun.color.setHex([0xfff5e5,0xffebc9,0xc4dcff][skyMode]);
 ambient.intensity=(features[77]?.52:1.68)*[1.32,1,.72][skyMode];
 scene.fog.color.setHex([0xd2e5ff,0xffe2ba,0x1a2445][skyMode]);
 supporterMat.uniforms.daylight.value=[.95,.78,.44][skyMode];
 scene.traverse(o=>{if(o.material?.isMeshStandardMaterial)o.material.envMapIntensity=[.61,.57,.14][skyMode]})
}
