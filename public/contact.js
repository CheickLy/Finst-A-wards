// Orthographic contact bench. Distances in metres, vertical axis Y.
// Each guest uses one scale. Cel landmarks are independent of chair geometry.
const seatBody={
  malik: {span:46,shin:.42,spread:.255,back:.205,half:.35},
  imani: {span:44,shin:.39,spread:.075,back:.18,half:.255},
  rafael:{span:44,shin:.405,spread:.28,back:.23,half:.41},
  kenji: {span:48,shin:.36,spread:.16,back:.16,half:.245}
};
const contactHeight=.42;
// Median underside of the seated thigh in the six profile drawings.
// Only use visible, unobstructed seams. Gowns and robes hide the seam.
// A cel ends at y=207. Keep the original body scale independent of the pan.
const thighRow={
  malik:156,damien:166,guest11:174,guest13:165,guest15:169,guest17:168,
  guest19:170,guest20:171,guest22:169,guest24:167,guest26:169,guest28:171,
  guest30:162,guest32:164,guest33:170,guest35:165,guest37:172,guest40:167,
  guest42:174,guest44:166,guest45:166,guest47:163,guest49:163,guest51:170,
  guest54:166,guest56:169,guest58:168
};
function supportHeight(id){
  // One small allowance for compressed fabric and the pixel outline.
  const span=seatBody[id].span;
  return thighRow[id]===undefined?contactHeight:
    Math.max(.34,Math.min(.46,(207-thighRow[id]+1)*contactHeight/span));
}
const rad=Math.PI/180;
// Screen-space landmarks, from the unmodified 220 x 210 cels, after
// reflection. Pelvis x, jacket/thigh underside y, torso axis x, knee
// band x, visible sole centres. Hidden footwear carries no fake landmark.
const seatRegistration={
 malik:[[110,160,109,110,82,138],[98,161,97,119,99,142],[84,161,84,133,135],[92,166,91,125,101,142],
   [110,162,110,110,80,140],[128,166,129,95,78,119],[136,161,136,87,85],[122,161,121,101,74,120]],
 imani:[[110,163,109,110,102,118],[96,163,98,124,122,136],[94,163,96,134,139],[92,164,94,132,151],
   [110,163,110,110],[128,164,126,88,69],[126,163,124,86,81],[124,163,123,95,84,98]],
 rafael:[[110,162,110,110,78,144],[100,163,102,119,95,142],[88,163,91,132,130],[91,168,92,129,104,147],
   [110,162,110,110,78,142],[129,168,128,91,73,116],[132,163,129,88,90],[119,163,118,102,74,124]],
 kenji:[[110,158,109,110,91,130],[99,159,99,116,100,138],[89,159,88,127,132],[91,167,89,121,106,139],
   [109,159,109,109,88,128],[129,167,131,99,81,114],[131,159,132,93,88],[120,159,119,104,80,120]]
};
// Visible gold footwear intervals in source columns, after reflection.
// The back diagonal only exposes the toe box. The rear hem hides both feet.
const sandalBounds=[[96,128],[111,152],[125,154],[144,159],null,[61,76],[66,95],[66,109]];
// Fit one rigid origin to each drawing, once. Keep the observed hip
// dominant and constrain it to the central 6 cm of the loaded cushion.
// An occluded foot contributes no evidence. A visible toe is compared
// with the toe point rather than the ankle.
function fitDrawing(id,sector){
  const b=seatBody[id],drawing=seatRegistration[id][sector];
  const [hip,,torso,knee,...feet]=drawing;
  const angle=rad*45*sector,m=contactHeight/b.span;
  const ca=Math.cos(angle),sa=Math.sin(angle);
  const toeOnly=id==='imani'&&(sector===3||sector===5);
  const forward=b.shin+(toeOnly?.13:0);
  const predicted=[-1,1].map(s=>(sa*forward-ca*s*b.spread)/m).sort((a,b)=>a-b);
  const evidence=[hip,hip,hip,hip,torso,knee-sa*b.shin/m];
  feet.forEach((sole,i)=>{
    const offset=feet.length===2?predicted[i]:toeOnly?predicted[sa>0?1:0]:sa*forward/m;
    evidence.push(sole-offset);
  });
  const mean=evidence.reduce((a,b)=>a+b,0)/evidence.length;
  const bound=Math.floor(.03/m);
  return Math.round(Math.max(hip-bound,Math.min(hip+bound,mean)));
}
const fittedOrigins=Object.fromEntries(Object.entries(seatRegistration).map(([id,cels])=>
  [id,cels.map((_,sector)=>fitDrawing(id,sector))]));
