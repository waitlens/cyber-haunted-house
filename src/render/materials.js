import * as T from 'three'
import { surfaceMap } from './models.js'

// All swatches and camera passes use display-space values. The four slices of
// irradiance are contiguous in the atlas so a light costs two bilinear samples.
// The same six circuits drive baked irradiance, bulb emission, haze and
// painted signs, even when the lens is on the other side of an open door.
export const roomPower = /* glsl */ `
uniform vec3 westPower, eastPower;
float circuit(vec3 p) {
  if (p.x<10.) return p.z>10. ? westPower.x : westPower.y;
  if (p.x<26.) return p.z<14. ? westPower.z : eastPower.x;
  return p.z>10. ? eastPower.y : eastPower.z;
}
`
const sampleLight = /* glsl */ `
uniform sampler2D lightField;
vec4 lighting(vec3 p) {
  vec2 st=clamp((p.xz+2.)/vec2(36.,24.),vec2(.002,.003),vec2(.998,.997));
  #ifdef FLOOR
    return texture2D(lightField,vec2(st.x,st.y*.25));
  #else
    float level=clamp(p.y*.852,0.,2.995);
    st.y=(st.y+floor(level))*.25;
    return mix(texture2D(lightField,st),texture2D(lightField,st+vec2(0,.25)),fract(level));
  #endif
}
`
const vertex = /* glsl */ `
${roomPower}
varying float linePower;
#ifdef VERTEX_LIGHT
  ${sampleLight}
  varying vec4 nearby;
#endif
#ifdef JOINTS
  uniform mat4 joints[JOINTS];
  attribute float pivot;
#endif
attribute vec4 surface;
attribute vec3 radiance;
varying vec3 P, N, lum;
varying vec2 atlasUV;
varying vec4 finish;
#ifdef FLOOR
  uniform mat4 mirrorVP;
  varying vec4 mirrorPos;
#endif
void main() {
  #ifdef JOINTS
    mat4 part=joints[int(pivot)];
    vec4 world=modelMatrix*(part*vec4(position,1.));
    N=mat3(modelMatrix)*(mat3(part)*normal);
  #else
    vec4 world=modelMatrix*vec4(position,1.);
    N=mat3(modelMatrix)*normal;
  #endif
  #ifdef MONSTER
    // Let the hair and soaked hem pool against the floor during a crawl.
    float drag=max(.016-world.y,0.);
    world.xz+=drag*vec2(.263,-.47);
    world.y+=drag;
  #endif
  P=world.xyz;
  linePower=circuit(P);
  #ifdef VERTEX_LIGHT
    nearby=lighting(P);
  #endif
  lum=radiance*2.;
  atlasUV=uv;
  finish=surface;
  gl_Position=projectionMatrix*viewMatrix*world;
  #ifdef FLOOR
    mirrorPos=mirrorVP*world;
  #endif
}
`
const fragment = /* glsl */ `
varying float linePower;
varying vec3 P, N, lum;
varying vec2 atlasUV;
varying vec4 finish;
uniform sampler2D grime, swatches;
uniform vec3 beamOrigin, beamDir;
uniform float beamPower, focus, time, mains, alarm, ghostSight, exposure;
#ifdef MONSTER
  uniform float dissolve;
#endif
#ifdef FLOOR
  uniform sampler2D mirror;
  varying vec4 mirrorPos;
  uniform float reflections;
#endif
${sampleLight}
#ifdef VERTEX_LIGHT
  varying vec4 nearby;
#endif
void main(){
  vec3 delta=cameraPosition-P;
  float dist2=max(dot(delta,delta),.00001);
  vec3 v=delta*inversesqrt(dist2);
  vec3 n=normalize(N);
  n*=sign(dot(n,v));
  #ifdef VERTEX_LIGHT
    vec4 light=nearby;
  #else
    vec4 light=lighting(P);
  #endif
  vec3 wear=texture2D(swatches,atlasUV).rgb;
  wear=mix(vec3(1.),max(vec3(.13),wear*1.366-.175),step(.0001,atlasUV.x));
  vec3 base=finish.rgb*wear;
  float fresnel=1.-clamp(dot(n,v),0.,1.);
  float gloss=finish.w;
  vec2 flatUV=abs(n.y)>.65 ? P.xz : vec2(abs(n.x)>abs(n.z)?P.z:P.x,P.y);
  #ifdef MONSTER
    vec4 grain=texture2D(grime,flatUV*1.98);
    if(dissolve>0. && grain.a<dissolve)discard;
  #elif defined(BUILDING) || defined(FLOOR)
    vec4 grain=texture2D(grime,flatUV*.362);
  #else
    vec4 grain=vec4(.5);
  #endif
  #ifdef BUILDING
    float mildew=smoothstep(.43,.718,grain.b*.812+grain.r*.38);
    base*=mix(vec3(1.),vec3(.615,.674,.51),mildew);
    base*=.566+.434*smoothstep(.01,.71,P.y);
    base*=1.-smoothstep(2.845,3.59,P.y)*.253;
    base*=.93+.14*grain.g;
  #endif
  float voltage=mains*linePower;
  vec3 lit=light.rgb*2.63;
  float g=gloss*fresnel*fresnel;
  float top=.735+.241*n.y+.112*n.x;
  vec3 ambient=vec3(.139,.154,.117)+ghostSight*vec3(.084,.089,.063);
  vec3 color=base*(ambient+lit*(.86+.173*n.z)*voltage)*top;
  color+=g*(.031+lit*.261)*voltage;
  // The beam is attached to the camera in visitor mode, to the other actor
  // in the security feed and in ghost mode.
  vec3 beam=P-beamOrigin;
  float range2=max(dot(beam,beam),.0001);
  vec3 ray=beam*inversesqrt(range2);
  float cone=clamp((1.-dot(ray,beamDir))*mix(7.436,28.1,focus),0.,2.);
  float core=1.-smoothstep(.043,.95,cone);
  float spill=max(0.,1.-cone*.54);
  float power=beamPower*(.743*core+.254*spill+.094*max(0.,1.-cone*5.))/(1.+range2*.049);
  power*=.18+.82*max(0.,dot(n,-ray));
  color+=base*power*vec3(.973,1.,.887)+gloss*.034*power;
  #ifndef ECONOMY
    float spot=max(.0,dot(n,normalize(v-ray)));
    spot*=spot;spot*=spot;spot*=spot;spot*=spot;
    color+=gloss*vec3(.31,.336,.249)*power*spot*spot;
  #endif
  #ifdef FLOOR
    if(P.y>-.013 && n.y>.83){
      vec4 wet=texture2D(grime,P.xz*vec2(.193,.454));
      float mask=smoothstep(.384,.635,wet.r+grain.r*.141);
      color*=.888+grain.r*.191-mask*.135;
      if(reflections>.5){
        vec2 coord=.5+.5*mirrorPos.xy/mirrorPos.w;
        coord+=(vec2(wet.g*.32+wet.r*.68,grain.a*.63+grain.g*.37)-.5)*vec2(.019,.078);
        vec3 reflected=texture2D(mirror,clamp(coord,.0,1.)).rgb;
        color+=reflected*(.038+.27*mask+.219*fresnel);
      }
      color+=lit*(.035+mask*.106)*voltage;
    }
  #endif
  #ifdef ACTOR
    float key=max(0.,dot(mat3(viewMatrix)*n,vec3(-.645,.638,.421)));
    color+=base*vec3(.19,.198,.177)*(.739+.24*n.y+key*.89)+base*fresnel*vec3(.151,.161,.137);
  #endif
  #ifdef MONSTER
    vec3 faceN=mat3(viewMatrix)*n;
    float key=max(0.,dot(faceN,vec3(-.623,.663,.396)));
    float rim=max(0.,dot(faceN,vec3(.91,.318,-.087)));
    vec3 sidelight=vec3(.59,.65,.54)*key+vec3(.391,.346,.212)*rim;
    float dirt=smoothstep(.356,.67,grain.r+grain.g*.116);
    color=base*(vec3(.159,.172,.142)+lit*.21+sidelight+.243*power)*(.726+.274*dirt)
      +sidelight*(g*.46+gloss*.058);
    color+=g*vec3(.145,.157,.117);
  #endif
  #ifdef HELD
    vec3 viewN=mat3(viewMatrix)*n;
    vec3 edge=vec3(.352,.371,.329)*max(0.,dot(viewN,vec3(-.681,.57,.425)));
    vec3 screenFill=(1.-ghostSight)*vec3(.151,.183,.176)*max(0.,viewN.z);
    color=base*(vec3(.275,.28,.247)+lit*.412+edge+screenFill)*(.83+.352*viewN.y)+g*vec3(.127,.134,.112);
    color*=exposure*(.875-.153*alarm);
  #endif
  float peak=max(0.,max(color.r,max(color.b,color.g))-.481);
  color*=(.481+.427*peak/(peak+.42))/(.481+peak);
  color*=mix(light.a,1.,smoothstep(.0,.51,P.y));
  vec3 hot=lum;
  #ifdef BUILDING
    hot*=.06+.94*voltage;
  #else
    hot*=.13+.87*linePower;
  #endif
  color+=hot;
  float fog=1.-exp(-dist2*.00773);
  vec3 mist=vec3(.089,.103,.078)+.061*lit*voltage;
  color=mix(color,mist,fog);
  gl_FragColor=vec4(color,1.);
}
`

