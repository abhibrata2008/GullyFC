"use strict";
// This file is also loaded by the headless match tests.
if(typeof location!=='undefined' && location.href)(()=>{
 const el=id=>document.getElementById(id);
 setTimeout(()=>{el('splash').remove();el('lobby')?.removeAttribute('inert')},3000);
 const wrap=document.querySelector('#lobby .wrap');
 const lengthChoice=el('matchMinutes'),ground=el('groundChoice');
 for(let m=1;m<=90;m++)lengthChoice.add(new Option(m+' min',m));
 const minutes=()=>Number(lengthChoice.value)||3;
 function showHalves(){
  const half=minutes()/2;
  el('halfLength').textContent='Two halves · '+Math.floor(half)+(half%1?':30':':00')+' each'
 }
 lengthChoice.value='3';lengthChoice.onchange=showHalves;showHalves();
 function choose(touch){
  document.body.classList.toggle('touch',touch);
  el('changeInput').textContent=(touch?'Mobile':'Desktop')+' · Change controls';
  el('device').hidden=true;wrap.hidden=false
 }
 el('desktop').onclick=()=>choose(false);
 el('mobile').onclick=()=>choose(true);
 el('changeInput').onclick=()=>{wrap.hidden=true;el('device').hidden=false;el('lobby').scrollTop=0};
 const defaults=['GULLY','ARJUN','KABIR','RAJ','DEV','VIR','ISHAAN'];
 const tidy=(v,i)=>typeof v==='string'&&v.trim()?v.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,i?12:16)||defaults[i]:defaults[i];
 let initial=defaults;
 try{const saved=JSON.parse(localStorage.getItem('gully-squad'));if(Array.isArray(saved)&&saved.length===7)initial=saved.map(tidy)}catch{}
 const fields=[el('club')];fields[0].value=initial[0];
 [[7,50,13],[11,25,37],[9,75,37],[1,50,88],[4,25,63],[5,75,63]].forEach(([number,x,y],i)=>{
  const label=document.createElement('label'),shirt=document.createElement('b'),field=document.createElement('input');
  label.style.cssText='left:'+x+'%;top:'+y+'%';shirt.textContent=number;
  field.maxLength=12;field.value=initial[i+1];field.setAttribute('aria-label','Player '+number);field.autocomplete='off';
  field.onfocus=()=>field.select();fields.push(field);label.append(shirt,field);el('pitch').append(label)
 });
 const kit=el('kit'),validColor=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c);
 try{const saved=localStorage.getItem('gully-kit');if(validColor(saved))kit.value=saved}catch{}
 function preview(){
  const [r,g,b]=kit.value.slice(1).match(/../g).map(v=>parseInt(v,16));
  el('squad').style.setProperty('--kit',kit.value);
  el('squad').style.setProperty('--ink',r*.299+g*.587+b*.114>145?'#102024':'#fff')
 }
 function edit(open){
  el('kitRow').hidden=!open;el('squad').classList.toggle('editing',open);
  el('adjust').textContent=open?'Save team':'Adjust your team';
  el('tip').textContent=open?'Select any player name to edit':'FORMATION　 /　 2 – 2 – 1';
  fields.forEach(e=>e.disabled=!open)
 }
 kit.oninput=preview;preview();edit(false);
 el('adjust').onclick=()=>{
  if(el('kitRow').hidden){edit(true);fields[0].select()}
  else{save();edit(false)}
 };
 const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
 const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),n=>alphabet[n%32]).join('');
 const code=el('roomCode'),info=s=>el('feedback').textContent=s;
 const invited=location.hash.slice(1).toUpperCase();
 if(/^[A-Z2-9]{10}$/.test(invited)){code.value=invited;info('Set your lineup, then choose Join room.')}
 const returnToLobby=()=>{
  if(location.hash)history.replaceState(null,'',location.href.split('#')[0]);
  location.reload()
 };
 el('cancel').onclick=el('leave').onclick=returnToLobby;
 function save(){
  const data=fields.map((e,i)=>tidy(e.value,i));
  try{localStorage.setItem('gully-squad',JSON.stringify(data));localStorage.setItem("gully-kit",kit.value)}catch{}
  fields.forEach((e,i)=>{e.value=data[i];e.disabled=true});
  return [...data,kit.value]
 }
 function squad(){
  const data=save();preview();edit(false);el('adjust').hidden=true;
  el('choices').hidden=true;return data
 }
 async function script(src,progress){
  for(let attempt=0;attempt<3;attempt++){
   if(attempt){
    progress?.('Retrying '+src+' ('+attempt+'/2)');
    await new Promise(resolve=>setTimeout(resolve,700*attempt))
   }
   if(closed)throw Error('Connection closed');
   const ok=await new Promise(resolve=>{
    const s=document.createElement('script');
    s.src=src+(attempt&&location.protocol!=='file:'?'?retry='+Date.now():'');
    s.onload=()=>resolve(true);
    s.onerror=()=>{s.remove();resolve(false)};
    document.head.append(s)
   });
   if(ok)return
  }
  throw Error('Could not download '+src+'. Check your connection or any content blockers and retry.')
 }
 async function loadMatch(){
  const files=Array.from(document.querySelectorAll('script[data-src]'),s=>s.dataset.src)
   .filter(src=>!/^assets\/(Court|Grass_Field|Dirt_Field)\.js$/.test(src)||src==='assets/'+fixture.pitch+'.js');
  const assets=files.filter(src=>src.startsWith('assets/')&&src!=='assets/sounds.js');
  const code=files.filter(src=>!src.startsWith('assets/'));
  let done=0;
  const total=assets.length+code.length;
  const loading=document.createElement('div');
  loading.id='matchLoading';loading.setAttribute('role','status');
  loading.innerHTML='<div><small>GULLY FC</small><h2>Loading the stadium</h2><progress></progress><p></p></div>';
  el('lobby').append(loading);
  const bar=loading.querySelector('progress'),note=loading.querySelector('p');
  bar.max=total;bar.value=0;
  const status=text=>{note.textContent=text};
  async function load(src){
   await script(src,status);
   bar.value=++done;
   status(done+' / '+total+' files loaded')
  }
  // Load independent data in small groups. Texture extensions need their base maps first.
  const extensions=['kitArt','playersArt','groundBaseColor','groundNormal','groundORM'];
  const queue=assets.filter(src=>!extensions.includes(src.slice(7,-3)));
  const worker=async()=>{
   while(queue.length){
    const src=queue.shift();
    await load(src);
    if(src==='assets/pitchTextures.js')queue.unshift('assets/groundNormal.js','assets/groundORM.js','assets/groundBaseColor.js');
    if(src==='assets/surfaces.js')queue.push('assets/kitArt.js','assets/playersArt.js')
   }
  };
  status('Downloading the pitch and players…');
  await Promise.all(Array.from({length:4},worker));
  // Preload small scripts together, then execute in order so a retry never skips a dependency.
  if(location.protocol!=='file:')for(const src of code){
   const link=document.createElement('link');link.rel='preload';link.as='script';link.href=src;document.head.append(link)
  }
  let startupError;
  const onError=e=>{if(e.filename)startupError=Error('Could not start '+e.filename.split('/').pop()+'. '+e.message)};
  window.addEventListener('error',onError);
  try{
   for(const src of code){
    if(src==='game.js')status('Starting the match…');
    await load(src);
    if(startupError)throw startupError
   }
  }finally{window.removeEventListener('error',onError)}
 }
 let peer,connection,launched=false,closed=false,timeout;
 function fail(message){
  if(closed)return;
  closed=true;clearTimeout(timeout);peer?.destroy();
  if(launched){
   document.exitPointerLock?.();
   const box=document.createElement('dialog');box.style.cssText='background:#102024;color:white;padding:32px;border:1px solid #ceff48;border-radius:14px';
   const back=document.createElement('button');back.textContent='Return to lobby';back.style.cssText='background:#ceff48;color:#102024;margin-left:15px';back.onclick=returnToLobby;
   box.append(message,back);document.body.append(box);box.oncancel=e=>e.preventDefault();box.showModal();return
  }
  el('waiting').hidden=false;el('status').textContent='ROOM UNAVAILABLE';
  el('start').hidden=el('copy').hidden=true;el('invite').textContent='';info(message)
 }
 async function launch(home,away,role){
  if(launched||closed)return;
  launched=true;clearTimeout(timeout);info('Loading the stadium…');
  window.fixture={pitch:ground.value,minutes:minutes(),home,away,role,connection,fail,touch:document.body.classList.contains("touch")};
  el("clock").textContent=String(minutes()).padStart(2,"0")+":00";
  try{
   await loadMatch();
   if(closed)return;
   el('lobby').remove();
  }catch(error){console.error(error);fail(error.message);return}
  // Audio is optional. A slow sound pack or unavailable audio device must not block kickoff.
  try{
   matchAudio.enter();
   await script('assets/sounds.js');
   if(typeof mode!=='undefined'&&mode!=='end')playCue('crowd',false)
  }catch(error){console.warn('Match audio unavailable',error)}
 }
 el('solo').onclick=()=>launch(squad(),['BLOCK','ALI','SAM','NEIL','ROHAN','OM','ARYAN',kit.value==='#ff4b22'?'#b9ee22':'#ff4b22'],'solo');
 async function connect(host){
  const id=host?random():code.value.trim().toUpperCase();
  if(!/^[A-Z2-9]{10}$/.test(id))return info('Enter the 10-character room code.');
  const mine=squad();el('waiting').hidden=false;el('copy').hidden=true;
  const status=s=>el('status').textContent=s;
  status('CONNECTING…');info('Keep this tab open while you play.');
  const prefix='gully6-v1-'+(features[47]?'l':'s')+'-';
  timeout=setTimeout(()=>fail('Connection timed out. Check your code or try another network.'),25000);
  try{
   await script('peerjs.min.js');
   peer=new Peer(prefix+(host?id:random()),{secure:true});
   peer.on('error',e=>{
    if(e.type==='unavailable-id'||!connection?.open)fail(e.type==='peer-unavailable'?'Room not found. Ask the host for a fresh link.':'Could not connect. Check your network and try again.')
   });
   function attach(c){
    if(connection||closed){c.on('open',()=>c.close());return}
    connection=c;
    let opponent;
    c.on('error',()=>fail('Room connection failed.'));
    c.on('close',()=>fail('Your friend left the room.'));
    c.on('open',()=>{
     clearTimeout(timeout);timeout=setTimeout(()=>fail('No response from the other player.'),20000);
     c.send(host?{team:mine,minutes:minutes(),pitch:ground.value}:{team:mine})
    });
    c.on('data',msg=>{
     if(launched||!msg||closed)return;
     if(!opponent&&Array.isArray(msg.team)&&msg.team.length===8&&validColor(msg.team[7])){
      clearTimeout(timeout);opponent=msg.team.map(tidy);
      const home=host?mine:opponent,away=host?opponent:mine;
      const clash=home[7].toLowerCase()===away[7].toLowerCase();
      if(clash)away[7]=home[7]==='#ff4b22'?'#b9ee22':'#ff4b22';
      kit.value=mine[7];preview();
      el('opponent').hidden=false;
      el('opponent').style.setProperty('--away',opponent[7]);
      el('opponent').textContent=opponent[0]+'  /  '+opponent.slice(1,7).join(' · ');
      status('SQUADS READY');el('invite').textContent='';
      el('copy').hidden=true;info((clash?'Matching colors. The away side will wear an alternate kit. ':'')+(host?'Start when you’re ready.':'Waiting for the host to start…'));
      el('invite').style.cssText='font-size:24px;overflow-wrap:anywhere';
      el('invite').textContent=(host?mine:opponent)[0]+' vs '+(host?opponent:mine)[0];
      const duration=host?minutes():msg.minutes;
      if(Number.isInteger(duration)&&duration>=1&&duration<=90){
       const pitchName=Array.from(ground.options).find(o=>o.value===(host?ground.value:msg.pitch))?.text;
       el('status').textContent='SQUADS READY · '+duration+' MIN'+(pitchName?' · '+pitchName:'')
      }
      if(host){
       el('start').hidden=false;
       el('start').onclick=()=>{el('start').disabled=true;c.send({kickoff:true,pitch:ground.value,minutes:minutes()});launch(mine,opponent,'host')}
      }
     }else if(!host&&opponent&&msg.kickoff===true){
      if(['Court','Grass_Field','Dirt_Field'].includes(msg.pitch))ground.value=msg.pitch;
      lengthChoice.value=String(Number.isInteger(msg.minutes)&&msg.minutes>=1&&msg.minutes<=90?msg.minutes:3);
      launch(opponent,mine,'guest')
     }
    })
   }
   peer.on('connection',c=>{if(host)attach(c);else c.close()});
   peer.on('open',()=>{
    if(!host){attach(peer.connect(prefix+id,{reliable:true,serialization:'json'}));return}
    clearTimeout(timeout);status('YOUR ROOM CODE');el('invite').textContent=id;
    info('Share this code with one friend. Waiting for them to join…');
    el('copy').hidden=false;el('copy').textContent=location.protocol==='file:'?'Copy room code':'Copy invite link';
    el('copy').onclick=async()=>{
     const link=location.protocol==='file:'?id:location.href.split('#')[0]+'#'+id;
     try{await navigator.clipboard.writeText(link);info('Copied. Waiting for your friend…')}catch{info(link)}
    }
   })
  }catch{fail('Could not load the connection service.')}
 }
 el('create').onclick=()=>connect(true);
 el('joinForm').onsubmit=e=>{e.preventDefault();connect(false)};
 window.addEventListener('pagehide',()=>{closed=true;peer?.destroy()})
})();
