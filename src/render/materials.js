import * as T from 'three'

// Colours in this pipeline are graded display values, from the GLB's sRGB swatches to the final pass.
const sampleLight = /* glsl */ `
uniform sampler2D lightField;
vec4 lighting(vec3 p){
  vec2 st=clamp((p.xz+2.)/vec2(36.,24.),vec2(.001,.003),vec2(.999,.997));
  #ifdef FLOOR
    return texture2D(lightField,vec2(st.x,st.y*.25));
  #endif
  float level=clamp(p.y*.852,0.,2.995);
  st.y=(st.y+floor(level))*.25;
  return mix(texture2D(lightField,st),texture2D(lightField,st+vec2(0,.25)),fract(level));
}
`
const vertex = /* glsl */ `
#ifdef VERTEX_LIGHT
  ${sampleLight}
  varying vec4 nearby;
#endif
attribute vec4 surface;
attribute vec3 radiance;
varying vec3 P, N, lum;
varying vec4 finish;
#ifdef FLOOR
  uniform mat4 mirrorVP;
  varying vec4 mirrorPos;
#endif
void main() {
  vec4 world = modelMatrix * vec4(position,1.);
  P=world.xyz;
  #ifdef VERTEX_LIGHT
    nearby=lighting(P);
  #endif
  N=mat3(modelMatrix)*normal;
  lum=radiance*2.;
  finish=surface;
  gl_Position=projectionMatrix*viewMatrix*world;
  #ifdef FLOOR
    mirrorPos=mirrorVP*world;
  #endif
  #ifdef HELD
    gl_Position.z=gl_Position.z*.17-gl_Position.w*.67;
  #endif
}
`
const fragment = /* glsl */ `
varying vec3 P, N, lum;
varying vec4 finish;
uniform sampler2D grime;
uniform vec3 beamOrigin, beamDir;
uniform float beamPower, focus, time, mains, alarm, ghostSight;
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
  #ifdef HOLOGRAM
    if(fract(P.y*64.-time*1.7)<.18) discard;
    float rim=1.-max(0.,dot(n,v));
    vec3 hologram=vec3(.048,.839,.957)*(.079+finish.r*.914+.466*rim)+lum;
    gl_FragColor=vec4(hologram,.87);
    return;
  #endif
  #ifdef VERTEX_LIGHT
    vec4 light=nearby;
  #else
    vec4 light=lighting(P);
  #endif
  vec3 base=finish.rgb;
  float fresnel=1.-clamp(dot(n,v),0.,1.);
  float gloss=finish.w;
  vec2 uv = (abs(n.y)>.65 ? P.xz : vec2(abs(n.x)>abs(n.z)?P.z:P.x,P.y));
  #ifdef MONSTER
    if(dissolve>0.){
      float band=floor(P.y*112.);
      if(fract(sin(band*3.871)*8103.271)<dissolve)discard;
    }
    vec4 noise=texture2D(grime,uv*2.64);
  #else
    vec4 noise=texture2D(grime,uv*.41);
  #endif
  float grain=dot(noise.rgb-vec3(.5),vec3(.59,.63,.21));
  base*=clamp(1.+grain,.39,1.38);
  #ifdef BUILDING
    float corrosion=smoothstep(.685,.85,noise.r+noise.g*.13);
    base=mix(base,base*vec3(.73,.31,.42),corrosion*.85);
    base*=.54+.46*smoothstep(.0001,.57,P.y);
    base*=1.-smoothstep(2.87,3.56,P.y)*.24;
  #endif
  vec3 lit=light.rgb*2.63;
  float top=.765+.28*n.y;
  float g=gloss*fresnel*fresnel*fresnel;
  float spec=clamp(.60+.29*n.y+.22*n.x,0.,1.);
  vec3 ambient=vec3(.112,.166,.247)+ghostSight*vec3(.105,.037,.074);
  vec3 color=base*(ambient+lit*(.86+.31*spec)*mains)*top;
  color+=g*(.047+lit*.163)*mains*clamp(.9+grain*.7,.2,1.24);
  color+=base*vec3(.97,.066,.095)*alarm;
  vec3 ray=-v;
  float range2=dist2;
  if(ghostSight>.5){
    vec3 beam=P-beamOrigin;
    range2=max(dot(beam,beam),.00001);
    ray=beam*inversesqrt(range2);
  }
  float cone=clamp((1.-dot(ray,beamDir))*mix(8.8,25.,focus),0.,2.);
  #ifdef ECONOMY
    float power=beamPower*clamp((1.062-cone)*3.225,0.,1.08)/(1.+range2*.038);
  #else
  float halo=max(0.,1.-cone*.79);
  float circle=1.-smoothstep(.72,1.,cone);
  float rings=.83+.16*smoothstep(.42,.65,cone);
  float power=beamPower*(.21*halo+.96*circle*rings+.22*max(0.,.38-cone))
    /(1.+range2*.038);
  #endif
  power*=.27+.73*max(0.,dot(n,-ray));
  color+=base*power*vec3(.94,1.,1.04)+gloss*.043*power;
  #ifndef ECONOMY
  float highlight=max(.0,dot(n,ghostSight>.5?normalize(v-ray):v));
  highlight*=highlight;highlight*=highlight;highlight*=highlight;highlight*=highlight;
  color+=gloss*vec3(.27,.37,.46)*power*highlight*highlight;
  #endif
  #ifdef FLOOR
    if(P.y>-.012 && n.y>.83){
      vec2 coord=.5+.5*mirrorPos.xy/mirrorPos.w;
      vec4 wet=texture2D(grime,P.xz*vec2(.196,.477));
      coord+=(vec2(wet.g*.33+wet.r*.67,noise.a*.64+noise.g*.36)-.5)*vec2(.018,.063);
      float mask=smoothstep(.35,.56,wet.r+noise.r*.164);
      if(reflections>.5){
        vec3 reflectColor=texture2D(mirror,clamp(coord,.0,1.)).rgb;
        color+=reflectColor*(.14+.32*mask+.18*fresnel);
      }
      color+=lit*(.028+mask*.087)*mains;
      color*=.84+grain*.33;
    }
  #endif
  #ifdef HELD
    color=base*(vec3(.31,.353,.445)+lit*.719+alarm*vec3(.96,.117,.12))*(.8+.39*n.y)
      +base*max(.0,dot(n,vec3(-.65,.65,-.31)))*vec3(.089,.422,.57)
      +g*vec3(.097,.171,.216);
    color+=base*max(.0,dot(n,vec3(.7,.4,-.4)))*vec3(.69,.073,.168);
    color*=.71;
  #endif
  #ifdef ACTOR
    color+=base*vec3(.295,.308,.36)*(.9+.193*n.y)+base*fresnel*vec3(.19,.4,.47);
  #endif
  #ifdef MONSTER
    vec3 faceN=mat3(viewMatrix)*n;
    float cold=max(0.,dot(faceN,vec3(-.69,.53,.444)));
    float ember=max(0.,dot(faceN,vec3(.86,.185,.182)));
    vec3 sidelight=vec3(.36,.922,1.)*cold+vec3(1.27,.034,.136)*ember;
    float dirt=smoothstep(.395,.71,noise.r+noise.g*.143);
    color=base*(vec3(.096,.114,.169)+lit*.197+sidelight+.112*power)*(.674+.374*dirt)
      +sidelight*(g*.54+gloss*.083);
    color+=g*vec3(.316,.087,.125);
  #endif
  float peak=max(0.,max(color.r,max(color.b,color.g))-.454);
  color*=(.454+.436*peak/(peak+.41))/(.454+peak);
  color*=mix(light.a,1.,smoothstep(.0,.57,P.y));
  vec3 hot=lum;
  #ifdef BUILDING
    hot*=.09+.91*mains;
  #endif
  color+=hot*(.951+.047*sin(6.*time));
  float fog=1.-exp(-dist2*.0062);
  color=mix(color,vec3(.038,.092,.126)+vec3(.092,-.019,-.024)*alarm,clamp(fog,0.,1.));
  gl_FragColor=vec4(color,1.);
}
`
export function worldMaterials(grime, economy = false) {
  const uniforms = {
    lightField: { value: null },
    rasterHeight: { value: 720 },
    grime: { value: grime },
    mirrorVP: { value: new T.Matrix4() },
    mirror: { value: null },
    reflections: { value: 1 },
    mains: { value: 1 },
    time: { value: 0 },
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
      if (!defines.FLOOR && !defines.BUILDING && !defines.HOLOGRAM) defines.VERTEX_LIGHT = 1
    }
    return new T.ShaderMaterial({
      uniforms,
      defines,
      vertexShader: vertex,
      fragmentShader: fragment,
      side: defines.ACTOR ? T.DoubleSide : T.FrontSide,
      transparent: !!defines.HOLOGRAM,
      depthWrite: true,
      blending: T.NormalBlending,
    })
  }
  return {
    uniforms,
    prop: mat(),
    actor: mat({ ACTOR: 1 }),
    monster: mat({ MONSTER: 1 }),
    floor: mat({ FLOOR: 1 }),
    wall: mat({ BUILDING: 1 }),
    held: mat({ HELD: 1 }),
    holo: mat({ HOLOGRAM: 1 }),
  }
}

