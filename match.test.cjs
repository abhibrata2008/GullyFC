const fs=require("fs"),vm=require("vm");
const elements={},noop=()=>{};
const canvas=new Proxy({getImageData:()=>({data:new Uint8Array(2048*2048*4)})},{get:(o,k)=>o[k]||noop});
function el(){return {style:{},classList:{toggle:noop},getContext:()=>canvas,append:noop,addEventListener:noop,click(){this.onclick?.()}}}
Object.assign(global,{THREE:require("./three.min.js"),devicePixelRatio:1,innerWidth:1280,innerHeight:720,location:{search:process.env.SIZE||""},window:global,addEventListener:noop,requestAnimationFrame:noop,document:{body:el(),getElementById:k=>elements[k]??=el(),querySelector:el,createElement:el,addEventListener:noop},onresize:null,onkeydown:null,onkeyup:null,onblur:null});
THREE.WebGLRenderer=class {shadowMap={};domElement=el();setSize(){}setPixelRatio(){}setRenderTarget(){}render(){}};
for(const file of fs.readFileSync("index.html","utf8").matchAll(/src="([^"]+.js)"/g)){
 const name=file[1];
 if(name==="three.min.js")continue;
 const source=fs.readFileSync(name,"utf8");
 if(name==="settings.js"){
  // Check the shipped locks, then vary isolated copies for comparison tests.
  const defaults=vm.runInNewContext(source+'\n;({features,matchDefaults})');
  if(!Object.isFrozen(defaults.features)||!Object.isFrozen(defaults.matchDefaults))throw Error("Unlocked settings");
  global.features={...defaults.features};
  global.matchDefaults={...defaults.matchDefaults};
  if(process.env.SIZE==='?compact')features[47]=false;
 }else vm.runInThisContext(source,{filename:name});
}
vm.runInThisContext(`const press=code=>onkeydown({code,preventDefault(){}}),release=code=>onkeyup({code});
function frames(n){for(let i=0;i<n;i++){step(1/120);step(1/120);elapsed+=1/60;draw(1/60)}}
reset();press('KeyF');for(const code of ['KeyW','KeyA','KeyD']){press(code);press('Space');for(let i=0;i<240&&!drill.result;i++)frames(1);console.log(X,Z,$('notice').textContent);if(!drill.result||drill.goals!==['KeyW','KeyA','KeyD'].indexOf(code))throw Error('practice')}
reset();`+fs.readFileSync('checks.txt','utf8'));
