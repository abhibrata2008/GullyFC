"use strict";
if(fixtureData?.touch){
 const pad=document.createElement('aside');
 pad.id='touchPad';
 pad.innerHTML='<div id="lookPad"></div><div id="joystick" aria-label="Move"><i></i></div><div id="actions"></div>';
 document.body.append(pad);
 const joy=$('joystick'),actions=$('actions'),held=new Map();
 const pages={
  main:[['Switch','KeyQ'],['Skills','skills'],['More','more'],['Slide','KeyX'],['Jockey','KeyZ'],['Sprint','ShiftLeft'],['Shield','KeyL'],['Pass','KeyJ'],['Shoot / Tackle','KeyB']],
  more:[['Loft','KeyU'],['Through','KeyI'],['Cross','KeyO'],['Fake shot','KeyR'],['Fake pass','KeyT'],['Curl','KeyE'],['Back','main'],['Pass','KeyJ'],['Shoot','KeyB']],
  skills:[...skillMoves.slice(0,7).map(([name],i)=>[name,'Digit'+(i+1)]),['Fake shot','KeyR'],['Back','main']],
  drill:[['Left','KeyA'],['Straight','KeyW'],['Right','KeyD'],['Shoot','KeyB']]
 };
 function page(name){
  actions.dataset.page=name;
  actions.replaceChildren(...pages[name].map(([label,code])=>{
   const b=document.createElement('button');b.textContent=label;b.dataset.code=code;
   if(pages[code])b.className='page';
   return b
  }))
 }
 function update(){
  pad.hidden=paused||mode==='end'||mode==='goal'||replayActive||!!catchState;
  if(pad.hidden&&held.size)releaseAll();
  if(!!drill!==(actions.dataset.page==='drill'))page(drill?'drill':'main');
 }
 page('main');update();
 const event=code=>({code,repeat:false,preventDefault(){}});
 function move(e,p){
  if(p.target===joy){
   const dx=e.clientX-p.x,dy=e.clientY-p.y,r=joy.clientWidth*.34;
   const len=Math.hypot(dx,dy),scale=Math.min(1,r/(len||1));
   joy.firstChild.style.transform='translate('+dx*scale+'px,'+dy*scale+'px)';
   if(len<r*.17)stick.setScalar(0);
   else stick.set(dx,0,dy).normalize();
   if(drill&&!drill.flying&&len>r*.3){
    const code=stick.x<-.4?'KeyA':stick.x>.4?'KeyD':'KeyW';
    if(p.aim!==code){p.aim=code;onkeydown(event(code))}
   }
  }else if(p.target===$('lookPad')){
   if(localPiece())rotatePiece((e.clientX-p.x)*920/innerWidth);
   else if(!drill&&!portrait&&!restart){
    pointer.yaw-=(e.clientX-p.x)*4.5/innerWidth;
    pointer.pitch=clamp(pointer.pitch+(e.clientY-p.y)*1.35/innerHeight,.085,.88)
   }
   p.x=e.clientX;p.y=e.clientY
  }
 }
 pad.onpointerdown=e=>{
  e.preventDefault();
  const target=e.target.closest('button,#joystick,#lookPad');
  if(!target||paused||[...held.values()].some(p=>p.target===target))return;
  const code=target.dataset.code;
  if(pages[code]){page(code);return}
  const rect=target.getBoundingClientRect();
  const p={target,code,x:target===joy?rect.left+rect.width/2:e.clientX,y:target===joy?rect.top+rect.height/2:e.clientY};
  held.set(e.pointerId,p);pad.setPointerCapture(e.pointerId);
  target.classList.add('down');
  if(code)onkeydown(event(code));else move(e,p)
 };
 pad.onpointermove=e=>{const p=held.get(e.pointerId);if(p)move(e,p)};
 function release(id,cancel=false){
  const p=held.get(id);if(!p)return;
  held.delete(id);p.target.classList.remove('down');
  if(p.target===joy){stick.setScalar(0);joy.firstChild.style.transform=''}
  if(p.code){
   if(cancel&&!visiting&&passKeys[p.code])cancelPass();
   onkeyup(event(p.code));
   if(actions.dataset.page==='skills'&&p.target.isConnected)page('main')
  }
 }
 function releaseAll(){for(const id of held.keys())release(id,true)}
 pad.onpointerup=e=>release(e.pointerId);
 pad.onpointercancel=pad.onlostpointercapture=e=>release(e.pointerId,true);
 pad.oncontextmenu=e=>e.preventDefault();
 for(const type of ['blur','resize','pagehide'])window.addEventListener(type,releaseAll);
 document.addEventListener('visibilitychange',releaseAll);
 globalThis.updateTouch=update;
 globalThis.releaseTouch=releaseAll;
 $('practice').textContent='Free kicks';
 $('practice').addEventListener('click',()=>{$('practice').textContent=drill?'Match':'Free kicks';update()});
 const guide=document.createElement('div');
 guide.textContent='Drag the left stick to move. Swipe the pitch to turn. Hold Pass for power. More opens passes, curl and fakes.';
 guide.style.cssText='font-size:13px;line-height:1.4;text-align:center';
 $('profile').after(guide);
 const notice=$('notice');
 function translate(){
  const before=notice.textContent;
  const after=before.replace('SPACE / LEFT CLICK','Pass / Shoot').replace('W / SPACE','Pass').replace('A / D  AIM','Stick to aim').replace('SPACE TO RETRY','Shoot to retry').replace(/\bLEFT CLICK  /g,'Shoot · ').replace(/\bSPACE  /g,'Pass · ').replace('  /  W  START','').replace('J  PASS','Pass').replace('Pass · PASS','Pass').replace('Shoot · SHOOT','Shoot').replace('CLICK TO CONTROL  ·  WASD TO MOVE','Drag the stick to move');
  if(after!==before)notice.textContent=after
 }
 new MutationObserver(translate).observe(notice,{childList:true});translate()
}
