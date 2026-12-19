// All WGSL. COMMON is prepended to every scene shader.
const COMMON = /*wgsl*/`
struct G { vp:mat4x4f, svp:mat4x4f, cam:vec4f, fx:vec4f, rx:vec4f, uy:vec4f, sun:vec4f, res:vec4f, ms:vec4f };
// cam = position, time. res = width, height, 1/width, 1/height. ms = focus distance, is-mirror-pass, unused, unused.
@group(0) @binding(0) var<uniform> g:G;
const AZR = 4.538; const ELR = .96;
fn C(r:f32,gg:f32,b:f32)->vec3f { return pow(vec3f(r,gg,b),vec3f(2.2)); }
fn sat(x:f32)->f32 { return clamp(x,0.,1.); }
fn lum(c:vec3f)->f32 { return dot(c,vec3f(.25,.65,.1)); }
// smoothstep with low > high is undefined on some drivers, and many calls here use it that way.
fn sst(a:f32,b:f32,x:f32)->f32 { let t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
// Per-pixel random number. Integer maths: sin() of a large number is only a rough guess on some mobile chips and draws stripes.
fn hash(p:vec2f)->f32 { var h=vec2u(vec2i(p))*vec2u(1597334677u,3812015801u); var n=(h.x^h.y)*1597334677u; n^=n>>15u; n*=2246822519u; return f32(n>>8u)/16777216.; }
// One NaN or infinite pixel would be spread over the whole screen by the blur and glow passes, so no pass may write one.
// The test looks at the bits because drivers may optimise x!=x away, and min() or clamp() may hand a NaN on.
fn ok(x:f32)->f32 { return select(x,0.,(bitcast<u32>(x)&0x7f800000u)==0x7f800000u); }
fn safe(c:vec4f,hi:f32)->vec4f { return vec4f(clamp(vec3f(ok(c.r),ok(c.g),ok(c.b)),vec3f(0.),vec3f(hi)),ok(c.a)); }
fn h1(n:f32)->f32 { return fract(sin(n*127.1)*43758.5453); }
`;

