// 暗房：裁切 → 扶正 → 脸型/长腿 → 磨皮补光 → 背景虚化 → 调色。全部在手机上用 WebGL2 完成。
import { clutter } from './critic.js';
import { findSpot } from './spot.js';
import { readBody, pickShot, idealFrame, fitFrame, relax, join, together } from './coach.js';
import { grouping, groupBody, groupAspect } from './crew.js';

export const STYLES = {
  none: { name: '原色', sat: 1, con: .04, sh: [0, 0, 0], hi: [0, 0, 0], fade: 0, bloom: .04, grain: 0, vig: .04, glow: 0, bw: 0, lift: 0, teal: 0 },
  lux: { name: '高级感', sat: 1.03, con: .17, sh: [-.008, .002, .016], hi: [.018, .007, -.012], fade: .008, bloom: .16, grain: .008, vig: .17, glow: .07, bw: 0, lift: .03, teal: .22 },
  sunset: { name: '落日电影', sat: 1.08, con: .2, sh: [-.014, .006, .03], hi: [.055, .018, -.045], fade: .012, bloom: .26, grain: .014, vig: .24, glow: .24, bw: 0, lift: .02, teal: .5 },
  airy: { name: '日系清透', sat: .95, con: .03, sh: [.004, .014, .026], hi: [.006, .008, .004], fade: .035, bloom: .3, grain: .006, vig: 0, glow: .1, bw: 0, lift: .12, teal: .12 },
  hk: { name: '港风胶片', sat: 1.12, con: .22, sh: [-.012, .016, .01], hi: [.045, .018, -.026], fade: .02, bloom: .3, grain: .032, vig: .26, glow: .12, bw: 0, lift: 0, teal: .3 },
  cream: { name: '法式奶油', sat: .86, con: .09, sh: [.016, .008, .002], hi: [.03, .016, -.012], fade: .03, bloom: .24, grain: .012, vig: .1, glow: .1, bw: 0, lift: .07, teal: 0 },
  mono: { name: '黑白大片', sat: 0, con: .3, sh: [0, 0, 0], hi: [0, 0, 0], fade: .01, bloom: .18, grain: .034, vig: .28, glow: .03, bw: 1, lift: .01, teal: 0 }
};

