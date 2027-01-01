import * as T from 'three'
import { roomPower } from './materials.js'
import { rng } from './light.js'

const fonts = '"Noto Serif CJK SC", "Songti SC", SimSun, serif'
export function canvasMap(w, h, painter) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  painter?.(ctx, w, h)
  return new T.CanvasTexture(canvas)
}

const plane = new T.PlaneGeometry(1, 1)
function surface(parent, material, width, height, x, y, z, yaw = 0) {
  const obj = new T.Mesh(plane, material)
  obj.position.set(x, y, z)
  obj.rotation.y = yaw
  obj.scale.set(width, height, 1)
  parent.add(obj)
  return obj
}

export function placard(parent, map, ...position) {
  return surface(parent, new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }), ...position)
}

const planeVertex = /* glsl */ `
varying vec2 st;
varying vec3 pos;
void main(){
  st=uv;
  vec4 world=modelMatrix*vec4(position,1.);
  pos=world.xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
}
`

// Painted signs darken with the room and respond to the moving phone light.
export function painted(parent, map, uniforms, ...position) {
  const material = new T.ShaderMaterial({
    uniforms: { ...uniforms, paint: { value: map } },
    vertexShader: planeVertex,
    fragmentShader: /* glsl */ `
      varying vec2 st;
      varying vec3 pos;
      ${roomPower}
      uniform sampler2D paint, lightField;
      uniform vec3 beamOrigin, beamDir;
      uniform float beamPower, focus, mains;
      void main() {
        vec3 paintColor=texture2D(paint,st).rgb;
        vec2 p=(pos.xz+2.)/vec2(36.,24.);
        p.y=.25*(p.y+floor(pos.y*.852+.5));
        vec3 lamp=texture2D(lightField,p).rgb*2.42*mains*circuit(pos);
        vec3 ray=pos-beamOrigin;
        float x=(1.-dot(normalize(ray),beamDir))*mix(7.436,28.1,focus);
        float beam=(1.-smoothstep(.07,1.16,x))*beamPower/(1.+dot(ray,ray)*.049);
        float fog=1.-exp(-dot(pos-cameraPosition,pos-cameraPosition)*.00773);
        vec3 col=paintColor*min(vec3(1.12),vec3(.292,.308,.258)+lamp*.72+beam*.64);
        gl_FragColor=vec4(mix(col,vec3(.092,.104,.079),fog),1.);
      }
    `,
  })
  return surface(parent, material, ...position)
}

function fray(g, w, h, count, seed) {
  const r = rng(seed)
  for (let i = 0; i < count; i++) {
    g.globalAlpha = r() * 0.269
    g.fillStyle = r() > 0.47 ? '#dcc597' : '#241b10'
    g.fillRect(r() * w, r() * h, 1 + 5 * r() ** 2, 1 + r() * 3)
  }
  g.globalAlpha = 1
}

export function heading(title, dark = false) {
  return canvasMap(640, 132, (g, w, h) => {
    g.fillStyle = dark ? '#354136' : '#44301e'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = '#bb985e'
    g.lineWidth = 2
    g.strokeRect(5, 5, w - 10, h - 10)
    g.fillStyle = '#ead8a8'
    g.font = 'bold 96px ' + fonts
    g.fillText(title, w / 2, h / 2 - 6, 419)
    fray(g, w, h, 5600, 74)
  })
}

export function apartmentNumber(n) {
  return canvasMap(256, 96, (g, w, h) => {
    g.fillStyle = '#344833'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#eee8cc'
    g.font = 'bold 85px Georgia, serif'
    g.fillText(n, 128, 52)
    fray(g, w, h, 878, n)
  })
}

