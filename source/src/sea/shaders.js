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
  if(k==3){ let a=nz(l.xz*.125+l.y*.2).r; let b=nz(l.xz*1.5+l.y*1.3).g; c*=.84+.20*a+.14*(b-.5)*near+.04; c*=1.-.18*sst(.55,.8,nz(vec2f(l.x*.5+l.z*.5,l.y*.12)).g)*(1.-abs(n.y)); }
  if(k==4){ let b=nz(l.xz*2.).g; let f=nz(l.xz*6.+.3).g; c*=mix(.95,.55+.75*b+.45*(f-.4),near); c=mix(c,c*vec3f(1.15,.92,.78),sst(.4,.7,nz(l.xz*.25).r)*.5); }
  let nl=dot(n,g.sun.xyz); let s=shadow(i.w+n*.02+g.sun.xyz*.015); let lit=sst(-.01,.12,nl)*s; let up=n.y*.5+.5;
  // Shade is blue outdoors. Indoors it is lit by the windows and by light thrown back from the floor.
  let amb=mix(mix(vec3f(.50,.49,.58),vec3f(.55,.64,.92),up),mix(vec3f(.80,.72,.64),vec3f(.60,.63,.72),up)*1.02,inside)*mix(.62,1.,open);
  var o=mix(c*amb,c*mix(vec3f(1.18,1.08,.92),vec3f(1.30,1.16,.94),inside),lit);
  let f=pow(1.-sat(dot(n,v)),4.); let rf=reflect(-v,n);
  if(k==0||k>=10){ o=mix(o,env(rf),(.03+.20*f)*(1.-inside*.7)); o+=vec3f(1.,.93,.78)*pow(sat(dot(rf,g.sun.xyz)),70.)*s*.45; }
  if(k==2){ o=mix(o,env(rf)*mix(.95,.55,inside)*(c+.25),.16+.35*f); o+=vec3f(1.,.93,.80)*pow(sat(dot(rf,g.sun.xyz)),45.)*s*1.1; }
  if(k==5){ o+=c*f*mix(.5,1.6,s)*.8; o*=.93+.14*nz(l.xz*3.+l.y*2.).g; }
  if(k==6){ o=c*1.25; }
  if(k==7){ o+=c*vec3f(1.1,1.,.4)*sat(-nl)*s*.55*sat(dot(-v,g.sun.xyz)+.4); }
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
  let s=shadow(w+n*.03)*cloudShade(w.xz); let lit=sst(-.05,.25,dot(n,g.sun.xyz))*s;
  c=mix(c*SH*.95,c*vec3f(1.20,1.12,.92),lit);
  return out(w,c);
}`;

// The sea. No mirror pass: it reflects the plain sky colours only.
const SEA = /*wgsl*/`
struct W { @builtin(position) p:vec4f, @location(0) d:vec3f };
@vertex fn vs(@builtin(vertex_index) i:u32)->W {
  let w=vec3f(g.cam.x+(f32(i&1u)*2.-1.)*40000.,0.,select(-16.8,-40000.,i>1u)); return W(g.vp*vec4f(w,1.),w-g.cam.xyz);
}
// The two wide octaves are turned: lattice lines that run straight out to sea would show as bright bands.
fn slope(p:vec2f,t:f32,r:f32)->vec2f {
  let a=nz(vec2f(p.x*.77+p.y*.64,p.y*.77-p.x*.64)*.011+vec2f(t*.0016,t*.0030)).ba-.5; let b=nz(vec2f(p.x*.94-p.y*.34,p.y*.94+p.x*.34)*vec2f(.045,.070)+vec2f(-t*.004,t*.009)).ba-.5; let c=nz(p*vec2f(.17,.26)+vec2f(t*.010,t*.014)).ba-.5; let d=nz(p*.75+vec2f(t*.03,-t*.02)).ba-.5;
  return a*.50*(1.-sst(300.,1500.,r)*.8)+b*.42*(1.-sst(90.,420.,r)*.9)+c*.34*(1.-sst(30.,130.,r))+d*.20*(1.-sst(8.,35.,r));
}
// Two octaves of noise, each a power of two coarser than the last, blended by distance.
fn spark(p:vec2f,t:f32,r:f32)->f32 {
  let l=log2(max(r*length(g.uy.xyz)*g.res.w*90.,1.)); let a=exp2(-floor(l)); let k=fract(l); let m=vec2f(.5,1.9)/(1.+r*.0012*vec2f(0.,1.));
  let u=nz(p*m*a+vec2f(t*.020,-t*.012)).g+nz(p*m*a*.71+vec2f(-t*.016,t*.023)).g; let v=nz(p*m*a*.5+vec2f(t*.020,-t*.012)).g+nz(p*m*a*.355+vec2f(-t*.016,t*.023)).g; return mix(u,v,k)*.5;
}
@fragment fn fs(i:W)->@location(0) vec4f {
  let d=normalize(i.d); let r=min(g.cam.y/max(-d.y,1e-5),20000.); let w=g.cam.xyz+d*r; let p=w.xz; let t=g.cam.w; let sh=-16.9-p.y; disc=0.;
  let s=slope(p,t,r); let n=normalize(vec3f(s.x,1.,s.y)*vec3f(.55,1.,.55)); let nv=sat(dot(n,-d)); let fr=.02+.60*pow(1.-nv,4.);
  var q=reflect(d,n); q.y=max(q.y,.03); q=normalize(q);
  let patch_=nz(p*vec2f(.0035,.012)+.2).r; let band=nz(p*vec2f(.0012,.0065)+vec2f(0.,t*.0004)).g;
  let deep=sst(4.,150.,sh+(patch_-.5)*110.); var body=mix(C(.36,.80,.78),C(.12,.58,.72),sst(0.,38.,sh+(patch_-.5)*40.)); body=mix(body,C(.07,.38,.64),deep); body=mix(body,C(.05,.27,.54),sst(150.,1400.,sh)*.85);
  body*=.86+.34*sst(.30,.72,band); body+=C(.20,.62,.58)*sat(s.y*1.6+.12)*(1.-sst(80.,500.,r))*.35;
  // Only the plain sky is mirrored: the edges of clouds and hills would run down the water as columns.
  var c=mix(body,skyBase(q),fr);
  // Sun on the water: a broad soft path, broken into sparks.
  let sd=sat(dot(q,g.sun.xyz)); let h=normalize(g.sun.xyz-d); let nh=sat(dot(n,h)); let az=sat(dot(normalize(d.xz),normalize(g.sun.xz)));
  let sp=spark(p,t,r);
  c+=vec3f(1.,.95,.82)*(pow(az,30.)*.10+pow(nh,160.)*.55); c+=vec3f(1.,.96,.86)*sst(.62,.74,sp+pow(nh,30.)*.10+pow(az,12.)*.03)*(pow(az,9.)*.9+.04)*(1.-sst(1200.,4000.,r)*.7)*1.9;
  // Foam: lines that run in on the wall, and small caps further out.
  let e=nz(p*vec2f(.07,.11)+t*.004).r; let f=nz(p*vec2f(.55,.8)+vec2f(t*.02,t*.03)).g; let run=sh*.42+t*.55+e*5.;
  let ln=sst(.80,.98,sin(run))*exp(-sh*.05)+(1.-sst(.3,2.2,sh+sin(t*.8+p.x*.12)*.6+e*1.2)); var fo=sst(.34,.62,ln*(.45+f*.9));
  let cap=nz(p*vec2f(.020,.085)+vec2f(t*.0012,t*.007)).g; fo=max(fo,sst(.665,.73,cap)*sst(.42,.6,f)*sst(12.,40.,sh)*(1.-sst(300.,900.,r))*.8);
  c=mix(c,mix(C(.80,.90,.95),C(1.,1.,.98),sst(.4,.9,fo)),sat(fo)*.92);
  c=mix(c,haze(sat(dot(d,g.sun.xyz))),sat(1.-exp(-max(r-100.,0.)*.00022))*.55);
  return safe(vec4f(c,1./max(r,.01)),12.);
}`;
