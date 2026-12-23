// Original contact rig, shared by the ceremony and inspection cameras.
const banquetPages=Array.from({length:12},(_,i)=>{
  const image=new Image();
  image.src='assets/banquet-'+i+'.png';
  return image;
});
loadStaticSeatedSheets();
loadPresenterSheets();
const banquetFrames=new Map();
function banquetFrame(id,sector){
  const {i,r}=banquetArtwork[id],col=Math.min(sector,8-sector);
  const key=id+'/'+sector;
  if(!banquetFrames.has(key)){
    const sheet=isolateAnimationCel(banquetPages[i],220*col,210*r,220,210);
    banquetFrames.set(key,{sheet,mirror:sector>4});
  }
  return banquetFrames.get(key);
}
for(const [id,art] of Object.entries(banquetArtwork)){
  // Common scale across all five drawings. The seat seam is at the
  // underside of the horizontal thigh, measured up from the sole.
  const span=Math.round(44+(art.height-150)*.10),m=contactHeight/span;
  const half=Math.min(.415,art.cells[0][3]*m/2);
  const spread=art.gown ? .085 : half*.53;
  seatBody[id]={atlas:true,gown:art.gown,half,span,spread,
    shin:Math.max(.35,Math.min(.45,(art.cells[2][2]-art.cells[2][0])*m)),
    back:Math.max(.16,Math.min(.235,half*.58))};
  seatRegistration[id]=Array.from({length:8},(_,s)=>{
    const [hip,torso,knee]=art.cells[Math.min(s,8-s)];
    const reflect=x=>s>4?220-x:x;
    const soles=art.gown?[]:s===2||s===6?[reflect(knee)]:s===0||s===4?[hip-spread/m,hip+spread/m]:[];
    return [reflect(hip),207-span,reflect(torso),reflect(knee),...soles];
  });
  fittedOrigins[id]=seatRegistration[id].map((_,s)=>fitDrawing(id,s));
}
const castIds=['malik','imani','rafael','kenji',...Object.keys(banquetArtwork)];
// Table numbers retain the original cast order. Diagonals are in room
// coordinates. The chair turn and the guest's bearing to the stage stay coupled.
const mainRows=[8.65,14.35,20.05,25.75];
const tableSites=[
  [0,0],[0,1],[1,0],[1,1],[0,2],[0,3],[1,2],[1,3],
  [2,0],[2,1],[3,0],[3,1],[2,2],[2,3],[3,2],[3,3]
];
function placeTable(t,x,z,ids,filler=false){
  const seats=ids.map((id,j)=>{
    const side=j!==0,body=seatBody[id],female=id==='imani'||banquetArtwork[id]?.female;
    const bearing=[225,315,45,135][j]-sidewaysHeading({x,z},stageAttention)/rad;
    // Reserve room for the standing weight shift and forward reach.
    const gap=Math.max(.73,body.half+.36,body.shin+((j===0||j===3) ? .49 : .32));
    return contactStation(id,side,'stage',{table:t+1,seat:j+1,x,z,filler,
      bearing,turn:j===3?-1:1,gap,
      posture:(female?'female':'male')+(side?'-sideways':'-forward')});
  });
  return {x,z,seats,table:t+1,filler};
}
const seatingPlan=tableSites.map(([row,col],t)=>{
  const start=t*4-(t===15?1:0);
  return placeTable(t,[-4.45,4.45,-9.92,9.92][col],mainRows[row],
    castIds.slice(start,start+(t<14?4:3)));
});
const fillerTables=Array.from({length:6},(_,i)=>{
  const row=i>>1;
  const ids=Array.from({length:4},(_,j)=>castIds[4+((i*4+j)*17+7)%58]);
  return placeTable(16+i,i%2?15.1:-15.1,(mainRows[row]+mainRows[row+1])/2,ids,true);
});
const auditoriumTables=seatingPlan.concat(fillerTables);
const banquetCache=new Map();
let banquetPixels=0;
function chairStamp(rig,camera,size,debug,time=0){
  const step=rig.filler?10:size<65?5:size<125?2:1;
  const bearing=(sidewaysHeading(rig,camera)-rig.gaze)/rad;
  // Quantize cache entries without crossing a directional cel boundary.
  const sector=Math.round(bearing/45);
  const angle=sector*45+Math.max(-22,Math.min(22,Math.round((bearing-sector*45)/step)*step));
  const pitch=Math.atan2(camera.y-.7,Math.hypot(camera.x-rig.x,camera.z-rig.z));
  const tilt=Math.round(pitch/rad/step)*step;
  const unit=debug?230:rig.filler?32:size<45?40:size<95?80:size<160?135:185;
  const motion=audienceCue(rig,rig.filler?Math.floor(time*10)/10:time);
  const meshKey=[rig.table,rig.seat,rig.id,angle,tilt,unit].join('/');
  const rear=Math.abs(Math.cos(sector*Math.PI/4)+1)<.4;
  const pose=rear&&motion&&rig.table===1?[motion.step,motion.beat].join('.'):motion?.key;
  const key=[meshKey,debug,pose,illustratedSheets.get(rig.id)?.naturalWidth].join('/');
  if(!banquetCache.has(key)){
    const canvas=document.createElement('canvas');
    canvas.width=Math.ceil(1.90*unit);canvas.height=Math.ceil(2.6*unit);
    contactBench(canvas,rig.id,rig.side,angle,'solo',debug,{rig,unit,pitch:tilt*rad,motion,meshKey});
    banquetCache.set(key,canvas);
    banquetPixels+=canvas.width*canvas.height;
    while(banquetPixels>12000000){
      const [old,tile]=banquetCache.entries().next().value;
      banquetPixels-=tile.width*tile.height;
      banquetCache.delete(old);
    }
  }
  return banquetCache.get(key);
}
function drawBanquet({camera,ctx,w,h,point,depth,forward,glowFloor,galaTable},opts,time=0){
  const items=[];
  for(const table of auditoriumTables){
    if(table.filler&&(opts.batch??62)<62)continue;
    const {x,z,seats}=table;
    if(castIds.indexOf(seats[0].id)>=(opts.batch??62))continue;
    const d=depth(.74,z,x);
    if(d< -1.6)continue;
    if(d>2){
      const [a,b]=point(x,.74,z),pad=2.6*camera.focal/d;
      if(a< -pad||a>w+pad||b< -pad||b>h+pad)continue;
      glowFloor(x,z,1.48,['#4d292b','#59302c','#66392e']);
    }
    if(forward(x,z)>1){
      items.push({d:depth(.36,z,x),draw:()=>galaTable(x,z,'base')});
      items.push({d:depth(.76,z,x),draw:()=>galaTable(x,z,'surface')});
    }
    for(const rig of seats){
      const {x,z,id}=rig,dist=depth(.7,z,x);
      if(dist<.6||forward(x,z)<.55)continue;
      const unit=camera.focal/dist,[u,v]=point(x,.7,z);
      if(u< -unit||u>w+unit||v< -.85*unit||v>h+1.35*unit)continue;

      const art=banquetArtwork[id];
      if(art?!banquetPages[art.i].naturalWidth:!loadStaticSeatedSheets()[id].image.naturalWidth||!staticQuarter.naturalWidth)continue;
      items.push({d:dist,draw(){
        const tile=chairStamp(rig,camera,unit,!!opts.debug,time);
        const tilt=Math.atan2(camera.y-.7,Math.hypot(camera.x-x,camera.z-z));
        const foot=v+.7*unit*Math.cos(tilt);
        ctx.drawImage(tile,Math.round(u-.95*unit),Math.round(foot-2.05*unit),Math.round(1.9*unit),Math.round(2.6*unit));
        opts.seen?.add(rig.filler?'background-'+rig.table+'-'+rig.seat:id);
      }});
    }
  }
  ctx.imageSmoothingEnabled=false;
  items.sort((a,b)=>b.d-a.d).forEach(o=>o.draw());
}
function inspectCamera(w,h,view,t=0,j=0,angle=0){
  const table=seatingPlan[t],rig=table.seats[j]||table.seats[0];
  const close=view==='guest',subject=close?rig:table;
  const dist=close?1.64:3.18;
  const theta=(close?rig.gaze:sidewaysHeading(table,stageAttention))+angle*rad;
  let x=subject.x+dist*Math.sin(theta),z=subject.z-dist*Math.cos(theta),y=close?1.05:1.83;
  let tx=subject.x,tz=subject.z,ty=.73,focal=Math.min(w*.72,h*(close ? .87 : .82));
  if(['full','stage','rear','aisle'].includes(view)){
    x=0;tx=0;ty=1;
    if(view==='full'){z=40;y=11;tz=13;focal=Math.min(w*1.04,h*1.43)}
    if(view==='stage'){z=28;y=3.7;tz=2;ty=2.5;focal=Math.min(w*.77,h*.99)}
    if(view==='rear'){z=2;y=3;tz=15;focal=Math.min(w*.54,h*.79)}
    if(view==='aisle'){z=26-20*angle/360;y=1.57;tz=z-7;tx=-2;focal=Math.min(w*.58,h*.85)}
  }
  const r=Math.hypot(tx-x,tz-z),pitch=Math.atan2(y-ty,r);
  return {x,z,y,cx:w/2,cy:h/2,focal,sin:Math.sin(pitch),cos:Math.cos(pitch),forward:(z-tz)/r,side:(tx-x)/r};
}

