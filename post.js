"use strict";
option(83,'Filmic colour');
option(82,'Bloom & lens flare');
option(81,'Sun shafts');
option(80,'Wet reflections');
option(79,'Ambient occlusion');
const imagePass=new T.Scene(),flatCamera=new T.Camera();
const fx={focusDepth:{value:0},
 imageTex:{value:null},depthTex:{value:null},pixel:{value:new T.Vector2()},
 projection:{value:camera.projectionMatrix},view:{value:camera.matrixWorldInverse},
 filmic:{value:true},meter:{value:null},bloom:{value:true},highlights:{value:null},sunAxis:{value:sun.position},rays:{value:true},shadowDepth:{value:null},lightMatrix:{value:sun.shadow.matrix},world:{value:camera.matrixWorld},seconds:{value:0},ssr:{value:true},ao:{value:true}
};
const screenVertex='varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}';
const imageMaterial=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:fx,vertexShader:screenVertex,fragmentShader:`
 varying vec2 coord;
 uniform sampler2D imageTex,depthTex;
 uniform vec2 pixel;
 uniform mat4 projection,view;
 uniform float focusDepth;
 uniform bool ao,ssr,rays,bloom,filmic;
 uniform sampler2D meter;
 uniform sampler2D highlights;
 uniform mat4 lightMatrix,world;
 uniform vec3 sunAxis;
 uniform sampler2D shadowDepth;
 uniform float seconds;
 #include <packing>
 float distanceAt(vec2 uv){
  float d=texture2D(depthTex,uv).x;
  return projection[3][2]/(2.*d-1.+projection[2][2]);
 }
 vec3 reconstruct(vec2 uv,float z){
  return vec3((uv*2.-1.)*z/vec2(projection[0][0],projection[1][1]),-z);
 }
 float occlusion(vec3 pos,vec3 n){
  float blocked=0.;
  float radius=clamp(.28*projection[1][1]/(-pos.z*pixel.y),3.,20.);
  vec2 tap=vec2(.94,.34);
  for(int i=0;i<8;i++){
   vec2 uv=coord+tap*pixel*(1.+float(i)*radius*.115);
   vec3 delta=reconstruct(uv,distanceAt(uv))-pos;
   float len=length(delta);
   blocked+=max(0.,dot(n,delta)/max(len,.002)-.12)*(1.-smoothstep(.05,.58,len));
   tap=mat2(-.7374,.6755,-.6755,-.7374)*tap;
  }
  return max(.56,1.-.142*blocked);
 }
 vec3 reflected(vec3 pos,vec3 n,vec3 base,float mask){
  bool turf=mask<.49;
  vec3 axis=turf?normalize(mat3(view)*vec3(0.,1.,0.)):n;
  vec3 eye=normalize(pos),ray=reflect(eye,axis);
  float reach=.11;
  for(int i=0;i<14;i++){
   vec3 test=pos+ray*reach;
   vec4 clip=projection*vec4(test,1.);
   vec2 uv=clip.xy/clip.w*.5+.5;
   if(clip.w<=0.||any(greaterThan(abs(uv-.5),vec2(.5))))break;
   float diff=-test.z-distanceAt(uv);
   if(diff>0.&&diff<.16+.15*reach){
    vec4 hit=texture2D(imageTex,uv);
    if(turf&&hit.a<.49){reach=reach*1.39+.046;continue;}
    float fade=1.-smoothstep(.4,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
    float weight=turf?(mask-.21)*1.65:.38;
    return mix(base,min(hit.rgb,vec3(2.)),fade*weight*(.45+.55*pow(1.-abs(dot(eye,axis)),2.)));
   }
   reach=reach*1.39+.046;
  }
  return base;
 }
 vec3 shafts(vec3 pos){
  vec3 dir=normalize(mat3(world)*pos);
  float distanceFog=min(52.,length(pos));
  float back=pow(max(0.,dot(dir,normalize(sunAxis))),4.);
  if(back<.015)return vec3(0.);
  vec3 origin=world[3].xyz;
  vec3 increment=dir*distanceFog/16.;
  float dither=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  vec3 pt=origin+increment*dither;
  float lit=0.;
  for(int i=0;i<16;i++){
   vec3 uvz=(lightMatrix*vec4(pt,1.)).xyz;
   float depth=unpackRGBAToDepth(texture2D(shadowDepth,uvz.xy));
   float mist=.75+.25*sin(dot(pt,vec3(.76,.95,.22))+seconds*.29);
   lit+=step(uvz.z,depth)*mist*smoothstep(-.1,1.,pt.y)*(1.-smoothstep(6.,12.,pt.y));
   pt+=increment;
  }
  return vec3(1.,.69,.34)*lit*distanceFog*back*.00034;
 }
 void main(){
  vec4 surface=texture2D(imageTex,coord);
  vec3 color=surface.rgb;
  vec3 pos=reconstruct(coord,distanceAt(coord));
  vec3 normal=normalize(cross(dFdx(pos),dFdy(pos))+vec3(0.,0.,1e-9));
  // Resolve subpixel grass detail without blurring the material mask.
  if(surface.a<.49){
   vec2 d=pixel*.62;
   vec3 mean=.25*(texture2D(imageTex,coord+d).rgb+texture2D(imageTex,coord-d).rgb+
    texture2D(imageTex,coord+vec2(-d.x,d.y)).rgb+texture2D(imageTex,coord+vec2(d.x,-d.y)).rgb);
   color=mix(color,min(mean,vec3(1.)),.48);
  }
  if(ao&&pos.z>-75.)color*=mix(1.,occlusion(pos,normal),surface.a<.49?.42:1.);
  if(ssr&&surface.a>.225&&surface.a<.71){
   if(surface.a<.49)color*=1.-(surface.a-.21)*.58;
   color=reflected(pos,normal,color,surface.a);
  }
  if(focusDepth>0.&&-pos.z>focusDepth+.55){
   float blur=smoothstep(.55,7.,-pos.z-focusDepth);
   vec3 sum=surface.rgb;float weight=1.;
   for(int i=0;i<16;i++){
    float k=float(i)+.5,angle=k*2.39996;
    vec2 uv=coord+pixel*vec2(cos(angle),sin(angle))*sqrt(k)*1.45*blur;
    float w=smoothstep(.35,1.,distanceAt(uv)-focusDepth);
    sum+=texture2D(imageTex,uv).rgb*w;weight+=w;
   }
   color=mix(color,sum/weight,blur);
  }
  if(rays)color+=shafts(pos);
  if(bloom){
   vec3 glow=textureLod(highlights,coord,1.).rgb*.12+textureLod(highlights,coord,2.7).rgb*.19+textureLod(highlights,coord,4.).rgb*.23;
   vec2 axis=.5-coord;
   vec3 ghost=textureLod(highlights,.5+axis*.88,2.8).rgb*vec3(.038,.057,.074)
             +textureLod(highlights,.5+axis*.56,3.7).rgb*vec3(.06,.033,.022);
   color+=.65*glow+ghost;
  }
  if(filmic){
   float exposure=texture2D(meter,vec2(.5)).r*2.;
   vec3 x=max(color,vec3(0.))*exposure;
   x*=mix(vec3(.96,.99,1.04),vec3(1.12,1.015,.895),smoothstep(.01,.52,dot(x,vec3(.21,.72,.07))));
   // ACES fitted curve with a gentle highlight shoulder.
   vec3 film=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);
   color=clamp(mix(x/(x+.78),film,.82),0.,1.);
  }
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
 }`});
