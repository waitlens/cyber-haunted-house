import * as T from 'three'
import { roomPower } from './materials.js'
import { rng } from './light.js'

// World-space particles wrap outside the camera's view. The flashlight picks out the closest specks.
export function dust(uniforms) {
  const random = rng(387)
  const vertices = Float32Array.from({ length: 196 * 3 }, random)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(vertices, 3))
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: /* glsl */ `
      ${roomPower}
      uniform float time, ghostSight, beamPower, mains, rasterHeight;
      uniform vec3 beamOrigin, beamDir;
      varying vec4 tint;
      void main() {
        float phase=position.z*71.;
        vec3 p=position*vec3(10.,3.43,10.);
        p.y=mod(p.y+time*-.082*(.47+position.x),3.43);
        p.x+=.206*sin(phase+time*.654);
        p.z+=.152*cos(phase+time*.348);
        p.xz=mod(p.xz-cameraPosition.xz+5.,10.)+cameraPosition.xz-5.;
        float d=distance(p,cameraPosition);
        float weight=smoothstep(.31,1.06,d)*(1.-smoothstep(3.2,4.87,d));
        float beam=beamPower*smoothstep(.851,.993,dot(normalize(p-beamOrigin),beamDir));
        vec3 color=vec3(1.,.967,.826);
        float brightness=mains*circuit(p)*.096+beam*.18;
        tint=vec4(color,weight*brightness*(.772+.218*sin(time*1.119+phase)));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_PointSize=clamp((.003+.008*position.y)*rasterHeight/max(d,.1),1.04,3.74);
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

// A small amount of diffused light around each practical and thin plumes at
// the censers. Batch all of them into a depth-tested point draw. No blur pass.
export function haze(uniforms, sources) {
  const xyz = [],
    colors = [],
    params = []
  for (const { x, y, z, color, opacity, radius, plume } of sources) {
    const n = plume ? 35 : 1
    for (let i = 0; i < n; i++) {
      xyz.push(x, y, z)
      colors.push(...color)
      params.push(opacity, radius, plume ? i / n : -1)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geometry.setAttribute('tint', new T.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('params', new T.Float32BufferAttribute(params, 3))
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: /* glsl */ `
      ${roomPower}
      attribute vec3 params, tint;
      uniform float time, mains, rasterHeight;
      varying vec4 fog;
      void main() {
        vec3 p=position;
        float radius=params.y;
        float alpha=params.x;
        if(params.z>=0.) {
          float t=fract(time*.233+params.z);
          float s=time*1.259+position.x*9.;
          p.x+=t*(.095*sin(s-t*10.43)+.174*sin(s*.71));
          p.z+=t*(.091*cos(s-t*5.57)+.018);
          p.y+=t*.81;
          radius+=t*.213;
          alpha*=smoothstep(.0,.096,t)*(1.-t)*(1.-t*.73);
        } else {
          alpha*=mains*circuit(p);
        }
        vec4 mv=viewMatrix*vec4(p,1.);
        float d=length(mv.xyz);
        fog=vec4(tint,alpha*smoothstep(.25,.94,d)*(1.-smoothstep(6.,12.,d)));
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(radius*rasterHeight/max(.34,-mv.z),1.,rasterHeight*.61);
        if (d>12. || mv.z>=0.) gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec4 fog;
      void main() {
        vec2 q=gl_PointCoord*2.-1.;
        float f=max(0.,1.-dot(q,q));
        gl_FragColor=vec4(fog.rgb,fog.a*f*f*f*f);
      }`,
  })
  const points = new T.Points(geometry, material)
  points.layers.set(1)
  return points
}
