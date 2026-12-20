// WGSL used only by the seaside.

// Track, station, train: see props() for what the kind of a vertex means. off.w = side (sign), 1 + how far the doors are open (size).
// ms.z = speed of the train in m/s.
const PLACE = /*wgsl*/`
fn place(p0:vec3f,k:i32)->vec3f {
  var p=p0; let t=sign(g.off.w); let door=abs(g.off.w)-1.;
  // The rear door answers a moment later, and a closed leaf rattles a little while the train runs.
  if(((k==10||k==16)&&t>0.)||((k==11||k==17)&&t<0.)){ p.x-=clamp(door*1.07-select(0.,.07,p.x<1.7),0.,1.)*.86; }
  if(k==10||k==11||k==16||k==17){ p.x-=.0012*(1.+sin(g.cam.w*41.+p0.x))*min(g.ms.z*.12,1.); }
  if(k==8){ let h=1.96-p.y; p.x+=h*(sin(g.cam.w*2.3+p.x*1.7)*.05+sin(g.cam.w*5.1+p.x*.9)*.02)*min(g.ms.z*.12,1.); }
  if(k==7){ let h=max(p.y-5.9,0.); let s=sin(g.cam.w*1.7+p.x*.8)*.6+sin(g.cam.w*3.1+p.z*2.+p.x)*.4; p.x+=(.030+.030*s+.07*g.ms.w*(.6+.4*s))*h; p.z+=(.012*s+.03*g.ms.w)*h; }
  // The wind bell turns on its string; the paper strip below it flies.
  if(k==18){ let h=max(BELL.y-p.y,0.); let a=.10+.75*g.ms.w; let w=g.cam.w; p+=vec3f(h*a*(.35+.30*sin(w*2.7)+.12*sin(w*6.1)),h*h*a*.5,h*a*(.45+.35*sin(w*2.1+1.)))+vec3f(sin(w*9.+h*14.),0.,cos(w*7.+h*11.))*.05*max(h-.16,0.)*(.3+g.ms.w); }
  return vec3f(p.x*t,p.y,p.z*t)+g.off.xyz;
}
const BELL=vec3f(${BELL.map(x => x.toFixed(3))});
`;
const PROP = /*wgsl*/`
struct VI { @location(0) p:vec3f, @location(1) n:vec3f, @location(2) c:vec3f, @location(3) k:f32 };
struct PO { @builtin(position) p:vec4f, @location(0) @interpolate(perspective,centroid) w:vec3f, @location(1) @interpolate(perspective,centroid) n:vec3f, @location(2) @interpolate(perspective,centroid) l:vec3f, @location(3) c:vec3f, @location(4) @interpolate(flat) k:f32 };
@vertex fn vs(v:VI)->PO { let k=i32(v.k); let t=sign(g.off.w); let w=place(v.p,k); return PO(g.vp*vec4f(w,1.),w,vec3f(v.n.x*t,v.n.y,v.n.z*t),v.p,pow(v.c,vec3f(2.2)),v.k); }
// What a shiny surface sees. Outside: sky, the wooded hill on one side, the sea on the other. Inside: floor, ceiling, a bright row of windows.
fn env(d:vec3f)->vec3f {
  let land=sst(-.12,.12,d.z); let tree=.15+.10*nz(vec2f(atan2(d.x,d.z)*.9,.4)).g;
  let top=mix(skyBase(vec3f(d.x,abs(d.y),d.z)),C(.40,.52,.40),land*(1.-sst(tree-.015,tree+.015,d.y)));
  return mix(mix(C(.22,.50,.66),C(.60,.58,.54),land),top,sst(-.03,.03,d.y));
}
fn envIn(d:vec3f)->vec3f { return mix(C(.40,.32,.27),C(.92,.90,.84),sst(-.25,.35,d.y))+vec3f(.55,.70,.80)*sst(.25,.6,abs(d.z))*(1.-sst(.22,.42,abs(d.y-.10))); }
@fragment fn fs(i:PO)->@location(0) vec4f {
  let k=i32(i.k); let open=fract(i.k)/.9; let inside=1.-sst(.60,.95,open); var n=normalize(i.n); let v=normalize(g.cam.xyz-i.w); if(dot(n,v)<0.&&(k==7||k==3)){ n=-n; }
  var c=i.c; let r=distance(i.w,g.cam.xyz); let near=1.-sst(12.,40.,r); let l=i.l; let metal=k==2||k==16||k==17; let flat_=step(.7,abs(n.y)); var gloss=0.;
  if(k==1){
    // Planks: joints every 9 cm across, and grain along. On the floor of the train also butt joints, screws and a worn way down the middle.
    let q=l.z/.09; let id=floor(q); let j=mix(.94,sst(.02,.07,.5-abs(fract(q)-.5)),1.-sst(.002,.010,r*length(g.uy.xyz)*2.*g.res.w/max(abs(v.y),.15))); let fl=flat_*step(.1,inside);
    let u=l.x/2.3+h1(id*1.7)*1.; let e=sst(.0012,.004,abs(fract(u)-.5)*-1.+.5);
    c*=1.-.50*(1.-j*e)*fl*near; c*=.88+.24*nz(vec2f(l.x*.25+id*.37*fl,(l.z+l.y)*3.)).g+.12*(h1(id+floor(u)*7.)-.5)*fl; c*=.93+.14*nz(vec2f(l.x*.9+id*.21,l.z*26.)).g;
    let w=vec2f((abs(fract(l.x/.575)-.5)-.46)*.575,(fract(q)-.5)*.09); c*=1.-.55*fl*(1.-sst(.004,.0065,length(w)))*(1.-sst(2.5,6.,r));
    c=mix(c,c*vec3f(1.22,1.20,1.16),fl*(1.-sst(.15,.55,abs(l.z)))*(.4+.6*nz(l.xz*.7).g)); gloss=fl*(.35+.65*nz(l.xz*.9+.2).g)*j;
  }
  if(k==19&&near>.01){
    // The inside of a shrub: leaves in the shade, with dark gaps between.
    let q=vec2f(l.x*.9-l.z*.7+l.y*.35,l.y*1.25+(l.x+l.z)*.25)*17.; let o=floor(q); var d1=9.; var d2=9.; var id=vec2f(0.);
    for(var y=-1;y<2;y++){ for(var x=-1;x<2;x++){ let m=o+vec2f(f32(x),f32(y)); let h=hash(m); let e=m+.5+vec2f(h-.5,fract(h*57.31)-.5)*.9-q; let u=h*6.283; let f=vec2f(e.x*cos(u)+e.y*sin(u),(e.y*cos(u)-e.x*sin(u))*1.9); let d=length(f); if(d<d1){ d2=d1; d1=d; id=m; } else if(d<d2){ d2=d; } } }
    c*=mix(1.,mix(.42,.95+.75*fract(hash(id+7.)*31.7),sst(.02,.22,d2-d1)*(1.-sst(.55,.95,d1))),near);
  }
  if(k==12){ c*=.88+.24*nz(vec2f((l.x+l.z)*2.6,l.y*.16+l.x*.31)).g; }
  if(k==3){
    let a=nz(l.xz*.125+l.y*.2).r; let b=nz(l.xz*1.5+l.y*1.3).g; c*=.84+.20*a+.14*(b-.5)*near+.04; let top=flat_;
    c*=1.+.16*(nz(l.xz*7.+l.y*5.).g-.5)*(1.-sst(3.,9.,r));
    // Runs of damp on upright faces. The scales fit the length of a tile, so that nothing shows where two meet.
    let big=nz(vec2f(l.x*.046875,.3)).r; c*=1.-.20*sst(.46,.78,nz(vec2f((l.x+l.z)*.140625,l.y*.07+big*.4)).g+(big-.5)*.5)*(1.-top);
    // A joint every four metres, and on flat ground a few hairline cracks and old stains.
    let px=r*length(g.uy.xyz)*2.*g.res.w; let j=abs(fract(l.x*.25)-.5)*4.; c*=1.-.34*(1.-sst(.010,.018+px,j))*min(1.,.02/(px+.005))*(1.-sst(30.,90.,r));
    let cr=abs(nz(l.xz*vec2f(.078125,.11)+(b-.5)*.004).b-.5); c*=1.-top*near*(.26*(1.-sst(.002,.006+px*.6,cr))*sst(.48,.60,a)+.10*sst(.52,.70,nz(l.xz*.21+.6).b));
  }
  if(k==4){
    let b=nz(l.xz*2.).g; let f=nz(l.xz*6.+.3).g; let soft=mix(.95,.55+.75*b+.45*(f-.4),near); let stone=1.-sst(7.,16.,r); c=mix(c,c*vec3f(1.15,.92,.78),sst(.4,.7,nz(l.xz*.25).r)*.5);
    if(stone>.01){
      // Broken stones: each cell has its own tint and tilt, with dark gaps between.
      let q=l.xz*21.+(nz(l.xz*.9).rg-.5)*1.6; let o=floor(q); var d1=9.; var d2=9.; var at=vec2f(0.); var id=vec2f(0.);
      for(var y=-1;y<2;y++){ for(var x=-1;x<2;x++){ let m=o+vec2f(f32(x),f32(y)); let h=hash(m); let e=m+.5+vec2f(h-.5,fract(h*57.31)-.5)*.8-q; let d=dot(e,e); if(d<d1){ d2=d1; d1=d; at=e; id=m; } else if(d<d2){ d2=d; } } }
      let h=hash(id+vec2f(37.,11.)); let gap=sst(-.10,.62,sqrt(d2)-sqrt(d1)-.30*d1);
      n=normalize(mix(n,normalize(n-vec3f(at.x,0.,at.y)*1.2+vec3f(fract(h*17.)-.5,0.,fract(h*91.)-.5)*1.7),stone)); c=c*mix(soft,(.80+.85*h)*mix(.42,1.10,gap)*(.90+.20*nz(l.xz*9.+h).g),stone); c=mix(c,vec3f(lum(c)),stone*.45*fract(h*7.3));
    } else { c*=soft; }
  }
  // Paintwork of the train: road dust low on the sides, faint runs below the windows, and sheet metal that is never quite flat.
  if((k==0||k==10||k==11)&&open>.95&&abs(l.z)>1.1&&abs(l.z)<1.3&&abs(l.y)<2.3){
    let dust=sst(.55,-.25,l.y)*(.35+.65*nz(vec2f(l.x*.5,l.y*.9)).g); c=mix(c,C(.50,.46,.41),dust*.30); c*=1.-.07*sst(.50,.85,nz(vec2f(l.x*1.1,l.y*.10+.3)).g);
    n=normalize(n+vec3f(nz(l.xy*vec2f(.30,.42)).ba-.5,0.)*.045);
  }
  let nl=dot(n,g.sun.xyz); var s=shadow(i.w+normalize(i.n)*.02+g.sun.xyz*.015);
  // Beyond the shadow map the inside of the train is in the shade, not in full sun.
  if(inside>.01){ let q=abs((g.svp*vec4f(i.w,1.)).xy); s=mix(s,.22,inside*sst(.80,.97,max(q.x,q.y))); }
  let lit=sst(-.01,mix(.12,.45,f32(k==4)),nl)*s; let up=n.y*.5+.5;
  // Shade is blue outdoors. Indoors it is lit by the windows and by light thrown back from the floor, and is dark under the seats and in the corners.
  var amb=mix(mix(vec3f(.50,.49,.58),vec3f(.55,.64,.92),up),mix(vec3f(.80,.72,.64),vec3f(.60,.63,.72),up)*1.02,inside)*mix(.62,1.,open);
  let az=abs(l.z); amb*=1.-inside*(.42*sst(.56,.80,az)*sst(.42,.10,l.y)*step(abs(n.x),.5)+.16*sst(.95,1.12,az)*sst(1.55,2.0,l.y)+.10*sst(.25,.0,l.y)*step(.1,1.-flat_)); amb*=1.+inside*.16*abs(n.z);
  var o=mix(c*amb,c*mix(vec3f(1.18,1.08,.92),vec3f(1.30,1.16,.94),inside),lit);
  let f=pow(1.-sat(dot(n,v)),4.); let rf=reflect(-v,n); let seen=mix(env(rf),envIn(rf),inside);
  if(k==0||k==10||k==11){ o=mix(o,seen,(.045+.30*f)*(1.-inside*.75)); o+=vec3f(1.,.93,.78)*pow(sat(dot(rf,g.sun.xyz)),70.)*s*.45; }
  if(metal){ let br=.96+.08*nz(vec2f(l.x*.4+l.z*9.,l.y*13.)).g; o=mix(o*br,seen*(c*.8+.22)*br,.34+.40*f); o+=vec3f(1.,.93,.80)*pow(sat(dot(rf,g.sun.xyz)),45.)*s*1.1; }
  o+=seen*gloss*(.04+.50*f)*.8;
  // Velvet: light along the nap, brushed one way and the other by the people who sat there.
  if(k==5){ let nap=nz(vec2f(l.x*.33,l.z*.9+l.y*.9)).g; o*=.90+.18*sst(.30,.70,nap)+.16*(nz(l.xz*9.+l.y*7.).g-.5); o+=c*f*mix(.5,1.6,s)*(.6+.6*nap); }
  if(k==6){ o=c*1.25; }
  if(k==13){ o=c*select(.35,2.6,abs(g.off.w)>1.03); }
  if(k==14||k==15){ let on=abs(g.off.w)>1.5&&(fract(g.cam.w*1.05)<.5)==(k==14); o=c*select(.45,3.2,on)+env(rf)*.06; }
  if(k==7){ o+=c*vec3f(1.1,1.,.4)*sat(-nl)*s*.55*sat(dot(-v,g.sun.xyz)+.4); }
  if(k==18){ o=mix(o,env(rf),.12+.5*f)+c*sat(-nl)*s*.5; }
  // Boats: no more haze than the water round them.
  if(i.w.z< -100.){ return safe(vec4f(mix(o,haze(0.),.22+.78*sst(-230.,-900.,i.w.z)),1./r),12.); }
  return outFar(i.w,o);
}
// Panes. From outside they carry the sky and the hill over a dim room; from inside they are nearly clear, with a soft slanted streak.
@fragment fn glass(i:PO)->@location(0) vec4f {
  let v=normalize(g.cam.xyz-i.w); var n=normalize(i.n); let outside=dot(n,v)>0.; if(!outside){ n=-n; }
  n=normalize(n+vec3f(nz(i.l.xy*.35).ba-.5,0.)*.02); let f=pow(1.-sat(dot(n,v)),3.); let d=reflect(-v,n);
  let q=i.l.x*.8+i.l.y*1.1+dot(v,vec3f(.5,.2,.1)); let st=sst(.50,.62,nz(vec2f(q*.21,.3)).r);
  let R=select(.035+.42*f+st*.045,.13+.62*f+st*.07,outside); let T=select(.02,.26,outside); let a=R+T*(1.-R);
  return vec4f((select(envIn(d),env(d),outside)*R+C(.20,.27,.29)*T*(1.-R))/a,sat(a));
}`;