const SCENE = COMMON + /*wgsl*/`
@group(1) @binding(0) var sr:sampler;
@group(1) @binding(1) var sc:sampler;
@group(1) @binding(2) var ss:sampler_comparison;
@group(1) @binding(3) var shadowT:texture_depth_2d;
@group(1) @binding(4) var cloudT:texture_2d<f32>;
@group(1) @binding(5) var panoT:texture_2d<f32>;
@group(1) @binding(6) var noiseT:texture_2d<f32>;
@group(1) @binding(7) var shoreT:texture_2d<f32>;
fn nz(p:vec2f)->vec4f { return textureSampleLevel(noiseT,sr,p,0.); }

fn skyBase(d:vec3f)->vec3f {
  let e=max(d.y,0.); let sd=max(dot(d,g.sun.xyz),0.);
  let az=dot(normalize(d.xz+vec2f(1e-5)),normalize(g.sun.xz));
  var c=mix(C(.99,.88,.74),C(.74,.88,.94),sst(0.,.17,e));
  c=mix(c,C(.45,.70,.90),sst(.10,.36,e));
  c=mix(c,C(.22,.47,.78),sst(.28,.85,e));
  c=mix(c,C(.93,.82,.86),(1.-sst(0.,.15,e))*sat(.75-.85*az));
  c=mix(c,C(1.,.89,.76),pow(sd,30.)*.60); return c+C(1.,.80,.50)*(pow(sd,8.)*.07+pow(sd,70.)*.24+pow(sd,600.)*.8);
}
fn skyUV(d:vec3f)->vec2f { return vec2f(atan2(d.x,-d.z)/AZR+.5, asin(clamp(d.y,-1.,1.))); }
var<private> disc:f32=1.;
fn sky(d0:vec3f)->vec3f {
  let d=normalize(d0); var c=skyBase(d); let q=skyUV(d); let sd=max(dot(d,g.sun.xyz),0.);
  // Thin, wind-combed cirrus high up.
  let cq=d.xz/(d.y+.30);
  let cw=nz(cq*.16).rb; let ci=nz(vec2f(cq.x*.05+cq.y*.03,cq.y*.30-cq.x*.09)+cw*.07+g.cam.w*.00008).g*.65+nz(vec2f(cq.x*.16,cq.y*.95-cq.x*.3)+cw*.12).g*.35;
  c=mix(c,vec3f(1.02,1.,.98),sst(.50,.80,ci)*.42*sst(.10,.30,d.y));
  c+=vec3f(7.,6.,4.2)*sst(.99968,.99986,sd)*disc;
  // Baked cumulus: r = direct light, g = height shade, b = distance, a = cover.
  var uv=vec2f(q.x+.012*sin(g.cam.w*.004),1.-q.y/ELR);
  uv+=(nz(uv*vec2f(14.,4.)).gr-.5)*vec2f(.0011,.0035);
  let k=textureSampleLevel(cloudT,sc,uv,0.);
  if(k.a>.003){
    let l=k.rgb/k.a; let t=sst(.10,.46,l.r);
    var cc=mix(C(.60,.70,.88),C(.74,.79,.93),l.g);
    cc=mix(cc,mix(C(.79,.82,.93),C(.91,.88,.92),l.g),t); cc=mix(cc,C(1.,.965,.92),sst(.50,.84,l.r));
    cc+=C(1.,.80,.58)*(pow(sd,10.)*.28+(1.-k.a)*pow(sd,6.)*.9);
    cc=mix(cc,skyBase(normalize(vec3f(d.x,max(d.y*.6,.02),d.z)))*1.02,sat(l.b*.72));
    c=mix(c,cc,k.a);
  }
  let p=textureSampleLevel(panoT,sc,vec2f(q.x,1.-(q.y+.02)/.24),0.);
  let pc=pow(p.rgb/max(p.a,.004),vec3f(2.2));
  return mix(c,pc+C(1.,.8,.55)*pow(sd,9.)*.18,p.a);
}
fn fog(c:vec3f,w:vec3f)->vec3f {
  let v=w-g.cam.xyz; let r=length(v); let d=v/r; let sd=max(dot(d,g.sun.xyz),0.);
  let hz=mix(C(.80,.87,.92),C(1.,.90,.74),.25+.75*pow(sd,4.));
  let k=1.-exp(-max(r-6.,0.)*(.0022+.0030*exp(-max(w.y,0.)*.6)*sst(20.,90.,r)));
  return mix(c,hz,sat(k)*.86);
}
fn shadow(w:vec3f)->f32 {
  let p=g.svp*vec4f(w,1.); let u=vec2f(p.x*.5+.5,.5-p.y*.5); if(any(abs(p.xy)>vec2f(.99))){return 1.;}
  var s=0.; let z=p.z-.0012; let t=1./2048.;
  for(var i=0;i<4;i++){ let a=f32(i)*1.571+.6; s+=textureSampleCompareLevel(shadowT,ss,u+vec2f(cos(a),sin(a))*t*1.6,z); }
  return s*.25;
}
fn cloudShade(p:vec2f)->f32 { return mix(.60,1.,sst(.36,.56,nz(p*.011+vec2f(g.cam.w*.0016,0.)).r)); }
fn gust(p:vec2f)->f32 { return nz(p*vec2f(.020,.028)-vec2f(g.cam.w*.036,g.cam.w*.006)).r; }
fn sway(p:vec2f,ph:f32)->vec2f { let s=gust(p); let t=g.cam.w; return vec2f(.16+s*s*1.25+sin(t*2.6+ph+p.x*.6)*.10*(.4+s),.10*sin(t*1.9+ph*1.7+p.y*.5)); }
fn meadow(p:vec2f)->vec3f {
  let a=nz(p*.010+.13).r; let b=nz(p*.045+.37).r;
  var c=mix(C(.36,.54,.36),C(.58,.69,.37),sst(.28,.72,a));
  c=mix(c,C(.77,.78,.46),sst(.48,.78,b)*.70);
  return mix(c,C(.30,.50,.44),sst(.55,.25,b)*.55);
}
fn backlight(w:vec3f)->f32 { let d=normalize(w-g.cam.xyz); return .16+.84*pow(sat(dot(normalize(d.xz),normalize(g.sun.xz))*.5+.5),5.); }
const SH = vec3f(.53,.57,.88);
// centroid: at a multisampled edge the pixel centre can lie outside the triangle, where values are extrapolated without limit.
struct VO { @builtin(position) p:vec4f, @location(0) @interpolate(perspective,centroid) c:vec3f, @location(1) @interpolate(perspective,centroid) w:vec3f };
// Trees stay out of the near blur: their stored distance never falls below the near limit of coc().
fn outFar(w:vec3f,c:vec3f)->vec4f { let o=out(w,c); return vec4f(o.rgb,select(min(o.a,1./min(g.ms.x*.5,3.4)),1.,g.ms.y>.5)); }
fn out(w:vec3f,c:vec3f)->vec4f { if(g.ms.y>.5&&w.y<.0){discard;} return safe(vec4f(fog(c,w),select(1./max(distance(w,g.cam.xyz),.01),1.,g.ms.y>.5)),12.); }
`;

const TERRAIN = /*wgsl*/`
struct TO { @builtin(position) p:vec4f, @location(0) @interpolate(perspective,centroid) w:vec3f, @location(1) @interpolate(perspective,centroid) n:vec3f, @location(2) @interpolate(perspective,centroid) m:f32 };
@vertex fn vs(@location(0) p:vec3f,@location(1) n:vec3f,@location(2) m:f32)->TO { return TO(g.vp*vec4f(p,1.),p,n,m); }
@fragment fn fs(i:TO)->@location(0) vec4f {
  let p=i.w.xz; let f=nz(p*.33).g; let r=distance(i.w,g.cam.xyz);
  var c=meadow(p)*mix(.50+.22*f,.92,sst(8.,40.,r));
  let path=sst(.25,.75,i.m+(f-.5)*.5);
  c=mix(c,mix(C(.72,.62,.48),C(.86,.77,.62),nz(p*.8).g),path);
  c=mix(c,C(.74,.67,.56)*(.75+.4*f),sst(.30,.08,i.w.y));
  let s=shadow(i.w)*cloudShade(p); let b=backlight(i.w);
  c*=mix(SH*.62,vec3f(1.12,1.04,.86)*(.82+.55*b),s);
  // Fallen petals under the cherry tree.
  let q=p*9.; let id=floor(q); let h=hash(id); let o=fract(q)-.5-.28*vec2f(h1(h*91.)-.5,h1(h*47.)-.5);
  let near=exp(-dot(p-vec2f(-3.,-1.6),p-vec2f(-3.,-1.6))/34.);
  c=mix(c,C(1.,.82,.87)*mix(SH*.8,vec3f(1.05),s),step(h,near*.75)*(1.-sst(.13,.20,length(o*vec2f(1.,1.5))))*(1.-sst(9.,18.,r)));
  return out(i.w,c);
}`;

