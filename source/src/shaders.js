// All WGSL. COMMON is prepended to every scene shader.
const COMMON = /*wgsl*/`
struct G { vp:mat4x4f, svp:mat4x4f, cam:vec4f, fx:vec4f, rx:vec4f, uy:vec4f, sun:vec4f, res:vec4f, ms:vec4f, off:vec4f };
// cam = position, time. res = width, height, 1/width, 1/height. ms = focus distance, is-mirror-pass, speed of the train, strength of the wind (both 0 at the lake).
// off = placement of the object being drawn: xyz, w = -1 turns it round.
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

const SCENE = COMMON + LOOK + /*wgsl*/`
@group(1) @binding(0) var sr:sampler;
@group(1) @binding(1) var sc:sampler;
@group(1) @binding(2) var ss:sampler_comparison;
@group(1) @binding(3) var shadowT:texture_depth_2d;
@group(1) @binding(4) var cloudT:texture_2d<f32>;
@group(1) @binding(5) var panoT:texture_2d<f32>;
@group(1) @binding(6) var noiseT:texture_2d<f32>;
@group(1) @binding(7) var shoreT:texture_2d<f32>;
fn nz(p:vec2f)->vec4f { return textureSampleLevel(noiseT,sr,p,0.); }

fn skyUV(d:vec3f)->vec2f { return vec2f(atan2(d.x,-d.z)/AZR+.5, asin(clamp(d.y,-1.,1.))); }
var<private> disc:f32=1.;
// Baked cumulus, two layers that ring the whole horizon: row 0 = tall and far, row 1 = small and near.
// r = direct light, g = light from the sky, b = distance, a = cover. speed = turns per second with the wind.
fn cumulus(c:vec3f,d:vec3f,el:f32,sd:f32,row:f32,speed:f32)->vec3f {
  let t=g.cam.w; if(el<0.||el>ELR){return c;}
  var u=vec2f(atan2(d.x,-d.z)/6.28319+.5-t*speed,el);
  // The billows turn over slowly: the picture is bent by noise that climbs through the cloud.
  let n1_=nz(u*vec2f(9.,1.4)+vec2f(t*.0011,t*.0034)+row*.37).ba-.5; let n2_=nz(u*vec2f(38.,6.1)+vec2f(t*.0030,t*.0075)+row*.11).ba-.5;
  u+=(n1_*vec2f(.0030,.0150)+n2_*vec2f(.0011,.0062))*sst(.0,.10,el)*mix(1.,.75,row);
  let k=textureSampleLevel(cloudT,sr,vec2f(u.x,(row+clamp(1.-u.y/ELR,.002,.998))*.5),0.);
  // Thin edges fray.
  let e=nz(u*vec2f(120.,19.)+vec2f(t*.004,t*.006)).g; let a=k.a*sst(0.,.55,k.a+(e-.42)*.55*(1.-k.a));
  if(a<.004){return c;}
  let l=k.rgb/k.a; let lt=l.r+(e-.5)*.10; let m=sst(.10,.46,lt);
  var cc=mix(C(.56,.67,.87),C(.77,.82,.95),sst(.05,.85,l.g));
  cc=mix(cc,mix(C(.78,.81,.93),C(.92,.89,.93),l.g),m); cc=mix(cc,C(1.,.965,.92),sst(.46,.80,lt));
  cc+=C(1.,.80,.58)*(pow(sd,10.)*.28+(1.-k.a)*pow(sd,6.)*.9);
  cc=mix(cc,skyBase(normalize(vec3f(d.x,max(d.y*.6,.02),d.z)))*1.02,sat(l.b*.72));
  return mix(c,cc,a);
}
fn sky(d0:vec3f)->vec3f {
  let d=normalize(d0); var c=skyBase(d); let q=skyUV(d); let sd=max(dot(d,g.sun.xyz),0.);
  // Thin, wind-combed cirrus high up. It drifts with the wind like everything else in the sky.
  let cq=d.xz/(d.y+.30)-vec2f(g.cam.w*.0032,0.);
  let cw=nz(cq*.16).rb; let ci=nz(vec2f(cq.x*.05+cq.y*.03,cq.y*.30-cq.x*.09)+cw*.07).g*.65+nz(vec2f(cq.x*.16,cq.y*.95-cq.x*.3)+cw*.12).g*.35;
  c=mix(c,vec3f(1.02,1.,.98),sst(.50,.80,ci)*.42*sst(.10,.30,d.y));
  c+=vec3f(7.,6.,4.2)*sst(.99968,.99986,sd)*disc;
  c=cumulus(c,d,q.y,sd,0.,.00026); c=cumulus(c,d,q.y,sd,1.,.00078);
  let p=textureSampleLevel(panoT,sc,vec2f(q.x,1.-(q.y+.02)/.24),0.);
  let pc=pow(p.rgb/max(p.a,.004),vec3f(2.2));
  return mix(c,pc+C(1.,.8,.55)*pow(sd,9.)*.18,p.a);
}
fn fog(c:vec3f,w:vec3f)->vec3f {
  let v=w-g.cam.xyz; let r=length(v); let d=v/r; let sd=max(dot(d,g.sun.xyz),0.);
  let hz=haze(sd);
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
fn sway(p:vec2f,ph:f32)->vec2f { let s=gust(p)*(1.+.75*g.ms.w); let t=g.cam.w; return vec2f(.16+s*s*1.25+sin(t*2.6+ph+p.x*.6)*.10*(.4+s),.10*sin(t*1.9+ph*1.7+p.y*.5)); }
fn backlight(w:vec3f)->f32 { let d=normalize(w-g.cam.xyz); return .16+.84*pow(sat(dot(normalize(d.xz),normalize(g.sun.xz))*.5+.5),5.); }
const SH = vec3f(.53,.57,.88);
// centroid: at a multisampled edge the pixel centre can lie outside the triangle, where values are extrapolated without limit.
struct VO { @builtin(position) p:vec4f, @location(0) @interpolate(perspective,centroid) c:vec3f, @location(1) @interpolate(perspective,centroid) w:vec3f };
// Trees stay out of the near blur: their stored distance never falls below the near limit of coc().
fn outFar(w:vec3f,c:vec3f)->vec4f { let o=out(w,c); return vec4f(o.rgb,select(min(o.a,1./min(g.ms.x*.5,3.4)),1.,g.ms.y>.5)); }
fn out(w:vec3f,c:vec3f)->vec4f { if(g.ms.y>.5&&w.y<.0){discard;} return safe(vec4f(fog(c,w),select(1./max(distance(w,g.cam.xyz),.01),1.,g.ms.y>.5)),12.); }
`;

const GRASS = /*wgsl*/`
struct GO { @builtin(position) p:vec4f, @location(0) @interpolate(perspective,centroid) c:vec3f, @location(1) @interpolate(perspective,centroid) w:vec3f, @location(2) @interpolate(perspective,centroid) q:vec4f, @location(3) @interpolate(perspective,centroid) n:vec3f, @location(4) @interpolate(perspective,centroid) s:vec3f };
@vertex fn vs(@builtin(vertex_index) vi:u32,@location(0) a0:vec4f,@location(1) b:vec4f)->GO {
  let a=a0+vec4f(g.off.xyz,0.);
  let bl=f32(vi/5u); let k=vi%5u; let s=f32(i32(k&1u)*2-1); let t=select(select(0.,.52,k>1u),1.,k>3u);
  let r1=h1(b.z+bl*3.1); let r2=h1(b.z*7.+bl); let an=a.w+bl*2.1+r1;
  let h=b.x*(.65+.6*r2); let d=vec2f(cos(an),sin(an));
  let toC=normalize(g.cam.xz-a.xz); let side=normalize(mix(vec2f(-d.y,d.x),vec2f(-toC.y,toC.x)*select(-1.,1.,dot(vec2f(-toC.y,toC.x),vec2f(-d.y,d.x))>0.),.75));
  let w=b.y*(1.+.5*r1)*select(select(.50,1.,k>1u),0.,k>3u);
  let wd=sway(a.xz,b.z*6.28); let base=a.xz+d*.05*b.w*r2*1.4+vec2f(r2-.5,r1-.5)*.10*b.w;
  let lean=wd*.75+d*(.28+.35*r1); let bend=lean*h*t*t;
  let p=vec3f(base.x+bend.x+side.x*s*w,a.y+h*t*(1.-.16*t*length(wd)),base.y+bend.y+side.y*s*w);
  let m=meadow(a.xz); let sh=shadow(vec3f(a.x,a.y+h*.6,a.z))*cloudShade(a.xz);
  // Tufts differ in tint, and here and there a blade has dried out from the tip down.
  let tint=nz(a.xz*.21+.4).g; var c=m*mix(vec3f(.84,.97,1.04),vec3f(1.16,1.04,.84),sst(.3,.7,tint))*(.84+.32*r1);
  c=mix(c,C(.80,.72,.44),sst(.94,.99,r2+.10*(tint-.5))*(.20+.60*t)+.07*t*t);
  let sd=vec3f(side.x,0.,side.y); let al=normalize(vec3f(lean.x*2.*t,1.,lean.y*2.*t)); var n=cross(sd,al); n*=select(-1.,1.,dot(n,g.cam.xyz-p)>0.);
  return GO(g.vp*vec4f(p,1.),c,p,vec4f(s*select(1.,0.,k>3u),t,sh,sat(wd.x-.60)),n,sd);
}
@fragment fn fs(i:GO)->@location(0) vec4f {
  let u=i.q.x; let t=i.q.y; let sh=i.q.z; let v=g.cam.xyz-i.w; let r=length(v); let near=1.-sst(5.,16.,r); let bk=backlight(i.w);
  // A blade is a shallow gutter: the two halves face different ways, with a pale rib between.
  let n=normalize(normalize(i.n)+i.s*u*.75); let l=dot(n,g.sun.xyz); let hv=normalize(v/r+g.sun.xyz);
  var c=i.c*mix(vec3f(.26,.34,.42),vec3f(1.08),sst(-.1,.75,t))*(1.+near*(.16*u*sign(dot(i.s,g.sun.xyz))+.16*(1.-sst(.0,.22,abs(u)))*t));
  c=mix(c*SH*mix(.62,.92,t),c*mix(vec3f(.90,.96,.86),vec3f(1.22,1.12,.84),bk*t)*(.80+.16*abs(l)+.50*bk*t),sh);
  // Light through the blade, and the gloss of its skin; a gust lays the blades flat and the gloss runs over the field.
  c+=i.c*vec3f(1.0,1.05,.35)*sat(-l)*t*sh*.35; let sp=pow(abs(dot(n,hv)),18.)*t*(.35+.65*sh);
  c+=(vec3f(1.,.97,.86)*sh*.20+skyBase(vec3f(0.,.6,-.8))*.05)*sp*mix(.6,1.,near)+C(1.,.97,.80)*i.q.w*t*t*.20*(.25+.75*sh)*(.45+bk);
  return out(i.w,c);
}`;

// Flower kinds: 0 white daisy, 1 pink cosmos, 2 yellow, 3 violet spike, 4 foxtail grass.
const FLOWER = /*wgsl*/`
@vertex fn vs(@builtin(vertex_index) vi:u32,@location(0) a0:vec4f,@location(1) b:vec4f)->VO {
  let a=a0+vec4f(g.off.xyz,0.);
  let wd=sway(a.xz,b.w*6.28); let h=b.x; let cr=normalize(vec3f(g.cam.z-a.z,0.,a.x-g.cam.x));
  let fox=b.z>3.5; let ln=wd*select(.42,.80,fox)+(vec2f(h1(b.w*5.),h1(b.w*11.))-.5)*.42; let top=vec3f(a.x+ln.x*h,a.y+h,a.z+ln.y*h); let sz=b.y*sst(.25,1.5,distance(top,g.cam.xyz)); let spike=b.z>2.5;
  var p:vec3f; var c:vec3f; var glow=.6;
  if(vi<8u){
    let t=f32(vi>>1u)/3.; let q=vec3f(a.x+ln.x*h*t*t,a.y+h*t,a.z+ln.y*h*t*t); let px=distance(q,g.cam.xyz)*length(g.uy.xyz)*2.2*g.res.w;
    p=q+cr*(f32(vi&1u)-.5)*max(.0046*(1.-.45*t)*(sz/.025),px); c=select(C(.42,.58,.30),C(.66,.66,.38),fox)*mix(.55,1.,t);
  } else if(vi<56u){
    let k=vi-8u; let pt=f32(k/4u); let j=k%4u;
    let yaw=a.w; let tilt=.35+.5*h1(b.w*3.); let f=normalize(vec3f(cos(yaw)*tilt,.75,sin(yaw)*tilt)); let u=normalize(cross(f,vec3f(.1,0.,1.))); let v=cross(f,u);
    if(spike){
      // Pairs of pointed petals packed up the stem into a tapering ear.
      let m=f32(u32(pt)&1u)*2.-1.; let y=(pt+.6*h1(pt*5.+b.w*13.))/12.; let yt=1.-(1.-y)*min(sz*4.6/h,.5); let q=vec3f(a.x+ln.x*h*yt*yt,a.y+h*yt,a.z+ln.y*h*yt*yt);
      let an=m*(.95-.80*y)+(h1(pt*3.+b.w*17.)-.5)*.5; let dir=cr*sin(an)+vec3f(0.,cos(an),0.); let sd=cr*cos(an)-vec3f(0.,sin(an),0.);
      let o=array<vec2f,4>(vec2f(-.1,0.),vec2f(.45,-.25),vec2f(.45,.25),vec2f(1.,0.))[j]*sz*(1.15-.45*y)*(.8+.4*h1(pt*7.+b.w*9.))*select(vec2f(1.),vec2f(1.15,.55),fox);
      p=q+dir*o.x+sd*o.y; c=mix(C(.46,.40,.70),C(.80,.72,.91),sat(y*.5+f32(j)*.17))*(.86+.24*h1(pt+b.w*9.)); if(fox){ c=mix(C(.66,.60,.34),C(.96,.89,.66),sat(f32(j)*.34))*(.86+.24*h1(pt+b.w*9.)); }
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

const LEAVES = 6; // leaves per instance
const LEAF = /*wgsl*/`
fn pos(vi:u32,a:vec4f,b:vec4f)->vec3f {
  let k=vi%4u; let q=f32(vi/4u); let sd=fract(b.w*61.7)*6.28+q*2.2;
  if(b.w>=2.&&b.w<3.){
    // Pine: a tuft of stiff needles that fan out round the twig.
    let d=normalize(b.xyz*.8+vec3f(cos(sd),sin(sd*1.7)*.6+.25,sin(sd))*.75); let s=normalize(cross(d,g.cam.xyz-a.xyz)); let px=distance(a.xyz,g.cam.xyz)*length(g.uy.xyz)*1.3*g.res.w;
    let o=array<vec2f,4>(vec2f(0.,0.),vec2f(.45,-1.),vec2f(.45,1.),vec2f(1.,0.))[k]; let wd=sway(a.xz,sd)*min(a.y*.004,.03);
    return a.xyz+d*o.x*a.w*2.5+s*o.y*max(a.w*.13,px)+vec3f(wd.x,0.,wd.y)*(.5+o.x*.5);
  }
  let n=normalize(b.xyz+vec3f(cos(sd),sin(sd*1.7),sin(sd))*.8);
  let u=normalize(cross(n,vec3f(.3,.2,1.))); let v=cross(n,u); let an=sd*3.; let d=u*cos(an)+v*sin(an); let e=v*cos(an)-u*sin(an);
  let o=array<vec2f,4>(vec2f(-1.,0.),vec2f(-.1,-.46),vec2f(-.1,.46),vec2f(1.,0.))[k]*.86;
  let wd=sway(a.xz,sd)*select(min(a.y*.018,.11),.012,b.w>=3.)*(.6+.4*sin(g.cam.w*3.+sd));
  return a.xyz+(d*o.x+e*o.y+vec3f(cos(sd*2.),sin(sd*3.),sin(sd*2.))*1.05)*a.w+vec3f(wd.x,-abs(wd.x)*.25,wd.y);
}
@vertex fn vs(@builtin(vertex_index) vi:u32,@location(0) a0:vec4f,@location(1) b:vec4f)->VO {
  let a=a0+vec4f(g.off.xyz,0.);
  let p=pos(vi,a,b); let pink=b.w<1.; let sh=fract(b.w); let n=b.xyz; let r=fract(b.w*371.3);
  let l=dot(n,g.sun.xyz)*.30+n.y*.62+(sh-.60)*.85+(r-.5)*.10; let s=shadow(a.xyz+g.sun.xyz*.35);
  let lit=sst(-.12,.12,l)*mix(.75,1.,s); let hi=sst(.22,.50,l)*mix(.45,1.,s);
  var c:vec3f;
  if(pink){ c=mix(C(.73,.55,.70),C(.95,.75,.81),lit); c=mix(c,C(1.,.93,.92),hi); }
  else if(b.w>=2.&&b.w<3.){ c=mix(C(.09,.22,.21),C(.19,.36,.23),lit); c=mix(c,C(.38,.52,.28),hi); c*=mix(.55,1.1,f32(vi%4u!=0u)); }
  else {
    // Neighbouring trees differ a little; in a gust the leaves turn over and flash their pale side.
    let hue=mix(vec3f(.84,.97,1.06),vec3f(1.18,1.05,.80),sst(.35,.65,nz(a.xz*.027+.2).r)); let q=f32(vi/4u);
    c=mix(C(.15,.33,.34),C(.34,.55,.36),lit); c=mix(c,C(.62,.74,.40),hi*.85)*hue; c=mix(c,C(.80,.87,.66),g.ms.w*lit*.55*sst(.55,1.,sin(g.cam.w*4.2+a.x*.7+q*2.3+r*40.)));
  }
  // The leaves of a shrub are seen from close by: no two have quite the same green.
  if(b.w>=3.){ let o=fract(r*17.3+f32(vi/4u)*.381); c*=mix(vec3f(.70,.80,.84),vec3f(1.14,1.08,.98),o); }
  let v=normalize(a.xyz-g.cam.xyz); let bk=pow(sat(dot(v,g.sun.xyz)),5.);
  c+=select(C(.75,.80,.25),C(1.,.72,.66),pink)*bk*(.10+.45*s*sh);
  return VO(g.vp*vec4f(p,1.),c,p);
}
@fragment fn fs(i:VO)->@location(0) vec4f { return outFar(i.w,i.c); }`;

const SKY = /*wgsl*/`
struct S { @builtin(position) p:vec4f, @location(0) d:vec3f };
@vertex fn vs(@builtin(vertex_index) i:u32)->S { let q=vec2f(f32(i&1u)*4.-1.,f32(i>>1u)*4.-1.); return S(vec4f(q,0.,1.),g.fx.xyz+q.x*g.rx.xyz+q.y*g.uy.xyz); }
@fragment fn fs(i:S)->@location(0) vec4f { return safe(vec4f(sky(i.d),.0011),12.); }`;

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
var<private> row:f32;
fn dens(p0:vec3f)->f32 {
  let T=mix(textureSampleLevel(mapT,sc,p0.xz/80.+.5,0.).r,textureSampleLevel(mapT,sc,p0.xz/80.+.5,0.).g,row); if(T<.02){return -1.;}
  let p=vec3f(p0.x,p0.y,p0.z)*(1.+row*.75);
  let n=textureSampleLevel(n3,sr,p*.145,0.); let m=textureSampleLevel(n3,sr,p*.52+.3,0.); let f=textureSampleLevel(n3,sr,p*1.7,0.);
  let b=n.g*.40+n.b*.25+m.g*.19+m.b*.10+f.b*.07; let y=p0.y-BASE;
  let o=min((T-y)*.85,y*1.5+.22+(m.r-.5)*.5)+min((b-.60)*2.9,.42)*sst(-.05,1.1,y)*clamp(T*.36,.30,1.)-.06;
  // The finest billows, only where the surface is close.
  if(abs(o)>.25){return o;} return o+(textureSampleLevel(n3,sr,p*4.3,0.).b-.55)*.20;
}
@fragment fn cloud(i:S)->@location(0) vec4f {
  row=floor(i.uv.y*2.); let az=(i.uv.x-.5)*6.28319; let el=(1.-fract(i.uv.y*2.))*ELR; let d=vec3f(sin(az)*cos(el),sin(el),-cos(az)*cos(el));
  let L=normalize(vec3f(.62,.74,-.02)); var t=max(mix(8.,3.5,row),.95/max(d.y,.02)); let tm=min(mix(39.,20.,row),8.6/max(d.y,.02));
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
    let w=tr*a; lit+=w*exp(-o*1.5)*(.55+.45*sat(q*3.+.2)); let up=sat(dens(p+vec3f(0.,.16,0.))*2.4)*.2+sat(dens(p+vec3f(0.,.5,0.))*2.4)*.5; hg+=w*(.40*sat((p.y-BASE)/(3.2-2.2*row)+.1)+.60*exp(-up*3.4)); ds+=w*sst(13.,36.,t+row*6.); tr*=1.-a; t+=st;
  }
  let a=1.-tr; return vec4f(lit,hg,ds,a);
}
fn n1(x:f32,y:f32)->vec4f { return textureSampleLevel(n2,sr,vec2f(x,y),0.); }
fn layer(o:ptr<function,vec4f>,c:vec3f,h:f32,e:f32) { let a=sst(-.0006,.0006,h-e); let na=a+(*o).a*(1.-a); *o=vec4f(c*a+(*o).rgb*(1.-a),na); }
fn box(p:vec2f,b:vec2f)->f32 { let q=abs(p)-b; return max(q.x,q.y); }
` + PANO;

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