const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
const EYES = [[33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7], [263, 466, 388, 387, 386, 385, 384, 398, 362, 382, 381, 380, 374, 373, 390, 249]];
const BROWS = [[70, 63, 105, 66, 107, 55, 65, 52, 53, 46], [300, 293, 334, 296, 336, 285, 295, 282, 283, 276]];
const LIPS = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146];
const MOUTH = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95];
const JAW = [[132, 361], [58, 288], [172, 397], [136, 365], [150, 379]];

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const ctx2 = (c, read) => c.getContext('2d', { willReadFrequently: !!read });
export const clone = (src, w, h) => { const c = mk(w, h); const x = ctx2(c); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height); return c; };
const size = s => [s.videoWidth || s.naturalWidth || s.width, s.videoHeight || s.naturalHeight || s.height];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ---------- WebGL 小工具 ---------- */
let gl, glc, progs = {}, quad;
const VS = `#version 300 es
in vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
const HEAD = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
`;
function initGL() {
  if (gl && !gl.isContextLost()) return;
  glc = mk(4, 4); progs = {};
  gl = glc.getContext('webgl2', { preserveDrawingBuffer: true, premultipliedAlpha: false, antialias: false });
  if (!gl) throw new Error('这台手机的浏览器不支持 WebGL2');
  quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
}
function prog(name) {
  if (progs[name]) return progs[name];
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(name + ': ' + gl.getShaderInfoLog(x)); return x; };
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, HEAD + FS[name]));
  gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = { loc: gl.getUniformLocation(p, a.name), type: a.type, n: a.size }; }
  return progs[name] = { p, u };
}
function tex(src, mip) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
  return param(t, mip);
}
function param(t, mip) {
  if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
function target(w, h) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); param(t);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  return { t, f, w, h };
}
const isTex = v => v instanceof WebGLTexture;
function draw(name, uni, out) { // out: target 或 {w,h} 画到画布
  const { p, u } = prog(name); gl.useProgram(p);
  gl.bindFramebuffer(gl.FRAMEBUFFER, out.f || null);
  if (!out.f) { glc.width = out.w; glc.height = out.h; }
  gl.viewport(0, 0, out.w, out.h); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  let unit = 0;
  for (const k in uni) {
    const q = u[k], v = uni[k]; if (!q) continue;
    if (isTex(v)) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(q.loc, unit++); }
    else if (q.type === gl.INT) gl.uniform1i(q.loc, v);
    else if (q.type === gl.FLOAT) q.n > 1 ? gl.uniform1fv(q.loc, v) : gl.uniform1f(q.loc, v);
    else if (q.type === gl.FLOAT_VEC2) gl.uniform2fv(q.loc, v);
    else if (q.type === gl.FLOAT_VEC3) gl.uniform3fv(q.loc, v);
    else if (q.type === gl.FLOAT_VEC4) gl.uniform4fv(q.loc, v);
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
const idle = () => { if (glc.width > 64) glc.width = glc.height = 4; }; // 画完把显卡画布缩到最小
export const GL = { idle, init: initGL, tex, target, draw, free: (...a) => freeT(...a), get canvas() { return glc; }, add: o => Object.assign(FS, o), mk, ctx2 };
const freeT = (...a) => a.forEach(x => { if (!x) return; try { if (x.f) gl.deleteFramebuffer(x.f); gl.deleteTexture('t' in x ? x.t : x); } catch { } }); // 显卡刚被系统收走时会报错，不用管

const FS = {
  // 取景 + 瘦脸大眼 + 长腿。坐标以左上角为原点、单位为源图像素
  geo: `uniform sampler2D s;uniform vec2 S;uniform vec4 crop;uniform vec3 leg;
uniform int nP;uniform vec4 P[64];uniform vec2 M[64];uniform int nE;uniform vec4 E[24];
void main(){vec2 q=vec2(uv.x,1.-uv.y)*crop.zw+crop.xy;
 if(leg.z>1.001){float a=leg.x,b=leg.x+(leg.y-leg.x)*leg.z;q.y=q.y<a?q.y:q.y<b?a+(q.y-a)/leg.z:leg.y+(q.y-b);}
 for(int i=0;i<nE;i++){vec2 d=q-E[i].xy;float r=length(d)/E[i].z;if(r<1.){float f=1.-r*r;q=E[i].xy+d*(1.-E[i].w*f*f);}}
 vec2 sum=vec2(0.);
 for(int i=0;i<nP;i++){vec2 d=q-P[i].xy;float r=dot(d,d)/(P[i].z*P[i].z);if(r<1.){float f=1.-r;sum+=M[i]*f*f;}}
 q-=sum;vec2 t=q/S;o=vec4(texture(s,vec2(t.x,1.-t.y)).rgb,1.);}`,
  blur: `uniform sampler2D s;uniform vec2 d;void main(){vec4 a=vec4(0.);float w=0.;for(int i=-8;i<=8;i++){float k=exp(-float(i*i)/18.);a+=texture(s,uv+d*float(i)/8.)*k;w+=k;}o=a/w;}`,
  copy: `uniform sampler2D s;void main(){o=texture(s,uv);}`,
  // 保边磨皮：只在有皮肤的地方算
  skin: `uniform sampler2D s,m;uniform vec2 px;uniform float R;
void main(){vec3 c=texture(s,uv).rgb;if(texture(m,uv).r<.02){o=vec4(c,1.);return;}
 vec3 a=c;float w=1.;for(int i=1;i<56;i++){float f=float(i),r=sqrt(f/56.)*R,t=f*2.399963;vec3 x=texture(s,uv+vec2(cos(t),sin(t))*r*px).rgb;
 vec3 e=x-c;float k=exp(-dot(e,e)*42.);a+=x*k;w+=k;}o=vec4(a/w,1.);}`,
  // 镜头虚化：背景只取背景的颜色，人不会糊出光边；高光更亮，形成光斑
  bokeh: `uniform sampler2D s,a,dep;uniform vec2 px;uniform float R;
void main(){float z=texture(dep,uv).r;float rr=R*z;vec3 c=vec3(0.);float w=0.;
 for(int i=0;i<72;i++){float f=float(i)+.5,r=sqrt(f/72.)*rr,t=f*2.399963;vec2 q=uv+vec2(cos(t),sin(t))*r*px;
 vec3 x=texture(s,q).rgb;float bg=1.-texture(a,q).r;float k=max(bg*bg,.0008)*(.35+2.6*pow(lum(x),5.))*(.25+texture(dep,q).r);c+=x*k;w+=k;}
 o=vec4(c/w,1.);}`,
  // 去毛点：一层一层往外找颜色相近的点取平均，边缘和发丝不动。亮度和颜色分开算，彩色噪点压得更狠
  clean: `uniform sampler2D s;uniform vec2 px;uniform float st,ty,tc,dk;
void main(){vec3 c=texture(s,uv).rgb;float y0=lum(c);vec3 h0=c-y0;float k=mix(dk,.85,smoothstep(.05,.5,y0)),iy=1./(ty*ty*k*k),ic=1./(tc*tc*k*k),sy=0.,wy=0.,wc=0.;vec3 sc=vec3(0.);
 for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec3 q=texture(s,uv+vec2(i,j)*st*px).rgb;float y=lum(q),d=y-y0;vec3 h=q-y,e=h-h0;float g=(i==0?6.:abs(i)==1?4.:1.)*(j==0?6.:abs(j)==1?4.:1.);
  float a=g*exp(-d*d*iy),b=g*exp(-dot(e,e)*ic-d*d*iy*.12);sy+=y*a;wy+=a;sc+=h*b;wc+=b;}
 o=vec4(clamp(sy/wy+sc/wc,0.,1.),1.);}`,
  back: `uniform sampler2D s,s0;uniform float k;void main(){vec3 a=texture(s,uv).rgb,b=texture(s0,uv).rgb;float y=lum(a);o=vec4(a+(lum(b)-y)*k*smoothstep(.05,.35,y),1.);}`, // 留一点原来的质感，别磨成油画
  bright: `uniform sampler2D s;void main(){vec3 c=texture(s,uv).rgb;float l=lum(c);o=vec4(c*smoothstep(.45,1.,l),1.);}`,
  grade: `uniform sampler2D s,sk,bo,al,mA,mB,mC,bl,fine,chr;uniform vec2 px,S;
uniform float beauty,blurK,amt,sat,con,fade,bloom,grain,vig,glow,bw,lift,teal,gam,person,skinL,satf,wbK,nr,gp,shine,bag,lipK;
uniform vec3 wb,sh,hi,tone;uniform vec2 pts,glowAt,ctr;uniform vec3 ref;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 raise(vec3 c,float g){c=max(c,0.);float l=lum(c);vec3 r=c*(pow(max(l,.002),g)/max(l,.002));float m=max(r.r,max(r.g,r.b));if(m>1.)r=mix(r/m,vec3(1.),.35*min(1.,m-1.));return mix(r,pow(c,vec3(g)),.3);}
vec3 soft(vec3 b,vec3 f){b=clamp(b,0.,1.);return mix(2.*b*f+b*b*(1.-2.*f),sqrt(b)*(2.*f-1.)+2.*b*(1.-f),step(.5,f));}
void main(){
 vec3 c0=texture(s,uv).rgb,c=c0;vec4 A=texture(mA,uv),B=texture(mB,uv),C=texture(mC,uv);float al_=texture(al,uv).r*person;
 // 降噪：去掉彩色噪点，细小的亮度噪点压下去，边缘不动
 vec3 f1=texture(fine,uv).rgb,cl=texture(chr,uv).rgb;{float l0=lum(c0),lf=lum(f1),d=l0-lf,t=.012+.05*nr;l0=lf+d*mix(1.,smoothstep(0.,t,abs(d)),min(1.,nr*1.3));vec3 ch=c0-lum(c0),c2=cl-lum(cl);float e=1.-smoothstep(.05,.14,length(ch-c2));c0=clamp(l0+mix(ch,c2,nr*e),0.,1.);c=c0;}
 // 磨皮：压掉斑点和暗沉，保留毛孔质感
 vec3 base=texture(sk,uv).rgb;float skin=A.r;
 vec3 df=c-base,tx=c0-f1;vec3 sm=base+df*mix(vec3(.55),vec3(.3),step(df,vec3(0.)))+tx*.55;
 c=clamp(mix(c,sm,skin*beauty),0.,1.);
 // 提亮：把肤色往干净、通透的方向推
 float L=lum(c);vec3 br=c+(1.-c)*c*(.04+.1*clamp(.5-skinL,0.,.3));
 c=mix(c,br,skin*beauty*.8*(1.-.75*smoothstep(.66,.92,L)));
 // 黑眼圈、腮红、立体光影
 c=mix(c,max(c,mix(c,base*1.1+.02,.75)),C.b*beauty*.8);
 c=mix(c,soft(c,vec3(.8,.5,.5)),B.r*beauty*.1*smoothstep(.15,.5,skinL));
 c+=c*(1.-c)*B.g*beauty*.13;c-=c*(1.-c)*B.b*beauty*.025;c=clamp(c,0.,1.);
 // 眼睛有神、唇色、牙齿
 vec3 eye=f1+(c0-f1)*1.5;eye=eye+(eye-.5)*.05+.012;c=mix(c,eye,A.b*beauty*.7);if(shine>.01){vec3 e=c+(c-f1)*.5;e+=(1.-e)*e*.42;c=mix(c,clamp(e,0.,1.),A.b*shine);}
 if(bag>.01){vec3 u=mix(vec3(lum(c)),c,.96);u+=(1.-u)*u*.24*vec3(1.05,1.,.92);c=mix(c,mix(u,max(u,base),.35),C.b*bag*.85);}
 vec3 lip=mix(vec3(lum(c)),c,.84)*1.03;c=mix(c,lip,A.g);if(lipK>.01){vec3 q=soft(c,vec3(.72,.3,.36));c=mix(c,mix(q,c*vec3(1.16,.84,.88),.4),A.g*lipK*.72);}
 vec3 th=mix(vec3(lum(c)),c,.5)*1.08+.015;c=mix(c,th,C.r*beauty*.45*smoothstep(.3,.55,lum(c)));
 // 主体锐化
 {vec3 e=c0-f1;float q=abs(lum(e));c+=lum(e)*.34*smoothstep(.006,.03,q)*(1.-skin*.8)*(1.-nr);}
 // 背景虚化
 vec3 b=texture(bo,uv).rgb;c=mix(c,b,(1.-al_)*blurK);
 // 曝光与白平衡
 c*=mix(vec3(1.),wb,wbK);c=clamp((c-pts.x)/(pts.y-pts.x),0.,1.);c=mix(vec3(lum(c)),c,satf);c=mix(c,raise(c,gam),gam<1.?smoothstep(.015,.24,lum(c)):1.);c=mix(c,raise(c,gp),smoothstep(.3,.96,al_)*(gp<1.?smoothstep(.01,.2,lum(c)):1.));c=mix(c,mix(vec3(lum(c)),c,.9),skin);
 c+=tone*skin*beauty*.2*smoothstep(0.,.3,lum(c))*(1.-smoothstep(.85,1.,lum(c)));
 vec3 plain=c;
 // 主体比背景亮一点，视线自然落到人身上
 c*=mix(1.-.02*person,1.01,al_);
 c=clamp(c,0.,1.);c+=(1.-c)*c*lift;
 // 光晕与氛围光
 vec3 g=texture(bl,uv).rgb;c=1.-(1.-c)*(1.-g*bloom*vec3(1.,.93,.86));
 float gd=length((uv-glowAt)*vec2(S.x/S.y,1.));c=1.-(1.-c)*(1.-vec3(1.,.66,.4)*glow*exp(-gd*gd*2.6)*(1.-.45*al_));
 // 曲线
 c=clamp(c,0.,1.);vec3 sc=c*c*(3.-2.*c);c=mix(c,sc,con*1.6);
 L=lum(c);vec3 tone=sh*(1.-smoothstep(0.,.55,L))+hi*smoothstep(.35,.95,L);float sp=max(skin,al_*.45);c+=tone*(1.-.45*sp);
 // 背景绿色偏墨绿、蓝天偏青，肤色不动
 float gr=max(0.,c.g-max(c.r,c.b)),bu=max(0.,c.b-max(c.r,c.g));
 c+=(vec3(-.2,-.3,.14)*gr+vec3(-.16,.16,0.)*bu)*teal*1.4*(1.-sp);
 float l2=lum(c),sa=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));c=mix(vec3(l2),c,1.+(sat-1.)*(1.-.5*skin)+(sat>0.?.1*(1.-smoothstep(.1,.5,sa)):0.));
 c=mix(c,vec3(dot(c,vec3(.36,.52,.12))),bw);
 c=c*(1.-fade)+fade;
 vec2 v=(uv-mix(vec2(.5),ctr,.5))*vec2(1.,.92);c*=1.-vig*smoothstep(.12,.62,dot(v,v)*1.9);
 c=mix(plain,c,amt);
 float n=h(floor(uv*S/1.6)+.5)+h(floor(uv*S/1.6)+7.7)-1.;c+=n*grain*amt*(1.-.6*abs(2.*lum(c)-1.));
 o=vec4(clamp(c,0.,1.),1.);}`
};

/* ---------- 图像分析 ---------- */
// 找海平线、地平线、墙角这类长直线的倾角（度），拿不准就返回 0
export function findTilt(src) {
  const [W, H] = size(src), k = 360 / Math.max(W, H), c = clone(src, W * k, H * k), w = c.width, h = c.height;
  const d = ctx2(c, 1).getImageData(0, 0, w, h).data, g = new Float32Array(w * h), pts = [[], []];
  for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    const i = y * w + x, gx = g[i + 1 - w] + 2 * g[i + 1] + g[i + 1 + w] - g[i - 1 - w] - 2 * g[i - 1] - g[i - 1 + w], gy = g[i + w - 1] + 2 * g[i + w] + g[i + w + 1] - g[i - w - 1] - 2 * g[i - w] - g[i - w + 1];
    const m = Math.hypot(gx, gy); if (m < 55) continue;
    if (Math.abs(gx) < Math.abs(gy) * .3) pts[0].push(x - w / 2, y, Math.sign(gy)); else if (Math.abs(gy) < Math.abs(gx) * .3) pts[1].push(y - h / 2, x, Math.sign(gx));
  }
  let best = 0, ang = 0; // 一条线要贯穿画面才算数
  pts.forEach((p, v) => {
    const span = v ? h : w, lim = v ? w : h, off = Math.ceil(span * .12) + 2, n = lim + off * 2;
    for (let a = -7; a <= 7.01; a += .25) {
      const t = Math.tan(a * Math.PI / 180), acc = new Int16Array(n * 2);
      for (let i = 0; i < p.length; i += 3) acc[(Math.round(p[i + 1] - p[i] * t) + off) * 2 + (p[i + 2] > 0 ? 1 : 0)]++;
      let m = 0; for (const q of acc) if (q > m) m = q; const sc = m / span * (v ? .8 : 1);
      if (sc > best + .004) { best = sc; ang = v ? -a : a; }
    }
  });
  return best > .42 && Math.abs(ang) >= .5 && Math.abs(ang) < 6.9 ? ang : 0;
}
/** 照片转正以后，人头的位置也跟着转 */
const spin = (heads, deg, W, H) => { const a = Math.abs(deg) * Math.PI / 180, k = Math.max(Math.cos(a) + Math.sin(a) * H / W, Math.cos(a) + Math.sin(a) * W / H), t = -deg * Math.PI / 180, c = Math.cos(t) * k, s = Math.sin(t) * k, m = ([x, y]) => { const u = (x - .5) * W, v = (y - .5) * H; return [(u * c - v * s) / W + .5, (u * s + v * c) / H + .5]; }; return heads.map(h => { const q = m([h.x + h.w / 2, h.y + h.h / 2]), w = h.w * k, hh = h.h * k; return { ...h, x: q[0] - w / 2, y: q[1] - hh / 2, w, h: hh, e: m(h.e), m: m(h.m) }; }); };
export function rotateFill(src, deg) { // 转正后放大到没有黑边
  const [W, H] = size(src), a = Math.abs(deg) * Math.PI / 180, k = Math.max(Math.cos(a) + Math.sin(a) * H / W, Math.cos(a) + Math.sin(a) * W / H);
  const c = mk(W, H), x = ctx2(c); x.imageSmoothingQuality = 'high'; x.translate(W / 2, H / 2); x.rotate(-deg * Math.PI / 180); x.scale(k, k); x.drawImage(src, -W / 2, -H / 2); return c;
}
export function sharpness(src, r) { // 拉普拉斯方差，越大越清楚
  const c = mk(160, 160 * r.h / r.w), x = ctx2(c, 1); x.drawImage(src, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
  const { data: d, width: w, height: h } = x.getImageData(0, 0, c.width, c.height), g = i => d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
  let s = 0, q = 0, n = 0; for (let y = 1; y < h - 1; y++) for (let X = 1; X < w - 1; X++) { const i = y * w + X, v = 4 * g(i) - g(i - 1) - g(i + 1) - g(i - w) - g(i + w); s += v; q += v * v; n++; }
  return q / n - (s / n) ** 2;
}
/** 毛点有多重：找画面里最平的那些小块，看里面还有多少起伏。返回 0~1 的标准差 */
export function noiseOf(src) {
  const [W, H] = size(src), one = k => { // k=2 时看缩小一半的图，能量出一团一团的噪点
    const P = 64, nx = 5, ny = 6, c = mk(P * nx, P * ny), x = ctx2(c, 1); x.imageSmoothingEnabled = k > 1; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) x.drawImage(src, Math.max(0, (W - P * k) * (i + .5) / nx | 0), Math.max(0, (H - P * k) * (j + .5) / ny | 0), P * k, P * k, i * P, j * P, P, P);
    const d = x.getImageData(0, 0, c.width, c.height).data, w = c.width, g = new Float32Array(w * c.height), v = []; for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
    for (let by = 0; by < c.height; by += 16) for (let bx = 0; bx < w; bx += 16) { let s = 0, q = 0, m = 0, n = 0; for (let y = by + 1; y < by + 15; y++) for (let X = bx + 1; X < bx + 15; X++) { const i = y * w + X, l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]; s += l; q += l * l; m += g[i]; n++; } m /= n; if (m > 14 && m < 240) v.push(Math.sqrt(Math.max(0, q / n - (s / n) ** 2)) / 4.47); }
    v.sort((a, b) => a - b); return v.length > 30 ? v[v.length * .22 | 0] / 255 : 0; };
  return Math.max(one(1), one(2) * 1.15);
}
// 真实的光从哪边来：比较两边脸颊。大片感靠顺着原来的光加强，不是凭空打一道光
function sideOf(t0, f) {
  const w = t0.width, c = clone(t0, 160, 160 * t0.height / w), x = ctx2(c, 1), k = 160 / w, at = (i, j) => { const X = (f.pt[i][0] + f.pt[j][0]) / 2 * k, Y = (f.pt[i][1] + f.pt[j][1]) / 2 * k, d = x.getImageData(clamp(X - 1, 0, 157) | 0, clamp(Y - 1, 0, c.height - 3) | 0, 3, 3).data; let s = 0; for (let q = 0; q < 36; q += 4) s += d[q] * .3 + d[q + 1] * .59 + d[q + 2] * .11; return [X, s / 9 / 255]; };
  const a = at(50, 205), b = at(280, 425), [l, r] = a[0] < b[0] ? [a[1], b[1]] : [b[1], a[1]]; return clamp((r - l) / .12, -1, 1);
}
/** 脸该多亮：本来就够亮的不动，暗的补一多半，夜里还是夜里的样子 */
// 白天的场景按干净通透来（对着好看的成片量过），夜里保持夜里的样子
export const faceGoal = (l, bg = .45) => { const p = mix(.6, .695, ss(.18, .36, bg)); return l > p ? l - Math.max(0, l - .74) * .5 : Math.min(l + .21, l + (p - l) * .7); };
const p0 = s => s.cool; // 背景里有多少冷色（天、海）：有就说明是晚霞，不是黄灯，别去掉暖色
function stats(src, alpha) { // 背景决定冷暖和风格，衣服颜色不参与
  const c = clone(src, 96, 128), d = ctx2(c, 1).getImageData(0, 0, 96, 128).data, ad = alpha && ctx2(clone(alpha, 96, 128), 1).getImageData(0, 0, 96, 128).data, hist = new Uint32Array(256), bg = [0, 0, 0], nt = [0, 0, 0];
  let green = 0, cool = 0, bx = 0, by = 0, bw = 0, lum = 0, N = 0, nn = 0, white = 0, blown = 0;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2], l = r * .3 + g * .59 + b * .11, w = ad ? 1 - ad[i] / 255 : 1, mx = Math.max(r, g, b), sat = (mx - Math.min(r, g, b)) / (mx + 1); hist[l | 0]++; lum += l;
    bg[0] += r * w; bg[1] += g * w; bg[2] += b * w; N += w;
    if (sat < .24 && l > 70) white++; if (l > 249) blown += w;
    if (sat < .2 && l > 60 && l < 245) { nt[0] += r * w; nt[1] += g * w; nt[2] += b * w; nn += w; }
    if ((g > r * 1.08 && g > b * 1.1) || (b > r * 1.15 && l > 90)) green += w; if (b > r * 1.04 && l > 35) cool += w;
    if (l > 200 && w > .5) { const k = i / 4, q = l - 200; bx += (k % 96) / 96 * q; by += ((k / 96) | 0) / 128 * q; bw += q; }
  }
  const n = 96 * 128, pct = q => { let a = 0; for (let i = 0; i < 256; i++) { a += hist[i]; if (a >= n * q) return i / 255; } return 1; };
  const t = (nt[0] + nt[1] + nt[2]) / 3, trust = clamp(nn / n / .12, 0, 1);
  return { white: white / n, blown: blown / Math.max(1, N), mean: lum / n / 255, bgMean: (bg[0] * .3 + bg[1] * .59 + bg[2] * .11) / Math.max(1, N) / 255, warm: (bg[0] + 1) / (bg[2] + 1), nature: green / Math.max(1, N), cool: cool / Math.max(1, N), lo: pct(.004), hi: pct(.996), med: pct(.5), wb: nt.map(v => 1 + (clamp(t / (v || 1), .92, 1.08) - 1) * trust * .7), bright: bw > n ? [bx / bw, by / bw] : null };
}
function autoStyle(s) {
  if (s.bgMean < .24) return 'hk';
  if (s.warm > 1.38) return 'sunset';
  if (s.nature > .25 && s.bgMean > .5) return 'airy';
  if (s.warm > 1.1 && s.warm < 1.38 && s.bgMean > .45) return 'cream';
  return 'lux';
}
function box(a, w, h, r) { // 均值滤波
  const t = new Float32Array(w * h), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { let s = 0, n = 0; for (let x = -r; x < w; x++) { if (x + r < w) { s += a[y * w + x + r]; n++; } if (x - r - 1 >= 0) { s -= a[y * w + x - r - 1]; n--; } if (x >= 0) t[y * w + x] = s / n; } }
  for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let y = -r; y < h; y++) { if (y + r < h) { s += t[(y + r) * w + x]; n++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * w + x]; n--; } if (y >= 0) o[y * w + x] = s / n; } }
  return o;
}
function guided(I, p, w, h, r, eps) { // 导向滤波：让抠图边缘贴着头发、衣服走
  const n = w * h, mI = box(I, w, h, r), mp = box(p, w, h, r), a = new Float32Array(n), b = new Float32Array(n), Ip = new Float32Array(n), II = new Float32Array(n);
  for (let i = 0; i < n; i++) { Ip[i] = I[i] * p[i]; II[i] = I[i] * I[i]; }
  const mIp = box(Ip, w, h, r), mII = box(II, w, h, r);
  for (let i = 0; i < n; i++) { a[i] = (mIp[i] - mI[i] * mp[i]) / (mII[i] - mI[i] * mI[i] + eps); b[i] = mp[i] - a[i] * mI[i]; }
  const ma = box(a, w, h, r), mb = box(b, w, h, r), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = ma[i] * I[i] + mb[i]; return o;
}