const screenPlane=new T.PlaneGeometry(2,2);
imagePass.add(new T.Mesh(screenPlane,imageMaterial));
let frameTarget;
function present(dt){
 if(!renderer.getContext||!renderer.capabilities.isWebGL2)return renderer.render(scene,camera);
 const {width,height}=renderer.domElement;
 if(!frameTarget){
  const type=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType;
  frameTarget=new T.WebGLRenderTarget(width,height,{type,depthTexture:new T.DepthTexture(width,height)});
  fx.imageTex.value=frameTarget.texture;fx.depthTex.value=frameTarget.depthTexture
 }
 frameTarget.setSize(width,height);
 fx.pixel.value.set(1/width,1/height);fx.ao.value=features[79];fx.ssr.value=features[80];
 renderer.setRenderTarget(frameTarget);renderer.render(scene,camera);
 fx.focusDepth.value=features[91]&&replayActive?-replayV.copy(ball.position).applyMatrix4(camera.matrixWorldInverse).z:0;
 extractLight(width,height,dt);
 fx.shadowDepth.value=sun.shadow.map.texture;fx.rays.value=features[81]&&skyMode!==2;fx.seconds.value=elapsed;
 renderer.setRenderTarget(null);renderer.render(imagePass,flatCamera)
}

const lightPass=new T.Scene();
const threshold=new T.ShaderMaterial({uniforms:fx,vertexShader:screenVertex,depthTest:false,depthWrite:false,fragmentShader:`
 varying vec2 coord;
 uniform vec2 pixel;
 uniform sampler2D imageTex;
 void main(){
  vec3 c=.25*(texture2D(imageTex,coord+pixel).rgb+texture2D(imageTex,coord-pixel).rgb+
   texture2D(imageTex,coord+pixel*vec2(-1,1)).rgb+texture2D(imageTex,coord+pixel*vec2(1,-1)).rgb);
  float lum=dot(c,vec3(.2126,.7152,.0722));
  gl_FragColor=vec4(min(vec3(6.),c)*smoothstep(1.12,2.8,lum),clamp((log2(max(.004,lum))+8.)/13.,0.,1.));
 }`});
