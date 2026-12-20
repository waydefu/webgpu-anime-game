// WGSL used only by the seaside.

// Track, station, train: see props() for what the kind of a vertex means. off.w = side (sign), 1 + how far the doors are open (size).
// ms.z = speed of the train in m/s.
const PLACE = /*wgsl*/`
fn place(p0:vec3f,k:i32)->vec3f {
  var p=p0; let t=sign(g.off.w); let door=abs(g.off.w)-1.;
  if((k==10&&t>0.)||(k==11&&t<0.)){ p.x-=door*.86; }
  if(k==8){ let h=1.96-p.y; p.x+=h*(sin(g.cam.w*2.3+p.x*1.7)*.05+sin(g.cam.w*5.1+p.x*.9)*.02)*min(g.ms.z*.12,1.); }
  if(k==7){ let h=max(p.y-5.9,0.); let s=sin(g.cam.w*1.7+p.x*.8)*.6+sin(g.cam.w*3.1+p.z*2.+p.x)*.4; p.x+=(.035+.030*s)*h; p.z+=.012*s*h; }
  return vec3f(p.x*t,p.y,p.z*t)+g.off.xyz;
}
`;
const PROP = /*wgsl*/`
struct VI { @location(0) p:vec3f, @location(1) n:vec3f, @location(2) c:vec3f, @location(3) k:f32 };
struct PO { @builtin(position) p:vec4f, @location(0) @interpolate(perspective,centroid) w:vec3f, @location(1) @interpolate(perspective,centroid) n:vec3f, @location(2) @interpolate(perspective,centroid) l:vec3f, @location(3) c:vec3f, @location(4) @interpolate(flat) k:f32 };
@vertex fn vs(v:VI)->PO { let k=i32(v.k); let t=sign(g.off.w); let w=place(v.p,k); return PO(g.vp*vec4f(w,1.),w,vec3f(v.n.x*t,v.n.y,v.n.z*t),v.p,pow(v.c,vec3f(2.2)),v.k); }
fn env(d:vec3f)->vec3f { return mix(C(.45,.55,.60),skyBase(vec3f(d.x,abs(d.y),d.z)),sst(-.10,.10,d.y)); }
@fragment fn fs(i:PO)->@location(0) vec4f {
  let k=i32(i.k); let open=fract(i.k)/.9; let inside=1.-sst(.60,.95,open); var n=normalize(i.n); let v=normalize(g.cam.xyz-i.w); if(dot(n,v)<0.&&(k==7||k==3)){ n=-n; }
  var c=i.c; let r=distance(i.w,g.cam.xyz); let near=1.-sst(12.,40.,r); let l=i.l;
  if(k==1){
    // Planks: joints every 9 cm across, and grain along.
    let flat_=step(.7,abs(n.y))*step(.1,inside); let q=l.z/.09; let j=1.-sst(.02,.07,abs(fract(q)-.5)*-1.+.5);
    c*=1.-.45*j*flat_*near; c*=.90+.22*nz(vec2f(l.x*.25+floor(q)*.37*flat_,(l.z+l.y)*3.)).g+.08*(h1(floor(q))-.5)*flat_;
  }
  if(k==12){ c*=.88+.24*nz(vec2f((l.x+l.z)*2.6,l.y*.16+l.x*.31)).g; }
  if(k==3){
    let a=nz(l.xz*.125+l.y*.2).r; let b=nz(l.xz*1.5+l.y*1.3).g; c*=.84+.20*a+.14*(b-.5)*near+.04; let top=step(.7,abs(n.y));
    // Runs of damp on upright faces. The scales fit the length of a tile, so that nothing shows where two meet.
    let big=nz(vec2f(l.x*.046875,.3)).r; c*=1.-.20*sst(.46,.78,nz(vec2f((l.x+l.z)*.140625,l.y*.07+big*.4)).g+(big-.5)*.5)*(1.-top);
    // A joint every four metres, and on flat ground a few hairline cracks and old stains.
    let px=r*length(g.uy.xyz)*2.*g.res.w; let j=abs(fract(l.x*.25)-.5)*4.; c*=1.-.34*(1.-sst(.010,.018+px,j))*min(1.,.02/(px+.005))*(1.-sst(30.,90.,r));
    let cr=abs(nz(l.xz*vec2f(.078125,.11)+(b-.5)*.004).b-.5); c*=1.-top*near*(.26*(1.-sst(.002,.006+px*.6,cr))*sst(.48,.60,a)+.10*sst(.52,.70,nz(l.xz*.21+.6).b));
  }
  if(k==4){ let b=nz(l.xz*2.).g; let f=nz(l.xz*6.+.3).g; c*=mix(.95,.55+.75*b+.45*(f-.4),near); c=mix(c,c*vec3f(1.15,.92,.78),sst(.4,.7,nz(l.xz*.25).r)*.5); }
  let nl=dot(n,g.sun.xyz); let s=shadow(i.w+n*.02+g.sun.xyz*.015); let lit=sst(-.01,.12,nl)*s; let up=n.y*.5+.5;
  // Shade is blue outdoors. Indoors it is lit by the windows and by light thrown back from the floor.
  let amb=mix(mix(vec3f(.50,.49,.58),vec3f(.55,.64,.92),up),mix(vec3f(.80,.72,.64),vec3f(.60,.63,.72),up)*1.02,inside)*mix(.62,1.,open);
  var o=mix(c*amb,c*mix(vec3f(1.18,1.08,.92),vec3f(1.30,1.16,.94),inside),lit);
  let f=pow(1.-sat(dot(n,v)),4.); let rf=reflect(-v,n);
  if(k==0||k==10||k==11){ o=mix(o,env(rf),(.03+.20*f)*(1.-inside*.7)); o+=vec3f(1.,.93,.78)*pow(sat(dot(rf,g.sun.xyz)),70.)*s*.45; }
  if(k==2){ o=mix(o,env(rf)*mix(.95,.55,inside)*(c+.25),.16+.35*f); o+=vec3f(1.,.93,.80)*pow(sat(dot(rf,g.sun.xyz)),45.)*s*1.1; }
  // Velvet: light along the nap, one cushion per person with a seam between.
  if(k==5){ o+=c*f*mix(.5,1.6,s)*.8; let u=abs(fract(l.x/.46)-.5)*2.; o*=(.93+.14*nz(l.xz*3.+l.y*2.).g)*(1.05-.12*u*u*u*u-.38*sst(.955,.99,u)); }
  if(k==6){ o=c*1.25; }
  if(k==7){ o+=c*vec3f(1.1,1.,.4)*sat(-nl)*s*.55*sat(dot(-v,g.sun.xyz)+.4); }
  // Boats: no more haze than the water round them.
  if(i.w.z< -100.){ return safe(vec4f(mix(o,haze(0.),.22+.78*sst(-230.,-900.,i.w.z)),1./r),12.); }
  return outFar(i.w,o);
}
// Window glass: sky on it at flat angles, and a few soft slanted streaks.
@fragment fn glass(i:PO)->@location(0) vec4f {
  let v=normalize(g.cam.xyz-i.w); var n=normalize(i.n); if(dot(n,v)<0.){ n=-n; } let f=pow(1.-sat(dot(n,v)),3.); let d=reflect(-v,n);
  let q=i.l.x*.8+i.l.y*1.1+dot(v,vec3f(.5,.2,.1)); let st=sst(.50,.62,nz(vec2f(q*.21,.3)).r);
  let a=sat(.05+.50*f+st*.07); return vec4f(env(d)*1.05,a);
}`;