// 画面里的人，从大到小；太小的路人不算
function people(lms, W, H, faces = []) {
  const a = lms.map(l => readBody(l, W, H)).filter(b => b.d > H * .006), out = [];
  for (const { lm } of faces) { // 只认出脸、没认出身体的人，也补进来
    const x = (lm[33].x + lm[263].x) / 2 * W, y = (lm[33].y + lm[263].y) / 2 * H, d = (lm[13].y * H - y), fw = Math.abs(lm[454].x - lm[234].x) * W;
    if (d > H * .006 && !a.some(b => Math.hypot(b.eye.x - x, b.eye.y - y) < Math.max(b.d, d) * 1.6)) a.push({ eye: { x, y }, d, top: y - d * 2.2, headTop: y - d * 2.2, hipY: y + d * 9, torso: d * 6, hasFeet: false, footY: H, minX: x - fw * 1.1, maxX: x + fw * 1.1, faceOnly: true });
  }
  if (faces.length) for (let i = a.length - 1; i >= 0; i--) if (!a[i].faceOnly && a[i].headTop > -a[i].d && !faces.some(({ lm }) => { const x = (lm[33].x + lm[263].x) / 2 * W, y = (lm[33].y + lm[263].y) / 2 * H, d = Math.max(1, (lm[13].y - (lm[33].y + lm[263].y) / 2) * H); return Math.hypot(x - a[i].eye.x, y - a[i].eye.y) < d * 2.2 && a[i].d / d < 2.4 && a[i].d / d > .42; }) && a[i].d > H * .03) a.splice(i, 1);
  a.sort((x, y) => (x.faceOnly ? 1 : 0) - (y.faceOnly ? 1 : 0) || y.d - x.d); const big = Math.max(0, ...a.map(b => b.d));
  for (const b of a) if (b.d > big * .45 && !out.some(o => Math.hypot(o.eye.x - b.eye.x, o.eye.y - b.eye.y) < o.d * 2)) out.push(b); return out;
}
/* ---------- 主流程 ---------- */
export class Lab {
  constructor(ai) { this.ai = ai; } // ai = {pose(canvas) → landmarks[][], face(canvas) → {lm,blend}|null, seg(canvas) → {data,w,h}}

