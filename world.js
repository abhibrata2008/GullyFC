"use strict";
const largerPitch=!new URLSearchParams(location.search).has('compact');
const X=largerPitch?22:16,Z=largerPitch?31:24,practiceOffset=24-Z; // Half-width and half-length in metres
const T=THREE, scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.08,170),renderer=new T.WebGLRenderer({antialias:true});
document.body.append(renderer.domElement);
function resize(){renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,1800/innerWidth));renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
onresize=resize;resize();
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const V=T.Vector3,pi=Math.PI, sin=Math.sin,cos=Math.cos;
let seed=210;
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const range=(a,b)=>a+(b-a)*rand(),pick=a=>a[Math.floor(rand()*a.length)];
scene.fog=new T.FogExp2(0xffe2ba,.0125);
scene.add(new T.HemisphereLight(0xfff6ec,0xb5b990,1.68));
const sun=new T.DirectionalLight(0xffebc9,2.35);
sun.position.set(-12,21,-35);scene.add(sun);sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-37,right:37,bottom:-35,top:35,near:.5,far:100});
sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.023;sun.shadow.bias=-.00018;
const sky=new T.Mesh(new T.SphereGeometry(130,48,32),new T.ShaderMaterial({side:T.BackSide,vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 v;void main(){vec3 d=normalize(v);float h=smoothstep(-.03,.55,d.y);float s=max(0.,dot(d,normalize(vec3(-.48,.32,-1.))));gl_FragColor=vec4(mix(vec3(1.,.84,.65),vec3(.25,.62,.91),pow(h,.55))+vec3(.55,.34,.12)*pow(s,14.)+vec3(1.)*pow(s,900.),1.);}'}));
scene.add(sky);
const cube=new T.BoxGeometry(),orb=new T.SphereGeometry(.5,12,9),rock=new T.DodecahedronGeometry(.5,0),tube=new T.CylinderGeometry(.5,.5,1,12),mats=new Map();
function group(parent=scene,x=0,y=0,z=0){let g=new T.Group();parent.add(g);g.position.set(x,y,z);return g}
function shape(g,geo,color,x,y,z,w,h,d){
 if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.92}));
 let m=new T.Mesh(geo,mats.get(color));m.scale.set(w,h,d);m.position.set(x,y,z);g.add(m);m.castShadow=m.receiveShadow=true;return m
}
const box=(g,...a)=>shape(g,cube,...a),ballShape=(g,...a)=>shape(g,orb,...a);
function texture(w,h,paint){let c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'));let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
let grass=texture(2048,2048,c=>{
 c.fillStyle='#73953a';c.fillRect(0,0,2048,2048);
 for(let j of [160,45,12,3]){
 c.globalAlpha=.095;

 for(let i=0;i<4800000/j/j;i++){c.fillStyle=pick(['#1c4419','#d7c264','#153d1a','#b1ba39']);c.beginPath();c.ellipse(rand()*2048,rand()*2048,rand()*j,rand()*j,rand()*pi,0,7);c.fill()}}
 c.globalAlpha=.28;
 for(let i=0;i<720000;i++){c.fillStyle=pick(['#233409','#fff9a8','#284720']);c.fillRect(rand()*2048,rand()*2048,1,range(1,5))}
});
// Coverage only. This mask is sampled in pitch coordinates on both layers.
const chalkMap=texture(2048,2048,c=>{
 c.translate(1024,1024);c.scale(32,32);
 c.strokeStyle=c.fillStyle='#fff';c.lineWidth=.115;c.strokeRect(-X,-Z,2*X,2*Z);c.beginPath();c.moveTo(-X,0);c.lineTo(X,0);c.stroke();
 for(let i of [-1,1]){c.strokeRect(-7,i*Z,14,-6*i);c.strokeRect(-3.4,i*Z,6.8,-1.8*i);c.beginPath();c.arc(0,i*(Z-5),.12,0,7);c.fill()}
 c.beginPath();c.arc(0,0,4.5,0,7);c.stroke();c.beginPath();c.arc(0,0,.13,0,7);c.fill();
 for(const i of [-1,1])for(const j of [-1,1]){
  c.save();c.translate(i*X,j*Z);c.scale(-i,-j);c.beginPath();c.arc(0,0,.7,0,Math.PI/2);c.stroke();c.restore()
 }
});
chalkMap.colorSpace=T.NoColorSpace;
// A quarter-metre grid with gentle undulations that fade at the touchlines.
const grid=256, pitchMesh=new T.PlaneGeometry(64,64,grid,grid);
pitchMesh.rotateX(-pi/2);
const pitchVertices=pitchMesh.attributes.position;
for(let i=0;i<pitchVertices.count;i++){
 const x=pitchVertices.getX(i),z=pitchVertices.getZ(i);
 const edge=T.MathUtils.smoothstep(Math.min(X-Math.abs(x),Z-Math.abs(z)),0,2);
 const relief=.043*sin(.84*x+.33*z)*cos(.73*z)+.017*sin(1.63*z-.74*x)+.009*sin(2.12*x+1.7*z);
 pitchVertices.setY(i,edge*relief)
}
pitchMesh.computeVertexNormals();
// Sample the exact two triangles drawn in each grid cell.
function groundHeight(x,z){
 const u=(x+32)*4,v=(z+32)*4;
 if(u<0||u>=grid||v<0||v>=grid)return 0;
 const col=Math.floor(u),row=Math.floor(v),i=row*(grid+1)+col;
 const a=u-col,b=v-row;
 const right=pitchVertices.getY(i+1),below=pitchVertices.getY(i+grid+1);
 if(a+b<=1)return (1-a-b)*pitchVertices.getY(i)+a*right+b*below;
 return (a+b-1)*pitchVertices.getY(i+grid+2)+(1-b)*right+(1-a)*below
}
const field=new T.Mesh(pitchMesh,new T.MeshStandardMaterial({map:grass}));
field.receiveShadow=true;scene.add(field);
if(Z>28)for(const end of [-1,1]){
 const apron=new T.Mesh(new T.PlaneGeometry(64,4),new T.MeshStandardMaterial({color:0x708238}));
 apron.rotation.x=-pi/2;apron.position.z=end*34;apron.receiveShadow=true;scene.add(apron)
}
// The painted soil remains visible through the turf and in worn patches.
const windTime={value:0};
const turfTiles=[];
// Each four-metre mower pass lays the fibres toward the opposite goal.
// Use the same orientation for individual blades and the unresolved canopy.
const mowingGLSL=`
 vec2 mowerLean(vec2 root){
  float margin=min(${X.toFixed(1)}-abs(root.x),${Z.toFixed(1)}-abs(root.y));
  float direction=clamp(14.0*sin(root.y*.78539816),-1.0,1.0);
  return vec2(0.,.64*direction*smoothstep(0.,.16,margin));
 }
`;
// Shared ground-space occlusion for soil, chalk and individual grass blades.
const contactMap=new T.WebGLRenderTarget((X+2)*64,(Z+2)*64,{
 depthBuffer:false,stencilBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter
});
function shadeFibres(shader,canopy){
 turfShader(shader,canopy);
 shader.uniforms.contactMap={value:contactMap.texture};
 const inputs=canopy?'varying vec2 vGround;':'varying vec3 vFibre; varying vec2 vGround;';
 shader.fragmentShader='uniform sampler2D contactMap;'+inputs+'\n'+(canopy?mowingGLSL:'')+shader.fragmentShader;
 shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
  #if NUM_DIR_LIGHTS > 0
   ${canopy?`
    vec2 lean=mowerLean(vGround);
    vec3 fibre=normalize(mat3(viewMatrix)*vec3(lean.x,1.,lean.y));
    // Leave chalk and exposed earth alone.
    float coverage=smoothstep(.0,.065,diffuseColor.g-diffuseColor.r)*smoothstep(.0,.25,length(lean));
   `:`
    vec3 fibre=normalize(vFibre);
    float coverage=1.;
   `}
   vec3 eye=normalize(vViewPosition);
   vec3 lightDir=directionalLights[0].direction;
   vec3 halfway=normalize(lightDir+eye);
   // Kajiya-Kay longitudinal highlight, strongest across the fibre axis.
   float along=dot(fibre,halfway);
   float sheen=pow(max(0.,1.-along*along),4.);
   float facing=dot(fibre,eye);
   float projected=sqrt(max(0.,1.-facing*facing));
   vec3 direct=reflectedLight.directDiffuse;
   outgoingLight+=coverage*((projected-.76)*.66*(direct+reflectedLight.indirectDiffuse)
     +direct*(.83*sheen-.12));
  #endif
  vec2 contactUV=.5+vGround/vec2(${2*(X+2)}.,${2*(Z+2)}.);
  outgoingLight*=1.-.92*texture2D(contactMap,contactUV).r;
  #include <opaque_fragment>
  float puddle=sin(.94*vGround.x+.5*vGround.y)+.72*sin(1.67*vGround.y-.5*vGround.x)+.24*sin(5.*vGround.y);
  gl_FragColor.a=.21+.21*smoothstep(.28,1.48,puddle);
 `);
}
field.material.onBeforeCompile=shader=>{
 shader.vertexShader='varying vec2 vGround;\n'+shader.vertexShader.replace('#include <begin_vertex>',
  '#include <begin_vertex>\nvGround=(modelMatrix*vec4(position,1.)).xz;');
 shadeFibres(shader,true)
};
function plantGrass(){
 const blade=new T.BufferGeometry();
 blade.setAttribute('position',new T.Float32BufferAttribute([
  -.155,0,0, .155,0,0, -.09,.56,.045, .09,.56,.045, .035,1,.24
 ],3));
 blade.setIndex([0,1,2,2,1,3,2,3,4]);
 blade.setAttribute('normal',new T.Float32BufferAttribute([
  0,1,0, 0,1,0, 0,.96,.28, 0,.96,.28, 0,.82,.57
 ],3));
 blade.setAttribute('color',new T.Float32BufferAttribute([
  .43,.46,.38, .43,.46,.38, .89,.94,.8, .89,.94,.8, 1.32,1.31,1.05
 ],3));
 const material=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.72});
 material.onBeforeCompile=shader=>{
  shader.uniforms.windTime=windTime;
  shader.vertexShader='uniform float windTime; varying vec3 vFibre; varying vec2 vGround;\n'+mowingGLSL+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec2 root=instanceMatrix[3].xz;
   float wave=sin(dot(root,vec2(.86,.41))-windTime*2.65);
   float ripple=sin(dot(root,vec2(2.3,-1.36))-windTime*4.1);
   float flutter=sin(dot(root,vec2(19.,13.))+windTime*5.);
   vec2 wind=vec2(.21+.29*wave+.13*ripple+.06*flutter,.13*wave+.15*ripple);
   vec2 lean=mowerLean(root);
   vec2 drift=lean+wind;
   vec2 axisZ=normalize(instanceMatrix[2].xz);
   vec2 axisX=normalize(instanceMatrix[0].xz);
   // Project the common wind into this blade's local axes. Roots stay fixed.
   float bend=position.y*position.y;
   vec2 offset=lean*position.y+wind*bend;
   transformed.xz+=vec2(dot(axisX,offset),dot(axisZ,offset));
   transformed.y-=.22*dot(drift,drift)*position.y;
   vec2 tangent=lean+(2.*wind+.4*axisZ)*position.y;
   vGround=(instanceMatrix*vec4(transformed,1.)).xz;
   vFibre=mat3(viewMatrix)*vec3(tangent.x,1.-.22*dot(drift,drift),tangent.y);
  `);
  shadeFibres(shader,false);
  // Both faces share an upward canopy normal.
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
   '#include <normal_fragment_begin>\nnormal *= faceDirection;');
 };
 const pixels=grass.image.getContext('2d').getImageData(0,0,2048,2048).data;
 const matrix=new T.Matrix4(),scale=new V(),color=new T.Color();
 const perTile=2048;
 // Keep the outer grass tiles inside the 64 m ground texture.
 const grassEnd=Math.min(32,Z+2);
 for(let left=-X-2;left<X+2;left+=4)for(let top=-grassEnd;top<grassEnd;top+=4){
  const tile=new T.InstancedMesh(blade,material,perTile);
  let count=0;
  for(let i=0;i<perTile;i++){
   const x=left+4*rand(),z=top+4*rand();

   const k=4*(Math.floor((x+32)*32)+2048*Math.floor((z+32)*32));

   const edge=Math.max(Math.abs(x)-X,Math.abs(z)-Z);
   const height=range(.055,.125)*(1+1.25*Math.min(1,Math.max(0,edge*2)));
   matrix.makeRotationY(rand()*2*pi).scale(scale.setScalar(height));
   matrix.setPosition(x,groundHeight(x,z),z);
   tile.setMatrixAt(count,matrix);
   color.setRGB(pixels[k]/255,pixels[k+1]/255,pixels[k+2]/255,T.SRGBColorSpace)
    .multiplyScalar(range(.68,1.26));
   tile.setColorAt(count++,color)
  }
  tile.count=count;tile.userData.capacity=count;
  tile.boundingSphere=new T.Sphere(new V(left+2,.15,top+2),3.25);
  tile.receiveShadow=true;scene.add(tile);turfTiles.push(tile)
 }
}
plantGrass();
seed=787435190; // Keep the original neighborhood layout independent of grass density.
function updateGrass(seconds){
 windTime.value=seconds;
 // Random placement lets distant tiles draw a representative subset.
 for(const tile of turfTiles){
  const d=tile.boundingSphere.center.distanceTo(camera.position);
  const density=1-.86*T.MathUtils.smoothstep(d,10,35);
  tile.count=Math.round(tile.userData.capacity*density)
 }
}
const town=group();
function line(points,color,opacity=1){
 let l=new T.Line(new T.BufferGeometry().setFromPoints(points.map(p=>new V(...p))),new T.LineBasicMaterial({color,transparent:opacity<1,opacity}));scene.add(l)
}
for(let s of [-1,1]){
 for(let x of [-2.45,2.45]){
 box(town,0xfff6df,x,1.12,s*Z,.11,2.24,.11);
 box(town,0x958c79,x,1.1,s*(Z+1.3),.05,2.2,.05);

 }
 box(town,0xfff6df,0,2.23,s*Z,5,.11,.11);


 for(let x of [-X,X]){box(town,0xfff1c4,x,.7,s*Z,.045,1.4,.045)}
}
function house(x,z,rot){
 let g=group(town,x,0,z);g.rotation.y=rot;
 let w=range(5,8),n=pick([1,2,2,3]),h=n*3.15,wall=pick([0xeaa576,0x73bcb4,0xffdea2,0xe7bcb1,0xa0b7be,0xf6d486]),trim=0xf5e5c9;
 box(g,wall,0,h/2,0,w,h,5);box(g,wall,0,h+.38,2.38,w,.75,.2);
 shape(g,tube,0x293338,1,h+.82,0,1.55,1.65,1.55);
 for(let i=0;i<4;i++)shape(g,tube,0x414643,1,h+.3+i*.38,0,1.6,.05,1.6);
 for(let k=0;k<n;k++){
 let y=k*3.15;
 box(g,trim,0,y+3.1,0,w+.32,.18,5.55);
 for(let a of [-1,0,1]){
 let u=a*w*.32;
 box(g,0x353e40,u,y+1.46,2.53,1.17,1.65,.09);
 box(g,trim,u,y+2.39,2.72,1.57,.11,.62);
 for(let j=-2;j<=2;j++)box(g,0x757374,u+j*.21,y+1.46,2.6,.034,1.65,.04);
 }
 if(k&&rand()<.72){box(g,trim,0,y,3,w*.91,.16,1.2);box(g,0x424543,0,y+1,3.56,w*.91,.07,.07);
 for(let j=-10;j<=10;j++)box(g,0x494846,j*w*.045,y+.53,3.56,.04,1,.04);
 for(let j=-1;j<=1;j++)box(g,pick([0xd45137,0x447998,0xffcf45]),j*1.4,y+.59,3.63,.85,.83,.06)}
 }
}
function tree(x,z){
 let h=range(4,8);
 shape(town,tube,0x59412a,x,h*.45,z,.45,h*.9,.44);
 for(let j=0;j<38;j++){
 let a=rand()*6.28,r=range(0,2.6),w=range(1.25,3.2);
 shape(town,rock,pick([0x56742b,0x365e27,0x82982e,0x304f23,0x759234]),x+r*cos(a),h+range(-1,1.9)-r*.37,z+r*sin(a),w,w*.87,w).rotation.y=a}
}
for(let s of [-1,1]){
 for(let j=-4;j<=4;j++){house(j*7,s*range(Z+9,Z+14),s<0?0:pi);house(s*range(X+19,X+22),j*7,-s*pi/2)}
 for(let j=-3;j<=3;j++){tree(j*7+range(-2,2),s*range(Z+6.5,Z+8)-(s<0&&Math.abs(j)<2?6:0));tree(s*range(X+16,X+18),j*7+range(-2,2))}
 for(let j=-10;j<=10;j++)for(let side of [true,false]){
 if(side&&s===1&&j===0)continue;
 let x=side?(X+3)*s:j*3.3,z=side?j*3.3:s*(Z+3.6);
 let g=group(town,x,0,z);if(side)g.rotation.y=pi/2;
 box(g,pick([0xbf9476,0xb78b6d,0xd2aa82]),0,.79,0,3.3,1.58,.26);box(g,0xedc99a,0,1.6,0,3.32,.12,.36);box(g,0xe0b589,1.59,.89,0,.28,1.78,.42)
 }
 for(let x of [-13,0,13]){box(town,0x655a4e,x,4,s*(Z+3),.18,8,.18);box(town,0x474036,x,7.7,s*(Z+3),1.5,.1,.14)}
 for(let k of [0,1,2])line(Array.from({length:81},(_,j)=>[-13+j*.325,7.7-k*.24-Math.abs(sin(j*pi/40))*(1+k*.3),s*(Z+3)]),0x302f29);
 for(let j=0;j<64;j++){
 let x=j*.41-13,y=5.8-1.35*Math.abs(sin(j*pi/32));
 line([[x,y,s*(Z+3)],[x+.41,5.8-1.35*Math.abs(sin((j+1)*pi/32)),s*(Z+3)]],0x46372a);
 shape(town,new T.ConeGeometry(.2,.48,3),pick([0xff5531,0xffcc23,0x32bebe,0xffeee1]),x,y-.2,s*(Z+3),1,1,1).rotation.z=pi
 }
}
// Batch static scenery by primitive.
town.updateMatrixWorld(true);
let batches=new Map();
town.traverse(o=>{if(o.isMesh){let k=o.geometry.type==='ConeGeometry'?'flag':o.geometry;if(!batches.has(k))batches.set(k,[]);batches.get(k).push(o)}});
for(let list of batches.values()){
 let m=new T.InstancedMesh(list[0].geometry,new T.MeshStandardMaterial(),list.length);
 list.forEach((o,i)=>{m.setMatrixAt(i,o.matrixWorld);m.setColorAt(i,o.material.color)});m.castShadow=list[0].geometry!==rock;m.receiveShadow=true;scene.add(m)
}
scene.remove(town);
