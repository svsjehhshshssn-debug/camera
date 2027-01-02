// 成片：在精修过的底图上重新布光、换氛围、排版。一张照片出一组完全不同的作品
import { GL, faceGoal } from './photo.js';
const { mk, ctx2 } = GL, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

GL.add({
  // 背景补全：只用背景的颜色往人身后填
  bgpre: `uniform sampler2D s,g;void main(){float k=1.-texture(g,uv).r;o=vec4(texture(s,uv).rgb*k,k);}`,
  fill: `uniform sampler2D p1,p2,p3;uniform vec3 avg;void main(){vec4 a=texture(p1,uv),b=texture(p2,uv),c=texture(p3,uv);
 vec3 x=mix(avg,c.rgb/max(c.a,.004),smoothstep(.0,.04,c.a));x=mix(x,b.rgb/max(b.a,.004),smoothstep(.03,.35,b.a));x=mix(x,a.rgb/max(a.a,.004),smoothstep(.1,.7,a.a));o=vec4(x,1.);}`,
  // 去掉发丝边缘混进来的旧背景色
  fg: `uniform sampler2D s,al,fi;void main(){vec3 c=texture(s,uv).rgb;float a=texture(al,uv).r;vec3 f=clamp((c-(1.-a)*texture(fi,uv).rgb)/max(a,.16),0.,1.);
 o=vec4(mix(c,f,smoothstep(.02,.2,a)*(1.-smoothstep(.96,1.,a))),a);}`,
  swap: `uniform sampler2D s,b,a;void main(){float m=smoothstep(.04,.5,texture(a,uv).r);o=vec4(mix(texture(s,uv).rgb,texture(b,uv).rgb,m),1.);}`,
  scene: `uniform sampler2D f,bo,fi,g,a1,a2,s;uniform vec2 S,ctr;uniform float person,bgDark,bgSat,bgFill,tintK,keyK,rimK,rimW,sunK,sunR,hazeK,wrap,lift,dark;
uniform vec2 keyD,rimD,sun;uniform vec3 tint,rimC,sunC,hazeC;
vec3 scr(vec3 a,vec3 b){return 1.-(1.-clamp(a,0.,1.))*(1.-clamp(b,0.,1.));}
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec2 as=vec2(S.x/S.y,1.);vec4 F=texture(f,uv);float a=F.a*person;vec3 c=F.rgb*(1.-dark),fi_=texture(fi,uv).rgb;
 float gd=texture(g,uv).r*person;vec3 b=mix(texture(bo,uv).rgb,fi_,max(bgFill,smoothstep(.02,.5,a)*.999+gd*0.));
 {float l=lum(b);b=mix(vec3(l),b,bgSat);b*=1.-bgDark*(.75+.5*smoothstep(.15,.75,length((uv-ctr)*as)))*(bgDark>0.?1.-.8*smoothstep(.5,.85,l):1.);b=mix(b,(vec3(lum(b))*.55+b*.45)*tint*1.25,tintK);b+=(1.-b)*b*lift;}
 // 太阳
 float d=length((uv-sun)*as)/sunR;vec3 glow=sunC*(1.15*exp(-d*d*16.)+.62*exp(-d*d*2.6)+.34*exp(-d*1.25));
 b=scr(b,glow*sunK);
 // 主光：按身体起伏给明暗，人一下就立体
 vec2 st=vec2(.011)/as;vec2 gr=vec2(texture(a2,uv+vec2(st.x,0.)).r-texture(a2,uv-vec2(st.x,0.)).r,texture(a2,uv+vec2(0.,st.y)).r-texture(a2,uv-vec2(0.,st.y)).r);
 vec3 n=normalize(vec3(-gr*5.5,1.));float li=dot(n,normalize(vec3(keyD,.75)));float sh=mix(.66,1.24,smoothstep(.15,1.,li));c=mix(c,c*sh+max(0.,sh-1.)*.05,keyK);
 // 轮廓光：朝着光的那一侧描一道亮边
 float out1=1.-texture(a1,uv+rimD*rimW/as).r,out2=1.-texture(a1,uv+rimD*rimW*2.4/as).r;float rm=a*(smoothstep(.3,.95,out1)+.45*smoothstep(.35,1.,out2));
 c=scr(c,rimC*rm*rimK*(.3+.9*lum(c)));
 // 环境光漫到身上，人和背景才像在同一个地方
 float ed=a*(1.-texture(a1,uv).r)*2.;c=mix(c,scr(c,b*.8),clamp(ed*wrap,0.,1.));
 vec3 x=mix(b,c,a);x+=(texture(s,uv).rgb-mix(fi_,F.rgb,a))*smoothstep(.03,.35,a)*(1.-dark); // 衣服边缘以原图为准，不漏出背景的亮边
 x=scr(x,glow*sunK*.3*(1.-.5*a)+hazeC*hazeK*(.25+.75*exp(-d*.9))*(1.-.62*a));
 o=vec4(x,1.);}`,
  finish: `uniform sampler2D s,bl,al,sk,cl,fi;uniform vec2 S,ctr;uniform float clar,hdr,con,sat,fade,bloom,grain,vig,bw,teal,hal,person,gam,ex,fr,wt,keepK;uniform vec3 sh,hi;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 raise(vec3 c,float g){c=max(c,0.);float l=lum(c);vec3 r=c*(pow(max(l,.002),g)/max(l,.002));float m=max(r.r,max(r.g,r.b));if(m>1.)r=mix(r/m,vec3(1.),.35*min(1.,m-1.));return mix(r,pow(c,vec3(g)),.3);}
void main(){vec3 c=texture(s,uv).rgb,c0=c;float a=texture(al,uv).r*person,sk_=texture(sk,uv).r*person;vec3 g=texture(bl,uv).rgb;
 // 提暗部、压亮部，再加一点层次感
 vec3 lo=texture(cl,uv).rgb;float am=smoothstep(.1,.9,a);float ll=mix(max(lum(lo),lum(texture(fi,uv).rgb)*.9),lum(lo),am);lo=mix(mix(c,lo,.25),lo,am);c*=mix(1.,clamp(pow(.46/max(ll,.05),.3),.82,1.28),hdr);{vec3 e=texture(s,uv).rgb-lo;c+=mix(vec3(lum(e)),e,.5)*clar*(.55+.3*a)*(1.-.75*sk_);}c=clamp(c,0.,1.);
 // 给人补光：脸最多、身上其次、背景一点点，像旁边有人举着反光板
 if(abs(ex-1.)>.001){float fd=length((uv-ctr)*vec2(S.x/S.y,1.))/fr,e=pow(ex,mix(.3,.72,a)+.28*a*exp(-fd*fd));if(a<.5)e=clamp(e,.93,1.03);float l0=lum(c);vec3 q=raise(c,e);q=mix(c,q,1.-.6*smoothstep(.72,.95,l0)*step(e,1.));c=mix(c,q,smoothstep(.02,.3,l0));}
 if(wt>.01){vec3 q=pow(c,vec3(.84));c=mix(c,mix(vec3(lum(q)),q,.84)*vec3(.995,1.,1.012),wt*.75*sk_);}
 c=1.-(1.-c)*(1.-g*bloom);c=1.-(1.-c)*(1.-vec3(1.,.28,.1)*lum(g)*hal);c=pow(clamp(c,0.,1.),vec3(gam));
 c=mix(c,c*c*(3.-2.*c),con*1.6*(1.-.45*sk_));float L=lum(c);vec3 t=sh*(1.-smoothstep(0.,.55,L))+hi*smoothstep(.35,.95,L);c+=t*(1.-.5*sk_);
 float gr=max(0.,c.g-max(c.r,c.b)),bu=max(0.,c.b-max(c.r,c.g));c+=(vec3(-.2,-.32,.12)*gr+vec3(-.18,.14,0.)*bu)*teal*1.5*(1.-max(sk_,a*.4));
 c=mix(vec3(lum(c)),c,1.+(sat-1.)*(1.-.45*sk_));c=mix(c,vec3(dot(c,vec3(.4,.5,.1))),bw);if(bw>.5)c+=(sh*(1.-smoothstep(0.,.55,lum(c)))+hi*smoothstep(.35,.95,lum(c)))*bw;c=c*(1.-fade)+fade;
 {float d=sk_*(1.-smoothstep(.2,.55,lum(texture(cl,uv).rgb)))*smoothstep(.06,.2,lum(c))*(1.-.6*bw);c=mix(c,raise(c,.8),d);} // 下巴、脖子上的影子补一点光，不让它越修越黑
 c=max(c,0.);{float l1=lum(c),l0=max(lum(c0),.03);vec3 n=c0*(l1/l0);float m=max(n.r,max(n.g,n.b));if(m>1.)n=mix(n/m,vec3(1.),.4);c=mix(c,n,sk_*keepK*(1.-bw));} // 换什么滤镜，皮肤都还是她自己的颜色
 {vec3 ov=max(c-.78,0.);c-=ov*ov*1.5*a*(1.-bw);float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),sa=(mx-mn)/max(mx,.05);c=mix(c,mix(vec3(lum(c)),c,.62),smoothstep(.4,.72,sa)*sk_*(1.-bw));} // 皮肤上的高光慢慢收住，夕阳灯光下也不会橙成一片
 vec2 v=(uv-mix(vec2(.5),ctr,.45))*vec2(1.,.9);c*=1.-vig*smoothstep(.1,.62,dot(v,v)*1.9);
 float n=h(floor(uv*S/1.7)+.5)+h(floor(uv*S/1.7)+7.7)-1.;c+=n*grain*(1.-.7*sk_)*(1.-.55*abs(2.*lum(c)-1.));o=vec4(clamp(c,0.,1.),1.);}`,
  cut: `uniform sampler2D s,al;void main(){o=vec4(texture(s,uv).rgb,smoothstep(.04,.96,texture(al,uv).r));}`
});