lightPass.add(new T.Mesh(screenPlane,threshold));
let lightBuffer;
function extractLight(width,height,dt){
 if(!lightBuffer){
  lightBuffer=new T.WebGLRenderTarget(1,1,{type:frameTarget.texture.type,depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  fx.highlights.value=lightBuffer.texture
 }
 lightBuffer.setSize(Math.ceil(width/4),Math.ceil(height/4));
 renderer.setRenderTarget(lightBuffer);renderer.render(lightPass,flatCamera);
 fx.bloom.value=features[82];fx.filmic.value=features[83];adaptExposure(dt)
}

const exposurePass=new T.Scene(),meterPair=[];
const exposureUniforms={source:fx.highlights,last:{value:null},factor:{value:1}};
exposurePass.add(new T.Mesh(screenPlane,new T.ShaderMaterial({
 vertexShader:screenVertex,uniforms:exposureUniforms,depthWrite:false,depthTest:false,
 fragmentShader:`
 uniform sampler2D source,last;
 uniform float factor;
 void main(){
  float average=exp2(textureLod(source,vec2(.5),12.).a*13.-8.);
  float desired=clamp(.23/max(.05,average),.54,1.32);
  float prior=texture2D(last,vec2(.5)).r*2.;
  gl_FragColor=vec4(.5*mix(prior,desired,factor),0.,0.,1.);
 }`
})));
function adaptExposure(dt){
 if(!meterPair.length){
  for(let i=0;i<2;i++)meterPair.push(new T.WebGLRenderTarget(1,1,{type:frameTarget.texture.type,depthBuffer:false}))
 }
 exposureUniforms.factor.value=fx.meter.value?1-Math.exp(-dt*2.6):1;
 exposureUniforms.last.value=meterPair[1].texture;
 renderer.setRenderTarget(meterPair[0]);renderer.render(exposurePass,flatCamera);
 fx.meter.value=meterPair[0].texture;meterPair.reverse()
}
