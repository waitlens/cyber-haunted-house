import * as T from 'three'
import { rng } from './light.js'

// World-space particles wrap outside the camera's view. The flashlight picks out the closest specks.
export function dust(uniforms) {
  const random = rng(387)
  const vertices = Float32Array.from({ length: 312 * 3 }, random)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(vertices, 3))
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float time, ghostSight, beamPower, mains, rasterHeight;
      uniform vec3 beamOrigin, beamDir;
      varying vec4 tint;
      void main() {
        float phase=position.z*71.;
        vec3 p=position*vec3(10.,3.43,10.);
        p.y=mod(p.y+time*mix(-.107,.257,ghostSight)*(.47+position.x),3.43);
        p.x+=.206*sin(phase+time*.654);
        p.z+=.152*cos(phase+time*.348);
        p.xz=mod(p.xz-cameraPosition.xz+5.,10.)+cameraPosition.xz-5.;
        float d=distance(p,cameraPosition);
        float weight=smoothstep(.31,1.06,d)*(1.-smoothstep(3.2,4.87,d));
        float beam=beamPower*smoothstep(.851,.993,dot(normalize(p-beamOrigin),beamDir));
        vec3 color=mix(vec3(.48,.85,1.),vec3(1.,.086,.17),ghostSight);
        float brightness=mains*mix(.14,.389,ghostSight)+beam*.24;
        tint=vec4(color,weight*brightness*(.772+.218*sin(time*1.119+phase)));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_PointSize=clamp((.003+.008*position.y)*rasterHeight/max(d,.1),1.3,4.7);
      }`,
    fragmentShader: /* glsl */ `
      varying vec4 tint;
      void main() {
        vec2 p=gl_PointCoord-.5;
        gl_FragColor=vec4(tint.rgb,tint.a*(1.-smoothstep(.013,.25,dot(p,p))));
      }`,
  })
  const cloud = new T.Points(geometry, material)
  cloud.layers.set(1)
  cloud.frustumCulled = false
  return cloud
}

// Narrow additive halo around a neon tube. The opaque frame and other scenery can occlude it.
export function halo(uniforms, vert = false) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(vert ? 0.92 : 2.56, vert ? 2.75 : 1.14),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      defines: vert ? { RED_TUBE: 1 } : {},
      vertexShader: /* glsl */ `
      varying vec2 local;
      void main(){
        local=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: /* glsl */ `
      uniform float mains;
      varying vec2 local;
      void main(){
        #ifdef RED_TUBE
          vec2 delta=abs(local);
          vec3 color=vec3(1.,.015,.079);
        #else
          vec2 delta=abs(local.yx);
          vec3 color=vec3(.384,.839,1.);
        #endif
        float weight=1.-smoothstep(.524,.996,delta.y);
        weight*=.332*(1.-delta.x)*(1.-delta.x);
        gl_FragColor=vec4(color,weight*mains);
      }`,
    })
  )
  if (vert) mesh.position.z = 0.189
  else {
    mesh.position.y = -0.325
    mesh.rotation.x = Math.PI / 2
  }
  mesh.layers.set(1)
  return mesh
}
