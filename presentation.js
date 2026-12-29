"use strict";
// The host controls transitions. Presentation time never advances the match clock.
let broadcast=null,matchRoster,sendScene,roundNumber=0;
const filmMark='<svg aria-hidden="true"><use href="#fcMark"/></svg>';
function showScene(kind){
 const screen=$('broadcast');
 const previous=broadcast?.kind;
 broadcast={kind,start:null,view:'',local:false,remote:false};
 if(kind==='intro'){
  roundNumber++;
  matchRoster=players.slice();
  if(previous==='end')playCue('crowd',false)
 }
 if(hosting){rival.keys.clear();rival.stick=null}
 globalThis.releaseTouch?.();keys.clear();clearQueue();stopMouse();cancelPass();pendingTime=0;
 if(document.pointerLockElement)document.exitPointerLock();
 document.body.classList.add('onAir');
 screen.hidden=false;screen.replaceChildren();
 ring.visible=arrow.visible=pieceGuide.visible=false;
 if(kind==='wait')screen.innerHTML='<div><span class="slug">Waiting for opponent…</span></div>';
 if(kind==='end'){
  mode='end';
  const side=Math.sign(score[0]-score[1]);
  if(side){
   playCue('cheer',false);
   players.filter(p=>p.side===side).forEach((p,i)=>{
    p.pos.set((i-2.5)*1.25,0,-Math.abs(i-2.5)*.45);
    p.dir.set(0,0,1);p.root.rotation.y=pi;p.vel.setScalar(0)
   });
   for(const p of players)if(p.side!==side)p.root.visible=false;
   ball.visible=false
  }
 }
 if(hosting&&kind!=='wait')sendScene({scene:kind,score,round:roundNumber});
}
function resumeScene(){
 if(hosting)sendScene({scene:'resume'});
 broadcast=null;last=performance.now();pendingTime=0;
 $('broadcast').hidden=true;$('broadcast').replaceChildren();
 document.body.classList.remove('onAir');
 updateCamera(0,true)
}
function newFixture(){
 ball.visible=true;reset();
 if(fixtureData)showScene('intro')
}
function voteAgain(remote=false){
 if(broadcast?.kind!=='end')return;
 broadcast[remote?'remote':'local']=true;
 if(!remote&&sendScene)sendScene({rematch:roundNumber});
 if(!visiting&&broadcast.local&&(!hosting||broadcast.remote)){newFixture();return}
 if($('again'))voteText()
}
function voteText(){
 $('again').disabled=broadcast.local;
 $('vote').textContent=broadcast.local?'Waiting for your friend…':broadcast.remote?'Your friend wants to play again.':''
}
function paintScene(view){
 const screen=$('broadcast');
 const badge=label=>'<span class="slug">'+filmMark+label+'</span>';
 const color=n=>'#'+n.toString(16).padStart(6,'0');
 const end=view==='end',half=view==='half',intro=view==='versus';
 const winner=Math.sign(score[0]-score[1]);
 if(view==='centre'){screen.replaceChildren();return}
 if(view==='teams'){
  screen.innerHTML='<div class="lineups">'+
   '<div class="filmSquad"><b></b><small>2 – 2 – 1</small><div class="pitchMap"></div></div>'.repeat(2)+'</div>'
 }else{
  const title=intro?'Gully FC • Matchday':half?'Half time':'Full time';
  const result=winner===0?'Draw':winner===(visiting?-1:1)?'You win':'You lose';
  screen.innerHTML='<div class="'+(end||intro?'bottom':'')+'">'+badge(title)+
   (end?'<div class="result">'+result+'</div>':'')+
   '<div class="duel"><b></b><strong></strong><b></b></div>'+
   (half?'<span class="slug" id="countdown"></span>':'')+
   (end?'<div class="actions"><button id="again">Play Again</button><button id="toLobby">Lobby</button><div id="vote"></div></div>':'')+'</div>';
  screen.querySelector('strong').textContent=intro?'VS':score.join(' – ')
 }
 screen.querySelectorAll('b').forEach((label,i)=>{
  const team=matchRoster.filter(p=>p.side===(i?-1:1));
  const card=view==='teams'?label.parentElement:label;
  card.style.setProperty('--strip',color(team[0].rig.kit));
  card.style.setProperty('--trim',color(team[0].rig.trim));
  label.textContent=teamName(i?-1:1);
  if(view==='teams')for(const id of [0,1,2,4,5,3]){
   const p=team.find(p=>p.id===id),slot=document.createElement('div'),num=document.createElement('span');
   num.textContent=p.no;slot.append(num,p.name);card.querySelector('.pitchMap').append(slot)
  }
 });
 if(end){
  $('again').onclick=()=>voteAgain();$('toLobby').onclick=()=>$('leave').click();voteText();
  if(winner)for(let i=0;i<64;i++){
   const part=document.createElement('i');part.className='streamer';
   part.style.cssText='left:'+Math.random()*96+'%;animation-delay:'+Math.random()*1.5+'s;background:'+['#caff43','#fff','#ff9951'][i%3];
   screen.append(part)
  }
 }
}
function filmFrame(now){
 const dt=clamp((now-last)/1000,0,.1);last=now;
 const film=broadcast,{kind}=film;
 if(kind==='wait'||$('lobby'))return;
 const t=Math.max(0,(now-(film.start??=now))/1000);
 if(!visiting&&((kind==='intro'&&t>=12)||(kind==='half'&&t>=15))){resumeScene();return}
 const view=kind==='intro'?(t<3?'versus':t<10?'teams':'centre'):kind;
 if(view!==film.view){film.view=view;paintScene(view)}
 if(kind==='half')$('countdown').textContent='Second half in '+Math.max(0,Math.ceil(15-t))+'s';
 elapsed+=dt;
 const celebration=kind==='end'&&score[0]!==score[1];
 for(const p of players){
  playerPose(p,dt);
  if(celebration)p.sourcePose=['Dance_Loop',(t*.78+p.id*.16)%1]
 }
 displaySourcePlayers(dt);ball.position.copy(bp);ball.position.y+=groundHeight(bp.x,bp.z);
 drawContacts();updateGrass(elapsed);
 if(celebration){
  camera.position.set(1.5*sin(t*.5),1.4,Math.max(6,5/camera.aspect));camera.lookAt(0,.1,0)
 }else{
  const u=kind==='intro'?clamp(t/12,0,1):.35;
  const angle=(1-u)*1.65+(visiting?pi:0)+(kind==='intro'?0:t*.065);
  const radius=6+22*(1-u);
  camera.position.set(radius*sin(angle),2.4+13*(1-u),radius*Math.cos(angle));camera.lookAt(0,.7,0)
 }
 renderMatch(dt)
}