const notices = [
  ['停水通知', '因楼内水管检修', '今晚十一点起停水', '住户务必提前储水', '切勿打开院内旧井'],
  ['招领', '东廊拾得红纸伞一把', '深夜请勿独自领取', '失主请于天亮后', '往值班室登记'],
  ['寻人启事', '七号楼四〇七室住户', '于本月十四日失踪', '离家时身穿白衣', '如有线索请告知门卫'],
  ['严禁入内', '放映设备已停用', '严禁在楼内拍摄', '如有拾获录像带者', '请送交管理处'],
  ['值班须知', '熄灯后请关闭西廊门', '检查各室电源开关', '若听见井庭有人呼唤', '请不要应答'],
  ['告示', '本栋住户已迁离', '切勿在屋内留宿', '夜间请走东廊楼梯', '离开时请随手关门'],
]
export function bulletin(index) {
  return canvasMap(896, 512, (g, w, h) => {
    const r = rng(398 + index)
    g.fillStyle = '#344334'
    g.fillRect(0, 0, w, h)
    g.font = 'bold 37px ' + fonts
    g.fillStyle = '#ece1b7'
    g.fillText('槐 荫 公 寓　 公 告 栏', w / 2, 42)
    for (let i = 0; i < 3; i++) {
      const [title, ...lines] = notices[(index + i * 2) % notices.length]
      g.save()
      g.translate(166 + i * 282, 281 + 21 * (r() - 0.5))
      g.rotate((r() - 0.5) * 0.139)
      g.fillStyle = '#181713'
      g.fillRect(-120, -169, 253, 374)
      g.fillStyle = ['#d4c7a4', '#ede6d2', '#cbbb91'][i]
      g.fillRect(-127, -181, 254, 375)
      g.fillStyle = i === 2 ? '#272019' : '#742219'
      g.fillRect(-109, -92, 218, 2)
      g.font = 'bold 36px ' + fonts
      g.fillText(title, 0, -126)
      g.fillStyle = '#26221c'
      g.font = 'bold 20px ' + fonts
      lines.forEach((line, j) => g.fillText(line, 0, -52 + j * 41))
      g.font = '18px ' + fonts
      g.fillText('七号楼管理处', 52, 151)
      g.strokeStyle = '#923524'
      g.beginPath()
      g.arc(71, 135, 36, 0, Math.PI * 2)
      g.lineWidth = 3
      g.stroke()
      g.fillStyle = '#7d3420'
      g.fillText('印', 71, 134)
      g.fillStyle = '#673828'
      g.beginPath()
      g.arc(2, -165, 6, 0, Math.PI * 2)
      g.fill()
      g.restore()
    }
    fray(g, w, h, 23801, 111 + index)
  })
}

export function floorArrow() {
  return canvasMap(128, 192, (g, w, h) => {
    const r = rng(376)
    // Worn chalk. Holes in the strokes let the terrazzo show through.
    g.beginPath()
    g.moveTo(9, 84)
    g.lineTo(65, 27)
    g.lineTo(119, 87)
    g.moveTo(64, 26)
    g.lineTo(62, 168)
    g.lineWidth = 18
    g.strokeStyle = '#291d12'
    g.stroke()
    g.lineWidth = 13
    g.strokeStyle = '#e8dcaa'
    g.stroke()
    for (let i = 0; i < 2067; i++) g.clearRect(w * r(), h * r(), 1 + r() * 4, r() * 1.77)
  })
}