const GRASS = /*wgsl*/`
@vertex fn vs(@builtin(vertex_index) vi:u32,@location(0) a:vec4f,@location(1) b:vec4f)->VO {
  let bl=f32(vi/5u); let k=vi%5u; let s=f32(i32(k&1u)*2-1); let t=select(select(0.,.52,k>1u),1.,k>3u);
  let r1=h1(b.z+bl*3.1); let r2=h1(b.z*7.+bl); let an=a.w+bl*2.1+r1;
  let h=b.x*(.65+.6*r2); let d=vec2f(cos(an),sin(an));
  let toC=normalize(g.cam.xz-a.xz); let side=normalize(mix(vec2f(-d.y,d.x),vec2f(-toC.y,toC.x)*select(-1.,1.,dot(vec2f(-toC.y,toC.x),vec2f(-d.y,d.x))>0.),.75));
  let w=b.y*(1.+.5*r1)*select(select(.50,1.,k>1u),0.,k>3u);
  let wd=sway(a.xz,b.z*6.28); let base=a.xz+d*.05*b.w*r2*1.4+vec2f(r2-.5,r1-.5)*.10*b.w;
  let bend=(wd*.75+d*(.28+.35*r1))*h*t*t;
  let p=vec3f(base.x+bend.x+side.x*s*w,a.y+h*t*(1.-.16*t*length(wd)),base.y+bend.y+side.y*s*w);
  let m=meadow(a.xz); let sh=shadow(vec3f(a.x,a.y+h*.6,a.z))*cloudShade(a.xz); let bk=backlight(p);
  var c=m*mix(vec3f(.38,.47,.56),vec3f(1.10),t)*(.86+.28*r1);
  c=mix(c*SH*mix(.60,.85,t),c*mix(vec3f(.86,.94,.86),vec3f(1.40,1.18,.74),bk*t)*(.80+.75*bk*t),sh);
  c+=C(1.,.96,.70)*sat(wd.x-.62)*t*t*.16*sh*(.3+bk);
  return VO(g.vp*vec4f(p,1.),c,p);
}
@fragment fn fs(i:VO)->@location(0) vec4f { return out(i.w,i.c); }`;

// Flower kinds: 0 white daisy, 1 pink cosmos, 2 yellow, 3 violet spike.
const FLOWER = /*wgsl*/`
@vertex fn vs(@builtin(vertex_index) vi:u32,@location(0) a:vec4f,@location(1) b:vec4f)->VO {
  let wd=sway(a.xz,b.w*6.28); let h=b.x; let cr=normalize(vec3f(g.cam.z-a.z,0.,a.x-g.cam.x));
  let ln=wd*.42+(vec2f(h1(b.w*5.),h1(b.w*11.))-.5)*.42; let top=vec3f(a.x+ln.x*h,a.y+h,a.z+ln.y*h); let sz=b.y*sst(.25,1.5,distance(top,g.cam.xyz)); let spike=b.z>2.5;
  var p:vec3f; var c:vec3f; var glow=.6;
  if(vi<8u){
    let t=f32(vi>>1u)/3.; let q=vec3f(a.x+ln.x*h*t*t,a.y+h*t,a.z+ln.y*h*t*t); let px=distance(q,g.cam.xyz)*length(g.uy.xyz)*2.2*g.res.w;
    p=q+cr*(f32(vi&1u)-.5)*max(.0046*(1.-.45*t)*(sz/.025),px); c=C(.42,.58,.30)*mix(.55,1.,t);
  } else if(vi<56u){
    let k=vi-8u; let pt=f32(k/4u); let j=k%4u;
    let yaw=a.w; let tilt=.35+.5*h1(b.w*3.); let f=normalize(vec3f(cos(yaw)*tilt,.75,sin(yaw)*tilt)); let u=normalize(cross(f,vec3f(.1,0.,1.))); let v=cross(f,u);
    if(spike){
      // Pairs of pointed petals packed up the stem into a tapering ear.
      let m=f32(u32(pt)&1u)*2.-1.; let y=(pt+.6*h1(pt*5.+b.w*13.))/12.; let yt=1.-(1.-y)*min(sz*4.6/h,.5); let q=vec3f(a.x+ln.x*h*yt*yt,a.y+h*yt,a.z+ln.y*h*yt*yt);
      let an=m*(.95-.80*y)+(h1(pt*3.+b.w*17.)-.5)*.5; let dir=cr*sin(an)+vec3f(0.,cos(an),0.); let sd=cr*cos(an)-vec3f(0.,sin(an),0.);
      let o=array<vec2f,4>(vec2f(-.1,0.),vec2f(.45,-.25),vec2f(.45,.25),vec2f(1.,0.))[j]*sz*(1.15-.45*y)*(.8+.4*h1(pt*7.+b.w*9.));
      p=q+dir*o.x+sd*o.y; c=mix(C(.46,.40,.70),C(.80,.72,.91),sat(y*.5+f32(j)*.17))*(.86+.24*h1(pt+b.w*9.));
    } else {
      let an=min(pt,7.)*.7854+b.w; let dir=u*cos(an)+v*sin(an); let sd=u*-sin(an)+v*cos(an);
      let o=array<vec2f,4>(vec2f(.12,0.),vec2f(.76,-.31),vec2f(.76,.31),vec2f(1.05,0.))[j];
      p=top+(dir*o.x+sd*o.y+f*(.22*o.x*o.x-.1))*sz;
      c=select(select(C(1.,.98,.94),C(.97,.66,.76),b.z>.5),C(1.,.86,.40),b.z>1.5); c*=mix(.82,1.06,o.x);
    }
    glow=1.;
  } else {
    let j=vi-56u; p=top+(cr*(f32(j&1u)-.5)+vec3f(0.,f32(j>>1u)-.5,0.))*sz*.5+vec3f(0.,sz*.1,0.); c=C(.98,.78,.30); if(spike){p=top;}
  }
  let s=shadow(top)*cloudShade(a.xz); let bk=backlight(top);
  c=mix(c*SH*.80,c*vec3f(1.06,1.0,.90)*(.78+glow*.62*bk),s);
  return VO(g.vp*vec4f(p,1.),c,top);
}
@fragment fn fs(i:VO)->@location(0) vec4f { return out(i.w,i.c); }`;