  // 在头部附近放大再找脸，远处的脸也能认出来
  face(src, head) {
    const [W, H] = size(src); let r;
    if (head) { const s = Math.min(head.s, W, H); r = { x: clamp(head.x - s / 2, 0, W - s), y: clamp(head.y - s / 2, 0, H - s), w: s, h: s }; }
    else r = { x: 0, y: 0, w: W, h: H };
    const k = Math.min(1.5, 512 / Math.max(r.w, r.h)), c = mk(r.w * k, r.h * k); ctx2(c).drawImage(src, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
    // 框里有几张脸时，取离中心最近的那张
    const all = this.ai.faces(c), off = q => Math.hypot(q.lm[4].x - .5, q.lm[4].y - .5) - (head ? 0 : Math.abs(q.lm[454].x - q.lm[234].x) * 3), f = all.sort((a, b) => off(a) - off(b))[0]; if (!f) return null;
    const pt = f.lm.map(p => [r.x + p.x * r.w, r.y + p.y * r.h]), fw = Math.hypot(pt[454][0] - pt[234][0], pt[454][1] - pt[234][1]), fh = Math.hypot(pt[152][0] - pt[10][0], pt[152][1] - pt[10][1]);
    const dl = Math.abs(pt[4][0] - pt[234][0]), dr = Math.abs(pt[4][0] - pt[454][0]);
    return { pt, fw, fh, size: Math.max(fw, fh * .75), front: ss(.18, .55, Math.min(dl, dr) / Math.max(dl, dr, 1)), blend: f.blend };
  }

  // 给一张画面打分：清楚 > 睁眼 > 看镜头、微笑 > 人完整
  score(c) {
    const p = this.ai.pose(c)[0], [W, H] = size(c); if (!p) return { sc: -5, eyes: 0, lm: null };
    const b = readBody(p, W, H), f = this.face(c, { x: b.eye.x, y: b.eye.y + b.d * .4, s: b.d * 9 }); let eyes = 1, sc;
    const r = f ? { x: clamp(f.pt[10][0] - f.fw * .6, 0, W - 20), y: clamp(f.pt[10][1], 0, H - 20), w: f.fw * 1.2, h: f.fh } : { x: clamp(b.cx - b.shoulderW * .6, 0, W - 20), y: clamp(b.headTop, 0, H - 20), w: b.shoulderW * 1.2, h: b.torso };
    sc = Math.log(1 + sharpness(c, { ...r, w: Math.max(8, Math.min(r.w, W - r.x)), h: Math.max(8, Math.min(r.h, H - r.y)) }));
    if (f) { eyes = 1 - Math.max(f.blend.eyeBlinkLeft || 0, f.blend.eyeBlinkRight || 0); sc += ss(.25, .6, eyes) * 2.4 + Math.max(f.blend.mouthSmileLeft || 0, f.blend.mouthSmileRight || 0) * .8 + f.front * .4; } else sc -= .6;
    if (b.headTop < 0) sc -= 1.5; if (b.minX < 0 || b.maxX > W) sc -= .4;
    return { sc, eyes, lm: p };
  }
  /** 合照：每张脸在哪、睁没睁眼、笑没笑。heads 是这张图里的人头（比例坐标） */
  each(c, heads) { const [W, H] = size(c); return heads.slice(0, 14).map(h => { const d = Math.max(Math.abs(h.m[1] - h.e[1]) * H, h.h * H * .36), x = h.e[0] * W, y = h.e[1] * H, f = this.face(c, { x, y: y + d * .4, s: d * 8 }); if (!f || Math.hypot(f.pt[168][0] - x, f.pt[168][1] - y) > d * 2.2) return null; { const q = (a, b) => Math.hypot(f.pt[a][0] - f.pt[b][0], f.pt[a][1] - f.pt[b][1]), e = Math.min((q(159, 145) + q(158, 153)) / 2 / Math.max(1, q(33, 133)), (q(386, 374) + q(385, 380)) / 2 / Math.max(1, q(362, 263))); f.ear = e; f.open = (1 - Math.max(f.blend.eyeBlinkLeft || 0, f.blend.eyeBlinkRight || 0)) * .6 + ss(.06, .24, e) * .4; }
      if (f.open < .7) { const g = ctx2(c, 1), lum = (px, py, r) => { const q = Math.max(2, r * 2 | 0), v = g.getImageData(clamp(px - r, 0, W - q) | 0, clamp(py - r, 0, H - q) | 0, q, q).data; let a = 0; for (let i = 0; i < v.length; i += 4) a += v[i] * .3 + v[i + 1] * .59 + v[i + 2] * .11; return a / (v.length / 4); }, m = (a, b) => [(f.pt[a][0] + f.pt[b][0]) / 2, (f.pt[a][1] + f.pt[b][1]) / 2], r = f.fw * .07, ey = (lum(...m(159, 145), r) + lum(...m(386, 374), r)) / 2, ck = (lum(...f.pt[50], r) + lum(...f.pt[280], r)) / 2; if (ey < ck * .5) { f.glass = true; f.open = 1; } } /* 戴着墨镜：看不见眼睛，不算闭眼 */ f.smile = Math.max(f.blend.mouthSmileLeft || 0, f.blend.mouthSmileRight || 0); return f; }); }
  /** 合照挑最好的一张：先看睁眼的人数，再看笑脸和清楚不清楚 */
  pickCrew(frames, heads) {
    const R = frames.map((c, i) => { const [W, H] = size(c), F = this.each(c, heads), ok = F.filter(Boolean); if (!ok.length) return { i, c, sc: -9, F, shut: 0 }; const shut = ok.filter(f => f.open < .5 && f.front > .3).length, sh = ok.slice(0, 4).map(f => Math.log(1 + sharpness(c, { x: clamp(f.pt[10][0] - f.fw * .5, 0, W - 20), y: clamp(f.pt[10][1], 0, H - 20), w: Math.max(8, Math.min(f.fw, W - f.pt[10][0])), h: Math.max(8, Math.min(f.fh, H - f.pt[10][1])) }))); return { i, c, F, shut, sc: -shut * 1.6 + ok.reduce((a, f) => a + f.smile * .5 + f.front * .2, 0) / ok.length * 2 + sh.reduce((a, b) => a + b, 0) / sh.length * .5 }; });
    return R.sort((a, b) => b.sc - a.sc)[0];
  }
  /** 谁闭眼了，就用前后不到一秒、他自己睁着眼的那张脸换上。返回 { fixed 换了几个, shut 还剩几个闭眼 } */
  openEyes(base, others, heads, F = null) {
    const [W, H] = size(base), K = [10, 168, 4, 152, 234, 454, 132, 361, 109, 338]; let fixed = 0, shut = 0; F ||= this.each(base, heads);
    F.forEach((f, n) => {
      if (!f || f.open >= .66 || f.front < .3) return; const was = f.open < .5; let best = null;
      for (const c of others) { const [w, h] = size(c); if (!w) continue; const g = this.each(c, [heads[n]])[0]; if (!g || g.open < Math.max(.62, f.open + .2) || g.front < f.front - .3) continue; const z = W / w, q = g.fw * z / f.fw, dist = Math.hypot(g.pt[168][0] * z - f.pt[168][0], g.pt[168][1] * H / h - f.pt[168][1]); if (q < .82 || q > 1.22 || dist > f.fw * .8) continue; const v = g.open + g.smile * .3 + (w >= W ? .3 : 0); if (!best || v > best.v) best = { v, c, g }; }
      if (!best) { if (was) shut++; return; }
      // 对齐：只用转、移、缩放，不改他的长相
      const A = K.map(j => best.g.pt[j]), B = K.map(j => f.pt[j]), mn = L => [L.reduce((a, p) => a + p[0], 0) / L.length, L.reduce((a, p) => a + p[1], 0) / L.length], ca = mn(A), cb = mn(B); let re = 0, im = 0, nn = 0; A.forEach((p, i) => { const x = p[0] - ca[0], y = p[1] - ca[1], u = B[i][0] - cb[0], v = B[i][1] - cb[1]; re += x * u + y * v; im += x * v - y * u; nn += x * x + y * y; }); const a = re / nn, b = im / nn;
      const cx = (f.pt[10][0] + f.pt[152][0]) / 2, cy = (f.pt[10][1] + f.pt[152][1]) / 2, R = Math.ceil(Math.max(f.fw, f.fh) * .62), X = Math.round(cx - R), Y = Math.round(cy - R), t = mk(R * 2, R * 2), x = ctx2(t, 1), bx = ctx2(base); x.imageSmoothingQuality = 'high';
      x.setTransform(a, b, -b, a, cb[0] - a * ca[0] + b * ca[1] - X, cb[1] - b * ca[0] - a * ca[1] - Y); x.drawImage(best.c, 0, 0); x.setTransform(1, 0, 0, 1, 0, 0);
      const o = mk(R * 2, R * 2), y = ctx2(o, 1); y.drawImage(base, -X, -Y); const q = Math.round(f.fw * .16), at = (c, j) => { const p = c.getImageData(clamp(f.pt[j][0] - X - q / 2, 0, R * 2 - q - 1) | 0, clamp(f.pt[j][1] - Y - q / 2, 0, R * 2 - q - 1) | 0, Math.max(1, q), Math.max(1, q)).data, m = [0, 0, 0]; for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 3; k++) m[k] += p[i + k]; return m; }, s0 = [50, 280, 151].map(j => at(y, j)), s1 = [50, 280, 151].map(j => at(x, j)), gain = [0, 1, 2].map(k => clamp(s0.reduce((v, m) => v + m[k], 1) / s1.reduce((v, m) => v + m[k], 1), .85, 1.18));
      const im1 = x.getImageData(0, 0, R * 2, R * 2); for (let i = 0; i < im1.data.length; i += 4) for (let k = 0; k < 3; k++) im1.data[i + k] = im1.data[i + k] * gain[k]; x.putImageData(im1, 0, 0);
      x.globalCompositeOperation = 'destination-in'; x.translate(cx - X, cy - Y); x.rotate(Math.atan2(f.pt[152][0] - f.pt[10][0], f.pt[152][1] - f.pt[10][1]) * -1); x.scale(f.fw * .5, f.fh * .52); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.7, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(-4, -4, 8, 8);
      bx.drawImage(t, X, Y); const again = this.each(base, [heads[n]])[0]; if (!again || again.open < f.open + .1) { bx.drawImage(o, X, Y); if (was) shut++; } else fixed++; t.width = o.width = 0; // 换上去还是不对，就还回原来的
    }); return { fixed, shut };
  }
  pickBest(frames) { let best = null; frames.forEach((c, i) => { const r = this.score(c); if (!best || r.sc > best.sc) best = { ...r, i, c }; }); return best; }

