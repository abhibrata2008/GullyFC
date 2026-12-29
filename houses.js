"use strict";
// World-scale material finishes and additions fitted to the imported street.
const streetMaps={};
function streetTexture(kind){
 if(streetMaps[kind])return streetMaps[kind];
 let seed=175;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 const map=texture(1024,1024,c=>{
  c.fillStyle='#e2dfd6';c.fillRect(0,0,1024,1024);
  if(kind==='brick'){
   c.fillStyle='#afa394';c.fillRect(0,0,1024,1024);
   for(let y=0;y<36;y++)for(let x=-1;x<13;x++){
    const u=(x+(y%2)*.5)*1024/13,v=y*1024/36;
    const tone=135+Math.floor(random()*101);
    c.fillStyle='rgb('+tone+','+(tone-12)+','+(tone-26)+')';
    c.fillRect(u+1,v+1,76.6,26.4);
    c.fillStyle='#26190e55';c.fillRect(u+1,v+25,76.6,2)
   }
  }
  // Layer mineral mottling, narrow drip trails and fine plaster grain.
  for(let i=0;i<380;i++){
   const x=random()*1024,y=random()*1024,r=4+random()*112;
   const tint=c.createRadialGradient(x,y,0,x,y,r);
   tint.addColorStop(0,random()<.5?'#574b3b22':'#ffffff30');
   tint.addColorStop(1,'#ffffff00');c.fillStyle=tint;c.fillRect(x-r,y-r,r*2,r*2)
  }
  for(let i=0;i<650;i++){
   const x=random()*1024,y=random()*1024,h=20+random()*220;
   const drip=c.createLinearGradient(x,y,x,y+h);
   drip.addColorStop(0,'#4033221a');drip.addColorStop(1,'#45311a00');
   c.fillStyle=drip;c.fillRect(x,y,random()*6,h)
  }
  const pixels=c.getImageData(0,0,1024,1024);
  for(let k=0;k<pixels.data.length;k+=4){
   const grain=(random()-.5)*46;
   for(let j=0;j<3;j++)pixels.data[k+j]+=grain
  }
  c.putImageData(pixels,0,0)
 });
 map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
 return streetMaps[kind]=map
}
function finishHouse(name,geo,mat){
 const {position:p,normal,uv}=geo.attributes;
 if(name==='Pane'){
  mat.color.setHex(0x435964);mat.metalness=.48;mat.roughness=.26;
  mat.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 panePos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npanePos=position;');
   s.fragmentShader='varying vec3 panePos;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float h=panePos.x+panePos.z;
    float row=floor(panePos.y*.36);
    float room=fract(sin(floor(h*.43)*78.22+row*31.31)*1387.25);
    float folds=.5+.5*cos(h*32.);
    float shade=.28+.45*smoothstep(.2,.87,fract(panePos.y*.36));
    diffuseColor.rgb*=shade;
    if(room>.68)diffuseColor.rgb+=vec3(.23,.19,.145)*(.44+.56*folds);
    if(room>.91)diffuseColor.rgb+=vec3(.31,.17,.055);`)
  };
  return
 }
 if(!/^(Wall_|Slab|Terrace|Clay_Blocks|Coping|Post_Concrete|Fibre_Cement)/.test(name))return;
 const brick=name==='Clay_Blocks';
 mat.map=streetTexture(brick?'brick':'plaster');
 mat.bumpMap=mat.map;mat.bumpScale=brick?.027:.009;
 mat.color.lerp(new T.Color(0xb7a991),.14);
 const tint=[];
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  uv.setXY(i,(Math.abs(normal.getX(i))>.7?z:x)/4,(Math.abs(normal.getY(i))>.7?z:y)/4);
  const shade=.43+.57*T.MathUtils.smoothstep(y,0,1.32);
  tint.push(shade,shade,shade)
 }
 if(brick||name.startsWith('Wall_')){
  const recess=new Float32Array(p.count);
  // Wall faces in the source are individual quads. Track distance from the
  // lintel so each level shades independently beneath its roof or floor slab.
  for(let i=0;i<p.count;i+=4){
   const end=Math.min(p.count,i+4);
   let top=-Infinity;
   for(let j=i;j<end;j++)top=Math.max(top,p.getY(j));
   for(let j=i;j<end;j++)recess[j]=top-p.getY(j)
  }
  geo.setAttribute('recess',new T.BufferAttribute(recess,1));
  mat.onBeforeCompile=s=>{
   s.vertexShader='attribute float recess; varying float belowEave;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbelowEave=recess;');
   s.fragmentShader='varying float belowEave;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    diffuseColor.rgb*=.52+.48*smoothstep(0.,.38,belowEave);`)
  }
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(tint,3));mat.vertexColors=true
}