const BARK = /*wgsl*/`
struct BO { @builtin(position) p:vec4f, @location(0) @interpolate(perspective,centroid) c:vec3f, @location(1) @interpolate(perspective,centroid) w:vec3f, @location(2) @interpolate(perspective,centroid) n:vec3f };
@vertex fn vs(@location(0) p:vec3f,@location(1) n:vec3f,@location(2) c:vec3f,@location(3) s:f32)->BO { return BO(g.vp*vec4f(p,1.),mix(C(c.x,c.y,c.z),C(.74,.50,.62),s),p,n); }
@fragment fn fs(i:BO)->@location(0) vec4f {
  let n=normalize(i.n); let v=normalize(g.cam.xyz-i.w); let a=atan2(n.x,n.z);
  let gr=nz(vec2f(a*.35+i.w.y*.05,i.w.y*.22)).g;
  let l=sst(.05,.22,dot(n,g.sun.xyz)+(gr-.5)*.5)*shadow(i.w+n*.04);
  var c=i.c*mix(.62,1.25,sst(.35,.65,gr))*mix(SH*1.05,vec3f(1.9,1.5,1.1),l);
  c+=C(1.,.78,.55)*pow(1.-sat(dot(n,v)),4.)*.35*(.3+sat(dot(-v,g.sun.xyz)));
  return outFar(i.w,c);
}`;

const LEAF = /*wgsl*/`
fn pos(vi:u32,a:vec4f,b:vec4f)->vec3f {
  let k=vi%4u; let q=f32(vi/4u); let sd=fract(b.w*61.7)*6.28+q*2.2; let n=normalize(b.xyz+vec3f(cos(sd),sin(sd*1.7),sin(sd))*.8);
  let u=normalize(cross(n,vec3f(.3,.2,1.))); let v=cross(n,u); let an=sd*3.; let d=u*cos(an)+v*sin(an); let e=v*cos(an)-u*sin(an);
  let o=array<vec2f,4>(vec2f(-1.,0.),vec2f(.1,-.72),vec2f(.1,.72),vec2f(1.,0.))[k];
  let wd=sway(a.xz,sd)*min(a.y*.018,.11)*(.6+.4*sin(g.cam.w*3.+sd));
  return a.xyz+(d*o.x+e*o.y+vec3f(cos(sd*2.),sin(sd*3.),sin(sd*2.))*.9)*a.w+vec3f(wd.x,-abs(wd.x)*.25,wd.y);
}
@vertex fn vs(@builtin(vertex_index) vi:u32,@location(0) a:vec4f,@location(1) b:vec4f)->VO {
  let p=pos(vi,a,b); let pink=b.w<1.; let sh=fract(b.w); let n=b.xyz; let r=fract(b.w*371.3);
  let l=dot(n,g.sun.xyz)*.30+n.y*.62+(sh-.60)*.85+(r-.5)*.10; let s=shadow(a.xyz+g.sun.xyz*.35);
  let lit=sst(-.12,.12,l)*mix(.75,1.,s); let hi=sst(.22,.50,l)*mix(.45,1.,s);
  var c:vec3f;
  if(pink){ c=mix(C(.73,.55,.70),C(.95,.75,.81),lit); c=mix(c,C(1.,.93,.92),hi); }
  else { c=mix(C(.18,.37,.38),C(.36,.56,.38),lit); c=mix(c,C(.66,.77,.45),hi); }
  let v=normalize(a.xyz-g.cam.xyz); let bk=pow(sat(dot(v,g.sun.xyz)),5.);
  c+=select(C(.75,.80,.25),C(1.,.72,.66),pink)*bk*(.10+.45*s*sh);
  return VO(g.vp*vec4f(p,1.),c,p);
}
@fragment fn fs(i:VO)->@location(0) vec4f { return outFar(i.w,i.c); }`;

