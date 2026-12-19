// WGSL used only by the lake.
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

