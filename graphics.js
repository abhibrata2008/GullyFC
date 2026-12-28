"use strict";
option(76,'PBR materials');
const finish={value:1},metalwork=[],leather=[],pbrGlass=[];
function buildStand(){
 const steel=new T.MeshStandardMaterial({color:0x698098,metalness:.78,roughness:.31});
 metalwork.push(steel);
 const led=new T.MeshStandardMaterial({color:0xffffff,emissive:0xffedcc,emissiveIntensity:7});
 const glass=new T.MeshStandardMaterial({color:0x799ead,metalness:.22,roughness:.12});
 pbrGlass.push(glass);
 const seats=new T.MeshStandardMaterial({color:0x257879,roughness:.46});
 const steps=new T.MeshStandardMaterial({color:0x95938b});
 const batches=new Map();
 function panel(mat,x,y,z,w,h,d){
  if(!batches.has(mat))batches.set(mat,[]);
  batches.get(mat).push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,-Z-z))
 }
 for(const x of [-13,13]){
  panel(steel,x,7.62,2.86,1.96,.83,.15);
  for(let j=-3;j<=3;j++)for(let k=-1;k<=1;k++)
   panel(led,x+j*.262,7.62+k*.246,2.76,.196,.178,.07)
 }
 for(let row=0;row<4;row++){
  const y=1.62+row*.43,z=4.3+row*.76;
  panel(steps,0,y-.17,z,21,.34,.78);
  for(let j=-17;j<=17;j++)if(Math.abs(j)%10!==0){
   panel(seats,j*.58,y+.33,z,.48,.09,.45);
   panel(seats,j*.58,y+.55,z+.2,.48,.5,.075)
  }
 }
 for(let i=-5;i<=5;i++){
  panel(steel,i*2,3.6,7,.12,7.2,.12);
  panel(steel,i*2,6.85,5,.09,.25,4.9);
  if(i<5)panel(glass,i*2+1,4.85,7,1.91,1.6,.05)
 }
 panel(steel,0,6.72,2.75,21,.22,.13);
 for(let j=0;j<9;j++)panel(steel,0,7,3+j*.5,21,.09,.44);
 for(const [mat,matrices] of batches){
  const mesh=new T.InstancedMesh(cube,mat,matrices.length);
  matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh)
 }
}
function initGraphics(){
 buildStand();fillTerraces();buildBoards();architecture();staffSetup();skySetup();buildDust();initShadows();setupSky();
 const grain=texture(128,128,c=>{
  for(let i=0;i<16384;i++){
   const v=105+Math.floor(48*(.5+.5*sin(i*253.75)));
   c.fillStyle='rgb('+v+','+v+','+v+')';c.fillRect(i%128,i>>7,1,1)
  }
 });
 grain.colorSpace=T.NoColorSpace;grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(5,3);
 shell.material.bumpMap=grain;
 for(const p of players)for(const [,,foot] of p.legs)foot.traverse(o=>{if(o.isMesh)leather.push(o.material)});
}
let lastFinish;
function updateMaterials(){
 if(lastFinish===features[76])return;
 lastFinish=features[76];finish.value=Number(lastFinish);
 for(const mat of leather)mat.roughness=lastFinish?.36:.68;
 for(const mat of metalwork){mat.metalness=lastFinish?.78:0;mat.roughness=lastFinish?.31:.9}
 shell.material.roughness=lastFinish?.44:.92;shell.material.bumpScale=lastFinish?.004:0;
 field.material.roughness=lastFinish?.68:1;
 turfTiles[0].material.roughness=lastFinish?.72:1
}
function renderMatch(dt){
 dust.visible=features[81];dust.position.x=sin(elapsed*.21)*.65;
 updateStadium(dt);updateMaterials();updateSky();weather();followShadows();
 present(dt)
}

function decodeSunset(){
 const file=atob(sunsetRGBE),w=1024,h=512;
 let pos=file.indexOf('+X 1024\n')+8;
 const data=new Uint16Array(w*h*4),scan=new Uint8Array(w*4);
 // Rotate the capture in longitude to put the sunset over the stand.
 for(let y=0;y<h;y++){
  pos+=4;
  for(let i=0;i<scan.length;){
   const n=file.charCodeAt(pos++);
   if(n>128){scan.fill(file.charCodeAt(pos++),i,i+n-128);i+=n-128}
   else for(let j=0;j<n;j++)scan[i++]=file.charCodeAt(pos++)
  }
  for(let x=0;x<w;x++){
   const scale=2**(scan[3*w+x]-136),k=((h-1-y)*w+((x+625)%w))*4;
   for(let c=0;c<3;c++)data[k+c]=T.DataUtils.toHalfFloat(Math.min(65000,scan[c*w+x]*scale));
   data[k+3]=15360
  }
 }
 return {data}
}
option(77,'HDR sky lighting');
const ambient=scene.children.find(o=>o.isHemisphereLight);
let sunset,ibl,previousSky;
function setupSky(){
 if(!renderer.getContext)return;
 const {data}=decodeSunset();
 sunset=new T.DataTexture(data,1024,512,T.RGBAFormat,T.HalfFloatType);
 sunset.mapping=T.EquirectangularReflectionMapping;
 sunset.magFilter=sunset.minFilter=T.LinearFilter;sunset.needsUpdate=true;
 const generator=new T.PMREMGenerator(renderer);
 ibl=generator.fromEquirectangular(sunset);generator.dispose();
}
function updateSky(){
 if(!sunset||previousSky===features[77])return;
 previousSky=features[77];
 sky.visible=!previousSky;scene.background=previousSky?sunset:null;
 scene.environment=previousSky?ibl.texture:null;
 ambient.intensity=previousSky?.52:1.68;
 scene.traverse(o=>{if(o.material?.isMeshStandardMaterial)o.material.envMapIntensity=.57})
}