function shoeProjection(rig,sector,ca,sa,frame){
  const {id}=rig,b=seatBody[id],m=contactHeight/b.span;
  const hip=fittedOrigins[id][sector];
  const [,,,,...visible]=seatRegistration[id][sector];
  const sole=visible.map(u=>(u-hip)*m);
  const toeOnly=id==='imani'&&(sector===3||sector===5);
  // Compare a visible toe to the end of its own footprint. Don't move
  // the ankle to the toe, or infer a second leg behind an opaque hem.
  const bounds=id==='imani'?sandalBounds[sector]:null;
  const edges=bounds?.map(u=>(u-hip)*m);
  // Follow the separation between shoes in this cel. Oblique poses can
  // show two feet despite having no two-sole marker in the idle artwork.
  const split=frame.soleSplit;
  const middle=split!=null?split*m:sole.length===2?(sole[0]+sole[1])/2:sa*b.shin;
  // Leg IDs come from the drawing. For a single visible shoe, the near
  // side of the profile is fixed throughout that sector.
  const signed=sector<4?1:-1;
  const leftSign=sector===3||sector===4||sector===5?-1:1;
  return lateral=>{
    const leg=split!=null||sole.length===2?(lateral<middle?leftSign:-leftSign):signed;
    const d=ca*(b.shin+(toeOnly?.13:0))+sa*b.spread*leg;
    let shoe=b.gown?0:1;
    if(id==='imani'){
      if(!edges)shoe=0;
      else{
        const distance=Math.max(0,edges[0]-lateral,lateral-edges[1]);
        const t=Math.min(1,distance/.12);
        shoe=1-t*t*(3-2*t);
      }
    }
    return {d,shoe};
  };
}
const rigCache=new Map();
function contactStation(id,side,arrangement='stage',assignment=null){
  const key=[id,side,arrangement,assignment?.table].join('/');
  if(rigCache.has(key))return rigCache.get(key);
  const dims=seatBody[id],inward=arrangement==='inward';
  const table=assignment??recoveryTable;
  const stage=sidewaysHeading(table,stageAttention);
  const bearing=stage+(assignment?.bearing??({malik:180,imani:-90,rafael:0,kenji:90}[id]+(inward?0:16)))*rad;
  const radius=.74+(assignment?.gap??{malik:.49,imani:.46,rafael:.53,kenji:.45}[id]);
  const x=table.x+radius*Math.sin(bearing),z=table.z-radius*Math.cos(bearing);
  const gaze=sidewaysHeading({x,z},inward?recoveryTable:stageAttention);
  const chair=gaze+(side?(assignment?.turn??(id==='kenji'?-1:1))*Math.PI/2:0);
  const vector=yaw=>[Math.sin(yaw),0,-Math.cos(yaw)];
  const at=(yaw,u,y,f)=>[x+u*Math.cos(yaw)+f*Math.sin(yaw),y,z+u*Math.sin(yaw)-f*Math.cos(yaw)];
  // Keep the seat pan short enough to clear shins. Widen across the hips
  // and extend the rear posts independently of the front legs.
  const halfWidth=side?.30:Math.max(.31,dims.half-.02);
  const depth=side?Math.max(.32,dims.half+.02):.31;
  const back=side?Math.max(.32,dims.half+.085):Math.max(.30,dims.back+.095);
  const chairOrigin=[x,0,z],seatCenter=at(chair,0,supportHeight(id),0);
  const rig={...assignment,id,x,z,side,gaze,chair,chairOrigin,seatCenter,pelvis:[...seatCenter],
    guestForward:vector(gaze),chairForward:vector(chair),halfWidth,depth,
    backrest:{point:at(chair,0,seatCenter[1],-back),normal:vector(chair),distance:back},
    feet:[-dims.spread,dims.spread].map(u=>at(gaze,u,0,dims.shin)),
    toes:[-dims.spread,dims.spread].map(u=>at(gaze,u,0,dims.shin+(id==='imani'?.13:.145))),
    heels:[-dims.spread,dims.spread].map(u=>at(gaze,u,0,dims.shin-.075)),
    knees:[-dims.spread,dims.spread].map(u=>at(gaze,u,seatCenter[1]+.115,dims.shin))};
  function lock(obj){Object.values(obj).forEach(v=>{if(v&&typeof v==='object')lock(v)});return Object.freeze(obj)}
  rigCache.set(key,lock(rig));
  return rig;
}
// Cache only the most recent colour/depth pair per chair during applause.
const chairLayers=new Map();
const chairGeometry=new WeakMap();
function contactBench(canvas,id,side,angle,mode='solo',guides=false,stamp=null){
  const ctx=canvas.getContext('2d',{willReadFrequently:true}),W=canvas.width,H=canvas.height;
  const seats=stamp?[stamp.rig]:Object.keys(seatBody).map(k=>contactStation(k,side&&(mode!=='group'||k!=='malik'),mode==='group'&&!side?'inward':'stage'));
  const subject=seats.find(s=>s.id===id);
  const solo=mode==='solo',group=mode==='group';
  const center=solo?subject:group?recoveryTable:{x:(subject.x+recoveryTable.x)/2,z:(subject.z+recoveryTable.z)/2};
  const theta=(group?sidewaysHeading(recoveryTable,stageAttention):subject.gaze)+angle*rad;
  const S=Math.sin(theta),C=Math.cos(theta),pitch=stamp?.pitch??(group?14:7)*rad,P=Math.sin(pitch),Q=Math.cos(pitch);
  const unit=stamp?.unit??Math.min(W/(solo?1.9:group?4.12:3.65),H/(solo?1.98:group?2.98:2.38));
  const cx=W/2,cy=H/2+unit*.75;
  const project=([x,y,z])=>{
    x-=center.x;z-=center.z;
    const d=x*S-z*C;
    return [cx-unit*(x*C+z*S),cy+unit*(P*d-Q*y),Q*d+P*y];
  };
  if(!stamp){
  ctx.fillStyle='#201920';ctx.fillRect(0,0,W,H);
  const extent=group?14:8;
  for(let i=-extent;i<=extent;i++){
    ctx.strokeStyle=i%4?'#3c3038':'#604748';ctx.lineWidth=i%4?1:1.5;
    for(const j of [0,1]){
      ctx.beginPath();
      for(const a of [-extent/4,extent/4]){
        const [x,y]=project([center.x+(j?a:i*.25),0,center.z+(j?i*.25:a)]);
        ctx.lineTo(x,y);
      }
      ctx.stroke();
    }
  }
  }
  if(stamp){
    // Ground the chair in the same projection as the contact markers.
    ctx.fillStyle="#291a20";
    ctx.beginPath();
    ctx.ellipse(cx,cy,.42*unit,.38*unit*Math.abs(P),0,0,2*Math.PI);
    ctx.fill();
  }
  const surface=stamp?.motion?ctx.createImageData(W,H):ctx.getImageData(0,0,W,H),pixels=new Uint32Array(surface.data.buffer);
  const zbuf=new Float32Array(W*H).fill(-Infinity);
  function triangle(a,b,c,rgb){
    const [x,y,d]=a, ux=b[0]-x,uy=b[1]-y,vx=c[0]-x,vy=c[1]-y;
    const det=ux*vy-uy*vx;
    if(Math.abs(det)<.0001)return;
    const l=Math.max(0,Math.floor(Math.min(x,b[0],c[0]))),r=Math.min(W,Math.ceil(Math.max(x,b[0],c[0])));
    const t=Math.max(0,Math.floor(Math.min(y,b[1],c[1]))),bot=Math.min(H,Math.ceil(Math.max(y,b[1],c[1])));
    for(let j=t;j<bot;j++)for(let i=l;i<r;i++){
      const u=((i+.5-x)*vy-(j+.5-y)*vx)/det,v=((j+.5-y)*ux-(i+.5-x)*uy)/det;
      if(u<-.00001||v<-.00001||u+v>1.00001)continue;
      const depth=d+(b[2]-d)*u+(c[2]-d)*v,k=j*W+i;
      if(depth>=zbuf[k]-1e-6){zbuf[k]=depth;pixels[k]=rgb;}
    }
  }
  function face(points,color){
    const pts=points.map(project),v=parseInt(color.slice(1),16);
    const rgb=0xff000000|(v&255)<<16|(v&0xff00)|v>>16;
    for(let i=1;i<pts.length-1;i++)triangle(pts[0],pts[i],pts[i+1],rgb);
  }
  const ring=(x,y,z,w,h)=>Array.from({length:48},(_,i)=>[x+w*Math.cos(i*Math.PI/24),y,z+h*Math.sin(i*Math.PI/24)]);
  const disc=(x,y,z,w,h,color)=>face(ring(x,y,z,w,h),color);
  const marks=[];
  function guest(station){
    const {x,z,gaze,chair,id}=station,b=seatBody[id];
    const local=(u,y,v)=>{
      const w=u*station.halfWidth/.32;
      const r=v<=0?v:v<=.28?v*station.depth/.31:station.backrest.distance+(v-.292);
      // The brass ferrule terminates at the grid plane.
      if(y===.006)y=0;
      return [x+w*Math.cos(chair)-r*Math.sin(chair),y,z+w*Math.sin(chair)+r*Math.cos(chair)];
    };
    const body=(u,y,f)=>[x+u*Math.cos(gaze)+f*Math.sin(gaze),y,z+u*Math.sin(gaze)-f*Math.cos(gaze)];
    const bearing=sidewaysHeading(station,{x:x+S,z:z-C})-gaze;
    const sector=(8+Math.round(Math.atan2(Math.sin(bearing),Math.cos(bearing))*4/Math.PI))%8;
    const direction=gaze+sector*45*rad;
    const rest=stamp?.motion&&b.atlas&&illustratedSheets.get(id)?.naturalWidth?null:b.atlas?banquetFrame(id,sector):staticSeatedCel(station,{x:x+Math.sin(direction),z:z-Math.cos(direction)});

    const motion=stamp?.motion;
    const frame=motion?reactionCel(station,sector,rest,motion):rest;
    if(!frame)throw Error('Missing seat artwork');
    const lift=frame.lift??0;
    const travel=frame.travel??(lift*b.shin);
    const [sx,sy,sz]=project(station.chairOrigin);
    const a=theta-gaze,ca=Math.cos(a),sa=Math.sin(a);
    const m=contactHeight/b.span,scale=m*unit;
    const feet=station.feet,pan=station.seatCenter[1];
    const [hip,,torso,knees]=seatRegistration[id][sector];
    const origin=frame.origin??hip;

    const cached=motion&&chairLayers.get(station);
    if(cached&&cached.key===stamp.meshKey){
      pixels.set(cached.color);zbuf.set(cached.depth);
    }else{
      // Geometry is immutable for this seat. Project the same vertices at
      // each camera bearing, including the individual foot shadows.
      let faces=chairGeometry.get(station);
      if(!faces){
        const shadows=[];
        const parts=banquetFaces(local,pan-.003,Infinity,true,(x,y,z,w,h,color)=>{
          shadows.push({points:ring(x,y,z,w,h),color});
        });
        faces=[...shadows,...parts];
        chairGeometry.set(station,faces);
      }
      if(motion)disc(x,0,z,.42,.38,'#291a20');
      for(const f of faces)face(f.points,f.color);
      if(motion)chairLayers.set(station,{key:stamp.meshKey,color:pixels.slice(),depth:zbuf.slice()});
    }
    marks.push([station.pelvis,'#ffc579'],[station.backrest.point,'#f095bd'],...feet.map(f=>[f,'#61ffbe']));
    // Rasterize the intact cel against the same depth buffer as the chair.
    // Source y=207 is the sole plane. The front shins stand ahead of the
    // pelvis. Account for this depth in elevation instead of projecting the
    // entire silhouette onto the vertical plane through the chair centre.
    const data=frame.colorData??=new Uint32Array(frame.sheet.getContext('2d').getImageData(0,0,220,210).data.buffer);
    const sign=frame.mirror?-1:1;
    // The directional art has either a pair of separate soles or one
    // silhouette in profile. A whole sole lies on a single ground plane.
    if(!b.gown&&id!=='imani'&&frame.soleSplit===undefined){
      const bands=[];
      for(let x=0;x<220;x++){
        let sole=false;
        for(let y=198;y<=206&&!sole;y++)sole=(data[y*220+x]>>>24)>127;
        if(!sole)continue;
        if(!bands.length||x>bands.at(-1)[1]+2)bands.push([x,x]);
        else bands.at(-1)[1]=x;
      }
      const runs=bands.filter(([l,r])=>r-l>=4);
      frame.soleSplit=runs.length===2?sign*((runs[0][1]+runs[1][0]+1)/2-110):null;
    }
    // Bound the inner raster loop to opaque source columns and scanlines.
    if(!frame.rows){
      const first=new Uint8Array(220).fill(207),last=new Uint8Array(220);
      for(let r=0;r<207;r++)for(let c=0;c<220;c++)if(data[r*220+c]>>>24){
        if(first[c]===207)first[c]=r;
        last[c]=r;
      }
      frame.rows={first,last};
    }
    const {first,last}=frame.rows;
    const footwear=shoeProjection(station,sector,ca,sa,frame);
    const gown=id==='imani'||b.gown;
    const chairView=Math.cos(theta-chair);
    const backClearance=station.backrest.distance;
    const thickness=Math.hypot(b.half*sa,b.back*ca);
    const clamp=n=>Math.max(0,Math.min(1,n));
    for(let i=Math.max(0,Math.floor(sx-unit));i<Math.min(W,sx+unit);i++){
      const lateral=(i+.5-sx)/unit;
      const col=Math.floor((sign===1?origin:220-origin)+sign*lateral/m);
      if(col<0||col>=220||first[col]===207)continue;
      const {d:footD,shoe:hem}=footwear(lateral);
      // Hanging cloth is outside the open seat edge. On the backrest
      // side it passes behind the posts and the stretcher.
      // A hanging skirt wraps the three open edges. Resolve the first
      // edge on this ray in chair space, so the rear posts can hide
      // fabric without drawing the front apron through the knees.
      const cross=Math.sin(theta-chair);
      const backRay=chairView<0?(-backClearance-cross*lateral)/chairView:Infinity;
      const sideRay=Math.abs(cross)<1e-5?Infinity:(station.halfWidth+Math.sign(cross)*chairView*lateral)/Math.abs(cross);
      const open=backRay>=sideRay;
      // The fabric wraps the open perimeter of the seat. Use the actual
      // support extent instead of a single circular radius at the corners.
      // Only the cloth follows the perimeter. Shoe pixels keep the
      // depth of their own contact, including at grazing angles.
      // The support function of this chair in camera space. A standing
      // skirt follows the planted feet rather than the vacated cushion.
      const rim=Math.abs(cross)*station.halfWidth+Math.max(.32*chairView,-station.depth*chairView);
      const standingDepth=b.shin*ca;
      const skirtDepth=blend(open?rim*.78:standingDepth,standingDepth,lift);
      const lowerD=hem*footD+(1-hem)*skirtDepth;
      const depthAt=y=>{
        const planted=clamp((pan-y)/pan);
        return lowerD*planted+travel*ca*(1-planted);
      };
      let bottom=Math.round(sy+unit*P*lowerD);
      if((data[206*220+col]|data[205*220+col])>>>24){
        for(let j=bottom;j<Math.min(H,bottom+Math.ceil(unit*(stamp ? .018 : .009)));j++){
          const k=j*W+i;
          if(sz+lowerD*Q>zbuf[k])pixels[k]=0xff150e15;
        }
      }
      const core=(torso-hip)*m+travel*sa,lap=(knees-hip)*m;
      const bodyRadius=Math.hypot(b.half*ca,b.back*sa);
      const bodySurface=thickness*Math.sqrt(Math.max(.04,1-((lateral-core)/bodyRadius)**2));
      const kneeWidth=.15+Math.abs(ca)*b.spread;
      const kneeSurface=footD+.095*Math.sqrt(Math.max(0,1-((lateral-lap)/kneeWidth)**2));
      const minRow=Math.max(first[col],motion?0:32);
      if(last[col]<206){
        const y=(206-last[col])*m;
        bottom=Math.round(sy+unit*(P*depthAt(y)-Q*y));
      }
      for(let row=last[col];row>=minRow;row--){
        const y=(207-row)*m,offset=depthAt(y);
        const top=Math.round(sy+unit*(P*offset-Q*y)),rgba=data[row*220+col];
        if(top<bottom&&rgba>>>24){
          // Use the visible thigh band to distinguish jacket tails from shins.
          // Project a rounded torso and the bent knee rather than treating
          // the sleeve, face and hands as a plane of uniform thickness.
          let near=y<=pan?lowerD+.074:bodySurface;
          // Model the seated pelvis above the cushion, separately from the shins.
          if(stamp&&y>=pan-.025&&y<pan+.15)
            near=Math.max(near,bodySurface);
          if(y>pan&&y<.77&&Math.abs(lateral-lap)<kneeWidth)
            near=Math.max(near,kneeSurface);
          if(gown&&y<pan+.035){
            const clothEdge=rim+.018;
            // The hem follows the outer skirt, including the edge beyond
            // the side rail. Behind the backrest, keep the rear posts visible.
            const drape=open?Math.max(clothEdge,skirtDepth+.045):Math.min(.18,backClearance-.08);
            // The gold sandal and the velvet can share a column. Only
            // material in the sandal opening belongs to the shin plane.
            const red=rgba&255,blue=(rgba>>>16)&255;
            const fabric=b.gown||blue>=red*.65;
            near=fabric||y>.34?drape:footD+.055;
            if(open)near=Math.max(near,clothEdge);
          }
          // A seated point must lie on the cushion side of the back plane.
          // Compare the ray with that plane in the chair's local frame.
          if(y>=pan&&y<pan+.61&&Math.abs(chairView)>.001){
            const plane=(-backClearance-Math.sin(theta-chair)*lateral)/chairView;
            if(Math.abs(plane)<.54)near=chairView>0?Math.max(near,plane+.01):Math.min(near,plane-.01);
          }
          // A lower leg occupies the open side of the seat, beyond the
          // front stretcher in body coordinates. Bound depth by that plane
          // so a rail cannot terminate in the middle of a trouser leg.
          if(!gown&&y<pan+.015&&Math.abs(ca)>.001){
            const front=station.side?station.halfWidth:.32;
            const plane=(front-sa*lateral)/ca;
            if(Math.abs(plane)<.67)near=ca>0?Math.max(near,plane+.01):Math.min(near,plane-.01);
          }
          if(lift>0&&(gown||y>.22)){
            // Keep the ankle on its original plane. As weight transfers,
            // the upper body clears the pan and moves over the feet.
            const projected=b.shin*ca+Math.max(.08,bodySurface);
            const weight=lift*(gown?1:clamp((y-.22)/.20));
            const shifted=near*(1-weight)+projected*weight;
            near=shifted;
          }
          if(b.atlas&&lift>0&&y>.22&&y<.60&&ca>.03){
            // The upper leg joins the registered shin, including the
            // near leg's lateral depth on diagonal views. Do not let a
            // raised thigh fall back behind the seat trim.
            const kneeWeight=lift*clamp((.60-y)/.12)*clamp((y-.22)/.10);
            near=Math.max(near,blend(near,footD+.095,kneeWeight));
          }
          // Long outer robes fall over the exposed cushion edge while
          // the trouser legs still follow their individual shoe planes.
          if((id==='guest9'||id==='guest61')&&open&&y>.12&&y<pan+.06){
            const red=rgba&255,green=(rgba>>>8)&255,blue=(rgba>>>16)&255;
            if(green>red*1.3||red>blue*1.6)
              near=Math.max(near,blend(rim+.03,standingDepth,lift));
          }
          const d=sz+Q*near+P*y;
          for(let j=Math.max(0,top);j<Math.min(H,bottom);j++){
            const k=j*W+i;
            if(d>=zbuf[k]){pixels[k]=rgba;zbuf[k]=d;}
          }
        }
        bottom=top;
      }
    }
  }
  if(group)seats.forEach(guest);else guest(subject);
  if(!solo){
    // Bare production table dimensions, with a solid edge and pedestal.
    const {x,z}=recoveryTable;
    function cylinder(rx,rz,lo,hi,edge,cap){
      const a=ring(x,lo,z,rx,rz),b=ring(x,hi,z,rx,rz);
      a.forEach((p,i)=>{const j=(i+1)%a.length;face([p,a[j],b[j],b[i]],edge);});
      face(b,cap);
    }
    cylinder(.40,.26,0,.04,'#211722','#58322d');
    cylinder(.065,.065,.04,.717,'#aa6c43','#d09860');
    cylinder(.74,.74,.717,.76,'#58322d','#d2915a');
    cylinder(.69,.69,.76,.774,'#633630','#78443a');
  }
  ctx.putImageData(surface,0,0);
  if(guides)for(const st of group?seats:[subject]){
    const arrow=(origin,vector,len,color)=>{
      const [ax,ay]=project(origin),[bx,by]=project(origin.map((v,i)=>v+vector[i]*len));
      ctx.lineWidth=2;ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.stroke();
      ctx.fillStyle=color;ctx.fillRect(bx-3,by-3,6,6);
    };
    arrow(st.chairOrigin,st.chairForward,.48,'#ff98b3');
    arrow(st.pelvis,st.guestForward,.54,'#ffc579');
    for(let i=0;i<2;i++){
      const [u,v]=project(st.heels[i]),[a,b]=project(st.toes[i]);
      ctx.strokeStyle='#61ffbe';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(u,v);ctx.lineTo(a,b);ctx.stroke();
    }
    for(const k of st.knees)marks.push([k,'#9cd2ff']);
  }
  if(guides)for(const [pos,color] of marks){
    const [x,y]=project(pos);ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.stroke();
  }
}
