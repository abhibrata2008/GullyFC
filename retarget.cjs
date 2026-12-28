const fs=require('fs'),T=require('./three.min.js');
function read(id){
 const [header,body]=fs.readFileSync(id,'utf8').split('MOTION');
 const stack=[],nodes=[],byName={};
 let joint;
 for(const line of header.trim().split('\n')){
  const [key,...a]=line.trim().split(/\s+/);
  if(['JOINT','ROOT','End'].includes(key)){
   joint={parent:stack.at(-1),p:new T.Vector3(),q:new T.Quaternion(),name:a[0]};
   if(key!=='End'){nodes.push(joint);byName[a[0]]=joint}
  }else if(key==='{')stack.push(joint);
  else if(key==='}')stack.pop();
  else if(key==='OFFSET')joint.offset=new T.Vector3(...a.map(Number));
  else if(key==='CHANNELS'&&a.slice(-3).join()!=='Zrotation,Yrotation,Xrotation')throw Error('rotation')
 }
 const rad=Math.PI/180;
 return body.trim().split('\n').slice(2).map(row=>{
  const a=row.trim().split(/\s+/).map(Number);
  nodes.forEach((j,i)=>{
   const k=3+i*3;
   j.q.setFromEuler(new T.Euler(a[k+2]*rad,a[k+1]*rad,a[k]*rad,'ZYX'));
   if(!j.parent)j.p.fromArray(a);
   else{j.p.copy(j.offset).applyQuaternion(j.parent.q).add(j.parent.p);j.q.premultiply(j.parent.q)}
  });
  const vec=(a,b)=>byName[b].p.clone().sub(byName[a].p);
  const pitch=(a,b)=>{let v=vec(a,b);return Math.atan2(v.z,-v.y)};
  const spine=vec('Hips','Neck');
  let pose=[-Math.atan2(spine.z,spine.y)];
  for(const s of ['Left','Right']){
   let thigh=pitch(s+'UpLeg',s+'Leg'),shin=pitch(s+'Leg',s+'Foot'),arm=pitch(s+'Arm',s+'ForeArm'),fore=pitch(s+'ForeArm',s+'Hand');
   let toe=vec(s+'Foot',s+'ToeBase');
   pose.push(thigh,shin-thigh,arm,Math.acos(T.MathUtils.clamp(vec(s+'Arm',s+'ForeArm').normalize().dot(vec(s+'ForeArm',s+'Hand').normalize()),-1,1)),Math.atan2(toe.y,toe.z));
  }
  return {z:a[2]*.058,pose}
 })
}

// Trim a stride per capture and align the lead knee for cross-gait matching.
// Slots are gameplay speeds. Cadence and joint ranges adapt to the shorter rig.
const clips=[
 ['idle','16_32',10,70,0,0],
 ['walk','02_01',122,255,1.4,.94],
 ['jog','02_03',34,123,3.15,1.32],
 ['run','09_01',8,98,5.65,1.62],
 ['sprint','09_05',8,97,8.25,1.96]
].map(([name,id,start,end,speed,hz])=>{
 const data=read(id+'.bvh').slice(start,end);
 const peak=name==='idle'?0:data.reduce((best,f,i)=>f.pose[1]>data[best].pose[1]?i:best,0);
 const frames=Array.from({length:name==='idle'?1:48},(_,i)=>{
  const t=(peak+i*data.length/48)%data.length;
  const a=data[Math.floor(t)].pose,b=data[(Math.floor(t)+1)%data.length].pose;
  const p=a.map((x,j)=>x+(b[j]-x)*(t%1));
  p[0]*=.68;
  for(let j of [1,6]){
   if(name==='idle'){p[j]+=.074;p[j+1]*=.62}
   if(name==='sprint'){p[j]*=1.24;p[j+1]*=1.06}
   p[j+2]=p[j+2]*1.24+.06;
   p[j+3]*=.77;
   p[j+4]=Math.max(-1.42,Math.min(.54,p[j+4]+.34));
  }
  return p.map(x=>+x.toFixed(4))
 });
 return {name,id,speed,hz,frames}
});
fs.writeFileSync('poses.js','// Retargeted CMU poses. See MOTION.txt and retarget.cjs.\nconst motionClips='+JSON.stringify(clips)+';\n')
