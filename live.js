// 取景预览：一边看画面，一边就是胶片色调和美颜后的样子
const FS = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D s;uniform vec4 v;uniform vec2 px;uniform float beauty,con,sat,fade,vig,grain,bw,teal,gam,lift,tintK,seed,ev;uniform vec3 sh,hi,tint;
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
float h(vec2 p){p=fract(p*vec2(123.34,456.21)+seed);p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec2 q=v.xy+vec2(uv.x,1.-uv.y)*v.zw;vec3 c=texture(s,q).rgb;
 float cr=dot(c,vec3(.5,-.419,-.081)),cb=dot(c,vec3(-.169,-.331,.5)),sk=smoothstep(.02,.06,cr)*(1.-smoothstep(.17,.24,cr))*smoothstep(.0,.035,-cb)*smoothstep(.15,.3,lum(c));
 if(beauty>.01&&sk>.02){vec3 a=c;float n=1.;for(int i=0;i<16;i++){float t=float(i)*2.4,r=sqrt(float(i)+1.)*1.5;vec3 k=texture(s,q+vec2(cos(t),sin(t))*r*px).rgb;float w=exp(-dot(k-c,k-c)*90.);a+=k*w;n+=w;}a/=n;c=mix(c,a*1.02+.008,sk*beauty*.85);}
 if(ev<.999){vec3 e=pow(c,vec3(ev));c=mix(c,e,smoothstep(0.,.22,lum(c)));}c+=(1.-c)*c*lift*.55;c=mix(c,(vec3(lum(c))*.35+c*.65)*tint*1.06,tintK*.55*(1.-.5*sk));c=pow(clamp(c,0.,1.),vec3(gam));
 c=mix(c,c*c*(3.-2.*c),con*1.5*(1.-.4*sk));float L=lum(c);c+=(sh*(1.-smoothstep(0.,.55,L))+hi*smoothstep(.35,.95,L))*(1.-.5*sk);
 float gr=max(0.,c.g-max(c.r,c.b)),bu=max(0.,c.b-max(c.r,c.g));c+=(vec3(-.2,-.32,.12)*gr+vec3(-.18,.14,0.)*bu)*teal*1.5;
 c=mix(vec3(lum(c)),c,1.+(sat-1.)*(1.-.4*sk));c=mix(c,vec3(dot(c,vec3(.4,.5,.1))),bw);c=c*(1.-fade)+fade;vec2 d=uv-.5;c*=1.-vig*smoothstep(.12,.62,dot(d,d)*1.9);
 c+=(h(floor(gl_FragCoord.xy/1.6))-.5)*grain*1.6;o=vec4(clamp(c,0.,1.),1.);}`;
const D = { con: .1, sat: 1, fade: 0, vig: .1, grain: 0, bw: 0, teal: 0, gam: 1, ev: 1, lift: 0, tintK: 0, sh: [0, 0, 0], hi: [0, 0, 0], tint: [1, 1, 1] };
export class Preview {
  constructor(cv) {
    const gl = this.gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('webgl2'); this.cv = cv;
    const sh = (t, x) => { const q = gl.createShader(t); gl.shaderSource(q, x); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(q)); return q; }, p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link'); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.u = {}; for (const n of ['v', 'px', 'beauty', 'con', 'sat', 'fade', 'vig', 'grain', 'bw', 'teal', 'gam', 'ev', 'lift', 'tintK', 'seed', 'sh', 'hi', 'tint']) this.u[n] = gl.getUniformLocation(p, n); this.now = null;
  }
  draw(vid, look, view, beauty) { // look 换的时候慢慢过渡，不会闪
    const { gl, u } = this; if (gl.isContextLost()) return false; const T = { ...D, ...look }, N = this.now ||= { ...T }; for (const k in D) N[k] = Array.isArray(D[k]) ? N[k].map((a, i) => a + (T[k][i] - a) * .18) : N[k] + (T[k] - N[k]) * .18;
    gl.viewport(0, 0, this.cv.width, this.cv.height); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, vid.bmp || vid);
    gl.uniform4f(u.v, view.x, view.y, view.w, view.h); const r = 1.35 * view.h / this.cv.height * 1.6; gl.uniform2f(u.px, r * this.cv.height / this.cv.width * view.w / view.h, r); gl.uniform1f(u.beauty, beauty); gl.uniform1f(u.seed, Math.random());
    for (const k of ['con', 'sat', 'fade', 'vig', 'grain', 'bw', 'teal', 'gam', 'ev', 'lift', 'tintK']) gl.uniform1f(u[k], N[k]); for (const k of ['sh', 'hi', 'tint']) gl.uniform3fv(u[k], N[k]); gl.drawArrays(gl.TRIANGLES, 0, 3); return true;
  }
}