export function worldMaterials(grime, economy = false) {
  const uniforms = {
    lightField: { value: null },
    rasterHeight: { value: 720 },
    grime: { value: grime },
    swatches: { value: surfaceMap },
    mirrorVP: { value: new T.Matrix4() },
    mirror: { value: null },
    reflections: { value: 1 },
    mains: { value: 1 },
    westPower: { value: new T.Vector3(1, 1, 1) },
    eastPower: { value: new T.Vector3(1, 1, 1) },
    time: { value: 0 },
    exposure: { value: 1 },
    alarm: { value: 0 },
    ghostSight: { value: 0 },
    dissolve: { value: 0 },
    beamOrigin: { value: new T.Vector3() },
    beamDir: { value: new T.Vector3() },
    beamPower: { value: 0 },
    focus: { value: 0 },
  }
  function mat(defines = {}) {
    if (economy) {
      defines.ECONOMY = 1
      if (!defines.FLOOR && !defines.BUILDING) defines.VERTEX_LIGHT = 1
    }
    return new T.ShaderMaterial({
      uniforms,
      defines,
      vertexShader: vertex,
      fragmentShader: fragment,
      side: defines.ACTOR || defines.MONSTER ? T.DoubleSide : T.FrontSide,
    })
  }
  return {
    uniforms,
    prop: mat(),
    actor: mat({ ACTOR: 1 }),
    person(joints) {
      const m = mat({ ACTOR: 1, JOINTS: joints.length })
      m.uniforms = { ...uniforms, joints: { value: joints } }
      return m
    },
    monster: mat({ MONSTER: 1 }),
    floor: mat({ FLOOR: 1 }),
    wall: mat({ BUILDING: 1 }),
    held: mat({ HELD: 1 }),
  }
}

