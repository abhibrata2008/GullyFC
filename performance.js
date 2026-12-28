"use strict";
option(73,'Player attributes');
document.getElementById('opt73').addEventListener('change',()=>showProfile(active));
// Roster order is fixed at creation, even after a sending off.
// Pace, balance, control, passing, tackling, each out of 100.
const profiles=[
 [87,84,88,86,67],[94,76,78,81,61],[81,91,93,90,60],
 [66,78,76,79,74],[73,89,69,77,94],[79,83,72,82,89],
 [85,79,83,89,69],[93,74,81,76,64],[84,88,87,92,62],
 [69,83,79,80,72],[76,86,74,80,92],[71,91,68,75,95]
];
function attributes(index){
 const [pace,balance,control,passing,tackling]=profiles[index];
 return {pace:pace/100,balance:balance/100,controlSkill:control/100,passing:passing/100,tackling:tackling/100}
}
function rating(p,key){return features[73]?p[key]:.8}
function showProfile(p){
 const panel=$('profile');
 panel.hidden=!features[73];
 panel.textContent=p.name+'   ·   '+['Pace','Balance','Control','Passing','Tackling'].map((name,i)=>name+' '+profiles[p.rig.index][i]).join('   ·   ')
}
function ratePass(p,w){
 if(!features[73]||!w.pass||restart)return;
 const ratingError=1-p.passing;
 const error=ratingError*.082*sin(playTime*11.3+p.no*1.73);
 velocity.applyAxisAngle(soleUp,error).multiplyScalar(1+.21*(p.passing-.8))
}

option(74,'Input buffering');
let queued=null,queuedAim=null;
function clearQueue(){queued=null}
function waitingFor(p,code){
 if(p===receiver&&!owner)return true;
 if(code==='KeyR'||code==='KeyT'){
  if(p.warp?.time<0||charging)return false
 }
 if(busy(p)||p.skill)return true;
 return (/^Digit/.test(code)||code==='KeyR'||code==='KeyT')&&playTime<p.skillReady
}
function bufferAction(code){
 if(!features[74]||drill||paused||restart||mode!=='play')return false;
 const p=active,attack=owner===p||receiver===p&&!owner;
 if(code==='KeyX'?attack:code!=='Space'&&!attack)return false;
 clearQueue();
 if(!waitingFor(p,code))return false;
 queued={code,p,attack,aim:input(),start:playTime,expiry:playTime+.32,released:false};
 return true
}
function drainQueue(){
 if(!queued)return;
 const {code,p,attack,aim,start,released}=queued;
 if(!features[74]||playTime>queued.expiry||p!==active||
  attack&&owner!==p&&receiver!==p||!attack&&owner?.side===p.side)return clearQueue();
 if(waitingFor(p,code))return;
 clearQueue();
 queuedAim=aim;
 try{
  if(code==='Space')action();
  else if(code==='KeyX')slide(p);
  else if(passKeys[code]){
   startPass(code);
   if(charging){
    charging.start=start;
    if(released!==false){charging.start=playTime-(released-start);releasePass(code)}
   }
  }else if(code==='KeyR'||code==='KeyT')fakeKick(p,code==='KeyT');
  else startSkill(p,Number(code.at(-1))-1)
 }finally{queuedAim=null}
}

option(75,'Stamina & pressure');
function strain(p){
 if(!features[75]||drill||restart)return 0;
 let crowd=0;
 for(const q of players)if(q.side!==p.side){
  crowd+=clamp((3.1-p.pos.distanceTo(q.pos))/2.45,0,1)
 }
 const fatigue=clamp((.82-p.energy)/.82,0,1);
 return clamp(.7*fatigue+.36*crowd,0,1)
}
function exert(p,dt){
 const speed=p.vel.length();
 const rate=p.skill?-.086:p.guard?-.048:p.poke?-.072:
  speed>6.2?-.06-.055*(speed-6.2):speed>4.8?-.012:speed>2?.038:.093;
 p.energy=clamp(p.energy+dt*rate,0,1);
 if(p.energy<.055)p.windDown=true;
 else if(p.energy>.26)p.windDown=false
}
function accuracyLoss(p,w){
 const stress=strain(p);
 if(!stress)return;
 const precision=rating(p,w.pass?'passing':'controlSkill');
 const spread=stress*(1.35-.6*precision)*(w.pass?.139:.105);
 const deviation=spread*sin(p.no*3.37+playTime*13.73);
 velocity.applyAxisAngle(soleUp,deviation).multiplyScalar(1-.095*stress)
}