const screenVertex = /* glsl */ `
varying vec2 screen;
void main(){
  screen=uv;gl_Position=vec4(position.xy,0.,1.);
}
`
const brightPass = /* glsl */ `
varying vec2 screen;
uniform sampler2D image;
uniform vec2 pixel;
vec3 bright(vec2 v){
  vec3 c=texture2D(image,v).rgb;
  return c*smoothstep(.6,.963,max(max(c.r,c.g),c.b));
}
void main(){
  vec2 t=pixel*2.;
  vec3 light=bright(screen)*.214;
  light+=(bright(screen+t)+bright(screen-t)+bright(screen+vec2(-t.x,t.y))+bright(screen+vec2(t.x,-t.y)))*.1965;
  gl_FragColor=vec4(light,1.);
}
`
// Filter bloom in the low-resolution buffer. This replaces four taps per full-screen pixel.
const soften = /* glsl */ `
varying vec2 screen;
uniform sampler2D bright;
uniform vec2 pixel;
void main(){
  vec2 d=pixel*vec2(5.5,4.75);
  vec3 bloom=texture2D(bright,screen).rgb*2.;
  bloom+=texture2D(bright,screen+d).rgb+texture2D(bright,screen-d).rgb;
  bloom+=texture2D(bright,screen+vec2(d.x,-d.y)).rgb+texture2D(bright,screen+vec2(-d.x,d.y)).rgb;
  gl_FragColor=vec4(bloom*.105,1.);
}
`
const compose = /* glsl */ `
varying vec2 screen;
uniform sampler2D image, shine;
uniform float time, interference, fear, ar, exposure, jump, reduced;
uniform vec2 pixel;
float hash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
void main(){
  vec2 q=screen-.5;
  float r2=dot(q,q);
  vec2 uv=screen;
  float offset=interference*(1.-.86*reduced);
  float jitter=hash(vec2(floor(uv.y*24.),floor(time*14.)));
  if(offset>.01)uv.x+=offset*(step(.721,jitter)*(jitter-.8)*.181+.004*sin(uv.y*151.+time*39.));
  uv-=q*r2*jump*(1.-reduced)*.165;
  vec3 c=texture2D(image,uv).rgb;
  if(offset+ar+jump>.01){
    vec2 chroma=q*(.0015+.027*offset+.012*ar+.016*jump);
    c.r=texture2D(image,uv+chroma).r;
    c.b=texture2D(image,uv-chroma).b;
  }
  c+=texture2D(shine,uv).rgb;
  c*=exposure;
  c*=1.-smoothstep(.058,.56,r2)*.613;
  c=(c-.107)*1.089+.107;
  c+=r2*vec3(.38,-.032,.017)*(fear+jump);
  float noise=hash(gl_FragCoord.xy+floor(time*28.));
  c+=(noise-.5)*(.028+.31*offset);
  c+=vec3(.02,.066,.061)*offset*step(.69,jitter);
  if(ar>.01){
    c=mix(c,c.brg*vec3(1.28,.48,1.71),ar*.545);
    c+=ar*(.044+.052*sin(screen.y*533.))*vec3(.673,.162,1.);
  }
  gl_FragColor=vec4(c,1.);
}
`
export function screenPass(fragmentShader, uniforms) {
  const scene = new T.Scene(),
    camera = new T.Camera()
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: screenVertex,
      fragmentShader,
      depthWrite: false,
      depthTest: false,
    })
  )
  mesh.frustumCulled = false
  scene.add(mesh)
  return renderer => renderer.render(scene, camera)
}
export function post() {
  const frame = new T.WebGLRenderTarget(2, 2)
  const shine = new T.WebGLRenderTarget(2, 2, { depthBuffer: false })
  const glow = new T.WebGLRenderTarget(2, 2, { depthBuffer: false })
  const uniforms = {
    image: { value: frame.texture },
    shine: { value: shine.texture },
    bright: { value: glow.texture },
    pixel: { value: new T.Vector2() },
    time: { value: 0 },
    interference: { value: 0 },
    jump: { value: 0 },
    exposure: { value: 1 },
    fear: { value: 0 },
    ar: { value: 0 },
    reduced: { value: 0 },
  }
  const bloom = screenPass(brightPass, uniforms)
  const blur = screenPass(soften, uniforms)
  const grade = screenPass(compose, uniforms)
  return {
    target: frame,
    uniforms,
    resize(w, h) {
      frame.setSize(w, h)
      glow.setSize(Math.ceil(w / 5), Math.ceil(h / 5))
      shine.setSize(glow.width, glow.height)
      uniforms.pixel.value.set(1 / w, 1 / h)
    },
    draw(renderer) {
      renderer.setRenderTarget(glow)
      bloom(renderer)
      renderer.setRenderTarget(shine)
      blur(renderer)
      renderer.setRenderTarget(null)
      grade(renderer)
    },
  }
}