// A single tape pass. Dropouts occur on signal loss. The fixed-security
// view is composited in one corner without a second full-size render.
const compose = /* glsl */ `
varying vec2 screen;
uniform sampler2D image, surveillance;
uniform float time, interference, fear, ar, exposure, jump, reduced, phase;
uniform vec2 feedSize;
float hash(vec2 p){
  vec3 a=fract(p.xyx*.1031);
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
void main(){
  vec2 q=screen-.5;
  float r2=dot(q,q);
  vec2 uv=screen;
  float t=floor(time*23.);
  float offset=interference*(1.-.92*reduced);
  float band=hash(vec2(floor(uv.y*53.),floor(time*14.)));
  if(offset>.01)uv.x+=offset*step(.821,band)*(band-.937)*.141;
  #ifdef PHASING
    float ripple=sin(17.*length(q)-9.*time)*.066+band*.013;
    uv+=q*phase*(ripple+r2*.58)*(.94-.74*reduced);
    uv.x+=phase*.033*sin(uv.y*19.+time*5.)*(1.-.94*reduced);
  #endif
  vec3 c=texture2D(image,uv).rgb;
  #ifdef PHASING
    vec3 echo=texture2D(image,uv+(q*.23-vec2(.087,.039))*phase).rgb;
    vec3 negative=vec3(.79,.711,.537)*(1.-dot(echo,vec3(.25,.63,.12)));
    float signal=(.29+.097*sin(uv.y*334.))*(1.-.61*reduced);
    c=mix(c,echo*vec3(.77,.51,.39)+signal*negative,.64*phase);
    c*=1.-phase*(.4+min(.5,r2*1.92));
  #endif
  c=mix(c,vec3(dot(c,vec3(.273,.608,.119))),.151+fear*.17);
  c*=vec3(1.,1.005,.957)*exposure;
  c=(c-.124)*1.065+.124;
  c*=1.-smoothstep(.055,.56,r2)*(.576+.182*fear+.124*jump);
  float grain=hash(gl_FragCoord.xy+t)-.5;
  c+=grain*(.031+.285*offset);
  c+=offset*step(.916,band)*.125;
  if(ar>.001){
    vec2 f=(screen-vec2(.969,.885))/feedSize+1.;
    if(min(f.x,f.y)>=0. && max(f.x,f.y)<=1.){
      float y=f.y*242.;
      f.x+=.003*(1.-reduced)*step(.93,hash(vec2(floor(y),t)));
      float value=dot(texture2D(surveillance,f).rgb,vec3(.294,.612,.094));
      value=pow(max(.0,value),.84)*1.14+.019+.093*grain;
      vec3 feed=vec3(.953,1.,.889)*value*(.936+.064*sin(y*3.14));
      c=mix(c,feed,ar);
    }
  }
  gl_FragColor=vec4(c,1.);
}
`