// Each glazed panel is a separate 24-vertex box in the supplied mesh.
// Fit each addition in the plane of its window, including angled buildings.
function windowDetails(parent,p){
 const pieces=[];
 let seed=9183;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 for(let i=0;i+23<p.count;i+=24){
  const mid=new V(),axis=new V();
  let span=0,low=Infinity,high=-Infinity;
  for(let j=i;j<i+24;j++){
   const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
   mid.x+=x;mid.y+=y;mid.z+=z;
   low=Math.min(low,y);high=Math.max(high,y);
   const dx=x-p.getX(i),dz=z-p.getZ(i);
   const length=Math.hypot(dx,dz);
   if(length>span){span=length;axis.set(dx,0,dz)}
  }
  if(span<.3||span>3.5)continue;
  mid.multiplyScalar(1/24);axis.normalize();
  const origin=streetPosition(mid.x,mid.z),end=streetPosition(mid.x+axis.x,mid.z+axis.z);
  const dx=end[0]-origin[0],dz=end[1]-origin[1],scale=Math.hypot(dx,dz);
  const angle=Math.atan2(-dz,dx);
  const nx=Math.sin(angle),nz=Math.cos(angle);
  const facing=origin[0]*nx+origin[1]*nz<0?1:-1;
  if(Math.abs(origin[0]*nx+origin[1]*nz)<14||mid.y<2.4)continue;
  const width=span*scale+.15;
  function part(a,b,c,w,h,d,color){
   const matrix=new T.Matrix4().makeRotationY(angle).scale(new V(w,h,d));
   matrix.setPosition(origin[0]+a*nz+c*nx*facing,mid.y+b,origin[1]-a*nx+c*nz*facing);
   pieces.push([matrix,color])
  }
  const trim=random()>.5?0xb8aa96:0xded5bb;
  const metal=0x344143;
  part(0,-(high-low)*.5-.085,.075,width+.16,.105,.29,trim);
  part(0,(high-low)*.5+.17,.23,width+.32,.105,.61,trim);
  part(0,(high-low)*.5+.10,.49,width+.29,.068,.06,0x594f42);
  if(random()<.34){
   const half=width*.55;
   part(0,-1.28,.49,half*2,.17,1.14,trim);
   part(0,-.31,1,half*2,.058,.058,metal);
   part(0,-1.08,1,half*2,.044,.044,metal);
   const bars=Math.ceil(half*2/.22);
   for(let j=0;j<=bars;j++)part(-half+2*half*j/bars,-.76,1,.035,.92,.035,metal);
   for(const s of [-1,1])part(s*half,-.31,.51,.055,.058,.99,metal);
   if(random()<.65){
    const laundry=[0x9a4840,0x356486,0xe9dfce,0x507068];
    part(-half*.38,-.62,1.04,.57,.64,.03,laundry[Math.floor(random()*4)]);
    part(-half*.38,-.307,1.01,.57,.04,.11,0xe2d2bc)
   }
  }else if(random()<.48){
   const a=width*.5+.43;
   part(a,-.35,.2,.73,.47,.35,0xd1cbbb);
   for(let j=0;j<6;j++)part(a-.04,-.5+j*.059,.388,.51,.026,.027,0x505452);
   part(a+.26,-.95,.045,.047,.87,.082,0x968875)
  }
 }
 const mesh=new T.InstancedMesh(cube,new T.MeshStandardMaterial({roughness:.76}),pieces.length);
 pieces.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c))});
 mesh.castShadow=mesh.receiveShadow=true;mesh.name='Window details';parent.add(mesh)
}