export function eyes() {
  return canvasMap(192, 60, (g) => {
    for (const x of [56, 136]) {
      g.fillStyle = '#b6ad8c'
      g.beginPath()
      g.ellipse(x, 30, 17, 7, -0.14, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#100e09'
      g.beginPath()
      g.arc(x, 29, 7, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#fff3c7'
      g.fillRect(x - 3, 25, 3, 3)
    }
  })
}

// The two feeds are separate from the main camera. These meshes live on layer 3,
// which is excluded from both render targets to avoid texture feedback.
export function receiver(parent, type, feed, grime) {
  const mirror = type === 'projector'
  const dimensions = {
    projector: [0.6, 1.52, 0, 0, 0.047],
    tv: [0.739, 0.604, -0.083, 1.239, 0.458],
    monitor: [0.867, 0.659, -0.089, 0.702, 0.526],
  }
  const material = new T.ShaderMaterial({
    uniforms: {
      film: { value: feed },
      grime,
      time: { value: 0 },
      live: { value: 0 },
      reduced: { value: 0 },
      offset: { value: 0 },
    },
    defines: mirror ? { LOOKING_GLASS: 1 } : type === 'monitor' ? { CCTV: 1 } : {},
    vertexShader: planeVertex,
    fragmentShader: /* glsl */ `
      varying vec2 st;
      varying vec3 pos;
      uniform sampler2D film, grime;
      uniform float time, live, reduced, offset;
      float hash(vec2 p){
        vec3 a=fract(p.xyx*.1031);
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      void main(){
        vec2 q=st-.5;
        vec2 edge=abs(q);
        vec4 dirt=texture2D(grime,st*.631);
        float d=distance(cameraPosition,pos);
        vec3 color;
        #ifdef LOOKING_GLASS
          // Worn silvering, a spill of window light and tarnish along the edges.
          vec2 u=vec2(.5-.66*q.x+offset,.5+.969*q.y);
          float metal=smoothstep(.183,.307,max(q.x*q.x,q.y*q.y)+.067*dirt.a);
          vec3 figure=texture2D(film,u+vec2(.002*(dirt.g-.5),0.)).rgb;
          vec3 silver=vec3(.184,.205,.173)*(.62+.21*dirt.r+.69*dirt.b);
          color=mix(silver,figure*1.37+silver*.213,.312+live*.688);
          color+=.048*smoothstep(.183,.326,st.x-st.y*.46+offset);
          color=mix(color,vec3(.127,.116,.081),metal*.841);
          color*=.74+.22*dirt.b+.128*dirt.g;
        #else
          if(edge.x*1.22+edge.y>1.005)discard;
          float stamp=floor(time*mix(14.,3.,reduced));
          float line=hash(vec2(stamp,floor(st.y*179.)));
          float snow=mix(hash(floor(st*vec2(237.,164.))+stamp),.5,.78*reduced);
          vec2 u=q*(1.+.099*dot(q,q));
          u.x+=.062*(line-.77)*step(.81,line)*(1.-reduced);
          #ifdef CCTV
            vec3 picture=texture2D(film,.5+u).rgb;
            float value=dot(picture,vec3(.289,.601,.11))*1.223;
            value=mix(.041+snow*.13,value+.036,live*.893);
          #else
            vec2 crop=vec2(.5,.737)+u*vec2(.873,.469);
            float value=dot(texture2D(film,crop).rgb,vec3(.359,.789,.352));
            float receive=live*(.817+.157*line);
            value=mix(.121+.482*snow,value*1.095+.036,receive);
          #endif
          float drift=fract(st.y*.67+time*.298);
          value+=.071*step(.953,drift)*(1.-reduced);
          value*=.911+.089*sin(st.y*446.);
          color=vec3(.933,.984,.867)*(value+.081*(line-.41))*(1.-.92*dot(q,q));
          color+=vec3(.088,.09,.072)*smoothstep(.483,.672,dirt.b);
        #endif
        gl_FragColor=vec4(mix(color,vec3(.09,.103,.078),1.-exp(-.00773*d*d)),1.);
      }
    `,
  })
  const obj = surface(mirror ? parent.joints.halo : parent, material, ...dimensions[type])
  obj.layers.set(3)
  return material
}

const two = (n) => String(Math.floor(n)).padStart(2, '0')
export function timecode(time) {
  return two(time / 3600) + ':' + two((time / 60) % 60) + ':' + two(time % 60)
}

export function phoneDisplay(phone, sceneTexture) {
  const w = 256,
    h = 484
  const map = canvasMap(w, h)
  map.generateMipmaps = false
  map.minFilter = T.LinearFilter
  const g = map.image.getContext('2d')
  const material = new T.ShaderMaterial({
    uniforms: {
      ink: { value: map },
      video: { value: sceneTexture },
      aspect: { value: 1 },
      exposure: { value: 1 },
    },
    vertexShader: planeVertex,
    fragmentShader: /* glsl */ `
      varying vec2 st;
      uniform sampler2D video, ink;
      uniform float aspect, exposure;
      void main() {
        vec2 q=st-.5;
        vec2 c=max(abs(q)-vec2(.45,.475),0.)*vec2(1.,1.9);
        if(dot(c,c)>.00212)discard;
        vec2 p=q*vec2(.527/aspect,1.)*.879;
        vec3 scene=texture2D(video,p+.5).rgb;
        float l=dot(scene,vec3(.31,.6,.09));
        vec3 picture=mix(scene,vec3(l),.41)*vec3(1.,1.04,.987)*exposure*1.218+.038;
        vec4 info=texture2D(ink,st);
        gl_FragColor=vec4(mix(picture,info.rgb,info.a),1.);
      }
    `,
  })
  surface(phone, material, 0.076, 0.144, 0, 0.085, 0.01195)
  function update(game, aspect, brightness) {
    material.uniforms.aspect.value = aspect
    material.uniforms.exposure.value = brightness
    g.clearRect(0, 0, w, h)
    g.fillStyle = 'rgba(12,15,11,.83)'
    g.fillRect(0, 0, w, 104)
    g.fillRect(0, h - 114, w, 114)
    g.fillStyle = '#db5139'
    g.beginPath()
    g.arc(30, 31, 12, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#f9f3db'
    g.font = 'bold 36px monospace'
    g.fillText('REC', 92, 35)
    g.fillRect(231, 28, 6, 13)
    g.strokeStyle = g.fillStyle
    g.lineWidth = 4
    g.strokeRect(175, 21, 54, 26)
    g.fillRect(180, 26, 34, 16)
    g.font = 'bold 37px monospace'
    g.fillText(timecode(game.time), 127, 78)
    g.lineWidth = 5
    for (const x of [-1, 1])
      for (const y of [-1, 1]) {
        g.beginPath()
        g.moveTo(128 + 23 * x, 238 + 61 * y)
        g.lineTo(128 + 48 * x, 238 + 61 * y)
        g.lineTo(128 + 48 * x, 238 + 36 * y)
        g.stroke()
      }
    g.fillStyle = '#db5139'
    g.font = 'bold 44px sans-serif'
    g.fillText('♥', 43, 406)
    g.fillStyle = '#faf4df'
    g.font = 'bold 44px monospace'
    g.fillText(Math.round(game.heart), 113, 409)
    g.font = 'bold 28px monospace'
    g.fillText('BPM', 193, 411)
    g.font = 'bold 28px ' + fonts
    const p = game.round?.photo
    g.fillText(
      p
        ? '底 片  ' + p.count + ' / ' + p.target
        : game.focus
          ? game.round
            ? '手 电 聚 光'
            : '聚 光 扫 描'
          : game.lamp
            ? '手 电 已 开'
            : '手 电 已 关',
      128,
      452
    )
    map.needsUpdate = true
  }
  return { map, material, update }
}