// One cel per draw. Each PNG holds five directional takes of sixteen
// complete drawings. Mirror the complete take for the other three views.
const illustratedSheets=new Map();
for(const id of Object.keys(castOffsets)){
  const img=new Image();
  img.src="assets/illustrated-"+id+".png";
  illustratedSheets.set(id,img);
}
for(const n of [54,55]){
  const img=new Image();
  img.src='assets/illustrated-'+n+'.png';
  illustratedSheets.set('guest'+n,img);
}
// Read each lossless atlas once. Compact transparent margins on the CPU so
// changing a pose does not force a fresh large PNG decode or GPU readback.
const packedTakes=new Map(),warmQueue=[];
let warming=false;
async function warmNext(){
  const id=warmQueue.shift();
  if(!id){warming=false;return}
  const src=illustratedSheets.get(id),packed=!!castOffsets[id];
  try {await src.decode()} catch {setTimeout(warmNext,0);return}
  const buf=document.createElement('canvas');
  buf.width=src.naturalWidth;buf.height=src.naturalHeight;
  const ctx=buf.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(src,0,0);
  const raw=new Uint32Array(ctx.getImageData(0,0,buf.width,buf.height).data.buffer);
  const stride=buf.width;
  const take=Array.from({length:80},(_,i)=>{
    const x=packed?i%16*128:i%8*220,y=Math.floor(i/(packed?16:8))*210;
    const width=packed?128:220,dx=packed?110+castOffsets[id][i]:0;
    const runs=[],pixels=new Uint32Array(width*210);
    let n=0;
    for(let j=0;j<210;j++){
      const base=(y+j)*stride+x;
      let l=0,r=width;
      while(l<r&&!raw[base+l])l++;
      if(l===r)continue;
      while(!raw[base+r-1])r--;
      runs.push(j*220+dx+l,r-l);
      pixels.set(raw.subarray(base+l,base+r),n);n+=r-l;
    }
    return {runs:new Uint16Array(runs),pixels:pixels.slice(0,n)};
  });
  packedTakes.set(id,take);
  buf.width=0;
  setTimeout(warmNext,0);
}
if(typeof window!=='undefined'){
 for(const [id,img] of illustratedSheets){
   const enqueue=()=>{warmQueue.push(id);if(!warming){warming=true;setTimeout(warmNext,0)}};
   if(img.naturalWidth)enqueue();else img.addEventListener('load',enqueue,{once:true});
 }
}
const illustratedFrames=new Map();
const applauseKeys=[2,2,3,4,4,3,2,2];
const motionFrames=[
  [0,12],[1,6],[2,6],
  ...Array.from({length:2},()=>applauseKeys.map(k=>[k,2])).flat(),
  [3,3],[1,3],[5,4],[6,6],[7,5],[8,4],[9,4],[10,3],
  [11,4],[12,4],
  ...Array.from({length:3},()=>applauseKeys.map(k=>[k+10,2])).flat(),
  [13,3],[11,4],[15,4],[9,6],[8,5],[7,5],[6,5],[5,5],[0,11]
].flatMap(([cell,hold])=>Array(hold).fill(cell));
function illustratedCue(frame){
  const slot=motionFrames[frame]??0;
  const step=slot<6?0:Math.min(5,slot-5);
  const beat=slot===4||slot===14?3:slot===3||slot===13?2:slot===1||slot===11?1:0;
  return {slot,step,beat,key:'drawn.'+slot};
}
function illustratedCel(rig,sector,slot){
  const direction=Math.min(sector,8-sector);
  const key=[rig.id,direction,slot].join('/');
  const atlas=illustratedSheets.get(rig.id);
  if(!atlas.naturalWidth)return null;
  if(!illustratedFrames.has(key)){
    const cached=packedTakes.get(rig.id)?.[direction*16+slot];
    let sheet,colorData;
    if(cached){
      colorData=new Uint32Array(220*210);
      const {runs,pixels}=cached;
      for(let i=0,n=0;i<runs.length;i+=2){
        const end=n+runs[i+1];
        let dest=runs[i];while(n<end)colorData[dest++]=pixels[n++];
      }
    }else{
    sheet=document.createElement('canvas');sheet.width=220;sheet.height=210;
    sheet.getContext('2d',{willReadFrequently:true});
    const offsets=castOffsets[rig.id];
    if(offsets){
      const x=110+offsets[direction*16+slot];
      sheet.getContext("2d").drawImage(atlas,128*slot,210*direction,128,210,x,0,128,210);
    }else sheet.getContext('2d').drawImage(atlas,slot%8*220,(direction*2+(slot>>3))*210,220,210,0,0,220,210);
    }
    const lift=slot<7?0:slot===7?.16:slot===8?.46:slot===9?.8:1;
    if(illustratedFrames.size>=240)illustratedFrames.delete(illustratedFrames.keys().next().value);
    illustratedFrames.set(key,{sheet,colorData,origin:110,lift});
  }
  const frame=illustratedFrames.get(key);
  if(sector<=4)return frame;
  return frame.opposite??={sheet:frame.sheet,colorData:frame.colorData,origin:110,lift:frame.lift,mirror:true};
}