// Ground of the coast: grass, sea wall, coast road, the strip beside the track, the trodden way behind the platform.
const LAND = /*wgsl*/`
struct TO { @builtin(position) p:vec4f, @location(0) @interpolate(perspective,centroid) w:vec3f, @location(1) n:vec3f };
@vertex fn vs(@location(0) p:vec3f,@location(1) n:vec3f,@location(2) k:f32)->TO { let w=p+g.off.xyz; return TO(g.vp*vec4f(w,1.),w,n); }
@fragment fn fs(i:TO)->@location(0) vec4f {
  let w=i.w; let n=normalize(i.n); let z=w.z; let b=nz(w.xz*.5).g; let a=nz(w.xz*.11).r; let r=distance(w,g.cam.xyz);
  var c=meadow(w.xz)*(.72+.30*b+.18*sst(25.,70.,r)); let j=(b-.5)*.5+(a-.5)*.8;
  let dirt=C(.66,.58,.47)*(.80+.4*b);
  c=mix(c,dirt,sst(-3.5,-2.9,z+j)*(1.-sst(.4,1.1,z+j)));
  let x=w.x-g.sun.w; let way=(1.-sst(.55,1.25,abs(x+1.2-.9*sin(z*.5))+j*.6))*sst(3.8,4.4,z)*(1.-sst(11.5,14.,z)); c=mix(c,dirt*1.08,way*step(abs(x),40.));
  if(z<-10.6){ let road=C(.60,.60,.64)*(.90+.18*b); c=road; c=mix(c,C(.95,.95,.92),(1.-sst(.06,.08,abs(z+11.35)))*.9); c=mix(c,C(.95,.95,.92),(1.-sst(.06,.08,abs(z+16.0)))*.9);
    c=mix(c,C(.96,.80,.40),(1.-sst(.07,.09,abs(z+13.6)))*step(.35,fract(w.x*.125))*.9); if(z<-16.95){ c=C(.60,.61,.60)*(.75+.35*a)*mix(.55,1.,sst(.2,1.4,w.y)); } }
  // The shadow of the sea wall is worked out, because the shadow map covers only a short piece of it.
  var s=shadow(w+n*.03)*cloudShade(w.xz); if(z<-10.6){ s=min(s,sst(-.03,.03,z+16.53-(3.-w.y)*.91)); } let lit=sst(-.05,.25,dot(n,g.sun.xyz))*s;
  c=mix(c*SH*.95,c*vec3f(1.20,1.12,.92),lit);
  return out(w,c);
}`;

