import * as T from "three";
import { AI, C, clamp } from "./config";
import { enemyTuning } from "./enemy-clips";
import { gardenRules } from "./garden-config";

// Distances are in units of the collision radius. A segment of length zero
// becomes a disc. Only the wash advances; the outer edge stays put.
const vertexShader = /* glsl */ `
  attribute vec4 mark;
  varying vec4 info;
  varying vec2 point;
  void main() {
    info = mark;
    float padded = 2. + 2.*clamp(.64*mark.z,.33,.92)/mark.z;
    point = position.xy * vec2(mark.x + padded, padded);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
  }
`;

const fragmentShader = /* glsl */ `
  varying vec4 info;
  varying vec2 point;
  float grain(vec2 p) {
    vec3 v = fract(vec3(p.xyx) * vec3(.1031,.11369,.13787));
    v += dot(v,v.yzx + 19.19);
    return fract((v.x + v.y) * v.z);
  }
  float capsule(vec2 p, float span) {
    return length(vec2(max(abs(p.x)-span*.5,0.), p.y));
  }
  float stroke(float d, float width, float aa) {
    return 1. - smoothstep(width-aa,width+aa,abs(d));
  }
  void main() {
    float span = info.x, t = info.y;
    bool lane = span > .65;
    vec2 p = point;
    float r = capsule(p, span);
    float aa = max(.003, fwidth(r)*.65);
    float w = clamp(info.z, .24, 2.);
    float tooth = grain(floor(p*vec2(43.,68.)*w));
    vec2 paper = p*info.z;
    float fibres = sin(paper.x*21. + sin(paper.y*17.)) * cos(paper.y*25. + sin(paper.x*9.));
    float rough = (.032*fibres + (tooth-.5)*.009) / w;
    float edge = r + rough;
    float thickness = clamp(.045/info.z,.012,.096);
    // The unbroken edge is the actual danger boundary. The irregular bleed sits against it.
    float ink = max(stroke(r-.99, thickness*1.28, aa), stroke(edge-.946, thickness*2.6, aa));
    float foil = stroke(r-.995, thickness*.4, aa);
    float front = lane ? p.x + span*.5 + 1. - (span+2.)*t + .46*abs(p.y) : r-t;
    float ripples = sin(paper.x*8. + sin(paper.y*13.))*cos(paper.y*7. + t*3.);
    front += rough*.65 + ripples*.046/w;
    float wet = 1.-smoothstep(-.08,.06,front);
    float accent = stroke(front,thickness*1.3,aa);
    float detail = 0.;
    if(lane) {
      // Split nibs point along the real sweep, including reversed charges.
      float pitch = (span+1.)/clamp(floor((span+1.) / (info.z < .4 ? 4. : 1.5)),1.,5.);
      float axis = mod(p.x+span*.5+.5,pitch) - .66*pitch + abs(p.y)*.8;
      float arrowMask = (1.-smoothstep(.46,.64,abs(p.y))) * (1.-smoothstep(.8,.96,r));
      float barb = stroke(axis, .12-.16*abs(p.y), aa);
      detail = barb * arrowMask;
      ink = max(ink, stroke(axis,.18-.15*abs(p.y),aa)*arrowMask);
    } else {
      float angle = atan(p.y,p.x+.00001);
      float nib = abs(sin(angle*2. + (1.-r)*.7));
      detail = (1.-smoothstep(.035,.1,nib))*stroke(r-.9,.065,aa);
    }
    float wash = 1.-smoothstep(.97,1.+aa,edge);
    float pressure = smoothstep(.7,1.,t);
    float bristles = smoothstep(.25,1.,sin(paper.x*35. + paper.y*19. + fibres*1.5));
    vec3 wetInk = vec3(.009,.006,.013);
    vec3 dryInk = vec3(.052,.037,.055);
    vec3 color = mix(dryInk, wetInk, wet);
    float alpha = wash*(.12+.11*r+(.32+.18*pressure)*wet+.06*bristles+.04*tooth);
    if (info.w > .5) alpha *= .84;

    // Each cell contains a stable fleck with its own size and onset. The
    // progress parameter drives the splash outwards before it settles.
    float pad = clamp(.64*info.z,.33,.92);
    if (r > .88) {
      float cellSize = clamp(info.z*.64,.29,.73);
      vec2 cell = floor(paper/cellSize);
      float seed = grain(cell + 17.);
      vec2 local = fract(paper/cellSize)-.5;
      vec2 center = vec2(grain(cell+51.),grain(cell+93.))*.36-.18;
      vec2 base = (cell+.5+center)*cellSize/info.z;
      float distanceFromEdge = (capsule(base,span)-1.)*info.z;
      float splashMask = smoothstep(-.10,.015,distanceFromEdge) * (1.-smoothstep(pad*.58,pad*.93,distanceFromEdge));
      float birth = .06 + .51*seed;
      float growth = smoothstep(birth,birth+.23,t);
      float settle = smoothstep(birth+.23,birth+.63,t);
      vec2 normal = vec2(base.x-clamp(base.x,-span*.5,span*.5),base.y);
      normal /= max(.01,length(normal));
      vec2 offset = local-center+normal*.16*(1.-growth);
      vec2 tangent = vec2(-normal.y,normal.x);
      vec2 shape = vec2(dot(offset,normal), dot(offset,tangent));
      float size = mix(.13,.34,grain(cell+211.))*growth;
      float streak = length(shape/vec2(1.45-.37*settle,.75+.18*settle));
      float drop = (1.-smoothstep(size-.014,size+.025,streak))*splashMask*step(.3,seed)*growth;
      float gleam = (1.-smoothstep(.02,.095,length(shape-vec2(-size*.33,-size*.3))))*drop;
      color = mix(color,wetInk,drop);
      color = mix(color,vec3(.84,.78,.65),gleam*.72);
      alpha = max(alpha,drop);
    }

    color = mix(color,wetInk,ink);
    float gloss = accent*(.36+.44*bristles)*wash;
    float light = max(foil,max(detail,gloss));
    color = mix(color,vec3(.94,.88,.74),light);
    alpha = max(alpha,max(ink*.92,light));
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }
`;

