// Original parametric football rigs. The IK chain stays in metres so the
// animated toe, boot collider and ball all share the same contact location.
function joint(parent,x=0,y=0,z=0){
 const bone=new T.Bone();parent.add(bone);bone.position.set(x,y,z);return bone
}
const complexions=[0xb96b47,0x814027,0x9d5434,0x693422,0xd08a62,0x8e482e,0x783b26,0xc67850,0xa05c3e,0x623222,0xb06440,0x90452c];
const bootColors=[0x142039,0xff5726,0xf4efdc,0x39aade,0xd72547,0x282428,0x13aa9d,0xffbb18,0xe7e6db,0x151929,0x6842bb,0x69df37];
// Combine rigid details sharing a bone into one vertex-coloured draw.
function combineDetails(parent){
 const positions=[],normals=[],colors=[],indices=[];
 for(const part of [...parent.children]){
  if(!part.isMesh)continue;
  part.updateMatrix();
  const normalMatrix=new T.Matrix3().getNormalMatrix(part.matrix);
  const {position,normal}=part.geometry.attributes;
  const offset=positions.length/3,v=new V(),c=part.material.color;
  for(let i=0;i<position.count;i++){
   v.fromBufferAttribute(position,i).applyMatrix4(part.matrix);positions.push(v.x,v.y,v.z);
   v.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix);normals.push(v.x,v.y,v.z);
   colors.push(c.r,c.g,c.b)
  }
  for(const i of part.geometry.index.array)indices.push(offset+i);
  parent.remove(part)
 }
 const geometry=new T.BufferGeometry();
 for(const [key,a] of [['position',positions],['normal',normals],['color',colors]])geometry.setAttribute(key,new T.Float32BufferAttribute(a,3));
 geometry.setIndex(indices);
 const combined=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.68}));
 combined.castShadow=combined.receiveShadow=true;parent.add(combined)
}
function makeFootballer(index,side,id,name,no){
 const height=[1,.94,1.05,1.09,.98,1.04,1.03,.96,1,1.1,.95,1.07][index];
 const build=[1,.92,.97,1.08,1.1,.99,1.03,.95,1.07,1.06,.93,1.12][index];
 const skin=complexions[index],color=side===1?fixtureData?.home[7]:fixtureData?.away[7];
 const kit=color?parseInt(color.slice(1),16):side===1?0xb9ee22:0xff4b22;
 const light=(kit>>16)*.299+((kit>>8)&255)*.587+(kit&255)*.114;
 const trim=light>145?0x12243a:0xffffff;
 const root=group(),g=joint(root),upper=joint(g,0,.92,0);
 // Replay restores quaternions. Keep yaw on the full circle so turns past
 // 90 degrees never leave half-turns on X and Z when movement writes Y.
 root.rotation.order='YXZ';
 const shoulder=.92+.48*height,neck=shoulder+.102,head=joint(upper,0,neck-.92,-.022);
 const arms=[],legs=[],bones=[g,upper,head];
 const rig={root,g,upper,head,arms,legs,build,height,index,skin,no,kit,trim,shoulder,neck,name,
  sweat:0,dirt:[0,0],lag:0,lagSpeed:0,bounce:0,vertical:0,prevSpeed:0,blinkAt:1+index*.23,
  uniforms:{breath:{value:0},dq:{value:new Float32Array(13*8)},wear:{value:new T.Vector4()},cloth:{value:new T.Vector4()}}};
 for(const s of [-1,1]){
  const leg=joint(g,s*.098*build,.92),shin=joint(leg,0,-.406),foot=joint(shin,0,-.412);
  const arm=joint(upper,s*.208*build,shoulder-.92,0),elbow=joint(arm,0,-.314*height);
  arm.userData.elbow=elbow;arms.push(arm);legs.push([leg,shin,foot]);
  bones.push(leg,shin,foot,arm,elbow);

  const leather=bootColors[index];
  const palm=group(elbow,0,-.355*height,0);arm.userData.palm=palm;
  const glove=id===3?0xf8e7ce:skin;
  for(let j=0;j<4;j++){
   const length=[.06,.077,.072,.055][j]*height;
   ballShape(palm,glove,-s*.005,-length*.44,(j-1.5)*.018,.018,length,.018).rotation.z=-s*.16
  }
  ballShape(palm,glove,-s*.019,.021,-.036,.026,.062,.027).rotation.x=.46;
  combineDetails(palm);
  shape(foot,bootGeometry,leather,0,0,-.052,.172,.134,.304);
  ballShape(foot,leather,0,.027,.016,.15,.135,.157);
  ballShape(foot,0xe9e5d8,0,-.049,-.051,.165,.036,.289);
  for(const z of [-.125,-.047,.025])ballShape(foot,0x292627,0,-.063,z,.114,.012,.03);
  for(let i=0;i<3;i++)box(foot,0xe4dfcd,0,.061+i*.005,-.096+i*.023,.074,.009,.011);
  for(let j=0;j<3;j++)box(foot,0xffffff,s*.081,.002,-.077+j*.026,.009,.05,.011).rotation.x=-.45
  combineDetails(foot)
 }
 g.updateWorldMatrix(true,true);
 rig.skeleton=new T.Skeleton(bones);
 rig.bind=bones.map(b=>b.matrixWorld.clone().invert());
 rig.body=bodyMesh(rig);
 buildFace(rig);
 for(let i=0;i<2;i++)arms[i].rotation.z=(i?1:-1)*.19;
 return rig
}
// Convert rigid bone transformations into real and dual quaternion pairs.
const bindSpace=new T.Matrix4(),skinMatrix=new T.Matrix4(),realQ=new T.Quaternion(),dualQ=new T.Quaternion();
function uploadBones(r){
 r.g.updateWorldMatrix(true,true);
 bindSpace.copy(r.g.matrixWorld).invert();
 const buffer=r.uniforms.dq.value;
 r.skeleton.bones.forEach((bone,i)=>{
  skinMatrix.multiplyMatrices(bindSpace,bone.matrixWorld).multiply(r.bind[i]);
  realQ.setFromRotationMatrix(skinMatrix).normalize().toArray(buffer,i*8);
  const e=skinMatrix.elements;
  dualQ.set(.5*e[12],.5*e[13],.5*e[14],0).multiply(realQ).toArray(buffer,i*8+4)
 })
}
const dqHeader=`
 uniform vec4 dq[26];
 uniform vec4 cloth;
 uniform float breath;
 attribute vec4 fabric;
 varying vec3 localPos;
 varying vec4 panel;
 vec3 rotateDQ(vec4 q,vec3 p){return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);}
`;
const dqBlend=`
 int ia=int(skinIndex.x)*2, ib=int(skinIndex.y)*2;
 float w=skinWeight.y*(dot(dq[ia],dq[ib])<0.?-1.:1.);
 vec4 qr=dq[ia]*skinWeight.x+dq[ib]*w;
 vec4 qd=dq[ia+1]*skinWeight.x+dq[ib+1]*w;
 float invLen=inversesqrt(max(dot(qr,qr),.00001));
 qr*=invLen;qd*=invLen;
 qd-=qr*dot(qr,qd);
`;
const dqPosition=`
 localPos=position;panel=fabric;
 float chest=panel.w*smoothstep(1.06,1.3,position.y);
 transformed.z+=breath*chest*normal.z;
 transformed.x+=breath*chest*normal.x*.55;
 float fold=sin(position.x*62.+position.y*12.+cloth.x*5.)*.005+sin(position.y*95.+position.z*41.)*.003;
 transformed+=normal*(fold+cloth.z*.014)*fabric.x;
 transformed.z+=fabric.x*(cloth.y+.009*sin(cloth.x*10.+position.x*25.));
 transformed.y+=fabric.x*(.007*sin(31.*position.x+7.*cloth.x)+cloth.w*.012);
 transformed=rotateDQ(qr,transformed)+2.*(qr.w*qd.xyz-qd.w*qr.xyz+cross(qr.xyz,qd.xyz));
`;
function dqShader(shader,r){
 Object.assign(shader.uniforms,r.uniforms);
 shader.vertexShader=dqHeader+shader.vertexShader.replace('#include <skinbase_vertex>',dqBlend)
 .replace('#include <skinnormal_vertex>','objectNormal=rotateDQ(qr,objectNormal);')
 .replace('#include <skinning_vertex>',dqPosition)
}
function warmSkin(shader,amount){
 shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
 #if NUM_DIR_LIGHTS > 0
  vec3 lamp=directionalLights[0].direction;
  float wrap=clamp((dot(normal,lamp)+.48)/1.48,0.,1.);
  float through=pow(max(0.,dot(normalize(vViewPosition),-lamp)),3.)*max(0.,-dot(normal,lamp));
  outgoingLight+=diffuseColor.rgb*vec3(1.,.36,.17)*(${amount})*(.16*wrap+.52*through+.08);
 #endif
 #include <opaque_fragment>`)
}
function jerseyTexture(r){
 return texture(768,512,c=>{
  c.fillStyle='#'+r.kit.toString(16).padStart(6,'0');c.fillRect(0,0,768,512);
  c.fillStyle='rgba(255,255,255,.13)';
  for(let i=0;i<768;i+=38)c.fillRect(i,0,14,512);
  c.fillStyle='#'+r.trim.toString(16).padStart(6,'0');c.textAlign='center';
  c.font='900 37px Arial';c.fillText(r.name,384,110,385);
  c.font='900 246px Arial';c.fillText(r.no,384,335);
  for(let x of [172,596])c.fillRect(x-10,0,20,512);
  c.font='900 58px Arial';c.fillText(r.no,686,149);
  c.beginPath();c.arc(78,128,23,0,7);c.fill();
  c.fillStyle='white';c.font='900 24px Arial';c.fillText('G',78,137)
 })
}
function bodyMesh(r){
 const {build:B,height:H,neck,shoulder}=r;
 const verts=[],uv=[],weights=[],indices=[],tris=[],fabric=[],rgb=[],morph=[[],[],[],[]];
 const colors=[r.skin,r.kit,r.trim,0xf0eee1,0xffffff];
 const tint=colors.map(c=>new T.Color(c));
 // Each section is a loft of elliptical anatomical cross sections in bind space.
 // Ring fields: height, width, depth, bone blend, offset, cloth freedom, muscle.
 function loft(x,rows,boneA,boneB,color,side=0,segments=16){
  const start=verts.length/3;
  for(let k=0;k<rows.length;k++){
   const [y,w,d,t=0,z=0,loose=0,flex=0]=rows[k];
   for(let j=0;j<=segments;j++){
    const u=j/segments,a=(u-.5)*2*pi,dx=sin(a)*w,dz=cos(a)*d;
    verts.push(x+dx,y,z+dz);uv.push(u,(y-.899)/(shoulder+.068-.899));
    indices.push(boneA,boneB,0,0);weights.push(1-t,t,0,0);
    const stain=side===0?0:Math.max(0,1-Math.abs(y-.606)/.43);
    fabric.push(loose,color===0?1:0,side*stain,color===4?1:0);
    const dye=tint[typeof color==='function'?color(y):color];rgb.push(dye.r,dye.g,dye.b);
    for(let m=0;m<4;m++){
     const gain=flex!==0&&m===(side>0?2:0)+(flex<0?1:0)?Math.abs(flex):0;
     morph[m].push(dx*gain,0,dz*gain*(flex<0&&dz>0?1.35:1))
    }
    if(k&&j){
     const v=start+k*(segments+1)+j;
     tris.push(v-segments-2,v-segments-1,v,v-segments-2,v,v-1)
    }
   }
  }

 }
 loft(0,[[.9,.202*B,.158,0,0,.61],[.937,.201*B,.153,.17,0,.62],[1.006,.17*B,.119,.45,0,.58],[1.13,.157*B,.112,.76,0,.35],[shoulder-.155,.186*B,.129,.96,-.01,.21],[shoulder-.06,.226*B,.14,1,-.012,.1],[shoulder+.006,.245*B,.116,1],[shoulder+.048,.176*B,.098,1],[shoulder+.07,.086,.083,1,-.012]],0,1,4,0,36);
 loft(0,[[shoulder+.055,.117,.1,0,-.012],[shoulder+.076,.086,.081,0,-.012]],1,1,2);
 loft(0,[[shoulder+.03,.079,.072,0,-.01],[neck,.065,.064,.38,-.017],[neck+.085,.073,.075,1,-.02]],1,2,0);
 loft(0,[[.795,.126*B,.097],[.835,.17*B,.129],[.91,.182*B,.138],[.95,.162*B,.114]],0,1,2);
 for(let i=0;i<2;i++){
  const s=i?1:-1,x=s*.098*B,hip=3+5*i,arm=hip+3,ax=s*.208*B;
  const ay=t=>shoulder+t*H;
  loft(x,[[.096,.05,.049,1],[.15,.046,.047,1],[.225,.051,.056,1,.008,0,-.08],[.325,.069*B,.079,1,.015,0,-.14],[.381,.067*B,.071,1,.009,0,-.12],[.436,.056,.06,.94,0,0,-.045],[.465,.056,.061,.82]],hip,hip+1,y=>y>.424?2:3,s);
  loft(x,[[.412,.053,.054,1],[.465,.055,.06,.78],[.511,.063,.074,.51,-.008],[.56,.062,.07,.17,0,0,.06],[.632,.075*B,.083,0,-.004,0,.14],[.688,.072*B,.078,0,0,0,.09],[.737,.046*B,.055]],hip,hip+1,0,s);
  loft(x,[[.644,.102*B,.112,1,0,.84,.08],[.675,.101*B,.116,1,0,.73,.09],[.75,.11*B,.134,.99,0,.46,.09],[.834,.101*B,.143,.78,0,.22],[.91,.082*B,.121,.27],[.945,.07*B,.104,0]],0,hip,y=>y<.65?1:2,s);
  loft(ax,[[ay(-.684),.016,.033,1],[ay(-.663),.025,.041,1],[ay(-.65),.032,.044,1],[ay(-.596),.029,.029,1],[ay(-.551),.033,.034,1],[ay(-.43),.051*B,.054,1],[ay(-.36),.046,.049,.91],[ay(-.314),.04,.045,.54,.006],[ay(-.267),.044,.051,.11],[ay(-.217),.055*B,.061,0,-.006],[ay(-.126),.054,.056]],arm,arm+1,0);
  loft(ax,[[ay(-.18),.075,.078,1,0,.38],[ay(-.156),.075,.078,1,0,.21],[ay(-.078),.085,.09,.93],[ay(-.01),.089,.096,.73],[ay(.036),.069,.075,.4],[ay(.054),.031,.036,.18],[ay(.055),.001,.001,.1]],1,arm,y=>y<ay(-.17)?2:1);
 }
 const geo=new T.BufferGeometry();
 for(const [key,array,size] of [['position',verts,3],['color',rgb,3],['uv',uv,2],['skinWeight',weights,4],['fabric',fabric,4]])geo.setAttribute(key,new T.Float32BufferAttribute(array,size));
 geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));geo.setIndex(tris);geo.computeVertexNormals();
 geo.morphTargetsRelative=true;
 geo.morphAttributes.position=morph.map(a=>new T.Float32BufferAttribute(a,3));
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.83,side:T.DoubleSide});
 const shirt=jerseyTexture(r);
 mat.onBeforeCompile=shader=>{
  dqShader(shader,r);
  shader.uniforms.foldAO=fx.ao;shader.uniforms.finish=finish;shader.uniforms.jersey={value:shirt};
  shader.fragmentShader='uniform bool foldAO;uniform float finish;uniform sampler2D jersey; uniform vec4 wear; varying vec3 localPos; varying vec4 panel; varying vec2 kitUV;\n'+shader.fragmentShader;
  shader.vertexShader='varying vec2 kitUV;\n'+shader.vertexShader.replace('localPos=position;','kitUV=uv;localPos=position;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   if(panel.w>.5)diffuseColor*=texture2D(jersey,kitUV);
   float grit=fract(sin(dot(floor(localPos*168.),vec3(43.,71.,113.)))*238.7);
   if(foldAO)diffuseColor.rgb*=1.-.13*panel.x*smoothstep(.2,1.,sin(localPos.x*62.+localPos.y*12.));
   float smear=.58+.25*sin(localPos.y*87.+localPos.x*35.)+.35*grit;
   float stain=abs(panel.z)*(panel.z<0.?wear.y:wear.z);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.065,.096,.014),clamp(stain*smear*1.9,0.,.94));
  `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.59-.34*wear.x,panel.y);\nroughnessFactor+=finish*((grit-.5)*.12-.07*panel.y);\n');
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec3 weave=sin(localPos*740.);
   float detail=1.-smoothstep(.001,.008,length(fwidth(localPos)));
   normal=normalize(normal+finish*detail*mix(.09,.024,panel.y)*(weave-normal*dot(normal,weave)));
  `);
  warmSkin(shader,'panel.y')
 };
 const mesh=new T.SkinnedMesh(geo,mat);
 mesh.bind(r.skeleton,new T.Matrix4());mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
 depth.onBeforeCompile=shader=>dqShader(shader,r);mesh.customDepthMaterial=depth;
 r.g.add(mesh);return mesh
}
function headMaterial(r,thin){
 const mat=new T.MeshStandardMaterial({color:r.skin,roughness:.57});
 mat.onBeforeCompile=shader=>warmSkin(shader,thin?'2.3':'1.');
 mat.customProgramCacheKey=()=>thin?'ears':'face';
 return mat
}
function buildFace(r){
 const head=r.head,base=headMaterial(r,false),thin=headMaterial(r,true);
 const eyeParts=[],hair=group(head),brows=[];
 const wide=.96+.06*(r.index%3),hairTone=[0x231813,0x140f0e,0x321f19,0x1c1515][r.index%4];
 function feature(parent,mat,x,y,z,w,h,d){
  const mesh=ballShape(parent,0xffffff,x,y,z,w,h,d);
  mesh.material=mat;return mesh
 }
 // Jaw, chin, cheekbone and temple contours.
 const outline=[[.006,.028,.04,-.054],[.018,.059,.069,-.038],[.046,.081,.086,-.021],[.085,.095,.101,-.011],[.116,.102,.111,.001],[.139,.1,.109,.006],[.153,.103,.114,.003],[.184,.103,.11,.006],[.216,.095,.105,.012],[.247,.077,.084,.013],[.262,.045,.053,.014],[.268,0,0,.012]];
 const coords=[],faces=[];
 outline.forEach(([y,w,d,z],k)=>{
  for(let j=0;j<32;j++){
   const a=2*pi*j/32;
   coords.push(wide*w*sin(a),y,z+cos(a)*d);
   const v=k*32+j,next=k*32+(j+1)%32;
   if(k)faces.push(v-32,next-32,next,v-32,next,v)
  }
 });
 const skull=new T.BufferGeometry();skull.setAttribute('position',new T.Float32BufferAttribute(coords,3));skull.setIndex(faces);skull.computeVertexNormals();
 const face=new T.Mesh(skull,base);face.castShadow=face.receiveShadow=true;head.add(face);
 feature(head,thin,0,.111,-.11,.026,.069,.029).rotation.x=.25;
 feature(head,thin,0,.09,-.124,.035,.025,.031);
 const dark=new T.MeshStandardMaterial({color:0x21120f,roughness:.42});
 for(let s of [-1,1]){
  feature(head,thin,s*.101*wide,.11,.004,.038,.068,.034);
  feature(head,thin,s*.013,.087,-.119,.022,.015,.02);
  const eye=group(head,s*.04,.127,-.099);
  eye.rotation.y=-s*.32;
  ballShape(eye,0xe8daca,0,0,0,.037,.014,.012);
  const iris=feature(eye,dark,0,0,-.006,.016,.015,.007);
  eyeParts.push({eye,iris});
  const brow=feature(head,dark,s*.041,.149,-.102,.056,.009,.011);
  brow.rotation.y=-s*.33;brows.push(brow)
 }
 const lip=new T.MeshStandardMaterial({color:new T.Color(r.skin).multiplyScalar(.34)});
 const lipGeo=new T.PlaneGeometry(1,1,20,1);
 lip.side=T.DoubleSide;
 const mouth=new T.Mesh(lipGeo,lip);
 mouth.frustumCulled=false;head.add(mouth);
 // Layer curved, tapered hair cards over an opaque scalp.
 const style=r.index%5;
 ballShape(hair,hairTone,0,.207,.018,.225*wide,.155,.234);
 if(style===3||style===4){
  for(let j=0;j<26;j++){
   const a=j*2.4,dist=Math.sqrt(j/26);
   ballShape(hair,hairTone,.087*dist*sin(a),.278-.049*dist*dist,.005+.09*dist*cos(a),.061,style===3?.082:.058,.068)
  }
 }
 ballShape(hair,hairTone,0,.151,.073,.207,.168,.141);
 const pos=[],uv=[],idx=[],tangent=[];
 for(let k=0;k<156;k++){
  const a=k*2.39996,ring=Math.sqrt((k+.5)/156),length=[.062,.024,.085,.073,.09][style]*(.7+.5*rand());
  const start=new V(.103*wide*ring*cos(a),.214+.065*Math.sqrt(1-ring*ring),.019+.107*ring*sin(a));
  const lift=style===1?.34:style===3?.85:.57;
  const flow=new V([.78,.14,-.78,.25,.36][style]+range(-.23,.23),lift,style===4?-.68:.58);
  const across=new V(flow.z,0,-flow.x).normalize();
  const id=pos.length/3;
  for(let j=0;j<=4;j++){
   const t=j/4,arch=style===3?sin(t*pi)*.023:sin(t*pi)*.014;
   const point=start.clone().addScaledVector(flow,t*length);
   point.y+=arch-.022*t*t;
   const strand=flow.clone();strand.y+=cos(t*pi)*.7-t*.64;strand.normalize();
   for(const side of [-1,1]){
    const q=point.clone().addScaledVector(across,side*.016*(1-.9*t));
    pos.push(q.x,q.y,q.z);uv.push((side+1)/2,t);tangent.push(strand.x,strand.y,strand.z)
   }
   const v=id+2*j;if(j)idx.push(v-2,v-1,v,v,v-1,v+1)
  }
 }
 const cards=new T.BufferGeometry();
 cards.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 cards.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 cards.setAttribute('strand',new T.Float32BufferAttribute(tangent,3));cards.setIndex(idx);cards.computeVertexNormals();
 const fibers=new T.MeshStandardMaterial({color:hairTone,side:T.DoubleSide});
 fibers.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec3 strand;varying vec3 fiberAxis;varying vec2 hairUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   hairUV=uv;fiberAxis=normalMatrix*strand;
  `);
  shader.fragmentShader='varying vec3 fiberAxis;varying vec2 hairUV;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   float strandLight=sin(hairUV.x*38.+hairUV.y*1.8);
   if(strandLight<-.77&&hairUV.y>.35)discard;
   #if NUM_DIR_LIGHTS > 0
    vec3 halfVec=normalize(normalize(vViewPosition)+directionalLights[0].direction);
    float along=dot(normalize(fiberAxis),halfVec);
    outgoingLight+=vec3(.074,.047,.03)*pow(max(0.,1.-along*along),17.)*(.68+.28*strandLight);
   #endif
   #include <opaque_fragment>
  `)
 };
 combineDetails(hair);
 hair.add(new T.Mesh(cards,fibers));
 r.face={base,thin,eyeParts,brows,mouth,hair}
}
function updateAppearance(p,dt){
 const r=p.rig,f=r.face,speed=p.vel.length(),effort=Math.min(1,speed/7);
 const strike=p.warp?kickWeight(p.warp):0;
 const reaction=catchState?(catchState.side===-p.side?1:-1)*Math.min(1,catchState.age*4):0;
 let focus,lift;
 if(features[27]){
  [focus,lift]=lookAtBall(p,dt);
  r.head.rotation.x+=.18*reaction-.08*strike
 }else{
 const faceTurn=bp.clone().sub(p.pos).applyQuaternion(p.root.quaternion.clone().invert());
 focus=clamp(Math.atan2(-faceTurn.x,-faceTurn.z),-.55,.55);
 lift=clamp((bp.y-r.neck)/Math.max(1,faceTurn.length()),-.32,.22);
 r.head.rotation.y+=(focus-r.head.rotation.y)*(1-Math.exp(-dt*8));
 r.head.rotation.x=.5*lift+.18*reaction-.12*strike-r.upper.rotation.x*.55;
 }
 physicalPose(p,true);
 if(elapsed>r.blinkAt+.16)r.blinkAt=elapsed+3.5+1.25*sin(elapsed+r.index);
 const blink=clamp(1-Math.abs(elapsed-r.blinkAt-.075)/.075,0,1);
 for(let i=0;i<2;i++){
  const {eye,iris}=f.eyeParts[i];
  eye.scale.y=Math.max(.06,1-blink-strike*.44-Math.abs(reaction)*.28);
  iris.position.x=-focus*.011;iris.position.y=lift*.007;
  f.brows[i].rotation.z=(i?1:-1)*(.02+.23*strike-.11*reaction);
  f.brows[i].position.y=.149-.007*strike+.004*reaction
 }
 const lips=f.mouth.geometry.attributes.position;
 for(let j=0;j<=20;j++){
  const u=j/10-1,x=u*(.026+.008*Math.max(0,reaction));
  const y=.058+u*u*(.012*reaction-.003*strike);
  const opening=.0018+(1-u*u)*(.006*strike+.007*Math.max(0,reaction)+.002*effort);
  const z=-.1115+.006*u*u;
  lips.setXYZ(j,x,y+opening,z);lips.setXYZ(j+21,x,y-opening,z)
 }
 lips.needsUpdate=true;
 if(mode==='play'&&!drill&&!paused)r.sweat=Math.min(1,r.sweat+dt*(.0025+.006*effort));
 f.base.roughness=f.thin.roughness=.57-.34*r.sweat;
 const kickLoad=Math.max(0,Math.sin(p.motion.phase*pi*4));
 const acceleration=clamp((speed-r.prevSpeed)/Math.max(dt,.001),-18,18);r.prevSpeed=speed;
 // Integrate damped secondary motion in bounded substeps.
 for(let t=dt;t>0;t-=1/120){
  const h=Math.min(t,1/120);
  r.lagSpeed+=h*(accelerationForce(acceleration,effort)-120*r.lag-14*r.lagSpeed);
  r.lag+=r.lagSpeed*h;
  r.vertical+=h*(effort*kickLoad*5+strike*1.8-310*r.bounce-19*r.vertical);
  r.bounce+=h*r.vertical
 }
 f.hair.position.y=r.bounce;f.hair.rotation.z=.4*r.lag;f.hair.position.z=r.lag*.24;
 r.uniforms.wear.value.set(r.sweat,...r.dirt,0);
 r.uniforms.cloth.value.set(elapsed,r.lag,effort,p.motion.turn);
 for(let i=0;i<2;i++){
  const load=p.motion.feet[i].locked?1:0;
  const bend=Math.min(1,Math.abs(p.legs[i][1].rotation.x)*.76);
  r.body.morphTargetInfluences[i*2]=clamp(load*.44+bend*.48+strike*(i?.82:.46),0,1);
  r.body.morphTargetInfluences[i*2+1]=clamp(load*.62+effort*.16+strike*(i?.86:.23),0,1)
 }
 uploadBones(r)
}
function accelerationForce(acceleration,effort){return .095*acceleration+1.28*effort}

