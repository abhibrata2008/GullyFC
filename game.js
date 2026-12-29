"use strict";
const $=id=>document.getElementById(id),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),flat=(x,z)=>new V(x,0,z);
const fixtureData=globalThis.fixture;
const matchSeconds=60*(fixtureData?.minutes||3);
$('matchTotal').textContent=(matchSeconds/60)+' MIN MATCH';
function clockText(seconds){
 const n=Math.ceil(seconds);
 return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
}
const hosting=fixtureData?.role==='host',visiting=fixtureData?.role==='guest';
const rival={player:null,keys:new Set(),yaw:Math.PI,acting:false};
const teamName=side=>(side===1?fixtureData?.home[0]:fixtureData?.away[0])||(side===1?'GULLY':'BLOCK');
$('homeName').textContent=teamName(1);$('awayName').textContent=teamName(-1);
function human(p){return p===active||hosting&&p===rival.player}
function buttons(p){return hosting&&p===rival.player?rival.keys:keys}
function rivalMove(){
 if(rival.stick)return rival.stick.clone().applyAxisAngle(soleUp,rival.yaw);
 const k=(a,b)=>Number(rival.keys.has(a)||rival.keys.has(b));
 return flat(k('KeyD','ArrowRight')-k('KeyA','ArrowLeft'),k('KeyS','ArrowDown')-k('KeyW','ArrowUp')).normalize().applyAxisAngle(soleUp,rival.yaw)
}
const players=[],keys=new Set(),names=fixtureData?[...fixtureData.home.slice(1,7),...fixtureData.away.slice(1,7)]:['ARJUN','KABIR','RAJ','DEV','VIR','ISHAAN','ALI','SAM','NEIL','ROHAN','OM','ARYAN'];
// One batched pass builds soft contact patches without floating decals.
const contactScene=new T.Scene();
const contactCamera=new T.OrthographicCamera(-X-2,X+2,Z+2,-Z-2,.1,3);
contactCamera.position.z=1;
const patches=new T.InstancedMesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 transparent:true,depthWrite:false,depthTest:false,
 vertexShader:`
  varying vec2 coord;
  varying float strength;
  void main(){
   coord=position.xy;
   strength=instanceColor.r;
   gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
  }`,
 fragmentShader:`
  varying vec2 coord;
  varying float strength;
  void main(){
   float r2=dot(coord,coord);
   float fade=max(0.,1.-r2);
   gl_FragColor=vec4(vec3(1.),strength*fade*fade*fade);
  }`
}),64);
patches.frustumCulled=false;
contactScene.add(patches);
const patchMatrix=new T.Matrix4(),patchColor=new T.Color(),solePoint=new V();
function contact(x,z,radius,opacity){
 const i=patches.count++;
 patchMatrix.makeScale(radius,radius,1).setPosition(x,z,0);
 patches.setMatrixAt(i,patchMatrix);
 patches.setColorAt(i,patchColor.setScalar(opacity))
}
function drawContacts(){
 patches.count=0;
 for(const p of players){
  contact(p.pos.x,p.pos.z,.69,.29);
  for(let i=0;i<2;i++){
   const foot=p.full?.bones[57+5*i]||p.legs[i][2];
   foot.updateWorldMatrix(true,false);
   // Follow heel and toe separately through each stride and kick.
   for(const z of [-.144,.035]){
    solePoint.set(0,-.068,z).applyMatrix4(foot.matrixWorld);
    const lift=Math.max(0,solePoint.y-groundHeight(solePoint.x,solePoint.z)-.003);
    contact(solePoint.x,solePoint.z,.245+lift*.46,.84/(1+55*lift*lift))
   }
  }
 }
 const point=replayActive?ball.position:bp,gap=Math.max(0,point.y-.23);
 contact(point.x,point.z,.51+gap*.21,.47/(1+gap*2.6));
 contact(point.x,point.z,.285+gap*.4,.96/(1+gap*gap*40));
 patches.instanceMatrix.needsUpdate=patches.instanceColor.needsUpdate=true;
 renderer.setRenderTarget(contactMap);
 renderer.render(contactScene,contactCamera);
 renderer.setRenderTarget(null)
}
const bootGeometry=new T.SphereGeometry(.5,16,12);
function player(side,id,x,z){
 const no=[7,11,9,1,4,5][id];
 const rig=makeFootballer(players.length,side,id,names[players.length],no);
 const {root,g,upper,legs,arms}=rig;
 let p={rig,root,g,upper,side,id,...attributes(players.length),no,legs,arms,pos:root.position,home:flat(x,z*side),dir:flat(0,-side),vel:new V(),target:new V(),speed:5,nextDecision:0,phase:0,kick:0,energy:1,name:names[players.length]};players.push(p)
}
for(let s of [1,-1]){player(s,0,0,1);player(s,1,-10,2);player(s,2,10,2);player(s,3,0,Z-1.5);player(s,4,-6,11);player(s,5,6,11)}
if(fixtureData)for(const [id,p] of [['home',players[0]],['away',players[6]]]){
 $(id).style.backgroundColor='#'+p.rig.kit.toString(16).padStart(6,'0');
 $(id).style.color='#'+p.rig.trim.toString(16).padStart(6,'0')
}
const ball=group();
// Shade the panels on the sphere itself so nothing protrudes past contact.
const shell=shape(ball,new T.SphereGeometry(.5,48,32),0xfff8e5,0,0,0,.46,.46,.46);
shell.material=shell.material.clone();
shell.material.onBeforeCompile=shader=>{
 shader.vertexShader='varying vec3 panelDir;\n'+shader.vertexShader.replace('#include <begin_vertex>',
  '#include <begin_vertex>\npanelDir=position;');
 shader.fragmentShader='varying vec3 panelDir;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
  #include <color_fragment>
  vec3 n=abs(normalize(panelDir));
  vec3 a=vec3(0.,.525731,.850651);
  vec3 axis=a;
  if(dot(n,a.yzx)>dot(n,axis))axis=a.yzx;
  if(dot(n,a.zxy)>dot(n,axis))axis=a.zxy;
  vec3 t=normalize(cross(axis,vec3(0.,1.,0.)));
  vec2 uv=vec2(dot(n,t),dot(n,cross(axis,t)));
  float sector=6.2831853/5.;
  float edge=length(uv)*cos(mod(atan(uv.y,uv.x)+sector*.5,sector)-sector*.5);
  diffuseColor.rgb=mix(vec3(.008,.012,.018),diffuseColor.rgb,smoothstep(.25,.265,edge));
 `);
};
let ring=new T.Mesh(new T.RingGeometry(.55,.596,60),new T.MeshBasicMaterial({color:0xd4ff3f,side:T.DoubleSide}));ring.rotation.x=-pi/2;scene.add(ring);
let arrow=new T.Mesh(new T.ConeGeometry(.153,.213,4),new T.MeshBasicMaterial({color:0xd4ff3f}));arrow.rotation.z=pi;scene.add(arrow);
let active,owner,velocity=new V(),bp=new V(),score,time,mode,paused,wide=false,lock,hold,delay,receiver,toast=0,elapsed=0;
function message(str,duration=1.4){$('notice').textContent=str;$('notice').hidden=false;toast=duration}
function possess(p){if(queued?.p!==p)clearQueue();caller=null;nextCall=0;cancelPass();if(owner)owner.skill=null;flagged.clear();p.touchDelay=0;p.touchCount=0;p.tap=null;owner=p;lastSide=p.side;p.nextDecision=0;hold=0;velocity.setScalar(0);spin.setScalar(0);receiver=null;if(p.side===1&&p.id!==3)active=p;else if(hosting&&p.id!==3)rival.player=p}
function kickoff(side){
 replayFrames.length=0;replayActive=false;
 clearQueue();
 restart=null;returnTime=0;nextChallenge=0;penaltyDive=null;
 stopMouse();pointer.yaw=0;pointer.pitch=.255;
 resetCatch();
 players.forEach(p=>{resetDefence(p);p.nextPoke=0;p.target.copy(p.home);p.pos.copy(p.home);if(p.id===0)p.pos.z=p.side*(p.side===side?.65:5.7);p.dir.set(0,0,-p.side);if(p.id===1||p.id===2){
  if(p.side!==side)p.pos.z=p.side*5.2;
  else p.pos.x*=.72
 }if(!p.id&&p.side!==side)p.pos.x=-1.8;p.vel.setScalar(0);if(!features[75]||drill)p.energy=1;p.runSpot=null;p.skill=null;p.skillReady=0;p.guard=null;p.brace=0;p.cut=null;p.tap=null;p.ragdoll=null;p.wall=null;p.action=null;p.kick=0;p.warp=null;p.root.rotation.y=p.side===1?0:pi;resetMotion(p)});
 if(hosting)rival.player=outfield(-1)[0];active=outfield(1)[0];possess(outfield(side)[0]);bp.set(.4*side,.23,0);lock=.7;mode='play'
}
function reset(){resetTurf();resetCards();portrait=false;for(const p of players){p.energy=1;p.windDown=false;p.rig.sweat=0;p.rig.dirt.fill(0)}leaveDrill();pendingTime=0;score=[0,0];time=matchSeconds;playTime=0;secondHalf=false;centre(1,true);mode='ready';paused=false;keys.clear();$('panel').hidden=true;if(!restart)message(features.Mouse?'CLICK TO CONTROL  ·  WASD TO MOVE':'MOVE TO KICK OFF ↑',Infinity);updateCamera(1,true)}
function menu(open){
 if(broadcast)return;
 clearQueue();if(open)showProfile(active);
 if(hosting&&globalThis.syncPause)globalThis.syncPause(open);
 cancelPass();
 stopMouse();
 paused=open;if(open&&document.pointerLockElement)document.exitPointerLock();keys.clear();$('panel').hidden=!open;
 $('title').textContent=mode==='end'?(score[0]===score[1]?'Draw':score[0]>score[1]?teamName(1)+' wins':teamName(-1)+' wins'):'Paused';
 $('result').textContent=drill?'Free kicks  '+drill.goals+' / '+drill.attempts:teamName(1)+'   '+score[0]+'  –  '+score[1]+'   '+teamName(-1);$('resume').hidden=mode==='end'
}
$('pause').onclick=()=>menu(true);$('resume').onclick=()=>{menu(false);if(mousePlay()&&mode==='play')captureMouse()};$('restart').onclick=newFixture;$('view').onclick=()=>{if(portrait)portrait=false;else wide=!wide;updateCamera(0,true)};
function input(){
 if(rival.acting)return rivalMove();
 if(queuedAim)return queuedAim.clone();
 const k=(a,b)=>Number(keys.has(a)||keys.has(b));
 const keyboard=flat(k('KeyD','ArrowRight')-k('KeyA','ArrowLeft'),k('KeyS','ArrowDown')-k('KeyW','ArrowUp'));
 if(!keyboard.lengthSq())keyboard.copy(stick);
 if(mousePlay()&&pointer.held&&!keyboard.lengthSq())keyboard.z=-1;
 if(mousePlay())keyboard.applyAxisAngle(soleUp,pointer.yaw);
 return keyboard.normalize()
}
function nearest(list,pos){return list.reduce((a,b)=>a.pos.distanceToSquared(pos)<b.pos.distanceToSquared(pos)?a:b)}
const outfield=s=>players.filter(p=>p.side===s&&p.id!==3);
let lastSide=1,passTarget=flat(0,0),playTime=0;
function lane(a,b,rivals){
 // Estimate clearance along the pass, including a short reaction step.
 let dx=b.x-a.x,dz=b.z-a.z,space=6;
 for(let q of rivals){
  let x=q.pos.x+q.vel.x*.16-a.x,z=q.pos.z+q.vel.z*.16-a.z;
  let t=clamp((x*dx+z*dz)/(dx*dx+dz*dz+.001),0,1);
  space=Math.min(space,Math.hypot(x-t*dx,z-t*dz))
 }
 return space
}
function bestPass(p,manual){
 let aim=manual?input():flat(0,-p.side),best=-Infinity,choice;
 let rivals=outfield(-p.side);
 const limit=features[50]&&features[61]&&!restart?offsideLine(p.side):Infinity;
 for(let q of outfield(p.side)){
  if(q===p)continue;
  let delta=q.pos.clone().sub(p.pos),d=delta.length(),progress=-delta.z*p.side;
  let clearance=lane(p.pos,q.pos,rivals),room=nearest(rivals,q.pos).pos.distanceTo(q.pos);
  let value=clamp(progress,-9,10)*.24+Math.min(4,room)*.55+Math.min(clearance,3)
    -Math.abs(d-10)*.19-(clearance<1.15?4:0)-(d<3?5:0);
  if(-p.side*q.pos.z>limit+.04)value-=18;
  if(manual&&aim.lengthSq())value+=delta.normalize().dot(aim)*12;
  if(value>best){best=value;choice=q}
 }
 return {choice,best}
}
// Keep possession during preparation. Aim is sampled once, before the pass
// changes the active player. A short settling touch handles loose pickups.
function strike(p,pass,chosen,style=null){
 if(owner!==p||p.warp?.time<=0||p.action)return;
 p.skill=null;
 const radial=bp.clone().sub(p.pos);radial.y=0;
 const distance=radial.length();
 if(distance<.001)radial.copy(p.dir);
 radial.normalize();
 const directed=!pass&&(restart?.aimed||restart?.kind==='PENALTY'&&human(p)&&!input().x);
 const aim=directed?0:drill?drill.aim:input().x;
 const curl=!pass&&human(p)&&aim!==0&&(!!drill||buttons(p).has('KeyE'));
 const recipient=pass?(chosen||passRecipient(p,style?.type)):null;
 const targetX=pass?0:drill?aim*4.85:curl?aim*(1.8+.0094*(Z+p.side*p.pos.z)**2):human(p)?(aim*2.05||(bp.x>0?-1.65:1.65)):
  (players.find(q=>q.side!==p.side&&q.id===3).pos.x>0?-1:1)*range(1.1,2.65);
 const destination=pass?aimPass(p,passPoint(p,recipient,style)):flat(targetX,-Z*p.side);
 if(directed){
  const distance=clamp(Math.hypot(bp.x,bp.z+Z*p.side),5,34);
  destination.copy(bp).addScaledVector(aimVector(restart),distance);
  destination.y=0
 }
 const direction=destination.clone().sub(p.pos).normalize();
 if(!direction.lengthSq())direction.copy(p.dir);
 // Turn the settling touch around the planted leg, keeping the ball on
 // the striking side even when the chosen pass is behind the player.
 const facing=Math.atan2(-direction.x,-direction.z);
 const turn=facing-p.root.rotation.y;
 const duration=(pass ? .135 : .16)+.055*Math.abs(Math.atan2(sin(turn),cos(turn)));
 const touch=p.pos.clone().addScaledVector(direction,.65);
 touch.x-=direction.z*.135;touch.z+=direction.x*.135;
 if(drill||restart)touch.copy(bp);
 touch.x=clamp(touch.x,-X,X);touch.z=clamp(touch.z,-Z,Z);touch.y=ballRadius;
 const startAngle=Math.atan2(radial.x,radial.z);
 const angle=Math.atan2(touch.x-p.pos.x,touch.z-p.pos.z)-startAngle;
 const originalDir=p.dir.clone();p.dir.copy(direction);
 p.kick=0;p.cut=null;
 p.warp={originalDir,passDirection:direction,awkward:pass?bodyPenalty(p,direction):0,style,destination:destination.clone(),time:-duration,duration,start:bp.clone(),touch,pass,recipient,aim,curl,
  startAngle,angle:Math.atan2(sin(angle),cos(angle)),distance,
  axis:new V(),target:new V(),orientation:new T.Quaternion()};
 planSwing(p.warp,p,destination.sub(touch));
 lock=Math.max(lock,duration+.05)
}
function launch(p,w){
 checkLine(p);
 receiver=w.recipient;
 if(receiver){
  passTarget.copy(w.destination);
  if(p.side===1)active=receiver;else if(hosting)rival.player=receiver
 }
 w.time=0;
 playCue(w.pass?(w.cross||['Loft','Cross'].includes(w.style?.type)?'loft':'pass'):'kick');
 strikeImpulse(w);
 if(w.style)drivePass(w);
 applyBodyPenalty(w);ratePass(p,w);accuracyLoss(p,w);
 owner=null;lock=.16;hold=0
}
function prepareKick(p,dt){
 const w=p.warp;
 w.time=Math.min(0,w.time+dt);
 const blend=T.MathUtils.smoothstep(1+w.time/w.duration,0,.82);
 if(blend>=1){bp.copy(w.touch);spin.setScalar(0);velocity.setScalar(0)}
 else{
  const angle=w.startAngle+blend*w.angle;
  const r=w.distance+(Math.hypot(w.touch.x-p.pos.x,w.touch.z-p.pos.z)-w.distance)*blend;
  bp.set(clamp(p.pos.x+r*sin(angle),-X,X),w.start.y+(ballRadius-w.start.y)*blend,
    clamp(p.pos.z+r*cos(angle),-Z,Z))
 }
 if(w.time===0){launch(p,w);return true}
 return false
}
function planTeam(s){
 let team=outfield(s),rivals=outfield(-s),attack=lastSide===s;
 const smart=features[61]&&owner?.side===s;
 const line=smart?offsideLine(s):Infinity;
 if(smart&&s===1)callForBall(team,rivals,line);
 let press=nearest(team,bp);
 if(human(press)&&(press.pos.distanceTo(bp)>2.8||!(press===active?input():rivalMove()).lengthSq()))press=nearest(team.filter(q=>!human(q)),bp);
 // Match the deepest threats to available markers, leaving a spare player for cover.
 let free=team.filter(q=>q!==press&&!human(q)),marks=new Map();
 if(!attack){
  for(let rival of rivals.filter(q=>q!==owner&&q.pos.z*s>-5).sort((a,b)=>s*(b.pos.z-a.pos.z))){
   if(free.length<2)break;
   let marker=nearest(free,rival.pos);free.splice(free.indexOf(marker),1);marks.set(marker,rival)
  }
 }
 for(let p of team){
  let t=p.target,wing=p.id===1||p.id===2,back=p.id>=4,sign=Math.sign(p.home.x);
  let wave=sin(playTime*1.15+p.id*2.4),depth=bp.z*s;
  p.speed=5.1;
  if(p===owner)continue;
  if(p===owner?.warp?.recipient){t.copy(features[59]?owner.warp.destination:p.pos);if(smart)stayOnside(t,s,line);continue}
  if(p===receiver){
   t.copy(passTarget);p.speed=6.6;
   if(bp.distanceTo(t)<2||velocity.dot(t.clone().sub(bp))<=0||velocity.length()<4)t.copy(bp).addScaledVector(velocity,.12)
  }else if(p===press&&(!attack||(!owner&&!receiver))){
   t.copy(bp).addScaledVector(owner?owner.vel:velocity,owner ? .19 : .12);p.speed=6.15
  }else if(attack){
   if(back){
    t.set(sign*6+bp.x*.36,0,s*clamp(depth*.64+10,-6,20))
   }else if(wing){
    let near=bp.x*sign>4,cut=clamp((-depth-7)/10,0,1);
    t.set(sign*(11.8-cut*6+wave*1.7),0,s*(depth+(near?3:-6)+wave*3));
    if(near&&depth<-12)t.x=sign*10;
    p.speed=wave<-.3?6.65:5.25
   }else{
    t.set(-bp.x*.26+wave*4.5,0,s*(depth-8+wave*2));p.speed=6.4
   }
  }else if(marks.has(p)){
   let q=marks.get(p);t.copy(q.pos).addScaledVector(q.vel,.26);
   t.x=t.x*.78+bp.x*.13;t.z+=s*1.9;p.speed=5.85
  }else{
   t.set(p.home.x*.62+bp.x*.38,0,s*clamp(depth*.8+(back?11:wing?3:-5),-13,21))
  }
  if(smart)findSpace(p,team,rivals,line);
  t.y=0;t.x=clamp(t.x,1-X,X-1);t.z=clamp(t.z,2-Z,Z-2)
 }
}
function decide(p){
 let s=p.side,goal=flat(0,-Z*s),rivals=outfield(-s),threat=nearest(rivals,p.pos);
 let pressure=p.pos.distanceTo(threat.pos),distance=p.pos.distanceTo(goal);
 if(p.id===3){if(hold>.65)strike(p,true);return}
 if(human(p))return;
 const wait=features[52]&&s<0?.28:0;
 if(hold>.32+wait&&distance<11&&(distance<6||lane(bp,goal,rivals)>1)){
  strike(p,false);return
 }
 if(playTime<p.nextDecision)return;
 p.nextDecision=playTime+.23;
 let {choice,best}=bestPass(p,false);
 if(hold>.42+wait&&((pressure<3.3&&best>-.2)||(hold>1.05&&best>4.4)||hold>2.6)){
  strike(p,true,choice);return
 }
 // Pick an open dribble lane, favouring the previous turn to avoid jitter.
 let high=-Infinity;
 for(let angle of [0,.52,-.52,1.08,-1.08,1.65,-1.65]){
  let d=flat(sin(angle),-s*cos(angle)),end=p.pos.clone().addScaledVector(d,4);
  if(Math.abs(end.x)>X-1||Math.abs(end.z)>Z-.7)continue;
  let space=nearest(rivals,end).pos.distanceTo(end);
  let value=distance-end.distanceTo(goal)+Math.min(space,5)*.65+lane(p.pos,end,rivals)*1.5+d.dot(p.dir)*.9;
  if(value>high){high=value;p.target.copy(end)}
 }
 p.speed=pressure<3?6.1:5.5
}
function action(){
 if(bufferAction('KeyB'))return;
 if(busy(active)||restart)return;
 if(owner===active)strike(active,false);
 else if(features[62])stand(active);
 else if(features[49]&&owner&&owner.side!==active.side&&active.pos.distanceTo(owner.pos)<1.12&&horizontalGap(active)>1.32&&active.vel.dot(owner.dir)>4.5)foul(active,owner);
 else if(lock<=0&&bp.y<1.7&&active.pos.distanceTo(bp)<tackleReach(active,1.95)){if(offside(active))return;possess(active);lock=.66;active.kick=.22}
 else active.vel.addScaledVector(active.dir,3)
}
onkeydown=e=>{
 if(broadcast)return;
 if(e.code==='Escape'||e.code==='KeyP'){if(!e.repeat&&mode!=='end')menu(!paused);return}
 if(paused||mode==='goal')return;
 if(e.code==='KeyC'&&!e.repeat)$('view').click();
 if(e.code==='KeyV'&&!e.repeat){$('playerView').click();return}
 if(e.code==='KeyX'&&!restart&&!e.repeat&&!drill&&mode==='play'&&owner!==active){
  if(!bufferAction('KeyX'))slide(active);return
 }
 if(!hosting&&e.code==='KeyF'&&!e.repeat){$('practice').click();return}
 if(drill){
  if(e.code==='KeyB'||e.code==='Space'){e.preventDefault();if(!e.repeat)takeFreeKick()}
  if(['KeyA','ArrowLeft','KeyD','ArrowRight','KeyW','ArrowUp'].includes(e.code)&&!drill.flying){
   if(drill.result)setWall();
   drill.aim=['KeyA','ArrowLeft'].includes(e.code)?-1:['KeyD','ArrowRight'].includes(e.code)?1:0;
   drillPrompt()
  }
  return
 }
 if(restart){
  e.preventDefault();
  if(restart.side<0||restart.taking||restart.pending)return;
  if(!features.Mouse&&restart.kind!=='PENALTY'&&['KeyA','KeyD','ArrowLeft','ArrowRight'].includes(e.code)){
   rotatePiece(e.code==='KeyA'||e.code==='ArrowLeft'?-18:18);return
  }
  keys.add(e.code);
  if(!e.repeat&&(passKeys[e.code]==='Ground'||e.code==='KeyB'||restart.kind==='KICK-OFF'&&['KeyW','ArrowUp'].includes(e.code))){
   if(mousePlay()&&e.isTrusted)captureMouse();
   takeRestart(e.code==='KeyB')
  }
  return
 }
 if((e.code==='KeyR'||e.code==='KeyT')&&mode==='play'){
  if(!e.repeat&&!bufferAction(e.code))fakeKick(active,e.code==='KeyT');return
 }
 if(passKeys[e.code]&&mode==='play'){
  e.preventDefault();if(!e.repeat)startPass(e.code);return
 }
 if(/^Digit[1-7]$/.test(e.code)){
  if(!e.repeat&&!bufferAction(e.code))startSkill(active,Number(e.code.at(-1))-1);
  return
 }
 if(e.code==='KeyE'||e.code==='KeyL'||e.code==='KeyZ'){keys.add(e.code);return}
 if(!/^(Key[WASDJBQ]|Space|Arrow.*|Shift.*)$/.test(e.code))return;
 e.preventDefault();keys.add(e.code);if(e.repeat)return;
 if(mode==='ready'){mode='play';toast=0;if(mousePlay())captureMouse()}
 if(e.code==='KeyB')action();
 if(passKeys[e.code]==='Ground'&&owner===active)strike(active,true);
 if(e.code==='KeyQ'&&owner!==active)switchPlayer()
};
onkeyup=e=>{keys.delete(e.code);releasePass(e.code)};onblur=()=>{if(mode==='play')menu(true)};
function step(dt){
 if(broadcast)return true;
 integrateReactions(dt);
 if(catchState){
  updateCatch(dt);
  for(const p of players){
   p.vel.multiplyScalar(Math.exp(-dt*9));
   if(!drill&&p.warp&&p.warp.time>=0){
    p.warp.time+=dt;if(p.warp.time>=.21)p.warp=null
   }
  }
 }
 if(drill)return drillStep(dt);
 if(mode==='goal'){
  delay-=dt;
  if(delay<=0){centre(catchState.side);updateCamera(1,true)}
  return
 }
 if(mode!=='play')return;
 if(restart)return restartStep(dt);
 if(features[48]&&!secondHalf&&time<=matchSeconds/2){secondHalf=true;if(features[75])for(const p of players)p.energy=Math.min(1,p.energy+.36);centre(-1);restart.age=-1;if(fixtureData){showScene('half');return true}message('HALF TIME  ·  '+teamName(-1)+' KICK-OFF',2.45);return}
 time=Math.max(0,time-dt);if(!time){playCue('end');mode='end';if(fixtureData){showScene('end');return true}menu(true);return}
 hold+=dt;lock-=dt;
 playTime+=dt;
 for(const p of players)if(p.warp&&p.warp.time>=0){
  p.warp.time+=dt;
  if(p.warp.time>=.21)p.warp=null
 }
 drainQueue();
 if(owner&&!owner.warp)decide(owner);
 planTeam(1);planTeam(-1);
 for(let p of players){
 if(features[75])exert(p,dt);
 if(p.misstep){wrongStep(p,dt);continue}
 if(p.impact){stepImpact(p,dt);continue}
 if(p.recovery>0){p.recovery=Math.max(0,p.recovery-dt);p.vel.multiplyScalar(Math.exp(-dt*14));continue}
 if(p.poke){if(stepPoke(p,dt))return;continue}
 if(p.skill&&p!==owner)p.skill=null;
 if(p.skill){moveSkill(p,dt);continue}
 updateShield(p,dt);
 if(p.action?.kind==='slide'){stepSlide(p,dt);continue}
 if(p.warp?.time<0){p.vel.multiplyScalar(Math.exp(-dt*21));continue}
 let s=p.side,v=new V(),speed=4.75,keeper=p.id===3,manual=human(p)&&!keeper,remote=hosting&&p===rival.player;
 const movement=manual?(remote?rivalMove():input()):null;
 if(manual && !(receiver===p && (!movement.lengthSq()||features[59]&&lock>0))){
 v=movement;let run=(buttons(p).has('ShiftLeft')||buttons(p).has('ShiftRight'))&&p.energy>.04&&(!features[75]||!p.windDown)&&v.lengthSq();
 speed=run?8.25:5.95;if(!features[75])p.energy=clamp(p.energy+dt*(run?-.195:.112),0,1)
 }else{
 let target=p.target;speed=p.speed;
 if(keeper){
  if(penaltyDive?.side===s&&playTime<penaltyDive.until){
   target.set(penaltyDive.x,0,s*(Z-.35));speed=6;
   if(penaltyDive.x)startGroundAction(p,'dive',Math.sign(penaltyDive.x)*s)
  }else{
  if(!owner&&velocity.z*s>6&&bp.z*s>Z-6.5&&Math.abs(bp.x)<3.1)startGroundAction(p,'dive',s*(bp.x+velocity.x*.18-p.pos.x)>0?1:-1);
  let danger=bp.z*s>Z-7&&Math.abs(bp.x)<5;
  let prediction=!owner&&velocity.z*s>0?velocity.x*.14:0;
  target.set(clamp(bp.x*(owner ? .46 : .68)+prediction,-2.1,2.1),0,s*(Z-(danger?2.8:1.2)));speed=5.1;
  if(owner===p)target.set(0,0,s*(Z-4))
  }
 }
 v.copy(target).sub(p.pos);v.y=0;
 for(let q of players)if(q!==p&&q.side===s){
  let away=p.pos.clone().sub(q.pos),d=away.length();
  if(d<2.35)v.addScaledVector(away,(2.35-d)*1.6)
 }
 let distance=v.length();speed=Math.min(speed,distance*3.6);
 if(distance<.18)v.setScalar(0);else v.normalize()
 }
 const stanceSpeed=jockey(p,v);
 if(stanceSpeed)speed=stanceSpeed;
 else if(manual&&(remote||mousePlay())){
  const yaw=remote?rival.yaw:pointer.yaw;
  p.dir.set(-sin(yaw),0,-cos(yaw));
  // Backward input is a turn toward the camera. Keep the view independent.
  if(movement.dot(p.dir)<-.01)p.dir.copy(movement).normalize()
 }
 else if(v.lengthSq()){if(p.dir.dot(v)<-.97)p.dir.copy(v);else p.dir.lerp(v,Math.min(1,dt*16)).normalize()}
 else if(p!==owner){let look=bp.clone().sub(p.pos);look.y=0;p.dir.lerp(look.normalize(),dt*8).normalize()}
 if(features[52]&&!keeper&&!manual){
  speed*=s<0?(lastSide===1?.79:.88):.94;
  if(s<0&&owner===active&&hold<.65)speed*=.65
 }
 speed*=1+.56*(rating(p,'pace')-.8);
 if(features[75])speed*=1-.16*clamp((.65-p.energy)/.65,0,1);
 if(p.guard)speed=Math.min(speed,2.15);
 p.intent=v.multiplyScalar(speed);
 moveWithMomentum(p,dt);p.pos.addScaledVector(p.vel,dt);
 p.phase+=p.vel.length()*dt*2.32;p.kick=Math.max(0,p.kick-dt)
 }
 challengeAI();
 if(slideContacts())return;
 for(let i=0;i<players.length;i++){
 let p=players[i];
 for(let q of players.slice(i+1)){let d=p.pos.clone().sub(q.pos),l=d.length();if(l<.77){
  if(features[65]&&p.side!==q.side&&(p===owner||q===owner)){
   const victim=owner,tackler=p===owner?q:p;
   if(!busy(tackler)&&tackler.vel.dot(victim.pos.clone().sub(tackler.pos).normalize())>5.2&&judge(tackler,victim,victim.pos.clone().setY(1.12),'charge',tackler.vel))return
  }
  if(features[30]&&p.side!==q.side&&(p.id>=3||q.id>=3||p.action||q.action)){
   const relative=q.vel.clone().sub(p.vel);
   if(relative.dot(d)>3){
    const hit=p.pos.clone().lerp(q.pos,.5);hit.y=1.17;
    contactReaction(p,hit,relative,2.5);contactReaction(q,hit,relative.negate(),2.5)
   }
  }
  const share=contactShare(p,q);d.normalize().multiplyScalar(.77-l);if(!(p.warp?.time<0))p.pos.addScaledVector(d,share);if(!(q.warp?.time<0))q.pos.addScaledVector(d,share-1)}}
 p.pos.x=clamp(p.pos.x,.2-X,X-.2);p.pos.z=clamp(p.pos.z,.3-Z,Z-.3)
 }
 if(owner?.warp?.time<0)return prepareKick(owner,dt);
 if(owner){
 if(owner.skill)advanceBall(dt,touchDrag);
 else if(owner.guard)guardBall(owner,dt);
 else if(features[41])carryBall(owner,dt);
 else{
  bp.copy(owner.pos).addScaledVector(owner.dir,.68+.07*sin(owner.phase));bp.x-=owner.dir.z*.34;bp.z+=owner.dir.x*.34;bp.y=.23
 }
 hitFrame();
 if(features[48]&&outOfPlay())return;
 if(owner&&lock<=0&&!(features[52]&&owner===active&&hold<.45)&&(velocity.lengthSq()<.25||Math.abs(bp.z)<=Z&&Math.abs(bp.x)<=X))for(let q of players)if(trySteal(q))break;
 }else{
 advanceBall(dt);
 hitFrame();
 if(features[48]&&outOfPlay())return;
 if(lock<=0&&(velocity.lengthSq()<.25||Math.abs(bp.z)<=Z&&Math.abs(bp.x)<=X))for(let p of players){
 if(p.action?.line||p.poke||p.recovery>0||p.impact||p.misstep)continue;
 let radius=p.id===3?1.22:p.action?.kind==='slide'?1.55:.77;
 if(Math.hypot(p.pos.x-bp.x,p.pos.z-bp.z)<radius&&bp.y<(p.id===3?1.86:1.12)){if(offside(p))return;contactReaction(p,bp,velocity);receiveBall(p);break}}
 }
 if(!features[48]&&Math.abs(bp.x)>X){bp.x=clamp(bp.x,-X,X);velocity.x*=-.65}
 if(Math.abs(bp.z)>Z+(features[48]?ballRadius:0)){
 if(Math.abs(bp.x)<2.38&&bp.y<2.17){
 score[bp.z<0?0:1]++;mode='goal';delay=2.45;message(teamName(bp.z<0?1:-1)+' SCORES!',2.25);startCatch();keys.clear()
 }else{bp.z=clamp(bp.z,-Z,Z);velocity.z*=-.65}
 }
 turnBall(dt);
}
let portrait=false;
$('playerView').onclick=()=>{portrait=!portrait;updateCamera(0,true)};
function updateCamera(dt,snap=false){
 if(replayActive&&catchState){
  const {side,impactX}=catchState;
  camera.position.set(impactX>0?-4.8:4.8,1.18,side*(Z-2.8));
  camera.lookAt(ball.position);return
 }
 if(portrait){
  const q=active.root.quaternion;
  const aim=active.pos.clone().add(new V(0,.95,0));
  const eye=new V(-.58,1.18,-2.92).applyQuaternion(q).add(active.pos);
  camera.position.lerp(eye,snap?1:1-Math.exp(-dt*14));camera.lookAt(aim);return
 }
 if(catchState&&(!drill||catchState.age<2.25)){
  const {side,impactX,age}=catchState;
  const angle=impactX<0?1:-1;
  camera.position.set(angle*3.35,1.42+age*.25,side*(Z-3.55-age*.54));
  camera.lookAt(impactX*.45,1,side*(Z+.83));return
 }
 if(drill){
  const zoom=wide?1:0;
  camera.position.set(.85,3.2+zoom*5,practiceOffset+1.4+zoom*3);
  camera.lookAt(0,.72,practiceOffset-13);return
 }
 const piece=localPiece();
 if(piece&&(piece.kind!=='KICK-OFF'||piece.aimed)){pieceView(piece);return}
 if(restart&&!restart.pending&&restart.kind!=='KICK-OFF'){
  if(restart.side===1&&restart.taking)pieceView(restart);
  else restartView();
  return
 }
 if(mousePlay()){
  const pos=followPlayer(dt,snap),yaw=pointer.yaw;
  const behind=flat(sin(yaw),cos(yaw));
  let distance=wide?12:6.4;
  // Pull the camera inside the boundary when turning close to a wall.
  for(const [key,limit] of [['x',X+2.45],['z',Z+2.45]]){
   const d=behind[key];
   if(Math.abs(d)>.001)distance=Math.min(distance,(Math.sign(d)*limit-pos[key])/d)
  }
  const height=groundHeight(pos.x,pos.z);
  const target=pos.clone().addScaledVector(behind,-1.1);
  target.y=height+1;
  camera.position.copy(pos).addScaledVector(behind,distance);
  camera.position.y=height+1.25+Math.tan(pointer.pitch)*(distance+1)+(wide?2.2:0);
  camera.lookAt(target);
  if(returnTime>0&&features[46]&&!snap){
   returnTime=Math.max(0,returnTime-dt);
   const blend=T.MathUtils.smootherstep(returnTime,0,.5);
   camera.position.lerp(restartEye,blend);camera.quaternion.slerp(restartRotation,blend)
  }
  return
 }
 let f=bp.clone().lerp(active.pos,.34),gap=active.pos.distanceTo(bp),back=(wide?18:10.6)+gap*.35,height=(wide?15:6.25)+gap*.34;
 let z=Math.min(Z+2.8,Math.max(active.pos.z,bp.z)+back);
 height+=Math.max(0,Math.max(active.pos.z,bp.z)+back-z)*.61;
 let a=snap?1:1-Math.exp(-dt*6);
 camera.position.lerp(new V(f.x*.8+2.55,height,z),a);
 let target=new V(f.x*.89,.7,f.z-(wide?3:5.5));
 cameraAim.lerp(target,a);camera.lookAt(cameraAim)
}
const cameraAim=new V();
function draw(dt){
 if(cardTime>0&&(cardTime-=dt)<=0)$('card').hidden=true;
 showCharge();
 for(const p of players)playerPose(p,dt);
 arrow.visible=ring.visible=!portrait;
 // Gameplay heights are relative to the turf, including the ball's bounce.
 ball.position.copy(bp);ball.position.y+=groundHeight(bp.x,bp.z);
 if(restart?.throwing){
  const arms=restart.taker.arms;
  arms[0].userData.palm.getWorldPosition(ball.position);
  ball.position.lerp(arms[1].userData.palm.getWorldPosition(solePoint),.5)
 }
 turfStep(dt);replayFrame();displaySourcePlayers(dt);drawContacts();
 const ground=groundHeight(active.pos.x,active.pos.z);
 ring.position.copy(active.pos);ring.position.y=ground+.082;
 arrow.position.copy(active.pos);arrow.position.y=ground+2.22+.055*sin(elapsed*4);
 $('name').textContent=active.name;$('num').textContent=String(active.no).padStart(2,'0');$('num').style.color=active.yellows?'#ffdf32':'';$('energy').style.width=active.energy*100+'%';$('energy').style.backgroundColor=active.energy<.28?'#ff8650':'';
 $('practice').hidden=!drill&&mode!=='ready';
 $('home').textContent=score[0];$('away').textContent=score[1];$('clock').textContent=(features[48]?(secondHalf?'2H  ':'1H  '):'')+clockText(time);
 toast-=dt;$('notice').hidden=toast<=0||portrait||replayActive;
 updateCamera(dt);showCaller();drawPieceGuide();updateGrass(elapsed);
 try{if(hosting)sendMatchFrame();renderMatch(dt)}finally{if(replayActive)showFrame(replayLive)}
}
let last=performance.now(),pendingTime=0;
let drill=null;
const matchHelp=$('help').innerHTML;
const trailGeometry=new T.BufferGeometry();
const trailPoints=new T.BufferAttribute(new Float32Array(3*320),3);
trailGeometry.setAttribute('position',trailPoints);
const trail=new T.Line(trailGeometry,new T.LineBasicMaterial({color:0xeaff85,transparent:true,opacity:.85}));
trail.frustumCulled=false;trail.visible=false;scene.add(trail);
function leaveDrill(){
 drill=null;trail.visible=false;
 $('help').innerHTML=matchHelp;$('practice').textContent='F · Free kicks';
 document.querySelector('header').hidden=false
}
function drillPrompt(){
 const side=drill.aim<0?'LEFT CURL':drill.aim>0?'RIGHT CURL':'STRAIGHT';
 message('18 m  ·  '+side+'  ·  '+drill.goals+' / '+drill.attempts+' SCORED',Infinity)
}
function setWall(){
 portrait=false;
 kickoff(1);keys.clear();
 Object.assign(drill,{wallTime:0,flying:false,result:false,count:0,flight:0});
 active.pos.set(-.135,0,-5.35);bp.set(0,ballRadius,-6);
 const rivals=outfield(-1);
 drill.wall=rivals.slice(0,3);
 drill.wall.forEach((p,i)=>p.pos.set((i-1)*.65,0,-14));
 rivals[3].pos.set(-8,0,-19);rivals[4].pos.set(8,0,-19);
 players[1].pos.set(-9,0,-11);players[2].pos.set(9,0,-11);
 drill.keeper=players.find(p=>p.side<0&&p.id===3);
 drill.keeper.pos.set(0,0,-23);
 bp.z+=practiceOffset;
 for(const p of [...rivals,players[1],players[2],drill.keeper])p.pos.z+=practiceOffset;
 placeKicker();trailGeometry.setDrawRange(0,0);trail.visible=true;drillPrompt()
}
$('practice').onclick=()=>{
 if(paused)return;
 if(drill){reset();return}
 if(mode!=='ready')return;
 drill={goals:0,attempts:0,aim:0};
 $('practice').textContent='F · Back to match';
 document.querySelector('header').hidden=true;
 $('help').innerHTML='<span class="mouseTip">Move to aim · Left click to shoot</span><span><kbd>A</kbd> Curl left</span><span><kbd>W</kbd> Straight</span><span><kbd>D</kbd> Curl right</span><span><kbd>Space</kbd> Shoot</span>';
 setWall()
};
function takeFreeKick(){
 if(drill.result)setWall();
 if(drill.flying)return;
 drill.flying=true;drill.attempts++;if(features[26])beginApproach();else strike(active,false);toast=0
}
function drillEnd(result){
 drill.keeper.vel.setScalar(0);
 if(result==='GOAL!'){drill.goals++;startCatch()}
 drill.result=true;drill.flying=false;
 message(result+'  ·  '+drill.goals+' / '+drill.attempts+'  ·  SPACE TO RETRY',Infinity)
}
function drillStep(dt){
 const d=drill;
 wallMotion(d,dt);
 if(active.warp&&active.warp.time>=0){
  active.warp.time+=dt;if(active.warp.time>=.21)active.warp=null
 }
 if(!drill.flying){if(drill.result)d.flight+=dt;return}
 if(d.run&&!d.run.plant)return approachStep(dt);
 if(owner)return prepareKick(active,dt);
 advanceBall(dt);turnBall(dt);
 d.flight+=dt;
 if(d.count<trailPoints.count){
  trailPoints.setXYZ(d.count++,bp.x,bp.y+groundHeight(bp.x,bp.z),bp.z);
  trailPoints.needsUpdate=true;trailGeometry.setDrawRange(0,d.count)
 }
 for(const defender of d.wall){
  const jump=defender.wall?.height||0;
  if(bp.y<2.08+jump&&bp.y+ballRadius>jump&&Math.hypot(bp.x-defender.pos.x,bp.z-defender.pos.z)<.525){playCue(bp.y>1.4?'header':'collision');contactReaction(defender,bp,velocity,1.65);return drillEnd('BLOCKED')}
 }
 const keeper=d.keeper;
 if(d.flight>.56&&Math.abs(bp.x)>1)startGroundAction(keeper,'dive',bp.x>0?-1:1);
 if(d.flight>.49){
  const step=clamp(bp.x-keeper.pos.x,-1.85*dt,1.85*dt);
  keeper.pos.x+=step;keeper.vel.x=step/dt
 }
 if(bp.y<2&&Math.hypot(bp.x-keeper.pos.x,bp.z-keeper.pos.z)<.74){contactReaction(keeper,bp,velocity,1.35);return drillEnd('SAVED')};
 if(bp.z<=-Z)return drillEnd(Math.abs(bp.x)<2.38&&bp.y<2.17?'GOAL!':'WIDE');
 if(d.flight>2.5||Math.abs(bp.x)>X)return drillEnd('MISSED')
}
function frame(now){
 if(broadcast){filmFrame(now);requestAnimationFrame(frame);return}
 globalThis.updateTouch?.();
 if(visiting){guestFrame(now);requestAnimationFrame(frame);return}
 pollStick();
 const dt=clamp((now-last)/1000,0,.1);last=now;
 if(!paused){
  pendingTime+=dt;
  let advanced=0;
  while(pendingTime>0){
   const slice=Math.min(pendingTime,1/90);
   pendingTime-=slice;advanced+=slice;
   // Present the contact pose before advancing the ball, even at low FPS.
   if(step(slice)===true)break
  }
  elapsed+=advanced;if(!broadcast)draw(advanced)
 }
 requestAnimationFrame(frame)
}
const pointer={held:false,yaw:0,pitch:.43};
function mousePlay(){return features.Mouse&&!drill&&!portrait&&!catchState}
function stopMouse(){pointer.held=false}
function captureMouse(){
 if(fixtureData?.touch)return;
 if(document.pointerLockElement||!renderer.domElement.requestPointerLock)return;
 try{renderer.domElement.requestPointerLock()?.catch(()=>{})}catch{}
}
let hadLock=false;
document.addEventListener('pointerlockchange',()=>{
 if(!visiting&&hadLock&&!document.pointerLockElement&&!paused&&mode==='play'&&!drill)menu(true);
 hadLock=!!document.pointerLockElement
});
function mouseOnPitch(e){
 if(broadcast)return false;
 if(fixtureData?.touch)return false;
 return features.Mouse&&(e.type==='mousedown'||e.type==='mousemove'||e.pointerType==='mouse')&&!paused&&mode!=='goal'&&mode!=='end'&&!e.target.closest('nav,#panel')
}
function mouseAim(e){
 pointer.x=2*e.clientX/innerWidth-1;
 if(drill&&!drill.flying){
  const aim=Math.abs(pointer.x)<.105?0:Math.sign(pointer.x);
  if(aim!==drill.aim||drill.result){
   drill.aim=aim;
   if(drill.result)setWall();else drillPrompt()
  }
 }
}
window.addEventListener('mousedown',e=>{
 if(visiting||!mouseOnPitch(e)||![0,2].includes(e.button))return;
 e.preventDefault();mouseAim(e);
 if(drill){if(e.button===0)takeFreeKick();return}
 if(restart){
  if(restart.side===1){captureMouse();if(e.button===0)takeRestart(true)}
  return
 }
 if(mode==='ready'){mode='play';toast=0}
 if(!mousePlay())return;
 captureMouse();
 if(e.button===2)pointer.held=true;
 else action()
});
window.addEventListener('pointermove',e=>{
 if(!(e.buttons&2))stopMouse();
 if(mouseOnPitch(e)&&drill&&!drill.result)mouseAim(e)
});
window.addEventListener('mousemove',e=>{
 if(!visiting&&!fixtureData?.touch&&localPiece()&&mouseOnPitch(e)){
  rotatePiece(e.movementX);return
 }
 if(broadcast||fixtureData?.touch||visiting||restart||!mousePlay()||paused||mode!=='play'||(!document.pointerLockElement&&!pointer.held))return;
 pointer.yaw-=e.movementX*.0032;
 pointer.pitch=clamp(pointer.pitch+e.movementY*.0022,.085,.88);
 if(!busy(active)&&!active.jockey&&!keys.has("KeyS")&&!keys.has("ArrowDown"))active.dir.set(-sin(pointer.yaw),0,-cos(pointer.yaw))
});
window.addEventListener('pointerup',e=>{if(e.button===2)stopMouse()});
window.addEventListener('mouseup',e=>{if(e.button===2)stopMouse()});
window.addEventListener('pointercancel',stopMouse);
window.addEventListener('blur',stopMouse);
document.addEventListener('mouseleave',()=>{if(!document.pointerLockElement)stopMouse()});
window.addEventListener('contextmenu',e=>{
 if(features.Mouse&&!paused&&!e.target.closest('nav,#panel'))e.preventDefault()
});
if(!features.Mouse)document.body.classList.toggle('mouseOff',true);
installPacks();initGraphics();reset();if(fixtureData)showScene(hosting||visiting?'wait':'intro');if(!hosting&&!visiting)requestAnimationFrame(frame)