// The sea: a fan of SEA_NX x SEA_NY points from the wall to the horizon, rows running along the wall and closer together near it.
// No mirror pass: it reflects the plain sky colours only.
const SEA_NX = 240, SEA_NY = 150;
const SEA = /*wgsl*/`
struct W { @builtin(position) p:vec4f, @location(0) q:vec2f, @location(1) w:vec3f, @location(2) a:vec4f, @location(3) b:f32 };
// Four swells running toward the wall: direction x, z, wave number, height.
const SW=array<vec4f,4>(vec4f(.10,.995,.262,.46),vec4f(-.36,.933,.49,.17),vec4f(.52,.854,.92,.075),vec4f(-.14,.990,.150,.22));
// Bends the crests, so that no line is straight and none runs the whole length of the coast.
fn bend(p:vec2f)->f32 { return (nz(p*vec2f(.0052,.0031)).r-.5)*13.+(nz(p*vec2f(.021,.013)+.4).r-.5)*2.6; }
fn phase(k:i32,p:vec2f,b:f32)->f32 { let s=SW[k]; return dot(s.xy,p)*s.z-g.cam.w*sqrt(9.8*s.z)*.72+b*(.6+.4*s.z/.262); }
// Swells too short for the pixel size at distance r are flattened out.
fn keep(k:i32,r:f32)->f32 { let far=sqrt(2.1/SW[k].z*max(g.cam.y,1.)/(length(g.uy.xyz)*2.*g.res.w)); return 1.-sst(far*.45,far*1.1,r); }
fn group(k:i32,p:vec2f)->f32 { return .45+1.1*nz(p*vec2f(.0085,.0060)+f32(k)*.27-SW[k].xy*g.cam.w*.0022).r; }
// Height and slope of the swells. a = their heights here: they and the bend change slowly, so the vertex shader works them out.
fn swell(p:vec2f,h:vec4f,b:f32)->vec3f {
  var o=vec3f(0.); for(var k=0;k<4;k++){ let s=SW[k]; let f=phase(k,p,b); let a=h[k]; let u=.5+.5*sin(f); o+=a*vec3f(2.*u*u-.75,2.*u*cos(f)*s.z*s.xy); } return o;
}
@vertex fn vs(@builtin(vertex_index) i:u32)->W {
  let a=(f32(i%241u)/240.-.5)*3.14; let j=f32(i/241u)/150.; let d=vec2f(sin(a),-cos(a));
  let near=min((g.cam.z+16.8)/cos(a),30000.); let r=near*pow(40000./near,pow(j,1.5)); let q=g.cam.xz+d*r;
  var h:vec4f; for(var k=0;k<4;k++){ h[k]=SW[k].w*keep(k,r)*group(k,q); } let b=bend(q);
  let w=vec3f(q.x,swell(q,h,b).x*(1.-sst(250.,500.,r)),q.y); return W(g.vp*vec4f(w,1.),q,w,h,b);
}
// The two wide octaves are turned: lattice lines that run straight out to sea would show as bright bands.
fn slope(p:vec2f,t:f32,r:f32)->vec2f {
  let a=nz(vec2f(p.x*.77+p.y*.64,p.y*.77-p.x*.64)*.011+vec2f(t*.0016,t*.0030)).ba-.5; let b=nz(vec2f(p.x*.94-p.y*.34,p.y*.94+p.x*.34)*vec2f(.045,.070)+vec2f(-t*.004,t*.009)).ba-.5; let c=nz(p*vec2f(.17,.26)+vec2f(t*.010,t*.014)).ba-.5; let d=nz(p*.75+vec2f(t*.03,-t*.02)).ba-.5;
  return a*.50*(1.-sst(300.,1500.,r)*.8)*sst(60.,260.,r)+b*.34*(1.-sst(90.,420.,r)*.9)+c*.34*(1.-sst(30.,130.,r))+d*.22*(1.-sst(8.,45.,r));
}
// Two octaves of noise, each a power of two coarser than the last, blended by distance.
fn spark(p:vec2f,t:f32,r:f32)->f32 {
  let l=log2(max(r*length(g.uy.xyz)*g.res.w*90.,1.)); let a=exp2(-floor(l)); let k=fract(l); let m=vec2f(.5,1.9)/(1.+r*.0012*vec2f(0.,1.));
  let u=nz(p*m*a+vec2f(t*.020,-t*.012)).g+nz(p*m*a*.71+vec2f(-t*.016,t*.023)).g; let v=nz(p*m*a*.5+vec2f(t*.020,-t*.012)).g+nz(p*m*a*.355+vec2f(-t*.016,t*.023)).g; return mix(u,v,k)*.5;
}
// Foam of swell k. Behind a crest: white water first, then a net that opens up until it is gone. Each crest breaks along parts of its length only.
fn foam(k:i32,p:vec2f,b:f32,lo:f32,hi:f32,net:f32,rag:f32)->f32 {
  let u=.25-phase(k,p,b)/6.28319+(rag-.5)*.10; let n=floor(u); let age=u-n;
  // The head of the next crest reaches a little into the end of this one.
  let hit=sst(lo,hi,nz(vec2f(dot(p,vec2f(-SW[k].y,SW[k].x))*-.0135+n*.317,n*.173+g.cam.w*.0016)).r); let hit2=sst(lo,hi,nz(vec2f(dot(p,vec2f(-SW[k].y,SW[k].x))*-.0135+(n+1.)*.317,(n+1.)*.173+g.cam.w*.0016)).r);
  let head=(1.-sst(.03,.10+.16*rag,age))*hit+sst(.955,.985,age)*hit2; let th=mix(.16,.98,sat(age*1.45));
  return max(sst(.25,.60,head*(.45+1.1*rag)),sst(th,th+.22,net)*hit*(1.-sst(.50,.80,age))*(.92-.45*age));
}
@fragment fn fs(i:W)->@location(0) vec4f {
  let v=i.w-g.cam.xyz; let r=min(length(v),20000.); let d=normalize(v); let p=i.q; let t=g.cam.w; let sh=-16.9-p.y; disc=0.;
  let b=i.b; let sw=swell(p,i.a,b); let s=slope(p,t,r)+sw.yz*1.25; let n=normalize(vec3f(-s.x*.55,1.,-s.y*.55)); let nv=sat(dot(n,-d)); let fr=.02+.62*pow(1.-nv,4.);
  var q=reflect(d,n); q.y=max(q.y,.03); q=normalize(q);
  let rag=nz(p*vec2f(.16,.30)+t*.004).g; let wp=(nz(p*.19+vec2f(0.,t*.006)).ba-.5)*.11;
  let patch_=nz(p*vec2f(.0035,.012)+.2).r; let band=nz(p*vec2f(.0012,.0065)+vec2f(0.,t*.0004)).g;
  let deep=sst(4.,150.,sh+(patch_-.5)*110.); var body=mix(C(.40,.84,.80),C(.12,.60,.73),sst(0.,44.,sh+(patch_-.5)*40.)); body=mix(body,C(.07,.39,.65),deep); body=mix(body,C(.05,.27,.54),sst(150.,1400.,sh)*.85);
  body*=.86+.34*sst(.30,.72,band);
  // Light through the thin top of a wave; the trough and the side toward the viewer are deeper in colour.
  body=mix(body,body*C(.72,.84,.93),sst(.10,-.40,sw.x)*.8); body+=C(.26,.70,.62)*sst(.05,.75,sw.x+s.y*.35)*(1.-sst(110.,420.,r))*.30;
  // Ripples drawn up the face of the waves, like brush strokes.
  let br=nz(vec2f(p.x*.62+p.y*.10,p.y*.17)+wp*1.4+vec2f(0.,-t*.012)).g; body*=1.+(sst(.36,.66,br)-.5)*.26*(1.-sst(45.,140.,r));
  // Only the plain sky is mirrored: the edges of clouds and hills would run down the water as columns.
  var c=mix(body,skyBase(q),fr);
  // Sun on the water: a broad soft path, broken into sparks.
  let sd=sat(dot(q,g.sun.xyz)); let h=normalize(g.sun.xyz-d); let nh=sat(dot(n,h)); let az=sat(dot(normalize(d.xz),normalize(g.sun.xz)));
  let sp=spark(p,t,r);
  c+=vec3f(1.,.95,.82)*(pow(az,30.)*.10+pow(nh,160.)*.45); c+=vec3f(1.,.96,.86)*sst(.62,.74,sp+pow(nh,30.)*.10+pow(az,12.)*.03)*(pow(az,9.)*.9+.04)*(1.-sst(1200.,4000.,r)*.7)*1.9;
  // Foam. The net is the middle line of warped noise.
  let near=1.-sst(50.,170.,r);
  let l1=1.-abs(nz(p*vec2f(.115,.150)+wp).b-.5)*5.; let l2=1.-abs(nz(p*vec2f(.29,.37)+wp*2.1).a-.5)*5.; let net=mix(.50+.3*(rag-.5),sat(max(l1,l2*.9)*.72+(rag-.5)*.7),near);
  let shoal=1.-sst(24.,105.,sh+(patch_-.5)*50.); let off_=1.-sst(350.,1000.,r);
  var fo=foam(0,p,b,mix(.66,.36,shoal),mix(.76,.52,shoal),net,rag)*off_; fo=max(fo,foam(1,p,b,mix(.70,.60,shoal),.80,net,rag)*.9*(1.-sst(120.,360.,r)));
  let e=nz(p*vec2f(.07,.11)+t*.004).r; fo=max(fo,(1.-sst(.3,2.6,sh+sin(t*.8+p.x*.12)*.7+e*1.2))*sst(.2,.5,rag));
  let w=mix(C(.72,.86,.94),C(1.,1.,.985),sst(.30,.62,rag)); c=mix(c,w,sat(fo)*.94);
  c=mix(c,haze(sat(dot(d,g.sun.xyz))),sat(1.-exp(-max(r-100.,0.)*.00022))*.55);
  return safe(vec4f(c,1./max(r,.01)),12.);
}`;
// Gulls: i = bird * 18 + corner. Each glides round its own circle and beats its wings now and then. Two triangles per half wing, two for the body.
const GULLS = 9;
const GULL = /*wgsl*/`
@vertex fn vs(@builtin(vertex_index) i:u32)->VO {
  let b=f32(i/18u); let c=i%18u; let r1=h1(b+1.); let r2=h1(b*3.+7.); let t=g.cam.w; let R=7.+12.*r1; let a=t*(.16+.10*r2)*select(-1.,1.,r1>.4)+r2*6.28; let dirs=select(-1.,1.,r1>.4);
  let mid=vec3f(g.sun.w+(b-3.5)*17.+sin(t*.021+b)*12.,12.+9.*r2+sin(t*.31+b*2.)*1.1,-30.-30.*r1); let o=mid+vec3f(cos(a)*R*1.5,0.,sin(a)*R);
  let f=normalize(vec3f(-sin(a)*1.5,.04*cos(t*.3+b),cos(a))*dirs); let u0=vec3f(0.,1.,0.); let s0=normalize(cross(f,u0)); let bank=.38*dirs; let s=s0*cos(bank)+u0*sin(bank); let u=cross(s,f);
  let beat=sst(.1,.5,sin(t*.43+b*2.1)); let fl=sin(t*7.5+b*1.7)*beat; let up=.10+.30*fl; let tip=-.04+.22*sin(t*7.5+b*1.7-.9)*beat;
  // x = along the wing, y = forward, z = up.
  var q:vec3f; var col=vec3f(1.,1.,1.); if(c<12u){
    let m=select(-1.,1.,c<6u); let k=c%6u; let P=array<vec3f,4>(vec3f(.05,.14,0.),vec3f(.05,-.12,0.),vec3f(.52,.17,up*.52),vec3f(.50,-.03,up*.52)); if(k<3u){ q=P[min(k,2u)]; } else { q=array<vec3f,3>(P[3],P[2],vec3f(1.15,-.10,up*.52+tip))[k-3u]; if(k==5u){ col=vec3f(.22,.25,.32); } } if(k==1u){ col=vec3f(.82,.86,.92); }
    q.x*=m;
  } else { q=array<vec3f,6>(vec3f(0.,.42,.01),vec3f(.085,.05,0.),vec3f(-.085,.05,0.),vec3f(0.,-.46,.02),vec3f(.085,.05,0.),vec3f(-.085,.05,0.))[c-12u]; }
  let p=o+(s*q.x+f*q.y+u*q.z)*1.25; let l=.80+.30*sat(dot(u,g.sun.xyz));
  return VO(g.vp*vec4f(p,1.),col*l*vec3f(1.,.99,1.02),p);
}
@fragment fn fs(i:VO)->@location(0) vec4f { return outFar(i.w,i.c); }`;
const buildSeaIndex = () => { const o = []; for (let j = 0; j < SEA_NY; j++) for (let i = 0; i < SEA_NX; i++) { const a = j * (SEA_NX + 1) + i, b = a + SEA_NX + 1; o.push(a, b, a + 1, a + 1, b, b + 1); } return new Uint16Array(o); };