const Z = [0, 0, 0], base = { bgDark: 0, bgSat: 1, bgFill: 0, tint: [1, 1, 1], tintK: 0, lift: 0, key: .1, rim: .05, rimC: [1, .96, .9], sun: 0, sunR: .6, sunC: [1, .72, .42], haze: 0, hazeC: [1, .7, .45], wrap: .1, blur: .42, con: .07, sat: 1, sh: Z, hi: Z, fade: 0, bloom: .05, hal: 0, grain: 0, vig: .05, bw: 0, teal: 0, gam: 1, clar: .1, hdr: .12 };
// 每一种都是一套完整的布光 + 虚化 + 调色，都是真实照片，不换背景、不加字
export const LOOKS = {
pro: { name: '专业大片', bgDark: .06, sep: 1, bgSat: 1, tint: [.97, 1, 1.03], tintK: .06, lift: 0, key: .2, rim: .04, rimC: [1, .95, .9], blur: .5, con: .125, clar: .16, hdr: .08, sat: 1.09, sh: [-.002, .001, .008], hi: [.005, .003, -.003], fade: .006, bloom: .05, hal: 0, grain: 0, vig: .09, teal: .1 },
  clean: { name: '自然专业', bgDark: 0, lift: .01, key: .03, rim: 0, blur: .36, con: .035, clar: .08, hdr: .1, sat: 1.01, sh: [.002, .002, .003], hi: [.002, .001, -.001], fade: .003, bloom: .02, vig: .03, teal: 0, grain: 0 },
  golden: { name: '暖阳逆光', sun: .55, sunR: .8, haze: .2, bgDark: .06, tint: [1.1, .92, .7], tintK: .4, key: .34, rim: .95, rimC: [1, .8, .5], wrap: .2, blur: .9, con: .08, clar: .22, hdr: .4, sat: 1.02, sh: [.01, -.002, .01], hi: [.036, .014, -.034], fade: .012, bloom: .28, vig: .1 },
  cinema: { name: '电影感', bgDark: .34, tint: [.66, .93, 1.02], tintK: .42, bgSat: .85, key: .5, rim: .55, rimC: [1, .82, .62], sun: .1, blur: .9, con: .16, clar: .34, hdr: .35, sat: .94, sh: [-.018, .006, .026], hi: [.04, .014, -.032], fade: .016, bloom: .24, hal: .1, grain: .012, vig: .2, teal: .55 },
  airy: { name: '清透日系', bgDark: -.08, lift: .5, key: .2, rim: .2, blur: .8, con: .02, clar: .16, hdr: .6, sat: .93, tint: [.95, 1, 1.05], tintK: .16, sh: [.004, .012, .022], hi: [.006, .008, .006], fade: .03, bloom: .26, haze: .1, hazeC: [.94, .97, 1], vig: 0, gam: .92 },
  film: { name: '港风胶片', bgDark: .18, tint: [.88, 1, .86], tintK: .3, key: .42, rim: .35, rimC: [1, .74, .55], blur: .6, con: .2, clar: .3, hdr: .3, sat: 1.1, sh: [-.004, .016, .006], hi: [.048, .018, -.034], fade: .03, bloom: .26, hal: .32, grain: .034, vig: .24, teal: .25 },
  // CCD：老数码相机的味道。硬光、偏冷、高光干净，闪光那款人亮背景暗
  ccd: { name: 'CCD 闪光', bgDark: .32, bgSat: .95, tint: [.92, .99, 1.08], tintK: .16, key: .04, rim: 0, blur: .22, con: .18, clar: .3, hdr: .12, sat: 1.1, sh: [-.006, .004, .02], hi: [.008, .008, .014], fade: .012, bloom: .2, hal: .05, grain: .02, vig: .2, face: .05 },
  ccdc: { name: 'CCD 冷白', lift: .1, tint: [.93, 1, 1.07], tintK: .2, key: .05, rim: 0, blur: .22, con: .12, clar: .26, hdr: .25, sat: .98, sh: [-.006, .006, .026], hi: [-.002, .006, .012], fade: .02, bloom: .22, grain: .016, vig: .06, face: .04 },
  ccdw: { name: 'CCD 暖夏', tint: [1.06, 1, .9], tintK: .2, key: .06, rim: 0, blur: .22, con: .16, clar: .28, hdr: .22, sat: 1.14, sh: [.004, .004, .01], hi: [.028, .014, -.02], fade: .016, bloom: .22, grain: .018, vig: .1, face: .02 },
  slide: { name: '风景正片', bgSat: 1.05, key: .12, blur: .3, con: .14, clar: .34, hdr: .42, sat: 1.1, sh: [-.008, .004, .016], hi: [.014, .008, -.008], fade: .006, bloom: .1, grain: .006, vig: .12 },
  nega: { name: '柔和负片', lift: .12, tint: [1.02, 1.01, .95], tintK: .16, key: .1, rim: .05, blur: .45, con: .05, clar: .16, hdr: .34, sat: .9, sh: [.004, .014, .012], hi: [.02, .012, -.01], fade: .032, bloom: .18, grain: .018, vig: .05 },
  chrome: { name: '复古正片', bgDark: .1, bgSat: .88, tint: [.97, 1, .97], tintK: .14, key: .14, rim: .06, blur: .4, con: .17, clar: .3, hdr: .3, sat: .84, sh: [-.008, .006, .006], hi: [.02, .012, -.018], fade: .02, bloom: .12, grain: .018, vig: .14, teal: .15 },
  gold: { name: '金色负片', tint: [1.08, 1.02, .84], tintK: .24, key: .12, rim: .08, blur: .42, con: .1, clar: .22, hdr: .3, sat: 1.06, sh: [.012, .006, -.002], hi: [.034, .02, -.028], fade: .022, bloom: .18, hal: .06, grain: .02, vig: .1 },
  // 胶片：颗粒、光晕、褪色都不一样，配方是自己调的
  milk: { name: '奶油肤色', lift: .3, tint: [1.06, 1, .93], tintK: .25, key: .26, rim: .2, blur: .85, con: .04, clar: .16, hdr: .5, sat: .95, sh: [.014, .009, .004], hi: [.014, .01, -.006], fade: .026, bloom: .26, grain: .008, vig: .05, gam: .95 },
  skin: { name: '暖肤胶片', bgDark: .06, tint: [1.06, .99, .9], tintK: .25, key: .34, rim: .3, blur: .75, con: .11, clar: .24, hdr: .4, sat: 1.03, sh: [.008, .006, .012], hi: [.03, .016, -.016], fade: .02, bloom: .2, hal: .12, grain: .02, vig: .12 },
  green: { name: '清绿胶片', lift: .2, tint: [.92, 1.05, .95], tintK: .32, key: .3, rim: .24, blur: .75, con: .07, clar: .22, hdr: .5, sat: .93, sh: [-.01, .018, .01], hi: [.01, .016, -.004], fade: .028, bloom: .18, grain: .018, vig: .08, teal: .15 },
  vivid: { name: '浓郁旅行', bgDark: .12, key: .42, rim: .32, blur: .6, con: .22, clar: .42, hdr: .55, sat: 1.14, sh: [-.008, 0, .014], hi: [.018, .008, -.012], fade: .004, bloom: .1, grain: .008, vig: .16 },
  sea: { name: '海盐蓝', lift: .26, tint: [.9, 1, 1.1], tintK: .34, key: .3, rim: .3, blur: .65, con: .08, clar: .24, hdr: .5, sat: 1, sh: [-.012, .006, .03], hi: [.02, .01, -.004], fade: .02, bloom: .22, grain: .01, vig: .04, gam: .96 },
  pink: { name: '樱花粉', lift: .32, tint: [1.08, .96, 1.02], tintK: .34, key: .24, rim: .24, blur: .85, con: .04, clar: .16, hdr: .5, sat: .97, sh: [.016, .002, .016], hi: [.02, .004, .01], fade: .026, bloom: .3, haze: .07, hazeC: [1, .88, .92], grain: .008, vig: 0, gam: .95 },
  coffee: { name: '咖啡棕', bgDark: .2, bgSat: .72, tint: [1.08, .94, .78], tintK: .48, key: .46, rim: .38, rimC: [1, .84, .62], blur: .85, con: .16, clar: .3, hdr: .35, sat: .86, sh: [.014, .005, -.008], hi: [.032, .016, -.024], fade: .024, bloom: .2, hal: .14, grain: .022, vig: .2 },
  neon: { name: '夜色霓虹', bgDark: .04, bgSat: 1.22, key: .46, rim: .6, rimC: [1, .62, .72], blur: 1, con: .15, clar: .3, hdr: .45, sat: 1.08, sh: [.004, -.008, .034], hi: [.028, .004, .01], fade: .012, bloom: .42, hal: .38, grain: .022, vig: .16 },
  faded: { name: '褪色旧梦', bgSat: .76, tint: [1.04, 1, .87], tintK: .34, key: .3, rim: .2, blur: .5, con: .03, clar: .2, hdr: .4, sat: .8, sh: [.02, .016, .02], hi: [.014, .01, -.022], fade: .07, bloom: .2, grain: .034, vig: .15 },
  instant: { name: '立拍相纸', tint: [.98, 1.03, .93], tintK: .25, key: .36, rim: .2, blur: .45, con: .15, clar: .2, hdr: .3, sat: .93, sh: [0, .014, .024], hi: [.034, .022, -.02], fade: .046, bloom: .32, hal: .1, grain: .026, vig: .28, gam: .95 },
  noir: { name: '浓黑白', bgDark: .5, key: .85, rim: .8, rimC: [1, 1, 1], blur: .9, con: .42, clar: .55, hdr: .2, sat: 0, bw: 1, fade: .002, bloom: .1, grain: .036, vig: .34 },
  soft: { name: '柔光黑白', bgDark: -.04, lift: .24, key: .34, rim: .3, rimC: [1, 1, 1], blur: .8, con: .06, clar: .2, hdr: .5, sat: 0, bw: 1, fade: .036, bloom: .36, grain: .016, vig: .06, gam: .94 },
  mono: { name: '黑白人像', bgDark: .42, key: .7, rim: .6, rimC: [1, 1, 1], blur: .9, con: .24, clar: .45, hdr: .3, sat: 0, bw: 1, fade: .012, bloom: .14, grain: .024, vig: .26 },
  // ---- 人像
  peach: { name: '蜜桃', lift: .1, tint: [1.06, .99, .95], tintK: .18, key: .1, rim: .06, blur: .48, con: .06, clar: .16, hdr: .32, sat: 1.03, sh: [.014, .004, .008], hi: [.024, .008, -.002], fade: .018, bloom: .16, grain: .004, vig: .03, face: .02 },
  cream: { name: '冷白皮', lift: .1, tint: [.97, 1, 1.05], tintK: .16, key: .08, rim: .05, blur: .46, con: .07, clar: .18, hdr: .34, sat: .93, sh: [-.002, .004, .014], hi: [-.004, .004, .012], fade: .014, bloom: .14, grain: .003, vig: .03, face: .04 },
  rose: { name: '玫瑰豆沙', bgDark: .05, tint: [1.05, .97, .98], tintK: .2, key: .12, rim: .08, blur: .5, con: .1, clar: .2, hdr: .26, sat: .95, sh: [.014, .001, .01], hi: [.018, .006, .002], fade: .018, bloom: .14, grain: .008, vig: .09 },
  glow: { name: '柔光人像', lift: .12, tint: [1.03, 1, .96], tintK: .14, key: .1, rim: .12, blur: .6, con: .03, clar: .08, hdr: .3, sat: .97, sh: [.01, .006, .006], hi: [.014, .008, -.004], fade: .02, bloom: .38, hal: .05, grain: .003, vig: .04, face: .02 },
  grey: { name: '高级灰', bgSat: .82, tint: [.98, 1, 1.02], tintK: .12, key: .12, rim: .06, blur: .46, con: .12, clar: .22, hdr: .28, sat: .8, sh: [0, .003, .008], hi: [.004, .003, 0], fade: .024, bloom: .1, grain: .008, vig: .1 },
  // ---- 胶片
  sun200: { name: '日光负片', tint: [1.04, 1.02, .9], tintK: .18, key: .1, blur: .4, con: .12, clar: .24, hdr: .3, sat: 1.05, sh: [-.002, .012, .008], hi: [.024, .018, -.016], fade: .022, bloom: .14, hal: .05, grain: .024, vig: .08, teal: .1 },
  portra: { name: '柔肤负片', lift: .08, tint: [1.04, 1, .94], tintK: .16, key: .1, rim: .05, blur: .48, con: .04, clar: .15, hdr: .36, sat: .94, sh: [.006, .008, .012], hi: [.02, .012, -.006], fade: .028, bloom: .16, grain: .014, vig: .04 },
  ekta: { name: '青调正片', bgDark: .06, tint: [.94, 1, 1.03], tintK: .18, key: .12, blur: .4, con: .15, clar: .3, hdr: .3, sat: 1.04, sh: [-.014, .006, .02], hi: [.016, .01, -.01], fade: .012, bloom: .1, grain: .012, vig: .12, teal: .3 },
  tung: { name: '夜灯负片', tint: [.94, .98, 1.08], tintK: .2, key: .12, rim: .1, blur: .6, con: .1, clar: .24, hdr: .34, sat: 1.04, sh: [-.008, .004, .03], hi: [.03, .012, -.018], fade: .02, bloom: .26, hal: .26, grain: .022, vig: .12 },
  expire: { name: '过期胶卷', bgSat: .86, tint: [1.05, 1.02, .88], tintK: .26, key: .1, blur: .35, con: .05, clar: .2, hdr: .28, sat: .82, sh: [.02, .004, .022], hi: [.02, .02, -.024], fade: .05, bloom: .18, hal: .1, grain: .036, vig: .16 },
  summer: { name: '夏日胶卷', lift: .08, tint: [1, 1.01, .97], tintK: .12, key: .1, blur: .4, con: .1, clar: .24, hdr: .34, sat: 1.1, sh: [-.008, .012, .016], hi: [.022, .014, -.014], fade: .02, bloom: .18, hal: .06, grain: .02, vig: .05 },
  // ---- CCD
  ccdp: { name: 'CCD 粉调', lift: .08, tint: [1.05, .97, 1.03], tintK: .18, key: .05, rim: 0, blur: .22, con: .12, clar: .26, hdr: .22, sat: 1.02, sh: [.008, -.002, .018], hi: [.018, .002, .01], fade: .018, bloom: .24, grain: .016, vig: .06, face: .03 },
  ccdg: { name: 'CCD 青绿', tint: [.93, 1.03, 1], tintK: .2, key: .05, rim: 0, blur: .22, con: .14, clar: .28, hdr: .22, sat: 1.02, sh: [-.014, .012, .012], hi: [.004, .012, .002], fade: .016, bloom: .2, grain: .02, vig: .1, face: .02 },
  ccdn: { name: 'CCD 夜闪', bgDark: .42, bgSat: .9, tint: [.94, .98, 1.1], tintK: .2, key: .03, rim: 0, blur: .18, con: .22, clar: .32, hdr: .08, sat: 1.06, sh: [-.004, 0, .024], hi: [.014, .008, .01], fade: .01, bloom: .22, hal: .1, grain: .03, vig: .28, face: .05 },
  // ---- 日系
  soda: { name: '汽水蓝', lift: .18, tint: [.92, 1, 1.08], tintK: .24, key: .08, blur: .4, con: .05, clar: .18, hdr: .4, sat: 1.02, sh: [-.006, .01, .028], hi: [.004, .008, .004], fade: .024, bloom: .2, grain: .006, vig: 0, face: .02 },
  matcha: { name: '抹茶', lift: .14, tint: [.96, 1.04, .94], tintK: .22, key: .08, blur: .42, con: .04, clar: .17, hdr: .38, sat: .92, sh: [-.002, .016, .008], hi: [.008, .014, -.006], fade: .028, bloom: .18, grain: .01, vig: .02 },
  snow: { name: '初雪', lift: .2, bgSat: .86, tint: [.97, 1, 1.05], tintK: .18, key: .06, blur: .42, con: .03, clar: .16, hdr: .42, sat: .86, sh: [.002, .006, .016], hi: [0, .004, .01], fade: .024, bloom: .24, grain: .004, vig: 0, face: .03 },
  // ---- 电影
  blockb: { name: '青橙大片', bgDark: .14, tint: [.82, .99, 1.07], tintK: .24, key: .16, rim: .14, rimC: [1, .86, .68], blur: .6, con: .14, clar: .28, hdr: .3, sat: 1.02, sh: [-.022, .006, .03], hi: [.032, .012, -.026], fade: .014, bloom: .16, grain: .01, vig: .16, teal: .45 },
  hknight: { name: '港夜霓虹', bgDark: .08, bgSat: 1.14, tint: [1.02, .96, 1.06], tintK: .16, key: .14, rim: .14, rimC: [1, .6, .66], blur: .6, con: .15, clar: .26, hdr: .32, sat: 1.1, sh: [.008, -.006, .028], hi: [.036, .004, -.01], fade: .016, bloom: .34, hal: .34, grain: .02, vig: .18 },
  candy: { name: '复古糖果', lift: .08, tint: [1.07, 1, .92], tintK: .22, key: .08, blur: .3, con: .09, clar: .24, hdr: .34, sat: 1.12, sh: [.014, .004, .006], hi: [.02, .014, -.014], fade: .024, bloom: .14, grain: .008, vig: .04 },
  dusk: { name: '蓝调时刻', bgDark: .1, tint: [.88, .96, 1.14], tintK: .28, key: .14, rim: .12, rimC: [1, .8, .6], blur: .55, con: .11, clar: .22, hdr: .32, sat: .98, sh: [-.012, .002, .034], hi: [.024, .008, -.012], fade: .018, bloom: .2, hal: .08, grain: .01, vig: .14 },
  drama: { name: '剧情片', bgDark: .16, bgSat: .74, tint: [.97, 1.01, .98], tintK: .18, key: .18, rim: .1, blur: .5, con: .17, clar: .32, hdr: .24, sat: .74, sh: [-.006, .006, .008], hi: [.014, .01, -.01], fade: .02, bloom: .1, grain: .018, vig: .2, teal: .2 },
  // ---- 风景
  forest: { name: '森林绿', bgSat: .96, key: .1, blur: .3, con: .12, clar: .34, hdr: .46, sat: 1, sh: [-.014, .01, .008], hi: [.014, .014, -.014], fade: .012, bloom: .1, grain: .008, vig: .12, teal: .5 },
  ocean: { name: '海岛蓝', lift: .08, tint: [.94, 1.01, 1.06], tintK: .12, key: .1, blur: .3, con: .11, clar: .3, hdr: .44, sat: 1.12, sh: [-.016, .006, .022], hi: [.012, .01, -.004], fade: .008, bloom: .12, grain: .004, vig: .05, teal: .3 },
  autumn: { name: '秋日橘', tint: [1.1, 1, .84], tintK: .18, key: .12, blur: .35, con: .12, clar: .3, hdr: .36, sat: 1.06, sh: [.01, 0, -.002], hi: [.036, .014, -.03], fade: .014, bloom: .14, grain: .008, vig: .1 },
  sunset: { name: '晚霞', bgSat: 1.14, tint: [1.1, .95, .96], tintK: .2, key: .14, rim: .16, rimC: [1, .74, .5], blur: .4, con: .12, clar: .26, hdr: .4, sat: 1.1, sh: [.012, -.006, .024], hi: [.04, .008, -.022], fade: .01, bloom: .2, hal: .08, grain: .006, vig: .12 },
  city: { name: '城市冷灰', bgSat: .8, tint: [.95, 1, 1.05], tintK: .16, key: .12, blur: .35, con: .16, clar: .38, hdr: .34, sat: .84, sh: [-.01, .002, .016], hi: [.006, .006, .002], fade: .012, bloom: .08, grain: .01, vig: .14, teal: .15 },
  // ---- 黑白
  silver: { name: '银盐黑白', bgDark: .12, key: .2, rim: .14, rimC: [1, 1, 1], blur: .5, con: .2, clar: .36, hdr: .28, sat: 0, bw: 1, fade: .014, bloom: .1, grain: .04, vig: .18 },
  bwwarm: { name: '暖调黑白', bgDark: .06, key: .16, rim: .1, rimC: [1, 1, 1], blur: .5, con: .12, clar: .28, hdr: .34, sat: 0, bw: 1, warm: 1, sh: [.014, .006, -.006], hi: [.02, .01, -.014], fade: .026, bloom: .16, grain: .02, vig: .12 }
};
// 所有风格统一收着用：一眼看上去是好照片，不是滤镜
const CALM = { bgDark: .45, tintK: .7, lift: .55, key: .28, rim: .28, blur: .52, con: .6, clar: .5, hdr: .45, sun: .55, haze: .55, bloom: .65, vig: .55, grain: .65, hal: .7, teal: .7 };
const SOFT = { clar: .7, hdr: .6, lift: .7, grain: .5, con: .9, tintK: .9, key: .6, rim: .6, bloom: .8 }; for (const [k, L] of Object.entries(LOOKS)) if (k !== 'pro' && k !== 'clean') for (const q in SOFT) if (q in L && !(L.bw && (q === 'con' || q === 'key'))) L[q] *= SOFT[q]; for (const k of ['peach', 'cream', 'rose', 'glow', 'grey', 'airy', 'milk', 'pink', 'soda', 'snow', 'matcha', 'slide', 'ocean', 'city', 'golden', 'sea', 'vivid']) LOOKS[k].grain = 0;
const OLD = ['golden', 'cinema', 'airy', 'film', 'milk', 'skin', 'green', 'vivid', 'sea', 'pink', 'coffee', 'neon', 'faded', 'instant', 'noir', 'soft', 'mono'];
for (const [k, L] of Object.entries(LOOKS)) if (OLD.includes(k)) for (const q in CALM) if (q in L && !(L.bw && q === 'con')) L[q] *= CALM[q];