option(78,'Cascaded soft shadows');
let closeSun;
function initShadows(){
 closeSun=new T.DirectionalLight(sun.color,0);
 closeSun.castShadow=true;scene.add(closeSun,closeSun.target);
 Object.assign(closeSun.shadow.camera,{left:-9,right:9,bottom:-9,top:9,near:.5,far:90});
 closeSun.shadow.mapSize.set(1024,1024);closeSun.shadow.normalBias=.012;closeSun.shadow.bias=-.00016;
 // Three r160 sorts both shadow-casting directional lights in insertion order.
 // Reuse their depth maps, shading the direct sun only once.
 const chunk=T.ShaderChunk;
 chunk.shadowmap_pars_fragment+=`
 #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS == 2
 float closeFilter(sampler2D depths,vec3 uvz){
  vec2 texel=vec2(1./1024.);
  float blocker=unpackRGBAToDepth(texture2D(depths,uvz.xy));
  float radius=clamp((uvz.z-blocker)*185.,.55,3.25);
  vec2 a=radius*texel*vec2(.81,.34),b=vec2(-a.y,a.x);
  float z=uvz.z-.00016;
  return .2*(texture2DCompare(depths,uvz.xy,z)+texture2DCompare(depths,uvz.xy+a,z)
   +texture2DCompare(depths,uvz.xy-a,z)+texture2DCompare(depths,uvz.xy+b,z)+texture2DCompare(depths,uvz.xy-b,z));
 }
 #endif
 `;
 chunk.lights_fragment_begin=chunk.lights_fragment_begin.replace(/directLight\.color \*= .*getShadow\( directionalShadowMap.*;/,old=>`
 #if NUM_DIR_LIGHT_SHADOWS == 2
 #if UNROLLED_LOOP_INDEX == 0
 if(receiveShadow){
  vec3 uvz=vDirectionalShadowCoord[1].xyz;
  float blend=smoothstep(.38,.49,max(abs(uvz.x-.5),abs(uvz.y-.5)));
  float farShadow=1.,nearShadow=1.;
  if(blend>0.)farShadow=getShadow(directionalShadowMap[0],directionalLightShadow.shadowMapSize,directionalLightShadow.shadowBias,1.,vDirectionalShadowCoord[0]);
  if(blend<1.)nearShadow=closeFilter(directionalShadowMap[1],uvz);
  directLight.color*=mix(nearShadow,farShadow,blend);
 }
 #endif
 #else
 ${old}
 #endif
 `)
}
function followShadows(){
 closeSun.visible=features[78];
 const focus=closeSun.target.position;
 focus.copy(active.pos);
 if(drill)focus.copy(bp);
 focus.multiplyScalar(48).round().multiplyScalar(1/48);
 closeSun.position.copy(focus).add(sun.position)
}

function reflectivePanel(mat){
 mat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','#include <opaque_fragment>\ngl_FragColor.a=.65;')};
}
function buildBoards(){
 reflectivePanel(pbrGlass[0]);
 const art=texture(2048,128,c=>{
  for(let i=0;i<4;i++){
   c.fillStyle=i%2?'#c9ff45':'#112734';c.fillRect(i*512,0,512,128);
   c.fillStyle=i%2?'#112734':'#eff4ed';c.font='italic 900 68px Arial';c.textAlign='center';
   c.fillText(i%2?'PLAY LOCAL':'GULLY FC',i*512+256,88)
  }
 });
 boardMap=art;art.wrapS=T.RepeatWrapping;
 const mat=new T.MeshStandardMaterial({map:art,roughness:.23,metalness:.15});
 reflectivePanel(mat);
 for(const end of [-1,1])for(let i=-1;i<=1;i++){
  const board=new T.Mesh(new T.PlaneGeometry(13,.88),mat);
  board.position.set(i*13.1,.74,end*(Z+3.21));board.rotation.y=end<0?0:pi;
  board.receiveShadow=true;scene.add(board)
 }
}

let dust;
function buildDust(){
 const points=[];
 for(let i=0;i<680;i++)points.push(sin(i*271.94)*12,1+2.8*(1+sin(i*552.89)),-Z+3+sin(i*313.72)*5);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
 dust=new T.Points(geo,new T.PointsMaterial({color:0xffdea2,size:.025,transparent:true,opacity:.38,depthWrite:false,blending:T.AdditiveBlending}));
 scene.add(dust)
}