// All simultaneous attacks share a single draw call and one reusable buffer.
export class AttackMarks {
  private readonly pose = new T.Object3D();
  private readonly marks = new T.InstancedBufferAttribute(
    new Float32Array(4 * (C.enemyCap * gardenRules.spread.length + enemyTuning.devorador.cap + AI.bossRingCount)), 4,
  ).setUsage(T.DynamicDrawUsage);
  private readonly mesh = new T.InstancedMesh(
    new T.PlaneGeometry().setAttribute("mark", this.marks),
    new T.ShaderMaterial({ vertexShader, fragmentShader, transparent: true, depthWrite: false, toneMapped: false }),
    this.marks.count,
  );

  constructor(scene: T.Scene) {
    this.mesh.count = 0;
    this.mesh.renderOrder = -1;
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(this.mesh);
  }

  begin() { this.mesh.count = 0; }

  draw(x: number, z: number, radius: number, progress: number, length = 0, angle = 0, subdued = false) {
    const i = this.mesh.count++;
    this.pose.position.set(x + Math.cos(angle)*length/2, .085, z + Math.sin(angle)*length/2);
    this.pose.rotation.set(-Math.PI/2, -angle, 0, "YXZ");
    const padded = 2 * (radius + clamp(.64*radius,.33,.92));
    this.pose.scale.set(length + padded, padded, 1);
    this.pose.updateMatrix();
    this.mesh.setMatrixAt(i, this.pose.matrix);
    this.marks.setXYZW(i, length/radius, clamp(progress,0,1), radius, +subdued);
  }