const PETAL = /*wgsl*/`
@vertex fn vs(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->VO {
  let n=f32(ii); let r=fract(vec4f(.7548777,.5698403,.8191725,.6710436)*n+vec4f(0.,.3,.6,.1)+vec4f(h1(n),h1(n+31.),h1(n+57.),h1(n+83.))*.35); let t=g.cam.w; let B=vec3f(17.,6.5,15.);
  let f=fract(r.xyz+vec3f(t*(.045+.03*r.w),-t*(.045+.03*r.y),t*.012*(r.x-.3)));
  let wb=t*(1.4+r.w)+n; var q=(f-vec3f(.5,0.,.6))*B+vec3f(sin(wb)*.22+.5,.15+sin(wb*1.7)*.08,cos(wb*.9)*.22);
  let e=sst(0.,.06,f.x)*sst(1.,.94,f.x)*sst(0.,.05,f.y)*sst(1.,.9,f.y)*sst(1.,.95,f.z)*sst(.0,.05,f.z);
  let nr=sst(1.5,2.8,distance(q,g.cam.xyz)); let a=wb*1.3; let b=wb*.9+r.x*6.; let u=vec3f(cos(a),sin(a)*.6,sin(a)*.8); let v=normalize(cross(u,vec3f(cos(b),sin(b),.3)));
  let o=array<vec2f,6>(vec2f(-1.,0.),vec2f(-.25,-.66),vec2f(-.25,.66),vec2f(.72,-.62),vec2f(.72,.62),vec2f(.82,0.))[vi];
  let sz=(.016+.010*r.y)*e*nr; let nn=normalize(cross(u,v));
  let p=q+(u*o.x+v*o.y+nn*o.y*o.y*.5)*sz;
  let bk=pow(sat(dot(normalize(p-g.cam.xyz),g.sun.xyz)),4.); let c=mix(C(.90,.66,.76),C(1.,.86,.88),r.w)*(.80+.75*bk+.25*abs(nn.y));
  return VO(g.vp*vec4f(p,1.),c,p);
}
@fragment fn fs(i:VO)->@location(0) vec4f { return out(i.w,i.c); }`;

const SKY = /*wgsl*/`
struct S { @builtin(position) p:vec4f, @location(0) d:vec3f };
@vertex fn vs(@builtin(vertex_index) i:u32)->S { let q=vec2f(f32(i&1u)*4.-1.,f32(i>>1u)*4.-1.); return S(vec4f(q,0.,1.),g.fx.xyz+q.x*g.rx.xyz+q.y*g.uy.xyz); }
@fragment fn fs(i:S)->@location(0) vec4f { return safe(vec4f(sky(i.d),.0011),12.); }`;

const WATER = /*wgsl*/`
@group(2) @binding(0) var mirT:texture_2d<f32>;
struct WO { @builtin(position) p:vec4f, @location(0) @interpolate(perspective,centroid) w:vec3f };
@vertex fn vs(@builtin(vertex_index) i:u32)->WO { let w=vec3f((f32(i&1u)-.5)*2400.,0.,6.-f32(i>>1u)*1200.); return WO(g.vp*vec4f(w,1.),w); }
@fragment fn fs(i:WO)->@location(0) vec4f {
  let w=i.w; let v=w-g.cam.xyz; let r=length(v); let d=v/r; let t=g.cam.w; let sd=max(dot(d,g.sun.xyz),0.);
  let s0=(textureSampleLevel(shoreT,sc,w.xz/200.+.5,0.).r-.5)*10.; let dep=select(5.,-s0,all(abs(w.xz)<vec2f(99.)));
  // Two scrolling slope layers; calm and wind-ruffled patches alternate.
  let far=1./(1.+r*.030);
  let ruf=sst(.40,.62,nz(w.xz*vec2f(.0055,.016)+vec2f(t*.0020,.1)).r);
  let a=nz(w.xz*vec2f(.11,.16)+vec2f(t*.010,t*.006)).ba-.5; let b=nz(w.xz*vec2f(.47,.60)+vec2f(-t*.021,t*.017)).ab-.5;
  var n=(a*.020*sst(80.,12.,r)+b*.030*sst(15.,3.,r))*mix(.35,1.3,ruf)+(nz(w.xz*vec2f(.012,.05)+vec2f(t*.004,-t*.003)).ba-.5)*.012;
  let uv=i.p.xy*g.res.zw+n*vec2f(.5,1.2);
  var rd=reflect(d,normalize(vec3f(n.x,1.,n.y))); rd.y=abs(rd.y)+.004;
  disc=0.; var rfl=min(sky(rd),vec3f(1.6,1.45,1.2));
  // The sun's image is a soft column, pulled sideways by the ripples, instead of a clipped disc.
  let sx=dot(rd,normalize(vec3f(-g.sun.z,0.,g.sun.x)))+(nz(w.xz*vec2f(.30,1.4)+vec2f(t*.010,-t*.022)).g-.5)*.045; let sy=rd.y-g.sun.y;
  rfl+=vec3f(1.,.88,.66)*(exp(-sx*sx*2200.-sy*sy*130.)*1.5+exp(-sx*sx*260.-sy*sy*40.)*.25);
  let m=textureSampleLevel(mirT,sc,uv,0.); rfl=mix(rfl,m.rgb/max(m.a,.01),sat(m.a));
  let fr=mix(.30,1.,pow(1.-sat(-d.y),4.));
  var deep=mix(C(.40,.69,.68),C(.14,.42,.52),sst(0.,2.6,dep));
  deep=mix(deep,C(.80,.80,.68),sst(.55,.0,dep)*.6);
  var c=mix(deep,rfl*vec3f(.93,.98,1.),sat(fr*sst(-.1,.8,dep)+.1));
  c=mix(c,skyBase(normalize(vec3f(d.x,.45,d.z)))*.80,ruf*.42*(1.-far*.5));
  // Sun glitter.
  let gs=1./(1.+floor(log2(1.+r*.10)));  let gn=(nz(w.xz*vec2f(.9,1.3)*gs+vec2f(t*.05,-t*.035)).ba-.5)+(nz(w.xz*vec2f(.5,.7)*gs-vec2f(t*.03,t*.05)).ab-.5);
  let hv=normalize(g.sun.xyz-d); let sp=pow(sat(dot(normalize(vec3f(gn.x*.13,1.,gn.y*.26)),hv)),420.);
  c+=vec3f(1.,.86,.60)*sst(.35,.80,sp)*3.*sst(5.,16.,r)*sst(160.,30.,r)+vec3f(1.,.84,.58)*pow(sd,30.)*.12;
  // Shore line: a thin bright edge that breathes.
  let e=dep+.10*sin(t*.7+w.x*.8)+(nz(w.xz*.35+t*.01).g-.5)*.5; c=mix(c,vec3f(.95,.97,.93),(sst(.02,.07,e)-sst(.10,.20,e))*.55);
  return safe(vec4f(fog(c,w),1./r),12.);
}`;