  // 一张照片能裁出哪几种景别：全身、半身、特写。太小会糊的不给
  frames(src, aspect = 3 / 4) {
    const [W, H] = size(src), k = Math.min(1, 960 / Math.max(W, H)), sm = clone(src, W * k, H * k), crew = people(this.ai.pose(sm), W, H, this.ai.faces(sm)), b = crew[0] && !crew[0].faceOnly ? crew[0] : null, out = []; this.hasPeople = crew.length > 0; if (!b || crew.length > 1) return out;
    for (const [s, st] of [['full', 'wide'], ['full', 'center'], ['full', 'third'], ['half', 'center'], ['half', 'third'], ['close', 'center']]) {
      if ((s === 'full' && !b.hasFeet) || (s === 'half' && !b.hasHips)) continue; const f = fitFrame(idealFrame(b, s, aspect, st), W, H); if (f.h < 620 || out.some(o => Math.abs(o.h - f.h) < H * .05 && Math.abs(o.x - f.x) < W * .06)) continue;
      const c = mk(150, 190), x = ctx2(c), q = Math.max(150 / f.w, 190 / f.h); x.drawImage(sm, f.x * k, f.y * k, f.w * k, f.h * k, (150 - f.w * q) / 2, (190 - f.h * q) / 2, f.w * q, f.h * q); out.push({ k: s + ':' + st, s, st, h: f.h, x: f.x, url: c.toDataURL('image/jpeg', .85) });
    } return out;
  }