  commit() {
    if (!this.mesh.count) return;
    this.mesh.instanceMatrix.needsUpdate = this.marks.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}

// Canvas warnings use the same palette as the instanced ground marks.
export const warningInk = "#19161b";
export const warningIvory = "#fff0d4";
const tau = Math.PI * 2;

function strokeInk(ctx: CanvasRenderingContext2D, color: string, width: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

// A small cluster of wet droplets. All motion comes from anticipation progress.
export function paintWarningDrops(
  ctx: CanvasRenderingContext2D, x: number, z: number, direction: number,
  scale: number, progress: number, index: number,
) {
  const hash = Math.sin(index*18.731 + 2.68)*43758.5453;
  const seed = hash-Math.floor(hash);
  if (seed < .18) return;
  const growth = clamp((progress - .48*seed) / .34, 0, 1);
  if (growth <= 0) return;
  const size = scale*(.075+.27*seed**2)*growth;
  const travel = scale*(.04+.44*seed)*growth;
  ctx.save();
  ctx.translate(x, z);
  ctx.rotate(direction);
  ctx.translate(travel, scale*.37*Math.sin(index*3.43)*growth);
  ctx.fillStyle = warningInk;
  ctx.beginPath();
  ctx.moveTo(-size*1.65, 0);
  ctx.bezierCurveTo(-size*.35,-size*.8,size*.95,-size*.72,size*.85,0);
  ctx.bezierCurveTo(size*.85,size*.65,-size*.4,size*1.1,-size*1.65,0);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(scale*.18*growth, size*1.75, size*(.33+.3*seed), size*.30, -.3, 0, tau);
  ctx.fill();
  ctx.fillStyle = "#bcb4a2";
  ctx.beginPath();
  ctx.ellipse(size*.3,-size*.26,size*.37,size*.13,-.2,0,tau);
  ctx.fill();
  ctx.restore();
}

export function paintTarget(ctx: CanvasRenderingContext2D, p: { x: number; z: number }, radius: number, progress: number) {
  const t = clamp(progress, 0, 1);
  ctx.save();
  ctx.translate(p.x, p.z);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, tau);
  ctx.fillStyle = "#201c2433";
  ctx.fill();
  // A jagged ink wash grows within the circle. The fixed outer rim marks impact range.
  ctx.beginPath();
  for (let i = 0; i < 72; i++) {
    const a = i*tau/72;
    const edge = Math.min(radius, radius*t*(.97 + .035*Math.sin(i*3.18) + .028*Math.cos(i*1.42)));
    ctx.lineTo(Math.cos(a)*edge, Math.sin(a)*edge);
  }
  ctx.closePath();
  ctx.fillStyle = "#17141c99";
  ctx.fill();
  strokeInk(ctx, "#e8e0c89c", .056);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, tau);
  strokeInk(ctx, warningInk, .16);
  strokeInk(ctx, warningIvory, .055);
  const count = Math.min(32, Math.max(7, Math.ceil(radius*8)));
  for (let i = 0; i < count; i++) {
    const a = (i + .14*Math.sin(i*5))*tau/count;
    const x = Math.cos(a), z = Math.sin(a);
    paintWarningDrops(ctx,x*radius,z*radius,a,Math.min(.95,radius*.42),t,i);
    if (i % 4 !== 0) continue;
    ctx.beginPath();
    ctx.moveTo(x*radius,z*radius);
    ctx.lineTo(x*radius*.86,z*radius*.86);
    strokeInk(ctx, warningInk, .15);
    strokeInk(ctx, warningIvory, .046);
  }
  ctx.restore();
}