// One-off bakes ---------------------------------------------------------------
const BAKE = COMMON + /*wgsl*/`
@group(1) @binding(0) var sr:sampler;
@group(1) @binding(1) var sc:sampler;
@group(1) @binding(2) var mapT:texture_2d<f32>;
@group(1) @binding(3) var n3:texture_3d<f32>;
@group(1) @binding(4) var n2:texture_2d<f32>;
struct S { @builtin(position) p:vec4f, @location(0) uv:vec2f };
@vertex fn vs(@builtin(vertex_index) i:u32)->S { let q=vec2f(f32(i&1u)*2.,f32(i>>1u)*2.); return S(vec4f(q.x*2.-1.,1.-q.y*2.,0.,1.),q); }
const BASE = 1.15;
fn dens(p:vec3f)->f32 {
  let T=textureSampleLevel(mapT,sc,p.xz/80.+.5,0.).r; if(T<.02){return -1.;}
  let n=textureSampleLevel(n3,sr,p*.145,0.); let m=textureSampleLevel(n3,sr,p*.52+.3,0.); let f=textureSampleLevel(n3,sr,p*1.7,0.);
  let b=n.g*.40+n.b*.25+m.g*.19+m.b*.10+f.b*.07; let y=p.y-BASE;
  return min((T-y)*.85,y*1.5+.22+(m.r-.5)*.5)+(b-.60)*2.9*sst(-.05,1.1,y)*clamp(T*.36,.30,1.)-.06;
}
@fragment fn cloud(i:S)->@location(0) vec4f {
  let az=(i.uv.x-.5)*AZR; let el=(1.-i.uv.y)*ELR; let d=vec3f(sin(az)*cos(el),sin(el),-cos(az)*cos(el));
  let L=normalize(vec3f(.62,.74,-.02)); var t=max(8.,.95/max(d.y,.02)); let tm=min(39.,8.6/max(d.y,.02));
  var tr=1.; var lit=0.; var hg=0.; var ds=0.; var big=true; var ls=.05; var miss=0;
  for(var k=0;k<360;k++){
    if(t>tm||tr<.01){break;}
    let p=d*t; let q=dens(p);
    if(q<=0.){
      // Coarse steps in clear air; after a hit, step back and stay fine until well outside again.
      if(!big){ miss++; if(miss>6){ big=true; } t+=.05; continue; }
      ls=select(clamp(-q*.30,.045,.30),.30,q<-.9); t+=ls; continue;
    }
    if(big){ big=false; miss=-i32(ls/.05)-1; t-=ls; continue; }
    miss=0;
    let st=.05; let a=1.-exp(-sat(q*3.)*st*34.); var o=0.; var l=.07;
    for(var j=0;j<6;j++){ o+=sat(dens(p+L*l)*2.4)*l*1.25; l*=1.75; }
    let w=tr*a; lit+=w*exp(-o*1.5)*(.55+.45*sat(q*3.+.2)); hg+=w*sat((p.y-BASE)/3.2+.1); ds+=w*sst(13.,36.,t); tr*=1.-a; t+=st;
  }
  let a=1.-tr; return vec4f(lit,hg,ds,a);
}
fn n1(x:f32,y:f32)->vec4f { return textureSampleLevel(n2,sr,vec2f(x,y),0.); }
fn layer(o:ptr<function,vec4f>,c:vec3f,h:f32,e:f32) { let a=sst(-.0006,.0006,h-e); let na=a+(*o).a*(1.-a); *o=vec4f(c*a+(*o).rgb*(1.-a),na); }
fn box(p:vec2f,b:vec2f)->f32 { let q=abs(p)-b; return max(q.x,q.y); }
@fragment fn pano(i:S)->@location(0) vec4f {
  let x=(i.uv.x-.5)*AZR; let e=(1.-i.uv.y)*.24-.02; var o=vec4f(0.);
  let sunAz=atan2(g.sun.x,-g.sun.z); let warm=exp(-(x-sunAz)*(x-sunAz)*3.);
  let mist=mix(vec3f(.84,.90,.95),vec3f(1.,.93,.82),warm);
  // Far snow range: separate peaks, each with a sunlit and a shaded face.
  var h3=0.; var face=0.; var pk=0.; var fr=9.;
  for(var k=0;k<26;k++){
    let q=f32(k); let cx=-2.2+q*.172+(h1(q*3.1)-.5)*.13; let big=h1(q*7.7+2.);
    let H=(.080+.120*big*big)*(.72+.28*sin(cx*2.1+2.9)); let dx=x-cx; let sl=mix(.62,.95,h1(q*5.3));
    let rough=(n1(x*1.7+q*.37,q*.13).g-.5)*.022+(n1(x*6.1,q*.21).g-.5)*.010;
    let y=H-abs(dx)*sl+rough*sst(0.,.05,abs(dx)+.01);
    h3=max(h3,y); if(e<y+.0015&&H<fr){ fr=H; pk=H; let spine=(n1(e*3.3+q*.31,.37+q*.17).g-.5)*.11*sst(0.,.10,H-e)+(n1(e*13.+q*.3,x*3.).g-.5)*.018; face=sst(-.004,.004,dx-spine); }
  }
  let streak=n1(x*5.+e*(face*2.-1.)*7.,e*2.6).g; face=mix(face,1.-face,sst(.60,.66,streak)*.55);
  let snow=sst(-.012,.012,e-pk*.46+(streak-.5)*.10);
  var c=mix(vec3f(.42,.53,.75),vec3f(.57,.67,.83),face); c=mix(c,mix(vec3f(.60,.71,.91),vec3f(.93,.96,1.),face),snow);
  layer(&o,mix(c,mist,.06+.62*sst(.075,.0,e)+.12*warm),h3,e);
  // Middle hills.
  let h2=.014+.038*n1(x*.17+.4,.71).r+.012*n1(x*.6,.33).g; let f2=n1(x*2.6+e*4.,e*11.+.2).g;
  layer(&o,mix(mix(vec3f(.43,.60,.68),vec3f(.58,.72,.70),sst(.4,.65,f2)),mist,.08+.40*sst(.030,.0,e)+.10*warm),h2,e);
  // Wooded far shore with a small town.
  let tr=n1(x*5.2,.17).g; let h1a=.0045+.0095*n1(x*.32+.15,.91).r+.0034*tr+.0016*n1(x*17.,.4).g;
  let f1=n1(x*7.,e*40.).g; layer(&o,mix(mix(vec3f(.28,.47,.45),vec3f(.49,.64,.44),sst(.42,.62,f1)),mist,.02+.22*sst(.007,-.002,e)+.08*warm),h1a,e);
  for(var k=0;k<15;k++){
    let r=h1(f32(k)*3.7+1.); let cx=-.40+f32(k)*.0185+(r-.5)*.034; let s=.0022+.0026*h1(f32(k)*9.1); let y=.0008+.0062*h1(f32(k)*5.3);
    let p=vec2f(x-cx,e-y); let fe=f32(k==7); let hh=s*(1.+fe*2.0); let ww=s*(1.2-fe*.55);
    let wall=1.-sst(-.0002,.0003,box(p-vec2f(0.,hh*.5),vec2f(ww,hh*.5)));
    let ry=p.y-hh; let rh=s*(.9+fe*3.2); let rf=1.-sst(-.0002,.0003,max(abs(p.x)-(ww*1.18)*(1.-ry/rh),-ry));
    let win=step(abs(fract(p.x/s*1.2)-.5),.16)*step(abs(p.y-hh*.55),s*.17);
    o=vec4f(mix(o.rgb,mix(vec3f(.97,.94,.88),vec3f(.55,.60,.70),win),wall),max(o.a,wall));
    o=vec4f(mix(o.rgb,mix(vec3f(.80,.50,.42),vec3f(.50,.56,.66),fe+step(.7,r)*(1.-fe)),rf),max(o.a,rf));
  }
  // Low mist lying on the water.
  let mi=sst(.016,-.002,e)*(.10+.40*n1(x*.5,.55).r); return vec4f(mix(o.rgb,mist*o.a,mi),o.a);
}`;