// 照着好看的成片配的：天更透、暗部更沉、背景颜色干净，皮肤不动
Object.assign(LOOKS, {
  clear: { name: '通透蓝天', bgDark: .05, sep: 1, tint: [.96, 1, 1.05], tintK: .06, key: .12, rim: .02, blur: .45, con: .135, clar: .15, hdr: .1, sat: 1.13, sh: [-.008, .002, .014], hi: [.004, .005, 0], fade: .004, bloom: .05, vig: .05, teal: .16 },
  castle: { name: '复古暖调', bgDark: .09, sep: 1, tint: [1.06, .98, .89], tintK: .15, key: .18, rim: .05, rimC: [1, .9, .76], blur: .45, con: .17, clar: .17, hdr: .07, sat: 1.05, sh: [-.006, .001, .014], hi: [.022, .01, -.018], fade: .01, bloom: .07, vig: .14, teal: .14 },
  bloomy: { name: '花海', bgDark: .02, sep: .6, tint: [1.03, .99, 1.02], tintK: .08, key: .14, rim: .03, blur: .45, con: .1, clar: .12, hdr: .1, sat: 1.1, sh: [.004, .002, .008], hi: [.01, .003, .003], fade: .008, bloom: .1, vig: .04, teal: .06 },
  bistro: { name: '小馆暖灯', bgDark: .1, sep: 1, tint: [1.07, .97, .86], tintK: .16, key: .2, rim: .04, rimC: [1, .84, .62], blur: .5, con: .145, clar: .15, hdr: .1, sat: 1.06, sh: [.004, -.002, .004], hi: [.022, .009, -.018], fade: .008, bloom: .11, hal: .05, vig: .16 },
  river: { name: '江边清冷', bgDark: .05, sep: 1, tint: [.95, 1, 1.05], tintK: .12, key: .15, rim: .03, blur: .45, con: .12, clar: .14, hdr: .1, sat: .95, sh: [-.006, .003, .016], hi: [.006, .004, .002], fade: .008, bloom: .05, vig: .09, teal: .2 },
  shade: { name: '剪影', bgDark: 0, tintK: 0, key: 0, rim: 0, blur: 0, con: .22, clar: .1, hdr: 0, sat: 1.18, sh: [.004, -.004, .012], hi: [.03, .01, -.02], fade: .004, bloom: .1, vig: .08, sil: 1 }
});
/** 按场景推荐三种，第一种就是拍完直接用的 */
export const rankLooks = p => { // 第一种直接用：有层次、人突出、皮肤自然
  const s = p.st; if (s.bgMean < .26) return ['pro', 'bistro', 'cinema']; if (s.warm > 1.32 && s.bgMean > .3) return ['pro', 'castle', 'golden'];
  if (s.nature > .25) return s.bgMean > .55 ? ['pro', 'clear', 'airy'] : ['pro', 'clear', 'green']; if (s.warm < .86) return ['pro', 'river', 'clear'];
  return s.bgMean > .55 ? ['pro', 'clear', 'milk'] : ['pro', 'castle', 'skin'];
};
/** 分类 */
export const CATS = [['大片', ['pro', 'clear', 'castle', 'bloomy', 'bistro', 'river', 'shade']], ['人像', ['clean', 'milk', 'skin', 'peach', 'cream', 'rose', 'glow', 'grey', 'pink']], ['胶片', ['film', 'portra', 'sun200', 'gold', 'nega', 'chrome', 'ekta', 'green', 'summer', 'tung', 'expire', 'faded', 'instant']], ['CCD', ['ccd', 'ccdc', 'ccdw', 'ccdp', 'ccdg', 'ccdn']], ['日系', ['airy', 'soda', 'sea', 'matcha', 'snow']], ['电影', ['cinema', 'blockb', 'golden', 'dusk', 'hknight', 'neon', 'coffee', 'candy', 'drama']], ['风景', ['slide', 'vivid', 'ocean', 'forest', 'autumn', 'sunset', 'city']], ['黑白', ['mono', 'silver', 'soft', 'bwwarm', 'noir']]];
/** 喜欢的风格排最前面 */
export const FAV = { auto: ['自动', []], natural: ['自然', ['pro', 'clean', 'nega']], film: ['胶片', ['portra', 'sun200', 'film']], ccd: ['CCD', ['ccd', 'ccdc', 'ccdw']], japan: ['日系', ['airy', 'soda', 'milk']], movie: ['电影', ['blockb', 'dusk', 'golden']], bw: ['黑白', ['mono', 'soft', 'noir']] };
export const autoLook = p => rankLooks(p)[0];