  // 第一步：分析 + 裁切 + 塑形，得到 t0；第二步 render() 只负责磨皮和调色，可反复调
  async prepare(src, { shot = 'auto', aspect = 3 / 4, slim = .5, legs = .5, straighten = true, crop = true, keep = 0, rect = null, style = 'auto', eye = slim, nose = 0, chin = 0, manual = false, live = false, max = 2800, lim: cap = 3600, heads = null } = {}) {
    initGL();
    let [W, H] = size(src); const lim = Math.min(cap, gl.getParameter(gl.MAX_TEXTURE_SIZE)), k0 = Math.min(1, lim / Math.max(W, H));
    let img = k0 < 1 ? clone(src, W * k0, H * k0) : src;[W, H] = size(img); const swap = c => { if (img !== src) img.width = 0; img = c; };
    const tilt = straighten ? findTilt(img) : 0; if (tilt) swap(rotateFill(img, tilt));
    const k1 = Math.min(1, 960 / Math.max(W, H)), small = clone(img, W * k1, H * k1), crew = people(this.ai.pose(small), W, H, this.ai.faces(small));
    const body = crew[0] && !crew[0].faceOnly ? crew[0] : null; let frame = { x: 0, y: 0, w: W, h: H }, leg = [0, 1, 1], used = null, both = null;
    if (heads && tilt) heads = spin(heads, tilt, W, H); const G = heads ? grouping(heads, W, H) : [], many = G.length > 2 || (G.length === 2 && !(crew.length > 1 && !crew[1].faceOnly && body && together(body, crew[1]))); let g = null;
    const ok = !!body || many; if (body && live && shot === 'full' && !body.hasFeet && body.ankleY < H * .97 && body.ankleY - body.hipY > body.torso * .8) { body.hasFeet = true; body.footY = Math.min(H * .995, Math.max(body.footY, body.ankleY + body.d * 1.3)); } // 长裙盖住脚：刚刚就是照着全身拍的，别裁成半身
    if (many) { // 三个人以上：照合照的规矩裁，一个都不切
      used = shot === 'auto' ? body?.hasFeet ? 'full' : 'half' : shot; g = groupBody(G, W, H, body, crew); if (used === 'full' && !g.hasFeet) used = 'half'; if (used === 'half' && g.lowY + g.torso * .5 > H) used = 'close'; if (crop) { if (Math.abs(aspect - .75) < .01 || Math.abs(aspect - 4 / 3) < .01) aspect = groupAspect(g, used, aspect); frame = fitFrame(idealFrame(g, used, aspect, 'group'), W, H); }
    } else if (crew.length === 2 && crop && live && !crew[1].faceOnly && ok && together(body, crew[1]) && (shot !== 'full' || body.hasFeet)) { // 两个人：照着取景时的格子裁
      used = shot === 'auto' ? pickShot(body) : shot; both = join(body, crew[1]); frame = fitFrame(idealFrame(both, used, aspect, style), W, H);
    } else if (crew.length > 1 && crop) { // 合影：所有人都留在画面里
      used = 'group'; const all = f => crew.map(f), t = Math.min(...all(b => b.top - b.d * 1.6)), bt = Math.min(H, Math.max(...all(b => b.hasFeet ? b.footY + b.d : b.hipY + b.torso * .3))), l = Math.min(...all(b => b.minX - b.d * 1.5)), r = Math.max(...all(b => b.maxX + b.d * 1.5)), h = Math.max(bt - t, (r - l) / aspect), w = h * aspect;
      frame = fitFrame({ x: (l + r - w) / 2, y: bt - h, w, h, box: { l, r, t, b: bt } }, W, H);
    } else if (ok && crop) {
      used = shot === 'auto' ? pickShot(body) : shot; if (used === 'full' && !body.hasFeet) used = pickShot(body);
      const b = { ...body }; let H2 = H;
      if (legs > 0 && used === 'full' && body.standing && body.legRatio > .9) { // 长腿：胯到脚踝之间轻轻拉长
        const a = mix(body.hipY, body.kneeY, .12), z = body.ankleY, kk = 1 + .12 * legs, add = (z - a) * (kk - 1); leg = [a, z, kk];
        b.footY += add; b.ankleY += add; b.kneeY = a + (b.kneeY - a) * kk; H2 = H + add;
      }
      if (style === 'auto' && used !== 'close') try { style = findSpot(small, body, used, W, H, { aspect, move: false })?.style || style; } catch (e) { console.warn('spot', e); } // 裁切也看背景
      frame = fitFrame(idealFrame(b, used, aspect, style), W, H2);
    } else if (crop && !ok) { const w = Math.min(W, H * aspect), h = w / aspect; if (H > W) frame = { x: (W - w) / 2, y: (H - h) / 2, w, h }; }
    // 自带相机拍的照片尊重原来的取景，最多裁到 keep 这个比例
    if (keep && crop) frame = relax(frame, W, H, keep, many ? g : body, live);
    if (crop && !rect && !many && Math.abs(aspect - .75) > .01) { // 选了别的比例：先往外扩，扩不动再裁
      let { x, y, w, h } = frame; const bd = both || body, cx = body ? mix(x + w / 2, (bd.minX + bd.maxX) / 2, .7) : x + w / 2, cy = y + h / 2; if (w / h > aspect) h = w / aspect; else w = h * aspect; const k = Math.min(1, W / w, H / h); w *= k; h *= k; y = clamp(cy - h / 2, 0, H - h); if (body) { if (body.headTop - body.d < y) y = Math.max(0, body.headTop - body.d); else if (body.hasFeet && used === 'full' && body.footY + body.d * .6 > y + h) y = Math.min(H - h, body.footY + body.d * .6 - h); }
      frame = { x: clamp(cx - w / 2, 0, W - w), y, w, h };
    }
    if (rect) { frame = { x: rect.x * W, y: rect.y * H, w: rect.w * W, h: rect.h * H }; leg = [0, 1, 1]; used ||= 'scene'; }
    // 瘦脸大眼
    const F = G.length > 1 && !rect ? this.each(img, G).filter(Boolean) : null, f = F ? F[0] || null : body ? this.face(img, { x: body.eye.x, y: body.eye.y + body.d * .4, s: body.d * 9 }) : rect && !manual ? null : this.face(img);
    const P = [], M = [], E = []; let nE = 0;
    const shape = slim > 0 || eye > 0 || nose > 0 || chin > 0, all = F || (f ? [f] : []), few = all.length > 5 ? [1, 2, 3] : [0, 1, 2, 3, 4]; if (shape) for (const f of all.slice(0, 10)) {
      const c = f.pt[168], g = slim * f.front, up = [(f.pt[10][0] - f.pt[152][0]) / f.fh, (f.pt[10][1] - f.pt[152][1]) / f.fh], ax = q => { const t = (q[0] - c[0]) * up[0] + (q[1] - c[1]) * up[1]; return [c[0] + up[0] * t, c[1] + up[1] * t]; };
      JAW.forEach((pr, i) => few.includes(i) && pr.forEach(j => { const q = f.pt[j], a = ax(q); const s = .034 * g * [.7, .9, 1, .85, .5][i]; P.push(q[0], q[1], f.fw * .42, 0); M.push((a[0] - q[0]) * s * 2, (a[1] - q[1]) * s * 2); }));
      EYES.forEach((e, i) => { const a = f.pt[e[0]], z = f.pt[e[8]], m = [(a[0] + z[0]) / 2, (a[1] + z[1]) / 2], w = Math.hypot(a[0] - z[0], a[1] - z[1]); E.push(m[0], m[1], w * 1.25, .13 * eye * f.front); nE++; });
      if (all.length < 5) {
        for (const j of [48, 278]) { const q = f.pt[j], a = ax(q); P.push(q[0], q[1], f.fw * .13, 0); M.push((a[0] - q[0]) * .2 * nose * f.front, (a[1] - q[1]) * .2 * nose * f.front); } // 鼻翼往中间收
        const q = f.pt[152]; P.push(q[0] - up[0] * f.fh * .03, q[1] - up[1] * f.fh * .03, f.fw * .25, 0); M.push(-up[0] * f.fh * .045 * chin * f.front, -up[1] * f.fh * .045 * chin * f.front); } // 下巴拉长一点
    }
    const nP = P.length / 4; while (P.length < 64) P.push(0, 0, 1, 0); while (M.length < 32) M.push(0, 0); while (E.length < 8) E.push(0, 0, 1, 0);
    const long = clamp(Math.max(frame.w, frame.h), Math.min(1600, max), max < 1600 ? max : Math.max(2800, max)), q = long / Math.max(frame.w, frame.h), OW = Math.round(frame.w * q), OH = Math.round(frame.h * q);
    const ts = tex(img, q < .75); draw('geo', { s: ts, S: [W, H], crop: [frame.x, frame.y, frame.w, frame.h], leg, nP, P, M, nE, E }, { w: OW, h: OH });
    freeT(ts); if (img !== src) img.width = 0; small.width = 0; const t0 = this.denoise(clone(glc, OW, OH)); idle();
    const hz = G.length > 1 ? G.map(h => { const X = v => (v * W - frame.x) / frame.w, Y = v => (v * H - frame.y) / frame.h; return { ...h, x: X(h.x), y: Y(h.y), w: h.w * W / frame.w, h: h.h * H / frame.h, e: [X(h.e[0]), Y(h.e[1])], m: [X(h.m[0]), Y(h.m[1])] }; }).filter(h => h.e[0] > 0 && h.e[0] < 1 && h.e[1] > 0 && h.e[1] < 1) : null;
    return Object.assign(await this.analyse(t0, !!rect && !manual, hz), { shot: used, tilt, frame, part: [frame.x / W, frame.y / H, frame.w / W, frame.h / H] });
  }

  // 先量一下有多少毛点，再决定去多少：白天的照片几乎不动，室内晚上的多去一点
  denoise(c) {
    const s = this.noise = noiseOf(c); if (s < .0022) return c; const w = c.width, h = c.height, px = [1 / w, 1 / h], dk = mix(1.3, 3, ss(.005, .014, s)), ty = clamp(s * 3.1, .008, .075), tc = clamp(s * 6.5, .025, .16);
    const t = tex(c), a = target(w, h), b = target(w, h); draw('clean', { s: t, px, st: 1, ty, tc, dk }, a); draw('clean', { s: a.t, px, st: 2, ty: ty * .7, tc, dk }, b); if (s > .008) { draw('clean', { s: b.t, px, st: 4, ty: ty * .5, tc: tc * .8, dk }, a); draw('back', { s: a.t, s0: t, k: .22 }, { w, h }); } else draw('back', { s: b.t, s0: t, k: .3 }, { w, h });
    ctx2(c).drawImage(glc, 0, 0); freeT(t, a, b); return c;
  }