// Post ------------------------------------------------------------------------
const POST = COMMON + /*wgsl*/`
@group(1) @binding(0) var sc:sampler;
@group(1) @binding(1) var A:texture_2d<f32>;
@group(1) @binding(2) var B:texture_2d<f32>;
@group(1) @binding(3) var D:texture_2d<f32>;
@group(1) @binding(4) var E:texture_2d<f32>;
struct S { @builtin(position) p:vec4f, @location(0) uv:vec2f };
@vertex fn vs(@builtin(vertex_index) i:u32)->S { let q=vec2f(f32(i&1u)*2.,f32(i>>1u)*2.); return S(vec4f(q.x*2.-1.,1.-q.y*2.,0.,1.),q); }
fn T(t:texture_2d<f32>,u:vec2f)->vec4f { return textureSampleLevel(t,sc,u,0.); }
// The scene stores 1 / distance in alpha: averaging it over an edge keeps thin near objects near.
// Signed blur radius: negative in front of the near limit, slightly positive in the far distance, 0 between.
fn coc(a:f32)->f32 { let d=1./max(a,.001); let f=g.ms.x; let n=min(f*.5,3.4); return clamp(select(sst(22.,90.,d)*.07,max((d-n)/max(d,.2)*.50,-.5),d<n),-1.,.07); }
@fragment fn half(i:S)->@location(0) vec4f { let t=safe(T(A,i.uv),6.); return vec4f(t.rgb,coc(t.a)); }
@fragment fn dof(i:S)->@location(0) vec4f {
  // Two averages: own over this pixel's own blur disc, nr over nearer neighbours whose disc reaches here.
  let px=vec2f(g.res.z/g.res.w,1.)*.028*min(1.,g.res.w/g.res.z); let c0=T(A,i.uv); let cr=abs(c0.a);
  var own=vec4f(c0.rgb,1.)*.02; var nr=vec4f(0.); var cov=0.;
  for(var k=1;k<48;k++){
    let r=f32(k)/48.; let a=f32(k)*2.39996; let t=T(A,i.uv+vec2f(cos(a),sin(a))*r*px); let tc=max(-t.a,0.); let hl=1.+lum(t.rgb)*.5;
    own+=vec4f(t.rgb*hl,hl)*r*sst(r-.03,r+.03,cr);
    let w=r*sst(r-.03,r+.03,tc); nr+=vec4f(t.rgb,1.)*w; cov+=w/(24.*max(tc*tc,.004));
  }
  let q=sst(.0,.025,-c0.a); let nc=sat(cov)*(1.-q);
  return safe(vec4f(mix(own.rgb/own.a,nr.rgb/max(nr.a,1e-4),nc*step(1e-4,nr.a)),max(q,nc)),6.);
}
@fragment fn down(i:S)->@location(0) vec4f { let p=.5/vec2f(textureDimensions(A)); var c=T(A,i.uv).rgb*4.; for(var k=0;k<4;k++){ c+=T(A,i.uv+(vec2f(f32(k&1),f32(k>>1))*2.-1.)*p*2.).rgb; } return vec4f(c/8.,1.); }
@fragment fn bright(i:S)->@location(0) vec4f { let c=T(A,i.uv).rgb; let l=lum(c); return vec4f(c*sst(.80,1.6,l),1.); }
@fragment fn up(i:S)->@location(0) vec4f { let p=1./vec2f(textureDimensions(A)); var c=vec3f(0.); for(var k=0;k<8;k++){ let a=f32(k)*.7854; c+=T(A,i.uv+vec2f(cos(a),sin(a))*p*1.4).rgb; } return vec4f(c/8.,1.); }
fn sunUV()->vec3f { let z=dot(g.sun.xyz,g.fx.xyz); let s=g.sun.xyz/max(z,.05); let a=vec2f(dot(s,g.rx.xyz)/dot(g.rx.xyz,g.rx.xyz),dot(s,g.uy.xyz)/dot(g.uy.xyz,g.uy.xyz)); return vec3f(a*vec2f(.5,-.5)+.5,sst(.2,.6,z)); }
@fragment fn rays(i:S)->@location(0) vec4f {
  let s=sunUV(); let dv=(s.xy-i.uv)/20.*.92; var u=i.uv+dv*hash(i.p.xy); var c=vec3f(0.); var w=1.;
  for(var k=0;k<20;k++){ let t=T(A,clamp(u,vec2f(.002),vec2f(.998))); c+=t.rgb*sst(.005,.0017,T(B,clamp(u,vec2f(.002),vec2f(.998))).a)*sst(.75,1.8,lum(t.rgb))*w; w*=.94; u+=dv; }
  return safe(vec4f(c/20.*s.z,1.),6.);
}
@fragment fn finish(i:S)->@location(0) vec4f {
  let uv=i.uv; let a=safe(T(A,uv),12.); let k=coc(a.a);
  let hp=g.res.zw*(2.+3.*sst(.0,.25,-k)); let h=(T(B,uv+hp*vec2f(.5,1.2))+T(B,uv+hp*vec2f(-1.2,.5))+T(B,uv+hp*vec2f(1.2,-.5))+T(B,uv+hp*vec2f(-.5,-1.2)))*.25;
  var c=mix(a.rgb,h.rgb,max(sst(.03,.07,k)*.55,h.a));
  // Soft diffusion: the glow is lightened over the picture, not just added.
  let b=T(D,uv).rgb; c=1.-(1.-min(c,vec3f(1.))*1.)*(1.-sat(1.)*min(b*vec3f(.30,.26,.21),vec3f(.9)))+max(c-1.,vec3f(0.))*.5;
  c+=T(E,uv).rgb*vec3f(1.,.84,.62)*.13;
  c=select(c,.76+.24*(1.-exp(-(c-.76)/.30)),c>vec3f(.76));
  var s=pow(max(c,vec3f(0.)),vec3f(1./2.2)); let l=dot(s,vec3f(.3,.59,.11));
  s=mix(vec3f(l),s,1.10);
  s=mix(s,s*vec3f(.95,.97,1.07)+vec3f(.018,.014,.040),1.-sst(.1,.6,l)); s=mix(s,s*vec3f(1.02,1.0,.97),sst(.45,1.,l));
  let v=uv-.5; s*=1.-dot(v,v)*.15;
  return vec4f(s+(hash(i.p.xy+vec2f(floor(fract(g.cam.w)*97.)*61.,0.))-.5)/190.,1.);
}`;