// The celebration clock starts at the first applause beat. A deterministic
// seat delay keeps reloads repeatable and propagates applause down the room.
function audienceCue(rig,time){
  if(illustratedSheets.has(rig.id)){
    const delay=rig.id==='guest54'?.46:rig.id==='guest55'?.87:
      .18+rig.table*.048+((rig.seat*19+rig.table*7)%31)*.016;
    return illustratedCue(Math.floor((time-delay)*24));
  }
  if(rig.table!==1||!time||time>=11)return null;
  const n=(rig.table-1)*4+rig.seat-1;
  const delay=rig.table===1?recoveryOffsets[n]:.24+(rig.z-6)*.054+(n*17%23)*.029;
  const age=time-delay;
  if(age<0)return null;
  const stand=n<4||guestVariation(n).standing;
  const start=1.16+(n*13%7)*.067;
  const finish=(n<4?4.24:7.14)+(n*7%11)*.069;
  const end=Math.min(finish+1.54,10.99-delay);
  if(age>=end)return null;
  const phase=Math.floor(age*(10.4+(n*19%13)*.32));
  const beat=[0,1,2,3,3,2,1,0][phase%8];
  let step=0;
  if(stand&&age>=start&&age<finish+.84){
    step=Math.min(5,1+Math.floor(Math.min(age-start,finish+.84-age)/.21));
  }
  const cheer=step===5&&age>start+1.05&&age<start+1.55&&(n===2||n===3||n%5===0);
  const raise=Math.min(3,1+Math.floor(Math.min(age,end-age)*10));
  const key=[step,step>0&&step<5&&n<4?0:beat,+cheer,raise].join('.');
  return {step,beat,cheer,raise,key};
}
const performanceFrames=new Map();
function reactionCel(rig,sector,rest,cue){
  if(illustratedSheets.has(rig.id))return illustratedCel(rig,sector,cue.slot)??rest;
  const rear=sector>=3&&sector<=5;
  const key=rig.id+'/'+sector+'/'+(rear&&rig.table===1?cue.step+'.'+cue.beat:cue.key);
  if(performanceFrames.has(key))return performanceFrames.get(key);
  let frame;
  if(rig.table===1&&(sector===0||sector===1||sector===7)){
    frame=featuredCel(rig,sector,cue);
  }
  if(!frame&&(rig.id==='malik'||rig.id==='imani')){
    const side=sector===2||sector===6;
    const rising=cue.step>0&&cue.step<5;
    const name=rig.id+(rising?(side?'-profile-rise':'-rear-refined-rise'):(side?'-side-stable-applause':'-rear-stable-applause'));
    const slot=rising?cue.step-1:(cue.step?0:4)+cue.beat;
    const src=productionCel(productionSheets().get(name),slot,presenterModel,null,[]);
    if(src){
      const sheet=document.createElement('canvas');sheet.width=220;sheet.height=210;
      const b=seatBody[rig.id],m=contactHeight/b.span;
      const projected=110+Math.round(Math.abs(Math.sin(sector*Math.PI/4))*b.shin/m);
      const anchor=cue.step?75:side?99:90;
      sheet.getContext('2d').drawImage(src.sheet,projected-anchor,0);
      frame={sheet,origin:110,mirror:sector>4,lift:[0,.16,.45,.78,.94,1][cue.step]};
    }
  }
  if(!frame)return rest;
  if(performanceFrames.size>=195)performanceFrames.delete(performanceFrames.keys().next().value);
  performanceFrames.set(key,frame);
  return frame;
}
function featuredCel(rig,sector,{step,beat,cheer}){
  const {id}=rig,pair=id==='malik'||id==='imani';
  const rising=step>0&&step<5;
  const key=pair?id+(rising?'-refined-rise':'-stable-applause'):'recovery-'+id;
  const slot=pair?(rising?step-1:(step?0:4)+beat)
    :rising?[4,5,6,7][step-1]:cheer?10:step?beat<2?8:9:[1,3,2,2][beat];
  const source=productionCel(productionSheets().get(key),slot,presenterModel,null,[]);
  if(!source)return null;
  const sheet=document.createElement('canvas');
  sheet.width=220;sheet.height=210;
  const c=sheet.getContext('2d');
  // The original applause sheet has its seated shoes right of centre.
  // Register the sole midpoint once per take, never resize poses.
  const ankle=pair&&!step?(id==='malik'?95:82):75;
  const facing=sector===7?-1:1;
  const b=seatBody[id],m=contactHeight/b.span;
  const projected=110+Math.round(Math.sin(sector*Math.PI/4)*b.shin/m);
  c.translate(projected,207);c.scale(facing,1);
  c.drawImage(source.sheet,-ankle,-207);
  return {sheet,lift:[0,.16,.45,.78,.94,1][step],origin:110};
}