// What the sea breeze carries along: seed fluff and dust in the light. off.x = how far the wind has blown since the start.
const FLUFF = /*wgsl*/`
struct FO { @builtin(position) p:vec4f, @location(0) u:vec2f, @location(1) a:f32, @location(2) w:vec3f };
@vertex fn vs(@builtin(vertex_index) vi:u32,@builtin(instance_index) ii:u32)->FO {
  let n=f32(ii); let r=fract(vec4f(.7548777,.5698403,.8191725,.6710436)*n+vec4f(.1,.3,.6,.2)); let t=g.cam.w; let B=vec3f(26.,5.,22.); let k=.7+.6*r.w;
  let o=r.xyz*B+vec3f(g.off.x*k,sin(t*.5+n)*.4-t*.05*r.y,g.off.x*k*.45); let c=vec3f(g.cam.x,8.4,g.cam.z); let q=fract((o-c)/B+.5)-.5; let w0=c+q*B;
  let w=w0+vec3f(sin(t*1.3+n)*.18,sin(t*1.9+n*2.)*.10,cos(t*1.1+n)*.18); let e=abs(q)*2.; let d=distance(w,g.cam.xyz);
  let a=sst(1.,.8,max(e.x,max(e.y,e.z)))*sst(.8,2.2,d)*(.45+.55*backlight(w))*step(w.y,14.)*f32(w.z>-16.); let sz=mix(.006,.017,r.w*r.w*r.w);
  let j=vec2f(f32(vi%2u),f32(vi/2u))*2.-1.; let px=d*length(g.uy.xyz)*1.6*g.res.w; let z=max(sz,px);
  return FO(g.vp*vec4f(w+normalize(g.rx.xyz)*j.x*z+normalize(g.uy.xyz)*j.y*z,1.),j,a*min(1.,sz*sz/(px*px)*1.6)*sst(0.,.35,sz/px),w);
}
@fragment fn fs(i:FO)->@location(0) vec4f { let r=length(i.u); let a=(sst(1.,.1,r)*.5+sst(.35,.0,r)*.5)*i.a; return vec4f(C(1.,.98,.92)*(.75+.6*shadow(i.w)),sat(a)*.85); }`;

