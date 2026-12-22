import type { Part } from './ifc.worker';
type GL = WebGL2RenderingContext;
const vertex = `#version 300 es
layout(location=0) in vec3 point;
uniform vec3 center;
uniform vec3 view;
uniform float aspect;
out vec3 p;
void main(){
 vec3 q=point-center;
 float c=cos(view.x),s=sin(view.x),a=cos(view.y),b=sin(view.y);
 float z=s*q.x+c*q.z;
 p=vec3(c*q.x-s*q.z,a*q.y-b*z,b*q.y+a*z)*view.z;
 gl_Position=vec4(p.x/aspect,p.y,-p.z/12.,1.);
}`;
const fragment = `#version 300 es
precision highp float;
in vec3 p;
uniform vec3 tint;
uniform bool picking;
out vec4 pixel;
void main(){
 vec3 n=normalize(cross(dFdx(p),dFdy(p)));
 float light=.48+.52*abs(dot(n,normalize(vec3(-.4,.85,.55))));
 pixel=vec4(picking?tint:tint*light,1.);
}`;
function shader(gl: GL, type: number, text: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, text);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error();
  return s;
}
function buffer(gl: GL, type: number, data: Float32Array | Uint32Array) {
  const value = gl.createBuffer();
  gl.bindBuffer(type, value);
  gl.bufferData(type, data, gl.STATIC_DRAW);
  return value;
}
export function marker(p: Part) {
  return (
    /^ifcbuildingelementproxy$/i.test(p.kind) && /^(origin|geo-reference)$/i.test(p.name.trim())
  );
}
export function frame(all: Part[], extent = false) {
  const building = extent ? all : all.filter((p) => !marker(p));
  const parts = building.length ? building : all;
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  for (const part of parts) {
    for (let i = 0; i < part.points.length; i++) {
      const d = i % 3;
      min[d] = Math.min(min[d]!, part.points[i]!);
      max[d] = Math.max(max[d]!, part.points[i]!);
    }
  }
  const center = min.map((v, i) => (v + max[i]!) / 2);
  const span = Math.hypot(...min.map((v, i) => max[i]! - v));
  return { center, scale: 1.92 / Math.max(span, 0.001) };
}
export type Camera = {
  yaw: number;
  pitch: number;
  zoom: number;
  selected: number;
  extent: boolean;
  solo: boolean;
};
export function stage(canvas: HTMLCanvasElement, parts: Part[]) {
  const context = canvas.getContext('webgl2', { antialias: true, alpha: true });
  if (!context) throw Error();
  const gl = context;
  const program = gl.createProgram()!;
  for (const s of [
    shader(gl, gl.VERTEX_SHADER, vertex),
    shader(gl, gl.FRAGMENT_SHADER, fragment),
  ]) {
    gl.attachShader(program, s);
    gl.deleteShader(s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error();
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.enableVertexAttribArray(0);
  const uniform = (key: string) => gl.getUniformLocation(program, key);
  const color = uniform('tint');
  const shapes = parts.map((part) => ({
    part,
    vertices: buffer(gl, gl.ARRAY_BUFFER, part.points),
    indices: buffer(gl, gl.ELEMENT_ARRAY_BUFFER, part.indices),
  }));
  const bounds = frame(parts),
    full = frame(parts, true);
  let isolated = -1,
    focus = bounds;
  function render(cam: Camera, pick = false) {
    if (cam.solo && cam.selected !== isolated) {
      isolated = cam.selected;
      focus = frame(parts.filter((p) => p.id === isolated));
    }
    const box = cam.solo ? focus : cam.extent ? full : bounds;
    const aspect = canvas.width / canvas.height;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3fv(uniform('center'), box.center);
    gl.uniform1f(uniform('aspect'), aspect);
    gl.uniform3f(uniform('view'), cam.yaw, cam.pitch, box.scale * cam.zoom * Math.min(1, aspect));
    gl.uniform1i(uniform('picking'), pick ? 1 : 0);
    shapes.forEach(({ part, vertices, indices }, index) => {
      if (cam.solo && cam.selected !== part.id) return;
      const id = index + 1;
      const tint = part.id === cam.selected ? [0.17, 0.72, 0.96] : part.color;
      gl.uniform3fv(color, pick ? [(id & 255) / 255, (id >> 8) / 255, 0] : tint);
      gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
      gl.drawElements(gl.TRIANGLES, part.indices.length, gl.UNSIGNED_INT, 0);
    });
  }
  function hit(cam: Camera, x: number, y: number) {
    render(cam, true);
    const data = new Uint8Array(4);
    gl.readPixels(
      Math.floor(x * canvas.width),
      canvas.height - 1 - Math.floor(y * canvas.height),
      1,
      1,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      data,
    );
    render(cam);
    return parts[data[0]! + 256 * data[1]! - 1]?.id;
  }
  function dispose() {
    for (const shape of shapes) {
      gl.deleteBuffer(shape.vertices);
      gl.deleteBuffer(shape.indices);
    }
    gl.deleteProgram(program);
  }
  return { render, hit, dispose };
}
