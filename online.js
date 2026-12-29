"use strict";
// One authoritative simulation. The away browser sends only control input.
// Render interpolated skeletons on the away GPU, with an independent camera.
let guestFrame,sendMatchFrame;
if(hosting||visiting){
 const link=fixtureData.connection, roster=players.slice(), pose={};
 const controls=/^(Key[WASDJBQUIOEXLZRT]|Digit[1-7]|ShiftLeft|ShiftRight|Space|Arrow(Left|Right|Up|Down))$/;
 const send=packet=>{if(link.open)link.send(packet)};
 $('practice').style.display='none';
 $('restart').hidden=true;
 saveFrame(pose);
 requestAnimationFrame(frame);
 sendScene=send;
 if(hosting){
  let stamp=-Infinity,ready=false,charge=null;
  sendScene=packet=>{if(packet.scene)charge=null;send(packet)};
  globalThis.syncPause=open=>{
   charge=null;rival.keys.clear();
   send({pause:open,end:mode==='end',score})
  };
  sendMatchFrame=()=>{
   const now=performance.now();
   if(!ready||now-stamp<44||link.dataChannel?.bufferedAmount>36000)return;
   stamp=now;saveFrame(pose);
   send({piece:awayPiece(),motion:pose.motion,pose:Array.from(pose.pose,n=>Math.round(n*10000)),at:now,
    id:rival.player.rig.index,speeds:roster.flatMap(p=>p.vel.toArray().map(n=>Math.round(n*100)/100)),visible:roster.map(p=>p.root.visible),energy:rival.player.energy,
    score,time:$('clock').textContent,replay:replayActive,goal:catchState?.side,
    hint:restart&&!restart.taking?(teamName(restart.side)+' · '+restart.kind+(restart.side<0?' · AIM · SPACE / LEFT CLICK':'')):
      $('notice').hidden?'':$('notice').textContent,
    power:charge&&charge.player===owner?clamp((playTime-charge.start-.09)/.82,0,1):null,
    type:charge?.type})
  };
  function remoteAction(code,down){
   const p=rival.player;
   if(restart){
    if(down&&restart.side<0&&!restart.pending&&!restart.taking&&
     (passKeys[code]==='Ground'||code==='KeyB'||restart.kind==='KICK-OFF'&&['KeyW','ArrowUp'].includes(code)))takeRestart(code==='KeyB');
    return
   }
   if(mode!=='play')return;
   if(passKeys[code]){
    if(down&&p===owner&&!busy(p))charge={player:p,start:playTime,type:passKeys[code],code};
    if(!down&&charge?.code===code){
     if(p===charge.player&&p===owner&&!busy(p))strike(p,true,null,{type:charge.type,power:clamp((playTime-charge.start-.09)/.82,0,1)});
     charge=null
    }
    return
   }
   if(!down||busy(p)&&code!=='KeyR'&&code!=='KeyT')return;
   if(code==='KeyB'){if(p===owner)strike(p,false);else stand(p)}
   if(code==='KeyX'&&owner!==p)slide(p);
   if(code==='KeyQ'&&owner!==p)rival.player=nearest(outfield(-1).filter(q=>q!==p),bp);
   if(code.startsWith('Digit'))startSkill(p,Number(code.at(-1))-1);
   if(code==='KeyR'||code==='KeyT'){charge=null;fakeKick(p,code==='KeyT')}
  }
  link.on('data',msg=>{
   if(!msg||typeof msg!=='object')return;
   if(msg.ready===true){
    send({ready:true});
    if(!ready){ready=true;showScene('intro')}
    if(paused)globalThis.syncPause(true);return
   }
   if(msg.rematch===roundNumber){voteAgain(true);return}
   if(broadcast){charge=null;rival.keys.clear();rival.stick=null;return}
   if(msg.clear===true){rival.stick=null;rival.keys.clear();charge=null;return}
   if(paused||mode==='goal'||mode==='end')return;
   if(Number.isFinite(msg.x)&&Number.isFinite(msg.z))rival.stick=flat(msg.x,msg.z).clampLength(0,1);
   if(Number.isFinite(msg.yaw))rival.yaw=msg.yaw%(2*pi);
   if(restart?.side===-1&&!restart.taking&&!restart.pending&&restart.serial===msg.pieceId&&Number.isFinite(msg.pieceYaw))setPieceYaw(restart,msg.pieceYaw);
   if(typeof msg.key!=='string'||!controls.test(msg.key)||typeof msg.down!=='boolean'||rival.keys.has(msg.key)===msg.down)return;
   if(msg.down)rival.keys.add(msg.key);else rival.keys.delete(msg.key);
   rival.acting=true;
   try{remoteAction(msg.key,msg.down)}finally{rival.acting=false}
  });
  // Prevent kickoff until both browsers have loaded their renderers.
  const normalDown=onkeydown;
  onkeydown=e=>{if(ready)normalDown(e)};
  $('notice').textContent='Waiting for opponent…';
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&ready&&mode==='play'&&!paused)menu(true)});
  window.addEventListener('mousedown',e=>{if(!ready)e.stopImmediatePropagation()},true);
  window.addEventListener('blur',()=>{if(!ready)keys.clear()});
  onblur=()=>{keys.clear();stopMouse();cancelPass()}
 }else{
  let previous,current,arrival=0,lastYaw=0,confirmed=false,holding=false;
  pointer.yaw=pi;restart=null;active=roster[6];mode='play';
  $('pause').textContent='↩';$('pause').title='Leave room';$('pause').onclick=()=>$('leave').click();
  $('playerView').hidden=true;$('resume').hidden=true;
  const direction=()=>({
   yaw:pointer.yaw,...(fixtureData.touch?{x:stick.x,z:stick.z}:{}),
   ...(guestPiece?.aimed?{pieceId:guestPiece.serial,pieceYaw:guestPiece.yaw}:{})
  });
  const key=(key,down)=>send({key,down,...direction()});
  function clear(){holding=false;send({clear:true})}
  onblur=clear;
  $('panel').querySelectorAll('small').forEach(node=>node.hidden=true);
  onkeydown=e=>{
   if(broadcast)return;
   if(e.code==='KeyC'&&!e.repeat)wide=!wide;
   if(controls.test(e.code)){e.preventDefault();if(!e.repeat&&!paused)key(e.code,true)}
  };
  onkeyup=e=>{if(!broadcast&&controls.test(e.code))key(e.code,false)};
  window.addEventListener('mousedown',e=>{
   if(broadcast||fixtureData.touch||paused||e.target.closest('nav,#panel'))return;
   captureMouse();
   if(e.button===2&&!guestPiece){holding=true;key('KeyW',true)}
   if(e.button===0){key('KeyB',true);key('KeyB',false)}
  });
  window.addEventListener('mouseup',e=>{if(e.button===2&&holding){holding=false;key('KeyW',false)}});
  window.addEventListener('mousemove',e=>{
   if(broadcast)return;
   if(guestPiece&&!fixtureData.touch&&!paused&&!e.target.closest('nav,#panel')){rotatePiece(e.movementX);return}
   if(fixtureData.touch||paused||!document.pointerLockElement&&!holding)return;
   pointer.yaw-=e.movementX*.0032;pointer.pitch=clamp(pointer.pitch+e.movementY*.0022,.085,.88)
  });
  link.on('data',msg=>{
   if(!msg)return;
   if(typeof msg.sound==='string'){playCue(msg.sound,false);return}
   if(msg.ready===true){confirmed=true;return}
   if(msg.rematch===roundNumber){voteAgain(true);return}
   if(msg.scene==='resume'){resumeScene();return}
   if(['intro','half','end'].includes(msg.scene)){
    previous=current=null;holding=false;guestPiece=null;
    if(msg.scene==='intro'&&roundNumber){ball.visible=true;reset()}
    if(msg.scene==='half')centre(-1);
    active=roster[6];pointer.yaw=pi;restart=null;mode='play';score=msg.score;
    showScene(msg.scene);return
   }
   if(broadcast)return;
   if(typeof msg.pause==='boolean'){
    paused=msg.pause;$('panel').hidden=!paused;
    if(paused){
     clear();document.exitPointerLock?.();
     $('title').textContent=msg.end?'Full time':'Host paused';
     $('result').textContent=teamName(1)+' '+msg.score.join(' – ')+' '+teamName(-1);
    }
    return
   }
   if(!Array.isArray(msg.pose)||msg.pose.length!==pose.pose.length||!Array.isArray(msg.speeds)||msg.speeds.length!==roster.length*3||!msg.speeds.every(Number.isFinite)||!Number.isInteger(msg.id)||!roster[msg.id]||!Array.isArray(msg.visible)||!Array.isArray(msg.score))return;
   for(let i=0;i<msg.pose.length;i++){
    if(!Number.isFinite(msg.pose[i]))return;
    msg.pose[i]/=10000
   }
   previous=current||msg;current=msg;arrival=performance.now()
  });
  send({ready:true});
  const handshake=setInterval(()=>{if(confirmed||!link.open)clearInterval(handshake);else send({ready:true})},600);
  guestFrame=now=>{
   const dt=clamp((now-last)/1000,0,.1);last=now;
   if(!current||paused)return;
   if(now-lastYaw>32){send(direction());lastYaw=now}
   elapsed+=dt;
   const t=clamp((now-arrival)/clamp(current.at-previous.at,16,115),0,1);
   // Update facial meshes and cloth before restoring the authoritative bones.
   for(const p of roster){
    const offset=p.rig.index*3;
    p.vel.fromArray(current.speeds,offset);
    updateAppearance(p,dt)
   }
   showFrame(previous,current,t);
   bp.copy(ball.position);active=roster[current.id];
   if(guestPiece?.aimed&&!current.piece)pointer.yaw=guestPiece.yaw;
   syncPiece(current.piece);
   roster.forEach((p,i)=>p.root.visible=!!current.visible[i]);
   replayActive=!!current.replay;
   catchState=current.goal?{side:current.goal,impactX:bp.x,age:1}:null;
   $('replay').hidden=!replayActive;
   $('notice').hidden=!current.hint;$('notice').textContent=current.hint;
   $('clock').textContent=current.time;$('home').textContent=current.score[0];$('away').textContent=current.score[1];
   $('name').textContent=active.name;$('num').textContent=String(active.no).padStart(2,'0');
   $('energy').style.width=clamp(current.energy,0,1)*100+'%';
   $('charge').hidden=current.power==null;$('power').value=current.power||0;$('passType').textContent=current.type||'';
   ring.visible=arrow.visible=!replayActive;
   ring.position.copy(active.pos);ring.position.y=groundHeight(active.pos.x,active.pos.z)+.082;
   arrow.position.copy(active.pos);arrow.position.y+=2.22;
   displaySourcePlayers(dt);drawContacts();updateCamera(dt);drawPieceGuide();updateGrass(elapsed);renderMatch(dt)
  }
 }
}