// 脸有多亮：取偏亮的那部分，墨镜、口罩、刘海不算
const pct = d => { const v = []; for (let k = 0; k < d.length; k += 4) v.push((d[k] * .3 + d[k + 1] * .59 + d[k + 2] * .11) / 255); v.sort((a, b) => a - b); return v[v.length * .7 | 0]; };
/** 准备一次，就能快速出所有风格。H 是工作高度：缩略图用小的，成片用大的 */
export function stage(lab, p, set, H) {
  const full = lab.render(p, { style: 'none', amt: 0, blur: 0, beauty: set.beauty * (p.crew > 2 ? .75 : 1), shine: set.shine || 0, bag: set.bag || 0, lip: set.lip || 0 }), k = Math.min(1, H / full.height), w = Math.round(full.width * k), h = Math.round(full.height * k);
  const b0 = k < 1 ? mk(w, h) : full; if (k < 1) { const x = ctx2(b0); x.imageSmoothingQuality = 'high'; x.drawImage(full, 0, 0, w, h); full.width = 0; }
  const tmp = [], T = (a, b) => { const t = GL.target(a, b); tmp.push(t); return t; }, X = (c, m) => { const t = GL.tex(c, m); tmp.push(t); return t; };
  const blank = mk(2, 2); ctx2(blank).fillRect(0, 0, 2, 2);
  const s = X(b0); b0.width = 0; const al = X(p.alpha || blank), g = X(p.guard || blank), dep = X(p.D), sk0 = X(p.A);
  const gs = (src, a, b, r) => { const x = GL.target(a, b), y = T(a, b); GL.draw('blur', { s: src, d: [r / w, 0] }, x); GL.draw('blur', { s: x.t, d: [0, r / h] }, y); GL.free(x); return y; };
  const fhh = p.f ? p.f.fh / p.t0.height * h : h * .1, sk1 = gs(sk0, w / 4, h / 4, fhh * .1), sk = gs(sk1.t, w / 4, h / 4, fhh * .1).t; // 皮肤范围的边要很软，不然会看到一圈脸的轮廓
  const pre = T(w / 4, h / 4); GL.draw('bgpre', { s, g }, pre);
  const p1 = gs(pre.t, w / 4, h / 4, h * .03), p2 = gs(p1.t, w / 8, h / 8, h * .1), p2b = gs(p2.t, w / 8, h / 8, h * .1), p3 = gs(p2b.t, w / 16, h / 16, h * .3), p3b = gs(p3.t, w / 16, h / 16, h * .4);
  const fi = T(w / 4, h / 4); GL.draw('fill', { p1: p1.t, p2: p2b.t, p3: p3b.t, avg: [.3, .27, .26] }, fi);
  const f = T(w, h); GL.draw('fg', { s, al, fi: fi.t }, f);
  const a1 = gs(al, w / 2, h / 2, h * .009), a2x = gs(al, w / 4, h / 4, h * .045), a2 = gs(a2x.t, w / 4, h / 4, h * .05);
  const half = T(w / 2, h / 2); GL.draw('copy', { s }, half);
  // 人在哪、头在哪、哪边空
  const person = p.alpha ? 1 : 0, W0 = p.t0.width, H0 = p.t0.height, head = p.mid && p.f ? [p.mid[0], p.mid[1], p.f.fh / H0] : p.f ? [p.f.pt[168][0] / W0, p.f.pt[168][1] / H0, p.f.fh / H0] : p.body ? [p.body.eye.x / W0, p.body.eye.y / H0, p.body.d * 3.2 / H0] : [.5, .4, .1];
  let freeL = .5, freeR = .5, cloth = [.4, .4, .4]; if (p.alpha) {
    const c = mk(48, 64), x = ctx2(c, 1); x.drawImage(p.alpha, 0, 0, 48, 64); const d = x.getImageData(0, 0, 48, 64).data; let l = 0, r = 0; for (let y = 0; y < 40; y++) for (let q = 0; q < 48; q++) (q < 24 ? l += d[(y * 48 + q) * 4] : r += d[(y * 48 + q) * 4]); freeL = 1 - l / (255 * 24 * 40); freeR = 1 - r / (255 * 24 * 40);
    const c2 = mk(1, 1), y2 = ctx2(c2, 1); const cy = clamp(head[1] + head[2] * 1.9, 0, .9); y2.drawImage(p.t0, W0 * clamp(head[0] - .08, 0, .8), H0 * cy, W0 * .16, H0 * .1, 0, 0, 1, 1); cloth = [...y2.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v / 255);
  }
  const real = p.side || 0, side = Math.abs(real) > .25 ? Math.sign(real) : p.st?.bright ? Math.sign(p.st.bright[0] - head[0]) || 1 : freeR >= freeL ? 1 : -1, feet = p.body?.hasFeet && p.body.footY < H0 * .995 ? p.body : null;
  let face = null; if (p.f) { const X = p.f.pt.map(t => t[0] / W0), Y = p.f.pt.map(t => t[1] / H0), x0 = Math.min(...X), y0 = Math.min(...Y), fw = Math.max(...X) - x0, fh = Math.max(...Y) - y0; face = { x: x0 + fw * .22, y: y0 + fh * .2, w: fw * .56, h: fh * .62, goal: 0 }; const m = mk(40, 48), mx = ctx2(m, 1); mx.drawImage(p.t0, clamp(face.x, 0, .95) * W0, clamp(face.y, 0, .95) * H0, face.w * W0, face.h * H0, 0, 0, 40, 48); face.goal = faceGoal(pct(mx.getImageData(0, 0, 40, 48).data), p.st.bgMean); }
  return { face, mess: p.mess ?? .5, fine: p.fine !== false, bgL: p.st?.bgMean ?? .4, blown: p.st?.blown || 0, w, h, s, al, g, dep, sk, fi, f, a1, a2, half, T, gs, person, head, side, cloth, feet, W0, H0, tmp, blurs: {}, free() { GL.free(...tmp); } };
}