  // 在裁好的图上再认一次脸和人，生成美颜、抠图蒙版
  async analyse(t0, scenery = false, heads = null) {
    const OW = t0.width, OH = t0.height, small = clone(t0, OW * 960 / OH, 960), R = scenery ? [] : this.ai.pose(small, true), crew = scenery ? [] : people(R, OW, OH, this.ai.faces(small)); let body = crew[0] && !crew[0].faceOnly ? crew[0] : null;
    let f = scenery ? null : body ? this.face(t0, { x: body.eye.x, y: body.eye.y + body.d * .4, s: body.d * 9 }) : this.face(t0); let rest = null; if (heads && !scenery) { // 合照：每张脸都修；曝光以偏亮的那张脸为准，皮肤白的人才不会过曝
      const c = clone(t0, 192, 192 * OH / OW), x = ctx2(c, 1), z = 192 / OW, lum = q => { const p = x.getImageData(clamp(q.pt[4][0] * z - 1, 0, 189) | 0, clamp(q.pt[4][1] * z - 1, 0, c.height - 3) | 0, 3, 3).data; let s = 0; for (let i = 0; i < 36; i += 4) s += p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11; return s; }, L = this.each(t0, heads).filter(Boolean).map(q => [lum(q), q]).sort((a, b) => a[0] - b[0]).map(q => q[1]); if (L.length) { f = L[Math.round((L.length - 1) * .8)]; rest = L.filter(q => q !== f); } }
    rest ||= crew.slice(1).map(b => this.face(t0, { x: b.eye.x, y: b.eye.y + b.d * .4, s: b.d * 9 })).filter(Boolean); const mid = heads?.length > 1 && f ? [(Math.min(...heads.map(h => h.e[0])) + Math.max(...heads.map(h => h.e[0]))) / 2, heads.reduce((a, h) => a + h.e[1], 0) / heads.length] : null;
    const mh = 1024, k = mh / OH, mw = Math.round(OW * k), A = mk(mw, mh), B = mk(mw, mh), C = mk(mw, mh), a = ctx2(A, 1), b = ctx2(B), c = ctx2(C);
    for (const x of [a, b, c]) { x.fillStyle = '#000'; x.fillRect(0, 0, mw, mh); }
    // 人像抠图
    let alpha = null, guard = null, fine = false;
    if (body || f) {
      const S = this.ai.seg(small), Q = R.mask, w = 640, h = Math.round(w * OH / OW), gi = clone(t0, w, h), d = ctx2(gi, 1).getImageData(0, 0, w, h).data, I = new Float32Array(w * h), p = new Float32Array(w * h), both = new Float32Array(w * h);
      const pick = (S, x, y) => { const u = x / (w - 1) * (S.w - 1), v = y / (h - 1) * (S.h - 1), x0 = u | 0, y0 = v | 0, x1 = Math.min(x0 + 1, S.w - 1), y1 = Math.min(y0 + 1, S.h - 1), fx = u - x0, fy = v - y0; return mix(mix(S.data[y0 * S.w + x0], S.data[y0 * S.w + x1], fx), mix(S.data[y1 * S.w + x0], S.data[y1 * S.w + x1], fx), fy); };
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { // 两个模型互补：一个管头发轮廓，一个管手脚
        const i = y * w + x, a = pick(S, x, y), b = Q ? ss(.35, .8, pick(Q, x, y)) : a; p[i] = Math.max(a, b); both[i] = Math.min(a, b);
        I[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255;
      }
      const M = this.ai.matte ? await this.ai.matte(t0).catch(() => null) : null; let g; fine = !!M;
      if (M) { // 发丝级抠图为主；它偶尔漏掉手脚，用人体模型的内部区域补上
        const core = box(both, w, h, 11); g = new Float32Array(w * h);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, m = pick(M, x, y); g[i] = Math.max(m, ss(.96, .999, core[i])); p[i] = Math.max(m, p[i] * (m > .03 ? .6 : 0)); }
      } else { g = guided(I, p, w, h, 7, .0008); for (let i = 0; i < g.length; i++) g[i] = ss(.12, .9, g[i]); }
      alpha = mk(w, h); const im = ctx2(alpha).createImageData(w, h);
      for (let i = 0; i < w * h; i++) { const v = clamp(g[i], 0, 1) * 255; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } ctx2(alpha).putImageData(im, 0, 0);
      const wide = box(p, w, h, 7); guard = mk(w, h); for (let i = 0; i < w * h; i++) { const v = Math.max(im.data[i * 4], Math.min(1, wide[i] * 4) * 255); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; } ctx2(guard).putImageData(im, 0, 0); // 比人大一圈，虚化时避开，防止衣服颜色糊出光边
    }
    if (alpha && f && !body) { const q = ctx2(clone(alpha, 64, 85), 1).getImageData(clamp(f.pt[168][0] / OW * 64 - 3, 0, 57) | 0, clamp(f.pt[168][1] / OH * 85 - 3, 0, 78) | 0, 7, 7).data; let m = 0; for (let i = 0; i < q.length; i += 4) m += q[i]; if (m / 49 < 120) { f = alpha = guard = null; } } // 食物、花纹被误认成脸：抠图对不上就不算人
    if (alpha && f && (f.fh > OH * .72 || f.fw > OW * .72)) for (const q of [alpha, guard]) { const x = ctx2(q); x.fillStyle = '#fff'; x.fillRect(0, 0, q.width, q.height); } // 整张都是脸：不分背景，免得边缘出瑕疵
    if (alpha && f) for (const q of [f, ...rest]) for (const c of [alpha, guard]) { const x = ctx2(c), z = c.width / OW; x.save(); x.fillStyle = '#fff'; x.filter = 'none'; x.beginPath(); const cx = OVAL.reduce((s, j) => s + q.pt[j][0], 0) / OVAL.length, cy = OVAL.reduce((s, j) => s + q.pt[j][1], 0) / OVAL.length; OVAL.forEach((j, i) => { const X = (cx + (q.pt[j][0] - cx) * .94) * z, Y = (cy + (q.pt[j][1] - cy) * .95) * z; i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.closePath(); x.fill(); x.restore(); } // 脸和下巴一定算人：抠图漏掉一块，那块就会被当成背景压暗、糊掉
    const st = stats(t0, alpha); let skinL = .6, tone = [0, 0, 0], cast = 0;
    if (f) {
      const main = f;
      const dot = (x, q, rx, ry, col, al) => { x.save(); x.translate(q[0] * k, q[1] * k); x.scale(rx * k, ry * k); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${col},${al})`); g.addColorStop(.5, `rgba(${col},${al * .55})`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.globalCompositeOperation = 'lighter'; x.fillRect(-1, -1, 2, 2); x.restore(); };
      // 取脸颊颜色，顺便找出脖子、手臂、腿上的皮肤
      const pc = clone(t0, 256, 256 * OH / OW), pd = ctx2(pc, 1), cols = [50, 280, 151, 205, 425].map(j => pd.getImageData(clamp(f.pt[j][0] * 256 / OW, 0, 255) | 0, clamp(f.pt[j][1] * 256 / OW, 0, pc.height - 1) | 0, 1, 1).data);
      const rc = [0, 1, 2].map(i => cols.map(q => q[i]).sort((x, y) => x - y)[2]); skinL = (rc[0] * .3 + rc[1] * .59 + rc[2] * .11) / 255; const real = rc[0] > rc[2] * 1.06 && rc[0] > rc[1] * 1.01 && skinL > .07; if (!real) skinL = .5; // 口罩、墨镜挡住了脸，就不拿它当曝光依据
      // 肤色只校正冷暖（去黄去灰），不改变深浅
      const TG = [1.15, .955, .885], li = a => a[0] * .3 + a[1] * .59 + a[2] * .11; let rl = rc.map((v, i) => v * st.wb[i]);
      cast = ss(1.6, 2.4, rl[0] / (rl[2] + 1)) * (1 - .9 * ss(.01, .06, st.white)) * (1 - ss(.02, .2, p0(st))); // 室内黄灯：整张一起校正，不只是脸
      if (cast > 0) { const g = TG.map((t, i) => clamp(t * li(rl) / (rl[i] + 1), .78, 1.6)); st.wb = st.wb.map((v, i) => v * mix(1, g[i], .62 * cast)); rl = rc.map((v, i) => v * st.wb[i]); }
      const gain = clamp(.6 / skinL, 1, 2.6); tone = real ? TG.map((t, i) => clamp((t * li(rl) - rl[i]) / 255 * gain, -.14, .14)) : [0, 0, 0];
      const cb = (r, g, bb) => [-.169 * r - .331 * g + .5 * bb, .5 * r - .419 * g - .081 * bb], [u0, v0] = cb(...rc), y0 = skinL * 255;
      const sw = 256, shh = pc.height, sd = pd.getImageData(0, 0, sw, shh), ad = alpha ? ctx2(clone(alpha, sw, shh), 1).getImageData(0, 0, sw, shh).data : null, sk = mk(sw, shh), si = ctx2(sk).createImageData(sw, shh);
      for (let i = 0; i < sw * shh; i++) { const r = sd.data[i * 4], g = sd.data[i * 4 + 1], bb = sd.data[i * 4 + 2], [u, v] = cb(r, g, bb), y = r * .3 + g * .59 + bb * .11, e = Math.hypot(u - u0, v - v0) / 17 + Math.abs(y - y0) / 230; si.data[i * 4] = 255 * (1 - ss(.55, 1.15, e)) * (ad ? ad[i * 4] / 255 : 0) * .85; si.data[i * 4 + 3] = 255; }
      ctx2(sk).putImageData(si, 0, 0); a.drawImage(sk, 0, 0, mw, mh);
      for (const f of [main, ...rest]) { const w = f.fw;
      const poly = (x, ids, col) => { x.beginPath(); ids.forEach((j, i) => { const [X, Y] = f.pt[j]; i ? x.lineTo(X * k, Y * k) : x.moveTo(X * k, Y * k); }); x.closePath(); x.fillStyle = col; x.fill(); };
      const mid = (i, j) => [(f.pt[i][0] + f.pt[j][0]) / 2, (f.pt[i][1] + f.pt[j][1]) / 2];
      a.globalCompositeOperation = 'lighten'; poly(a, OVAL, '#f00'); a.globalCompositeOperation = 'source-over';
      BROWS.forEach(e => poly(a, e, '#300')); EYES.forEach(e => poly(a, e, '#00f')); poly(a, LIPS, '#0f0'); poly(a, MOUTH, '#000'); poly(c, MOUTH, '#f00');
      const fr = f.front;
      [[50, 205], [280, 425]].forEach(([i, j]) => dot(b, mid(i, j), w * .2, w * .15, '255,0,0', .9 * fr + .1));
      dot(b, f.pt[151], w * .22, w * .16, '0,255,0', .7); dot(b, mid(6, 195), w * .05, w * .24, '0,255,0', .7 * fr); dot(b, f.pt[17], w * .1, w * .06, '0,255,0', .25);
      [[118, 101], [347, 330]].forEach(([i, j]) => dot(b, mid(i, j), w * .17, w * .1, '0,255,0', .55 * fr));
      [[172, 138], [397, 367], [58, 177], [288, 401]].forEach(([i, j]) => dot(b, mid(i, j), w * .17, w * .24, '0,0,255', .5 * fr));
      [[230, 120], [450, 349]].forEach(([i, j]) => dot(c, mid(i, j), w * .14, w * .07, '0,0,255', .95));
      }
    }
    // 景深：脚边的地面清楚，越远越虚
    const D = mk(64, 128), dx = ctx2(D), full = body && body.hasFeet && body.footY < OH * .995; dx.fillStyle = '#fff'; dx.fillRect(0, 0, 64, 128);
    if (full) { const y = v => clamp(v / OH, 0, 1), g = dx.createLinearGradient(0, 0, 0, 128), ph = body.footY - body.headTop; const s = [[0, 1], [y(body.footY - ph * .42), 1], [y(body.footY - ph * .2), .5], [y(body.footY - ph * .06), .1], [y(body.footY + ph * .03), .06], [1, .4]]; s.forEach(([p, v]) => g.addColorStop(p, `rgb(${v * 255},${v * 255},${v * 255})`)); dx.fillStyle = g; dx.fillRect(0, 0, 64, 128); }
    let mess = .5; if (body || f) try { const e = body ? body.eye : { x: f.pt[168][0], y: f.pt[168][1] }, dd = body ? body.d : f.fh * .3, z = 448 / Math.max(OW, OH), q = clone(t0, OW * z, OH * z); ctx2(q, 1); mess = ss(.1, .24, clutter(q, { d: dd * z, eye: { x: e.x * z, y: e.y * z } })) * (1 - ss(.08, .35, st.nature)); } catch (e) { console.warn('mess', e.message); } // 背景是乱，还是好看
    return { t0, body, f, st, fine, mess, mid, crew: heads?.length || 0, side: f ? sideOf(t0, f) : 0, A, B, C, D, alpha, guard, skinL, tone, cast, auto: autoStyle(st), blink: f ? Math.max(f.blend.eyeBlinkLeft || 0, f.blend.eyeBlinkRight || 0) : 0 };
  }

  render(p, { style = 'auto', amt = .9, beauty = .65, blur = .6, shine = 0, bag = 0, lip = 0 } = {}) {
    initGL(); const { t0, f, st, body } = p, w = t0.width, h = t0.height, S = STYLES[style === 'auto' ? p.auto : style] || STYLES.lux;
    const blank = mk(2, 2); ctx2(blank).fillRect(0, 0, 2, 2);
    const ts = tex(t0, true), al = tex(p.alpha || blank), gd = tex(p.guard || blank), dep = tex(p.D), m0 = tex(p.A), mB = tex(p.B), m2 = tex(p.C);
    const fw = f ? f.size : 0, hw = w / 2, hh = h / 2, tmp = [], T = (a, b) => { const t = target(a, b); tmp.push(t); return t; };
    const gauss = (src, a, b, r) => { const x = target(a, b), y = T(a, b); draw('blur', { s: src, d: [r / w, 0] }, x); draw('blur', { s: x.t, d: [0, r / h] }, y); freeT(x); return y; };
    const mA = gauss(m0, hw, hh, Math.max(2, fw * .022)), mC = gauss(m2, hw, hh, Math.max(2, fw * .014));
    const sk = T(w, h); draw('skin', { s: ts, m: mA.t, px: [1 / w, 1 / h], R: Math.max(2, fw * .05) }, sk);
    const fine = gauss(ts, w, h, Math.max(1.6, h * .0012));
    const half = T(hw, hh); draw('copy', { s: ts }, half);
    const person = p.alpha ? 1 : 0, R = h * .03 * blur * (body && body.hasFeet ? .62 : 1), bo = T(hw, hh); draw('bokeh', { s: half.t, a: gd, dep, px: [1 / w, 1 / h], R: person * R }, bo);
    const q = T(w / 8, h / 8); draw('bright', { s: ts }, q); const bl = gauss(q.t, w / 8, h / 8, h * .035);
    // 自动曝光：以脸为准；没有脸就以整体为准
    const chr = gauss(half.t, w / 4, h / 4, h * .0045), lo = Math.min(st.lo, .02), hi = Math.max(st.hi, f ? mix(.6, .9, ss(.15, .45, p.skinL)) : mix(.55, .88, ss(.1, .35, st.med))), nm = v => clamp((v - lo) / (hi - lo), .04, .96), to = (v, g) => Math.log(g) / Math.log(nm(v));
    // 整张只轻轻调一点，差得多的那部分只补在人身上
    const day = ss(.2, .36, st.bgMean) * (1 - .6 * ss(.1, .3, st.blown)), gam = clamp(to(st.med, st.med + clamp((mix(.42, .57, day) - st.med) * .5, -.03, mix(.06, .12, day))), .66, 1.25), skin1 = Math.pow(nm(p.skinL), gam), gp = f && person ? clamp(Math.log(Math.min(.95, faceGoal(p.skinL, st.bgMean))) / Math.log(skin1), .68, 1.18) : 1, nr = clamp((1 - gam * gp) * .9 + (this.noise || 0) * 14, .05, .7), hot = 1 - .8 * ss(.62, .8, p.skinL);
    const br = st.bright || [.85, .05];
    draw('grade', { s: ts, sk: sk.t, bo: bo.t, al, mA: mA.t, mB, mC: mC.t, bl: bl.t, fine: fine.t, px: [1 / w, 1 / h], S: [w, h], beauty: f ? beauty : beauty * .0, shine: f ? shine : 0, bag: f ? bag : 0, lipK: f ? lip : 0, blurK: blur > .02 ? person : 0, amt, sat: S.sat, con: S.con, fade: S.fade, bloom: S.bloom * mix(.5, 1, hot), grain: S.grain, vig: S.vig * mix(1, .45, ss(.45, .8, st.bgMean)), glow: S.glow, bw: S.bw, lift: S.lift * hot, teal: S.teal, gam, satf: 1, chr: chr.t, nr, gp, wbK: mix(.25, .34, p.cast || 0), person, skinL: p.skinL, wb: st.wb, tone: p.tone, sh: S.sh, hi: S.hi, pts: [lo, hi], glowAt: [clamp(br[0] < .5 ? br[0] - .15 : br[0] + .15, -.05, 1.05), 1 - clamp(br[1] - .2, -.05, .4)], ctr: f ? [f.pt[4][0] / w, 1 - f.pt[4][1] / h] : [.5, .5] }, { w, h });
    freeT(ts, al, gd, dep, m0, mB, m2, ...tmp); const out = clone(glc, w, h); idle(); return out;
  }
}