// Ground actions temporarily override locomotion. Pivot at the hips, then
// restore a neutral parent transform before the next foot-lock solve.
function startGroundAction(p,kind,side){
 if(p.action||p.warp||p===owner)return;
 p.action={kind,side,age:0,marked:false,duration:kind==='slide'?.78:.96};
 if(kind==='slide')p.vel.addScaledVector(p.dir,3.3);
 for(const foot of p.motion.feet){foot.locked=false;foot.release=0}
}
function playerPose(p,dt){
 clearPhysicalPose(p);
 const r=p.rig;
 p.g.rotation.set(0,0,0);p.g.position.set(0,0,0);
 p.arms[0].rotation.z=-.19;p.arms[1].rotation.z=.19;
 animatePlayer(p,dt);
 secondaryMotion(p,dt);
 wallPose(p);
 const a=p.action;
 if(a){
  if(a.kind!=='slide')a.age+=dt;
  const t=a.age/a.duration;
  const strength=T.MathUtils.smoothstep(t,0,.29)*(1-T.MathUtils.smoothstep(t,.56,1));
  const diving=a.kind==='dive',s=a.side;
  if(!a.marked&&t>.29){
   if(diving){
    const point=p.pos.clone();point.x+=s*p.side*.48;point.y=.2;
    contactReaction(p,point,new V(0,6,0),2)
   }
   const side=s>0?1:0;
   r.dirt[side]=Math.min(1,r.dirt[side]+(diving?.83:.76));
   r.dirt[1-side]=Math.min(1,r.dirt[1-side]+.23);a.marked=true
  }
  const blend=(x,y)=>x+(y-x)*strength;
  p.upper.rotation.x=blend(p.upper.rotation.x,diving?-.09:.51);
  for(let i=0;i<2;i++){
   const [leg,shin,boot]=p.legs[i],arm=p.arms[i],sign=i?1:-1;
   const extended=sign===s;
   leg.rotation.set(blend(leg.rotation.x,diving?(extended?.18:-.21):(extended?1.47:1.88)),0,blend(leg.rotation.z,diving?0:sign*.16),'ZXY');
   shin.rotation.x=blend(shin.rotation.x,diving?-.37:(extended?-.08:-.98));
   boot.rotation.set(blend(boot.rotation.x,-.45),boot.rotation.y*(1-strength),boot.rotation.z*(1-strength));
   arm.rotation.x=blend(arm.rotation.x,diving?.23:-.44);
   arm.rotation.z=blend(arm.rotation.z,sign*(diving?2.93:1.02));
   arm.userData.elbow.rotation.x=blend(arm.userData.elbow.rotation.x,.29)
  }
  const tilt=-s*strength*(diving?1.5:.21);
  p.g.rotation.z=tilt;
  p.g.position.x=.92*sin(tilt);
  p.g.position.y=blend(.92+p.g.position.y,groundHeight(p.pos.x,p.pos.z)+(diving?.32:.265))-.92*cos(tilt);
  let lift=0;
  for(const [,,foot] of p.legs){
   foot.updateWorldMatrix(true,false);
   for(const point of soleSamples){
    solePoint.copy(point).applyMatrix4(foot.matrixWorld);
    lift=Math.max(lift,groundHeight(solePoint.x,solePoint.z)-solePoint.y)
   }
  }
  p.g.position.y+=lift;
  if(t>=1){p.action=null;resetMotion(p)}
 }
 if(catchState){
  const joy=catchState.side===-p.side;
  const w=T.MathUtils.smoothstep(catchState.age,.25,.92);
  p.upper.rotation.x+=(joy?.08:-.22)*w;
  for(let i=0;i<2;i++){
   p.arms[i].rotation.z+=(i?1:-1)*w*(joy?2.23:.11);
   if(joy)p.arms[i].rotation.x*=1-w
  }
 }
 if(p.jockey&&!p.action&&!p.poke){
  p.upper.rotation.x-=.16;p.arms[0].rotation.z-=.49;p.arms[1].rotation.z+=.49
 }
 if(calling(p))p.arms[1].rotation.z+=2.38*Math.min(1,(callUntil-playTime)*5,(playTime-callUntil+1.4)*5);
 if(p.skill){
  const m=p.skill;
  if(m.index>=7&&!m.hit){
   const swing=sin(pi*m.age/m.windup);
   p.upper.rotation.y+=swing*(m.index===7?.53:.32);p.arms[0].rotation.z-=.89*swing
  }
  if(m.index===4&&!m.hit){
   const lean=m.sign*sin(pi*m.age/m.windup);
   p.g.position.x-=.14*lean;p.upper.rotation.z+=.42*lean;
   p.arms[lean>0?0:1].rotation.z-=lean*.67
  }
  p.upper.rotation.z+=m.sign*(m.hit?-.18:.23)*sin(pi*m.age/(m.windup+m.duration))
 }
 if(restart?.throwing&&restart.taker===p){
  const u=restart.taking?1-restart.windup/.34:0;
  for(let i=0;i<2;i++){
   const arm=p.arms[i];arm.rotation.set(3.25-u*.93,0,(i?1:-1)*.025);
   arm.userData.elbow.rotation.x=.49*(1-u)
  }
 }
 if(p.misstep){
  const m=p.misstep,w=m.force*sin(pi*m.age/m.duration);
  p.upper.rotation.z+=w*.38*(m.direction.x*p.dir.z-m.direction.z*p.dir.x);
  p.arms[0].rotation.z-=w*.6;p.arms[1].rotation.z+=w*.6
 }
 if(p.impact)impactPose(p);
 physicalPose(p,false);
 updateAppearance(p,dt)
}
