"use strict";
function playCue(name,relay=true){
 if(!globalThis.matchAudio)return;
 if(globalThis.fixture?.pitch==='Court'||globalThis.fixture?.pitch==='Dirt_Field'){
  if(name==='touch')name='plainTouch';
  if(name==='pass')name='plainPass'
 }
 matchAudio.play(name);
 if(relay&&globalThis.fixture?.role==='host'&&fixture.connection.open&&name!=='button')fixture.connection.send({sound:name})
}
if(globalThis.location?.href){
 const tracks=['Interstellar','Plasma Storm','Temple of Madness','Horsehead Nebula','Forgotten Station','Hope on the Horizon','Electric Firework','Synth Kobra','Spiral of Plasma'];
 const music=new Audio(),select=document.getElementById('soundtrack'),mute=document.getElementById('soundToggle');
 music.volume=.24;
 let ctx,master,crowd,enabled=true,lobbyOpen=true;
 const cache={},lastPlayed={},vol={plainTouch:.35,softGoal:.46,boo:.22,touch:.35,button:.22,cheer:.42,crowd:.22,goal:.47,slide:.38,collision:.26};
 for(const [i,title] of tracks.entries())select.add(new Option(title,i+1));
 select.value="1";
 function change(){
  music.pause();
  if(!lobbyOpen||!+select.value)return;
  music.src='assets/music'+select.value+'.ogg';
  music.play().catch(e=>{if(lobbyOpen&&e.name!=='AbortError')select.value='0'})
 }
 music.onended=()=>{select.value=String(+select.value%tracks.length+1);change()};
 select.onchange=change;
 function unlock(){
  if(!ctx&&window.AudioContext){
   ctx=new AudioContext();master=ctx.createGain();master.connect(ctx.destination)
  }
  if(ctx?.state==='suspended')ctx.resume().catch(()=>{})
 }
 document.addEventListener('pointerdown',unlock);document.addEventListener('keydown',unlock);
 function play(name){
  if(!ctx||!globalThis.footballSounds||typeof bufferFrom!=="function"||!Object.hasOwn(footballSounds,name))return;
  if(name==='crowd'&&crowd)return;
  if(ctx.currentTime-(lastPlayed[name]??-1)<.09)return;
  lastPlayed[name]=ctx.currentTime;
  if(!cache[name])cache[name]=footballSounds[name].map(([hz,data])=>{
   const pcm=new Int16Array(bufferFrom(data,Uint8Array).buffer);
   const buffer=ctx.createBuffer(1,pcm.length,hz),out=buffer.getChannelData(0);
   for(let i=0;i<pcm.length;i++)out[i]=pcm[i]/32768;
   let peak=.001;
   for(const v of out)peak=Math.max(peak,Math.abs(v));
   const level=Math.min(8,.88/peak);
   for(let i=0;i<out.length;i++)out[i]*=level;
   return buffer
  });
  const clips=cache[name],node=ctx.createBufferSource(),gain=ctx.createGain();
  node.buffer=clips[Math.floor(Math.random()*clips.length)];gain.gain.value=vol[name]??.55;
  node.connect(gain);gain.connect(master);
  if(name==='crowd'){crowd=node;node.loop=true}
  if(name==='end'&&crowd){crowd.stop();crowd=null}
  node.start()
 }
 mute.onclick=()=>{enabled=!enabled;mute.textContent=enabled?'Sound on':'Muted';volume()};
 function volume(){if(master)master.gain.value=enabled&&!document.hidden?1:0;music.muted=document.hidden}
 document.addEventListener('visibilitychange',volume);
 document.addEventListener('click',e=>{unlock();if(e.target.closest('#desktop,#mobile'))change();if(e.target.closest('button'))play('button')});
 globalThis.matchAudio={play,get musicPlaying(){return !music.paused},get running(){return ctx?.state==='running'},enter(){unlock();lobbyOpen=false;music.pause();play('crowd')}}
}