// Ground of the coast: grass, sea wall, coast road, the strip beside the track, the trodden way behind the platform.
const LAND = /*wgsl*/`
struct TO { @builtin(position) p:vec4f, @location(0) @interpolate(perspective,centroid) w:vec3f, @location(1) n:vec3f };
@vertex fn vs(@location(0) p:vec3f,@location(1) n:vec3f,@location(2) k:f32)->TO { let w=p+g.off.xyz; return TO(g.vp*vec4f(w,1.),w,n); }
@fragment fn fs(i:TO)->@location(0) vec4f {
  let w=i.w; let n=normalize(i.n); let z=w.z; let b=nz(w.xz*.5).g; let a=nz(w.xz*.11).r; let r=distance(w,g.cam.xyz);
  let fine=1.-sst(6.,22.,r); var c=meadow(w.xz)*(.60+.34*b+.26*sst(18.,60.,r)); c*=1.+fine*.50*(nz(w.xz*vec2f(5.,2.1)+b*.2).g-.5); let j=(b-.5)*.5+(a-.5)*.8;
  var dirt=C(.66,.58,.47)*(.80+.4*b)*(1.+.22*(nz(w.xz*4.3).g-.5)*fine);
  // Small stones on the bare ground.
  let sq=w.xz*13.; let sh_=hash(floor(sq)); let so=fract(sq)-.5-.3*(vec2f(sh_,fract(sh_*37.))-.5); dirt=mix(dirt,C(.80,.76,.70)*(.7+.5*fract(sh_*91.))*(1.-.5*so.x-.5*so.y),step(sh_,.10)*(1.-sst(.12,.26,length(so*vec2f(1.,1.4))))*(1.-sst(5.,12.,r)));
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