// Paint an exact swept strip, with smaller splashes along both sides.
export function paintInkLine(
  ctx: CanvasRenderingContext2D, a: {x:number;z:number}, b: {x:number;z:number},
  radius: number, progress: number, rounded = true,
) {
  const t = clamp(progress,0,1);
  const length = Math.hypot(b.x-a.x,b.z-a.z);
  const direction = Math.atan2(b.z-a.z,b.x-a.x);
  ctx.save();
  ctx.translate(a.x,a.z);
  ctx.rotate(direction);
  ctx.lineCap = rounded ? "round" : "butt";
  const path = (end: number) => {
    ctx.beginPath();
    ctx.moveTo(0,0);
    ctx.lineTo(end,0);
  };
  ctx.beginPath();
  ctx.moveTo(0,-radius);
  ctx.lineTo(length,-radius);
  if (rounded) ctx.arc(length,0,radius,-Math.PI/2,Math.PI/2);
  else ctx.lineTo(length,radius);
  ctx.lineTo(0,radius);
  if (rounded) ctx.arc(0,0,radius,Math.PI/2,3*Math.PI/2);
  ctx.closePath();
  ctx.fillStyle = "#201c243d";
  ctx.fill();
  strokeInk(ctx,warningInk,.13);
  strokeInk(ctx,warningIvory,.05);
  ctx.clip();
  path(length*t);
  strokeInk(ctx,"#17141b99",radius*2);
  for (let x = .4; x < length; x += Math.max(.85,radius*1.2)) {
    ctx.beginPath();
    ctx.moveTo(x-radius*.32,-radius*.44);
    ctx.lineTo(x+radius*.3,0);
    ctx.lineTo(x-radius*.32,radius*.44);
    strokeInk(ctx,warningInk,.14);
    strokeInk(ctx,warningIvory,.065);
  }
  ctx.restore();
  ctx.save();
  ctx.translate(a.x,a.z);
  ctx.rotate(direction);
  const count = Math.min(54,Math.max(3,Math.ceil(length*1.65)));
  for (let i=0;i<=count;i++) {
    const x = length*clamp((i+.30*Math.sin(i*9.7))/count,0,1);
    for (const side of [-1,1]) {
      paintWarningDrops(ctx,x,side*radius,side*Math.PI/2,Math.min(.95,radius*.85),t,i*2+side);
    }
  }
  ctx.restore();
}

export function paintInkArc(
  ctx: CanvasRenderingContext2D, origin: {x:number;z:number}, radius: number,
  start: number, span: number, width: number, progress: number,
) {
  const t = clamp(progress,0,1);
  ctx.save();
  ctx.translate(origin.x,origin.z);
  ctx.beginPath();
  ctx.arc(0,0,radius,start,start+span);
  ctx.lineCap = "round";
  strokeInk(ctx,"#29242d66",width);
  ctx.beginPath();
  ctx.arc(0,0,radius,start,start+span*t);
  strokeInk(ctx,"#17141b88",width*.96);
  strokeInk(ctx,"#eee5d0aa",.074);
  for (const end of [0,1]) {
    const angle = start + span*end;
    const x = radius*Math.cos(angle), z = radius*Math.sin(angle);
    ctx.beginPath();
    ctx.arc(x,z,width/2,angle + (end ? 0 : Math.PI),angle + (end ? Math.PI : tau));
    strokeInk(ctx,warningInk,.13);
    strokeInk(ctx,warningIvory,.048);
  }
  for (const side of [-1,1]) {
    const edge = radius + side*width/2;
    ctx.beginPath();
    ctx.arc(0,0,edge,start,start+span);
    strokeInk(ctx,warningInk,.13);
    strokeInk(ctx,warningIvory,.048);
    const count = Math.max(4,Math.ceil(span*edge*1.3));
    for (let i=0;i<=count;i++) {
      const a = start + span*clamp((i+.32*Math.cos(i*4.9))/count,0,1);
      paintWarningDrops(ctx,Math.cos(a)*edge,Math.sin(a)*edge,a+(side<0?Math.PI:0),Math.min(.84,width*.6),t,i+side*7);
    }
  }
  ctx.restore();
}