export function post() {
  const frame = new T.WebGLRenderTarget(2, 2)
  const uniforms = {
    image: { value: frame.texture },
    surveillance: { value: null },
    feedSize: { value: new T.Vector2() },
    time: { value: 0 },
    interference: { value: 0 },
    phase: { value: 0 },
    jump: { value: 0 },
    exposure: { value: 1 },
    fear: { value: 0 },
    ar: { value: 0 },
    reduced: { value: 0 },
  }
  const scene = new T.Scene(),
    camera = new T.Camera()
  // SwiftShader can evaluate both sides of a per-pixel branch. Keep the
  // second sample and the distortion entirely out of ordinary frames.
  const tape = (defines) =>
    new T.ShaderMaterial({
      defines,
      uniforms,
      vertexShader: 'varying vec2 screen; void main(){screen=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: compose,
      depthWrite: false,
      depthTest: false,
    })
  const standard = tape({})
  const phase = tape({ PHASING: 1 })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), standard)
  quad.frustumCulled = false
  scene.add(quad)
  return {
    target: frame,
    uniforms,
    preparePhase(renderer) {
      quad.material = phase
      renderer.compile(scene, camera)
      quad.material = standard
    },
    resize(w, h) {
      frame.setSize(w, h)
      const feed = Math.min(w * 0.25, h * 0.34)
      uniforms.feedSize.value.set(feed / w, (feed * 0.75) / h)
    },
    draw(renderer) {
      quad.material = uniforms.phase.value > 0 ? phase : standard
      renderer.setRenderTarget(null)
      renderer.render(scene, camera)
    },
  }
}