const boke = (q, k, hasFeet) => q.blurs[k] ||= (() => { const t = q.T(q.w / 2, q.h / 2); GL.draw('bokeh', { s: q.half.t, a: q.g, dep: q.dep, px: [1 / q.w, 1 / q.h], R: q.person * q.h * .036 * k * (hasFeet ? .7 : 1) }, t); return t; })();

export function paintLook(q, key, set = {}) {
  if (set.sil && key === 'pro') key = 'shade';
  const L = { ...base, ...LOOKS[key] }; if (!q.person && !['slide', 'ocean', 'forest', 'autumn', 'sunset', 'city'].includes(key)) Object.assign(L, { bgDark: L.bgDark * .25, tintK: L.tintK * .75, hdr: L.hdr * .5, clar: L.clar * .4, con: L.con * .45, vig: L.vig * .7, sun: L.sun * .5, haze: L.haze * .5 }); if (L.sep && q.person && q.face) L.bgDark += clamp((q.bgL - q.face.goal + .06) * .4, 0, .08) * L.sep; const wh = clamp((q.blown - .08) / .2, 0, 1); // 大片感：人是画面里最显眼的，背景比人暗一点、安静一点
  if (wh) { if (L.bgDark > 0) L.bgDark *= 1 - .9 * wh; L.vig *= 1 - .7 * wh; L.hdr *= 1 - .75 * wh; } // 天空已经过曝成白的：不压暗，压了只会发灰
  if (q.person && !q.fine) { L.blur *= .4; if (L.bgDark > 0) L.bgDark *= .4; L.rim = 0; L.key *= .5; } // 发丝级抠图没载入：虚化和压暗都收着，免得人边上一圈毛边
  const amt = clamp((set.amt ?? .8) / .8, 0, 1.25); for (const k of ['con', 'fade', 'bloom', 'grain', 'vig', 'teal', 'hal']) L[k] *= amt; for (const k of ['sh', 'hi']) L[k] = L[k].map(v => v * amt); L.sat = 1 + (L.sat - 1) * amt; L.gam = 1 + (L.gam - 1) * amt; L.bw = Math.min(1, L.bw * amt * 1.25); // 强度拉到 0 就是原来的颜色
  const { w, h, head, side } = q, sx = clamp(head[0] + side * (.2 + head[2] * .55), .04, .96), sun = [sx, 1 - clamp(head[1] - head[2] * .55, .04, .9)];
  const a = q.T(w, h), rel = (x, y) => [x, y], near = clamp((head[2] - .09) / .16, 0, 1), auto = near * (.05 + .5 * q.mess), bk = boke(q, +(clamp(L.blur / .5 * ((set.blur ?? .5) <= .5 ? auto * (set.blur ?? .5) / .5 : auto + (1 - auto) * (set.blur - .5) / .5), 0, 1.5)).toFixed(2), !!q.feet);
  GL.draw('scene', {
    f: q.f.t, s: q.s, bo: bk.t, fi: q.fi.t, g: q.g, a1: q.a1.t, a2: q.a2.t, S: [w, h], ctr: [head[0], 1 - head[1] - head[2] * .5], person: q.person,
    bgDark: L.bgDark * amt, bgSat: L.bgSat, bgFill: L.bgFill, tint: L.tint, tintK: L.tintK * amt, lift: L.lift, keyD: rel(side * .75, .62), keyK: L.key * amt, rimD: rel(side * .82, .57), rimK: L.rim * amt, rimW: .006, rimC: L.rimC,
    sun, sunK: L.sun * amt, sunR: L.sunR, sunC: L.sunC, hazeK: L.haze * amt, hazeC: L.hazeC, wrap: L.sil ? 0 : L.wrap, dark: L.sil ? .86 * Math.min(1, amt) * clamp((q.bgL - .28) / .2, 0, 1) : 0
  }, a);
  if (q.once) GL.free(q.f, q.s); // 只出一张：用过的大图马上还
  const br = q.T(w / 8, h / 8); GL.draw('bright', { s: a.t }, br); const bl = q.gs(br.t, w / 8, h / 8, h * .03), bl2 = q.gs(bl.t, w / 8, h / 8, h * .03), out = q.T(w, h);
  const c8 = q.T(w / 8, h / 8); GL.draw('copy', { s: a.t }, c8); const cl = q.gs(c8.t, w / 8, h / 8, h * .028);
  const fin = { s: a.t, fi: q.fi.t, cl: cl.t, clar: L.clar * amt, hdr: L.hdr * amt, bl: bl2.t, al: q.al, sk: q.sk, S: [w, h], ctr: [head[0], 1 - head[1]], person: q.person, con: L.con, sat: L.sat, fade: L.fade, bloom: L.bloom, grain: L.grain, vig: L.vig, bw: L.bw, teal: L.teal, hal: L.hal, gam: L.gam, sh: L.sh, hi: L.hi, ex: 1, wt: set.white || 0, keepK: L.keep ?? .55, fr: Math.max(.05, head[2] * 1.5) };
  // 修完量一下脸，不够亮就补，再量，直到够亮
  if (q.face && q.person && !L.sil) { const F = q.face, goal = clamp(F.goal + (L.face || 0) * amt + (set.white || 0) * .05 + ((set.face ?? .5) - .5) * .3, .16, .8), sw = Math.round(w / 4), sh2 = Math.round(h / 4), t = q.T(sw, sh2), bw = Math.max(4, Math.min(40, F.w * sw | 0)), bh = Math.max(4, Math.min(48, F.h * sh2 | 0)), m = mk(bw, bh), mx = ctx2(m, 1); let e = 1, prev = null;
    for (let i = 0; i < 4; i++) { GL.draw('finish', { ...fin, grain: 0, ex: e }, t); GL.draw('copy', { s: t.t }, { w: sw, h: sh2 }); mx.drawImage(GL.canvas, clamp(F.x, 0, .95) * sw, clamp(F.y, 0, .95) * sh2, F.w * sw, F.h * sh2, 0, 0, bw, bh); const now = clamp(pct(mx.getImageData(0, 0, bw, bh).data), .03, .97); if (Math.abs(now - goal) < .01) break; e = clamp(e * Math.pow(Math.log(goal) / Math.log(now), .9), .55, 1.3); }
    fin.ex = e; }
  GL.draw('finish', fin, out); if (set.swap && q.person && q.fine) { const t = q.T(w, h), sm = q.gs(out.t, w / 2, h / 2, h * .0055), al = q.gs(q.al, w / 2, h / 2, h * .006); GL.draw('swap', { s: out.t, b: sm.t, a: al.t }, t); GL.draw('copy', { s: t.t }, out); }
  if (q.once) GL.free(a, bk); GL.draw('copy', { s: out.t }, { w, h }); if (q.once) GL.free(out); const c = mk(w, h); ctx2(c).drawImage(GL.canvas, 0, 0); if (q.once) GL.idle();
  return c;
}
