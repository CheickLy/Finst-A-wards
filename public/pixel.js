const pixelFiles = {
  lobby:'assets/pixel-lobby.png', trophy:'assets/pixel-trophy.png',
  audienceFront:'assets/gala-production-front.webp',
  audienceRear:'assets/gala-production-rear.webp'
};
const pixelSprites = Object.fromEntries(Object.entries(pixelFiles).map(([key,url])=>{
  const image = new Image();
  image.src = url;
  return [key,image];
}));
const portraitsCache = new Map();
function pixelPortrait(src, size=60) {
  const key=size+'|'+src;
  if(portraitsCache.has(key)) return portraitsCache.get(key);
  const output=document.createElement('canvas');
  output.width=output.height=size;
  const image=new Image();
  const result={canvas:output,ready:false};
  portraitsCache.set(key,result);
  image.onload=()=>{
    const ctx=output.getContext('2d',{willReadFrequently:true});
    const side=Math.min(image.naturalWidth,image.naturalHeight);
    ctx.drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,side,side,0,0,size,size);
    const pixels=ctx.getImageData(0,0,size,size);
    for(let i=0;i<pixels.data.length;i+=4){
      const [r,g,b]=[pixels.data[i],pixels.data[i+1],pixels.data[i+2]];
      pixels.data[i]=Math.round((r*.94+g*.06+5)/17)*17;
      pixels.data[i+1]=Math.round((g*.94+r*.06)/17)*17;
      pixels.data[i+2]=Math.round((b*.83+r*.17-4)/17)*17;
    }
    ctx.putImageData(pixels,0,0);
    result.ready=true;
    result.update?.();
  };
  image.onerror=()=>result.update?.();
  image.src=src;
  return result;
}

const guestTile={width:108,height:180,columns:10,count:62};
const wardrobe=['emerald','champagne','midnight','royal','burgundy','silver'];
const wardrobeSprites=wardrobe.map(name=>{
  const sprite=new Image();
  sprite.src='assets/wardrobe-'+name+'.webp';
  return sprite;
});
const guestVariation=index=>({
  height:(index*13%19)*.018+1.62,
  standing:index%7!==2&&index%7!==4&&index%11!==5
});
const castMotion=Array.from({length:guestTile.count},(_,index)=>guestVariation(index));
const galaSeating=[];
for(let lane=0;lane<8;lane++){
  for(const side of [-1,1]){
    for(let column=0;column<5;column++){
      const x=side*(3.22+column*3.29+(lane%2)*.53);
      const z=8.50+lane*3.66+(column%2)*.82;
      const guests=[];
      for(const [i,[dx,dz]] of [[-.79,-.34],[.81,-.28],[-.45,.83],[.45,.86]].entries()){
        const slot=lane*40+column*8+(side>0?4:0)+i;
        const sprite=(slot*19+Math.floor(slot/guestTile.count)*11)%guestTile.count;
        const reaction=.09+lane*.30+column*.26+(side>0?.45:0)+i*.135+(sprite%3)*.08;
        const chairYaw=Math.atan2(-dx,dz);
        const pilotIndex=lane<4&&column===0&&i===(side>0?2:3)
          ? lane*2+(side>0?1:0) : undefined;
        guests.push({x:x+dx,z:z+dz,gala:true,reaction,person:{
          sprite,height:-.075,empty:slot>=guestTile.count&&slot%13===0,pilotIndex,chairYaw
        }});
      }
      galaSeating.push({x,z,guests});
    }
  }
}
// The test stations have fixed world positions and face the stage in all views.
const furnitureStations=[
  {x:-2.48,z:9.67,tableX:-3.22,tableZ:8.50,height:.445,travel:.23},
  {x:2.48,z:9.67,tableX:3.22,tableZ:8.50,height:.42,travel:.17}
];
const banquetChair={halfWidth:.32,halfDepth:.31,back:.34,backHeight:.56,
  feet:[[-.245,-.238],[.245,-.238],[-.245,.246],[.245,.246]]};
// Shared by production and the isolated seat-contact inspection.
function banquetFaces(local,cushionY,unit,detailed,disc){
    const spec=banquetChair;
    const faces=[];
    let component='base';
    const face=(points,color)=>faces.push({points:points.map(([u,y,v])=>local(u,y,v)),color,component});
    const buildBox=(xa,xb,ya,yb,za,zb,palette)=>{
      face([[xa,ya,za],[xb,ya,za],[xb,yb,za],[xa,yb,za]],palette[0]);
      face([[xa,ya,zb],[xb,ya,zb],[xb,yb,zb],[xa,yb,zb]],palette[1]);
      face([[xa,ya,za],[xa,ya,zb],[xa,yb,zb],[xa,yb,za]],palette[2]);
      face([[xb,ya,za],[xb,ya,zb],[xb,yb,zb],[xb,yb,za]],palette[2]);
      face([[xa,yb,za],[xb,yb,za],[xb,yb,zb],[xa,yb,zb]],palette[1]);
    };
    if(unit>=10)for(const [u,v] of spec.feet){
      const [footX,,footZ]=local(u,0,v);
      disc(footX+.018,.006,footZ+.026,.06,.055,'#31202a');
      buildBox(u-.021,u+.021,.038,cushionY-.07,v-.021,v+.021,['#704334','#986344','#52323a']);
      buildBox(u-.023,u+.023,.006,.047,v-.023,v+.023,['#c9955a','#e4b67b','#9f6a48']);
    }
    if(unit>=22)for(const v of [-.238,.246]){
      buildBox(-.245,.245,.19,.225,v-.012,v+.012,['#643b34','#95603f','#57313a']);
    }
    if(detailed)component='rim';
    const seat=[[-.29,-.22],[-.22,-.32],[.22,-.32],[.30,-.22],[.32,.18],
      [.25,.28],[-.25,.28],[-.32,.18]];
    if(unit>=20)for(let i=0;i<seat.length;i++){
      const [u,v]=seat[i], [a,b]=seat[(i+1)%seat.length];
      face([[u,cushionY-.08,v],[a,cushionY-.08,b],[a,cushionY,b],[u,cushionY,v]],'#58263e');
      face([[u,cushionY-.015,v],[a,cushionY-.015,b],[a,cushionY,b],[u,cushionY,v]],'#c69960');
    }
    if(detailed)component='cushion';
    face(seat.map(([u,v])=>[u,cushionY,v]),'#92334f');
    if(unit>=16)face(seat.map(([u,v])=>[u*.88,cushionY+.003,v*.87]),'#a6445e');
    component='backrest';
    if(detailed)for(const u of [-.215,.215])
      buildBox(u-.018,u+.018,cushionY-.05,cushionY+.09,.24,.34,['#704334','#986344','#52323a']);
    const back=[[-.27,.035],[-.32,.20],[-.29,.42],[-.19,.52],[0,.56],
      [.19,.52],[.29,.42],[.32,.20],[.27,.035]];
    if(unit>=20)for(let i=0;i<back.length;i++){
      const [u,v]=back[i],[a,b]=back[(i+1)%back.length];
      face([[u,cushionY+v,.294],[a,cushionY+b,.294],[a,cushionY+b,.371],[u,cushionY+v,.371]],'#57283c');
    }
    for(const [offset,color,inset] of [[.295,'#c69960',1],[.292,'#882e4c',.89],
      [.371,'#c69960',1],[.375,'#7a3955',.90]]){
      face(back.map(([u,y])=>[u*inset,cushionY+.27+(y-.27)*inset,offset]),color);
    }
    return faces;
}
function furnitureState(station,step){
  const push=[0,0,.12,.34,.64,.87,1,1][step];
  const load=[1,1,.8,.35,0,0,0,0][step];
  const occupied=load>0;
  const slide=station.travel*push;
  const z=station.z+(station.seatDepthOffset??.20)+slide;
  return {...station,z,slide,load,occupied,seatZ:z-.045,backZ:z+banquetChair.back,
    clearance:Math.hypot(station.x-station.tableX,station.z-station.tableZ)-.74-.30};
}
const roomRows=Array.from({length:20},(_,r)=>({
  z:9.4+r*2.19,
  guests:Array.from({length:30},(_,n)=>{
    const seed=(r*169+n*99+67)%379;
    const column=n%15;
    const side=n<15?-1:1;
    const style=(r*5+column*(n<15?7:5)+(n<15?0:3))%12;
    const outfit=(r+column+(n>=15?1:0))%2;
    return {
      x:side*(2.44+column*1.20)+(seed%9-4)*.028,
      sprite:(r*31+n*17+style+outfit)%guestTile.count,
      height:(seed%11-5)*.019,
      width:1+(seed%7-3)*.019,
      empty:column!==0&&seed%29===0
    };
  })
}));
const confetti=Array.from({length:26},(_,i)=>({
  x:(i*71)%101, y:(i*39)%97, color:['#f6d291','#efb969','#c7793d','#aa6549'][i%4]
}));
const smoother=t=>t*t*t*(t*(t*6-15)+10);
const blend=(a,b,t)=>a+(b-a)*t;

const presenterLooks=wardrobe.length;
const envelopeDuration=3.35;
const winnerHold=1.55;
const audienceFinish=11.1;
const spotlightTiming={fade:450,hold:3000}; // milliseconds
const ovationDuration=5.1;
// The same authored takes drive the inspection lab and the demo inserts.
const sidewaysGuests=[
  {id:'malik',cushionOffset:.10,hold:.24},
  {id:'imani',cushionOffset:-.31,hold:.30}
];
const sidewaysClips={
  sideways_turn:[[0,.28],[1,.23],[2,.27],[3,.38]],
  sideways_applause:[[3,.22],[4,.18],[5,.14],[6,.10],[7,.15],[6,.10],[5,.15],[4,.18],[3,.30]],
  sideways_rise:[[3,.21],[4,.19],[8,.28],[9,.22],[10,.23],[11,.37]],
  sideways_return:[[11,.24],[10,.20],[9,.22],[8,.26],[4,.20],[3,.55]]
};
const sidewaysFootSteps=[0,0,0,0,0,0,0,0,2,3,5,7];
const guestTake=[...sidewaysClips.sideways_turn,...sidewaysClips.sideways_applause.slice(1,-1),
  ...sidewaysClips.sideways_rise.slice(2)];
const guestTakeDuration=guestTake.reduce((total,[,duration])=>total+duration,0);
let sidewaysSheets;
function loadSidewaysSheets(){
  return sidewaysSheets??=sidewaysGuests.map(({id})=>{
    const image=new Image();
    image.src='/assets/animation-'+id+'-sideways.png';
    return {image,cels:[]};
  });
}
function sidewaysGuestCel(index,pose){
  const {image,cels}=loadSidewaysSheets()[index];
  if(image.naturalWidth!==880||image.naturalHeight!==630)return null;
  if(cels[pose])return cels[pose];
  const sheet=document.createElement('canvas');
  const width=220,height=210;
  sheet.width=width;sheet.height=height;
  sheet.getContext('2d').drawImage(image,pose%4*width,Math.floor(pose/4)*height,width,height,0,0,width,height);
  const model={originX:110,floor:207,worldHeight:1.83};
  return cels[pose]={sheet,celId:sidewaysGuests[index].id+'-sideways|'+pose,x:0,y:0,width,height,model,
    registration:0,furnitureStep:sidewaysFootSteps[pose],seat:{profile:false},
    contacts:[[110,207,'Planted foot','#6ef8bc']]};
}
function sidewaysHeading(station,target){
  return Math.atan2(target.x-station.x,station.z-target.z);
}
function sidewaysCamera(subject,heading,w,h){
  const {x,z}=furnitureStations[subject];
  const u=subject===0?1.8:-1.8,v=-2.8;
  const cos=Math.cos(heading),sin=Math.sin(heading);
  const dx=u*cos-v*sin,dz=u*sin+v*cos;
  const distance=Math.hypot(dx,dz);
  return {x:x+dx,z:z+dz,y:1.63,cx:w*.50,cy:h*.43,focal:h*1.04,
    sin:.13,cos:Math.sqrt(1-.13**2),side:-dx/distance,forward:dz/distance};
}
function featuredGuestInsert(reactionTime){
  let localTime=reactionTime;
  let subject=0;
  while(subject<sidewaysGuests.length&&localTime>=guestTakeDuration+sidewaysGuests[subject].hold){
    localTime-=guestTakeDuration+sidewaysGuests[subject++].hold;
  }
  if(subject===sidewaysGuests.length)return {elapsed:localTime};
  let pose=11;
  for(const [cel,duration] of guestTake){
    if(localTime<duration){pose=cel;break;}
    localTime-=duration;
  }
  const target={x:0,z:-.30};
  const headings=furnitureStations.map(station=>sidewaysHeading(station,target));
  const guests={};
  guests[subject]=sidewaysGuestCel(subject,pose);
  return {animation:{
    productionShow:true,guests,
    camera:(w,h)=>sidewaysCamera(subject,headings[subject],w,h),
    furniture:{subject,sideways:sidewaysGuests[subject],target,
      orientations:headings.map((heading,i)=>({chair:heading+(i===subject?1.17:0)}))}
  }};
}
const stageAttention={x:0,z:-.30};
// The recovery table has fixed seats. Camera cuts only select the view.
const recoveryTable={x:-3.80,z:8.65,seats:[
  {id:'malik',x:-2.38,z:9.10,height:.45,travel:.17,sideways:0,turn:1.17,fit:.08},
  {id:'imani',x:-2.66,z:7.62,height:.42,travel:.13,sideways:1,turn:-1.05,fit:-.22},
  {id:'rafael',x:-5.31,z:8.35,height:.48,travel:.16,atlas:1,worldHeight:1.79},
  {id:'kenji',x:-4.63,z:10.10,height:.45,travel:.14,atlas:3,worldHeight:1.85}
]};
const recoveryGuestTake=[[0,.24],[1,.15],[2,.11],[3,.16],[1,.13],[2,.11],
  [3,.17],[4,.24],[5,.19],[6,.26],[7,.28],[8,.15],[9,.11],[8,.15],[10,.24],
  [11,.20],[6,.22],[5,.20],[4,.25],[0,.28]];
const recoverySidewaysTake=[...guestTake.slice(0,-1),[11,.27],...sidewaysClips.sideways_return.slice(1)];
const recoveryOffsets=[0,.25,.42,.64];
// Four stationary fits. A sideways sitter uses the open side of the seat,
// knees and torso together toward the stage, both hands supported by thighs.
const staticPostures={
  maleForward:{side:0,knees:"apart",advance:.04},femaleForward:{side:0,knees:"together",advance:.03},
  maleSide:{side:1,knees:"apart",advance:.04},femaleSide:{side:1,knees:"together",advance:.03}
};
// Lateral, rearward, open-side handedness. Stagger the two axial seats
// so the front guest doesn't block the back guest's view of the stage.
function seatingCamera(width,height,degrees){
  const angle=sidewaysHeading(recoveryTable,stageAttention)+degrees*Math.PI/180;
  const side=-Math.sin(angle),forward=-Math.cos(angle),radius=5.7;
  return {x:recoveryTable.x-side*radius,z:recoveryTable.z+forward*radius,
    y:1.28,cx:width/2,cy:height*550/1120,focal:width*1680/1800,
    sin:.095,cos:Math.sqrt(1-.095**2),side,forward};
}
const staticSeatingOffsets=[[-.48,1.48,0],[-1.38,-.20,1],[.41,-1.31,1],[1.39,.22,-1]];
function staticSeatLayout(preset){
  const stage=sidewaysHeading(recoveryTable,stageAttention);
  const sin=Math.sin(stage),cos=Math.cos(stage);
  return recoveryTable.seats.map((guest,index)=>{
    const [u,v,hand]=staticSeatingOffsets[index];
    const x=recoveryTable.x+u*cos-v*sin;
    const z=recoveryTable.z+u*sin+v*cos;
    const gaze=sidewaysHeading({x,z},stageAttention);
    const model=(guest.id==='imani'?'female':'male')+(preset==='B'&&hand?'Side':'Forward');
    const posture=staticPostures[model];
    const chair=gaze+hand*posture.side*Math.PI/2;
    return {...guest,x,z,model,chair,advance:posture.advance,
      pelvis:gaze,torso:gaze,gaze,height:.444,seatDepthOffset:.045,
      fitX:-Math.sin(gaze)*posture.advance,fitZ:Math.cos(gaze)*posture.advance};
  });
}
let staticSeatedSheets,staticQuarter;
const quarterCrop={
  malik:[180,60,330,534,168,93,101,142],imani:[785,48,319,546,168,94,151],
  rafael:[158,679,367,539,170,91,104,146],kenji:[796,682,295,536,164,94,108,141]
};
// The missing back-diagonal direction is the same resting pose. Sample once
// at the native pixel density of the other views and cache the result.
function quarterSeat(id){
  const [x,y,w,h,size]=quarterCrop[id];
  const cel=document.createElement('canvas');
  cel.width=220;cel.height=210;
  const ctx=cel.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  const width=Math.round(size*w/h);
  ctx.drawImage(staticQuarter,x,y,w,h,Math.floor((220-width)/2),207-size,width,size);
  return isolateAnimationCel(cel,0,0,220,210);
}
function loadStaticSeatedSheets(){
  if(!staticQuarter){
    staticQuarter=new Image();
    staticQuarter.src='/assets/static-seated-quarter.png';
  }
  return staticSeatedSheets??=Object.fromEntries(recoveryTable.seats.map(({id})=>{
    const image=new Image();
    image.src='/assets/static-seated-'+id+'.png';
    return [id,{image,cels:new Map()}];
  }));
}
// [pelvis centre, visible shoe centres...]
// All coordinates refer to the uncrossed, hands-on-lap artwork only.
const staticSeatLandmarks={
  malik:[[110,82,138],[100,98,142],[83,135],[110,80,140],[120,74,120]],
  imani:[[110,102,118],[93,122,136],[91,137],[110],[127,84,98]],
  rafael:[[110,78,144],[98,95,142],[86,130],[110,78,142],[122,73,124]],
  kenji:[[110,91,130],[99,100,138],[88,132],[110,88,128],[121,80,120]]
};
function staticSeatedCel(station,camera){
  const heading=sidewaysHeading(station,camera)-station.gaze;
  const eighth=Math.round(Math.atan2(Math.sin(heading),Math.cos(heading))*4/Math.PI);
  const slot=[0,eighth<0?4:1,2,5,3][Math.abs(eighth)];
  const mirror=eighth===-2||eighth===-3;
  const entry=loadStaticSeatedSheets()[station.id];
  if(entry.image.naturalWidth!==1100||entry.image.naturalHeight!==420)return null;
  const key=slot+(mirror?10:0);
  if(entry.cels.has(key))return entry.cels.get(key);
  if(slot===5&&!staticQuarter.naturalWidth)return null;
  const landmarks=staticSeatLandmarks[station.id];
  const [hip,...shoes]=slot===5?quarterCrop[station.id].slice(5):landmarks[slot];
  const row={malik:163,imani:164,rafael:164,kenji:161}[station.id];
  const sheet=slot===5?quarterSeat(station.id):isolateAnimationCel(entry.image,slot*220,0,220,210);
  const frame={sheet,x:0,y:0,width:220,height:210,registration:0,furnitureStep:0,mirror,
    model:{originX:hip,floor:207,worldHeight:207*.42/(207-row)},
    seat:{profile:slot===2},reviewSeatRow:row,staticFit:true,
    contacts:shoes.map(x=>[x,207,'Ground foot','#72f1bc'])};
  entry.cels.set(key,frame);
  return frame;
}
function recoveryGuestCamera(w,h,time){
  const k=smoother(clamp01(time/4.45));
  const x=blend(-.33,-1.02,k),z=blend(4.30,4.91,k);
  const dx=recoveryTable.x-x,dz=recoveryTable.z-z;
  const distance=Math.hypot(dx,dz);
  return {x,z,y:1.96,cx:w*(w/h<1.15?.56:.48),cy:h*.48,focal:Math.min(h*1.03,w*1.02),
    sin:.13,cos:Math.sqrt(1-.13**2),side:dx/distance,forward:-dz/distance};
}
function recoveryTableGuest(seat,index,camera,time,seatedReview=false){
  const heading=sidewaysHeading(seat,stageAttention);
  const yaw=heading+(seat.turn??0);
  const cameraAngle=sidewaysHeading(seat,camera)-heading;
  const front=Math.cos(cameraAngle)>0;
  const age=Math.max(0,time-recoveryOffsets[index]);
  const model={originX:75,floor:207,worldHeight:seat.worldHeight??1.83};
  const contacts=[[64,207,'L foot','#6ef8bc'],[86,207,'R foot','#6ef8bc']];
  let frame=null;
  if(seat.sideways!==undefined){
    const pose=seatedReview?3:sampleTake(recoverySidewaysTake,age);
    if(front){
      frame=sidewaysGuestCel(seat.sideways,pose);
    }else{
      const step=sidewaysFootSteps[pose];
      const cheering=pose>=5&&pose<=7;
      const key=seat.id+(cheering?'-rear-stable-applause':'-rear');
      const slot=cheering?4+pose-5:step===7?5:step>2?Math.min(4,step-1):0;
      frame=productionCel(productionSheets().get(key),slot,model,{profile:false,step},contacts);
    }
  } else if(front){
    const pose=seatedReview?0:sampleTake(recoveryGuestTake,age);
    const step=pose<4?0:pose<8?[2,3,5,7][pose-4]:7;
    frame=productionCel(productionSheets().get('recovery-'+seat.id),pose,model,{profile:false,step},contacts);
  }
  if(seatedReview&&frame){
    const hip=front?[[136,153],[63,153],[54,157],[65,155]][index]
      :[[47,155],[53,157]][index];
    frame={...frame,model:{...frame.model,originX:hip[0]},reviewSeatRow:hip[1]};
  }
  return {frame,front,chair:yaw};
}
const presenterClips={
  neutral:[[8,.65],[11,.6],[8,.62]],
  blink:[[8,.55],[9,.075],[10,.09],[9,.075],[8,.48]],
  smile:[[8,.32],[11,.65],[8,.32]],
  glance:[[16,.22],[17,.10],[18,.10],[19,.15],[20,.12],[21,.10],[22,.10],[23,.17],[16,.3]],
  envelope_read:[[32,.38],[33,.25],[34,.32],[35,.29],[36,.27],[37,.23],[38,.60],[37,.25],[39,.46]],
  winner_announcement:[[38,.34],[37,.25],[39,.52],[37,.29]],
  speaking:[[12,.22],[13,.15],[14,.19],[13,.10],[14,.19],[12,.4]],
  hand_gesture:[[12,.24],[13,.24],[15,.5],[14,.23],[12,.38]]
};
const presenterRead=[[0,.38],[1,.25],[2,.32],[3,.29],[4,.50],[5,.75],[6,.40],[7,.46]];
const presenterModel={originX:75,floor:207,worldHeight:2.11};
let presenterSheets;
function loadPresenterSheets(){
  return presenterSheets??=new Map([
    'presenter','presenter-expression','presenter-inbetweens','presenter-props',
    ...wardrobe.slice(1).map(name=>'wardrobe-'+name)
  ].map(key=>{
    const image=new Image();
    image.src='assets/animation-'+key+'.png';
    return [key,{image,cels:new Map()}];
  }));
}
function sampleTake(clip,time,loop=false){
  const duration=clip.reduce((total,[,length])=>total+length,0);
  let remaining=loop?time%duration:time;
  for(const [pose,length] of clip){
    if(remaining<length)return pose;
    remaining-=length;
  }
  return clip.at(-1)[0];
}
function presenterCel(look,mode,time,still){
  const sheets=loadPresenterSheets();
  const read=mode==='envelope';
  const winner=mode==='winner';
  if(look===0){
    const clip=read?presenterClips.envelope_read
      :winner?time<winnerHold?presenterClips.winner_announcement:presenterClips.smile
        :mode==='category'?presenterClips.speaking:presenterClips.blink;
    const pose=sampleTake(clip,still?read?envelopeDuration:winner?.6:0:time,!read&&!winner);
    const [key,slot]=pose>=32?['presenter-props',pose-32]
      :pose>=8?['presenter-expression',pose-8]:['presenter',pose];
    return productionCel(sheets.get(key),slot,presenterModel,null,[]);
  }
  const pose=read?sampleTake(presenterRead,still?envelopeDuration:time)
    :winner?time<.45?5:time<1.03?6:7:0;
  return productionCel(sheets.get('wardrobe-'+wardrobe[look]),pose,{...presenterModel,originX:110},null,[]);
}
const stagedGuestFrames=[
  'malik-profile-rise','malik-rear-refined-rise','imani-profile-rise','imani-rear-refined-rise',
  'malik','malik-side-inbetweens','malik-rear','malik-stable-applause',
  'malik-side-stable-applause','malik-rear-stable-applause',
  'imani','imani-side-inbetweens','imani-rear','imani-stable-applause',
  'imani-side-stable-applause','imani-rear-stable-applause','recovery-rafael','recovery-kenji','malik-refined-rise','imani-refined-rise'
];
let ceremonySheets;
function productionSheets(){
  return ceremonySheets??=new Map(stagedGuestFrames.map(key=>{
    const image=new Image();
    image.src='assets/animation-'+key+'.png';
    return [key,{image,cels:new Map()}];
  }));
}
// Run on individual source cells before caching. Never key out a costume
// colour globally. Only remove isolated matte at an exposed silhouette.
function cleanCel({data,width:w,height:h}){
  const n=w*h,solid=new Uint8Array(n),visited=new Uint8Array(n);
  const neighbors=[-1,1,-w,w,-w-1,-w+1,w-1,w+1];
  for(let i=0;i<n;i++)solid[i]=data[i*4+3]>=160;
  for(let i=0;i<n;i++){
    const k=i*4;
    if(!solid[i]){data[k+3]=0;continue;}
    const r=data[k],g=data[k+1],b=data[k+2];
    const key=r>188&&g<54&&b<54||r>208&&g>194&&b<54||Math.max(r,g,b)-Math.min(r,g,b)<9&&r>78;
    if(!key)continue;
    let count=0,family=0;
    for(const off of neighbors){
      if(!solid[i+off])continue;
      count++;
      const u=(i+off)*4;
      if(Math.abs(data[u]-r)+Math.abs(data[u+1]-g)+Math.abs(data[u+2]-b)<102)family++;
    }
    if(count<=5&&family===0)data[k+3]=0;
  }
  // The connected body, jewellery, fingers and embroidery survive intact.
  const queue=new Int32Array(n);
  for(let i=0;i<n;i++){
    if(visited[i]||!data[4*i+3])continue;
    let tail=1;
    visited[i]=1;queue[0]=i;
    for(let j=0;j<tail;j++){
      const pos=queue[j];
      for(const off of neighbors){
        const next=pos+off;
        if(visited[next]||!data[next*4+3]||Math.abs(pos%w-next%w)>1)continue;
        visited[next]=1;queue[tail++]=next;
      }
    }
    if(tail<=9)for(let j=0;j<tail;j++)data[queue[j]*4+3]=0;
  }
}
function isolateAnimationCel(image,x0,y0,width,height){
  const sheet=document.createElement('canvas');
  sheet.width=width;sheet.height=height;
  const ctx=sheet.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,x0,y0,width,height,0,0,width,height);
  const pixels=ctx.getImageData(0,0,width,height);
  cleanCel(pixels);
  ctx.putImageData(pixels,0,0);
  return sheet;
}
function productionCel(entry,slot,model,seat,contacts){
  if(!entry?.image.naturalWidth)return null;
  const width=entry.image.naturalWidth/4,height=210;
  if(!Number.isInteger(width)||!Number.isInteger(entry.image.naturalHeight/height)||
    slot<0||slot>=4*entry.image.naturalHeight/height)return null;
  const cacheKey=slot+'|'+(seat?.step??'presenter');
  if(entry.cels.has(cacheKey))return entry.cels.get(cacheKey);
  const sheet=isolateAnimationCel(entry.image,slot%4*width,Math.floor(slot/4)*height,width,height);
  const frame={sheet,asset:entry.image.src,x:0,y:0,width,height,model,registration:0,seat,
    furnitureStep:seat?.step??0,contacts};
  entry.cels.set(cacheKey,frame);
  return frame;
}
function productionGuest(index,camera,age){
  const {id}=sidewaysGuests[index];
  const station=furnitureStations[index],yaw=sidewaysHeading(station,stageAttention);
  const cameraAngle=sidewaysHeading(station,camera);
  const difference=cameraAngle-yaw;
  const angle=Math.abs(Math.atan2(Math.sin(difference),Math.cos(difference)));
  const direction=angle<1.13?'':angle<2.03?'-side':'-rear';
  const standing=index===0&&age>=2.24;
  const stage=standing?Math.min(7,Math.floor((age-2.24)*8)):0;
  const beat=[0,1,2,3,2,1][Math.floor(Math.max(0,age)*8)%6];
  const applauding=age>0&&(!standing||stage===7);
  let key=id+direction,slot=standing?stage:0;
  if(applauding&&!(index===1&&direction==='-side')){
    key+='-stable-applause';
    slot=beat+(standing?0:4);
  }else if(direction==='-side'){
    key+='-inbetweens';
    slot=standing?Math.min(5,stage):0;
  }else if(standing){
    slot=stage===7?5:Math.min(4,Math.floor(stage*5/7));
  }
  const frame=productionCel(productionSheets().get(key),slot,{originX:75,floor:207,worldHeight:1.83},
    {profile:direction==='-side',step:stage},
    [[65,207,'L foot','#6ef8bc'],[85,207,'R foot','#6ef8bc']]);
  return {frame,orientation:{chair:yaw,pelvis:yaw,lowerBody:yaw,torso:yaw,head:yaw,eyes:yaw}};
}
const clamp01=value=>Math.max(0,Math.min(1,value));
const discRing=Array.from({length:24},(_,i)=>[Math.cos(i*Math.PI/12),Math.sin(i*Math.PI/12)]);

function drawAuditorium(canvas, progress, mode, look, time=0, still=false, artPilot=null) {
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const w=canvas.width,h=canvas.height;
  const aspect=w/h;
  const portrait=aspect<1.15;
  const trip=smoother(progress);
  const settle=smoother(Math.max(0,(progress-.51)/.49));
  const read=mode==='envelope'?smoother(clamp01(time/2.72)):mode==='winner'?1:0;
  const reactionTime=mode==='winner'&&!still?Math.max(0,time-winnerHold):0;
  const reactionShot=mode==='winner'&&reactionTime>0;
  const ensemble=artPilot?.recovery&&!artPilot?.originalTable&&!artPilot?.seatedReview;
  // Preserve the front tracking insert, then give the wide camera its own
  // clock. Previously its entire retreat ran behind the front insert.
  const track=clamp01(ensemble ? .70+.30*(reactionTime-5.4)/3.2 : reactionTime/ovationDuration);
  const settleWide=smoother(clamp01((track-.67)/.33));
  const envelopeClose=mode==='envelope'||mode==='winner';
  const shotRead=envelopeClose?read:0;
  const onClose={
    z:blend(4.55,1.22,shotRead),
    x:blend(0,.23,shotRead),
    y:blend(2.02,2.71,shotRead),
    pitch:blend(-.035,.01,shotRead),
    focal:blend(portrait?w*.91:h*1.1,portrait?h*.91:h*1.03,shotRead),
    cx:blend(w*.269,w*.615,shotRead),
    cy:blend(h*.51,h*.496,shotRead)
  };
  const glidePitch=blend(portrait?.280:.190,onClose.pitch,trip);
  // Cut on the first applause beat. This camera stays near eye level until it clears the tables.
  const pass=smoother(clamp01(track/.73));
  const weave=Math.sin(track*Math.PI*2);
  const pitch=reactionShot?blend(.035,portrait?.168:.147,settleWide):glidePitch;
  const yaw=reactionShot?blend(-.44+.64*smoother(clamp01((track-.13)/.50)),0,settleWide):0;
  const camera={
    z:reactionShot?11.75+8.4*pass+6.8*settleWide:blend(52.4,onClose.z,trip),
    x:reactionShot?-.72+.84*weave-1.61*settleWide:blend(-2.90,onClose.x,smoother(Math.min(1,progress/.54))),
    y:reactionShot?1.66+4.34*settleWide:blend(portrait?10.45:9.65,onClose.y,smoother(Math.min(1,progress/.96))),
    focal:reactionShot?blend(w*(portrait?.68:.65),w*.735,settleWide):blend(w*1.355,onClose.focal,trip),
    cx:artPilot?.lineup?w*.50:reactionShot?blend(w*.50,w*.46,settleWide):blend(w*.50,onClose.cx,settle),
    cy:reactionShot?blend(h*.52,h*.46,settleWide):blend(h*.50,onClose.cy,settle),
    sin:Math.sin(pitch),cos:Math.cos(pitch),side:Math.sin(yaw),forward:Math.cos(yaw)
  };
  const recovery=artPilot?.recovery;
  const crowd=recovery&&!artPilot?.seatedReview&&!artPilot?.originalTable&&typeof drawBanquet==='function'&&mode!=='story';
  const seatedReview=artPilot?.seatedReview||crowd;
  const reactionClose=recovery&&reactionShot&&(crowd||reactionTime<5.4);
  if(artPilot?.inspection)Object.assign(camera,artPilot.inspection);
  else if(artPilot?.seatedReview)Object.assign(camera,seatedReview.camera);
  else if(reactionClose){
    Object.assign(camera,recoveryGuestCamera(w,h,reactionTime));
    if(crowd)camera.cy=h*.415;
  }
  if(crowd&&reactionClose&&!artPilot?.inspection){
    // Track the selected front group from the clear centre aisle, then hold.
    const side=artPilot.section??-1;
    const target=seatingPlan[side>0?1:0],k=smoother(clamp01(reactionTime/4.25));
    camera.x=side*blend(.18,1.28,k);camera.z=blend(4.02,4.68,k);
    const dx=target.x+side*blend(-.74,.44,k)-camera.x,dz=target.z-camera.z;
    const distance=Math.hypot(dx,dz);
    camera.side=dx/distance;camera.forward=-dz/distance;
  }
  const animationProof=artPilot?.animation;
  const production=!artPilot||animationProof?.productionShow;
  const principalGuests=!recovery&&production&&mode!=='story'&&!animationProof?.furniture
    ? furnitureStations.map((_,index)=>productionGuest(index,camera,reactionShot?reactionTime-.20-index*.55:-1))
    : null;
  if(animationProof?.camera)Object.assign(camera,animationProof.camera(w,h));
  ctx.imageSmoothingEnabled=false;
  function forward(x,z){
    return (camera.z-z)*camera.forward+(x-camera.x)*camera.side;
  }
  function depth(y,z,x=camera.x){
    return forward(x,z)*camera.cos-(y-camera.y)*camera.sin;
  }
  function point(x,y,z){
    const zView=forward(x,z);
    const size=camera.focal/depth(y,z,x);
    const up=(y-camera.y)*camera.cos+zView*camera.sin;
    const right=(x-camera.x)*camera.forward-(camera.z-z)*camera.side;
    return [Math.round(camera.cx+right*size),Math.round(camera.cy-up*size)];
  }
  if(canvas.id==='room'){
    const stage=canvas.parentElement;
    if(mode==='envelope'){
      stage.style.setProperty('--category-reframe',Math.round(Math.min(105,read*345))+'%');
      stage.classList.toggle('envelope-tight',read>.31);
    }
    if(mode==='winner'){
      stage.classList.toggle('winner-tight',!reactionShot);
      stage.classList.toggle('winner-tracking',reactionClose||reactionShot&&settleWide<.56);
      stage.classList.toggle('ovation-wide',!reactionClose&&reactionShot&&settleWide>=.56);
      const [left,top]=point(3.45,6.8,-4.2);
      const [right,bottom]=point(13.0,1.84,-4.1);
      const start=Math.min(.74,Math.max(.05,left/w));
      stage.style.setProperty('--award-left',100*start+'%');
      stage.style.setProperty('--award-top',100*clamp01(top/h)+'%');
      stage.style.setProperty('--award-width',100*Math.min(.98-start,Math.max(.25,(right-left)/w))+'%');
      stage.style.setProperty('--award-height',100*Math.max(.13,(bottom-top)/h)+'%');
    }
  }
  function poly(coords,color){
    ctx.fillStyle=color;
    ctx.beginPath();
    for(let i=0;i<coords.length;i++){
      const [x,y]=coords[i];
      if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    ctx.closePath();ctx.fill();
  }
  // Reuse the projected path buffer for the room, tables and stage.
  // Clip at the near plane and reject invisible polygons before canvas work.
  const path=[];
  function world(coords,color){
    let count=0,mask=15;
    function emit(x,y,z){
      const d=forward(x,z),size=camera.focal/(d*camera.cos-(y-camera.y)*camera.sin);
      const u=Math.round(camera.cx+((x-camera.x)*camera.forward-(camera.z-z)*camera.side)*size);
      const v=Math.round(camera.cy-((y-camera.y)*camera.cos+d*camera.sin)*size);
      mask&=(u<0?1:u>w?2:0)|(v<0?4:v>h?8:0);
      path[count++]=u;path[count++]=v;
    }
    let prev=coords[coords.length-1],last=depth(prev[1],prev[2],prev[0]);
    for(const p of coords){
      const d=depth(p[1],p[2],p[0]);
      if((last>=.30)!==(d>=.30)){
        const k=(.30-last)/(d-last);
        emit(blend(prev[0],p[0],k),blend(prev[1],p[1],k),blend(prev[2],p[2],k));
      }
      if(d>=.30)emit(p[0],p[1],p[2]);
      prev=p;last=d;
    }
    if(mask||count<6)return;
    ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(path[0],path[1]);
    for(let i=2;i<count;i+=2)ctx.lineTo(path[i],path[i+1]);
    ctx.closePath();ctx.fill();
  }
  function rect(x,y,width,height,color){
    ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(width)),Math.max(1,Math.round(height)));
  }
  function flat(x,y,width,height,z,color){
    world([[x,y,z],[x+width,y,z],[x+width,y+height,z],[x,y+height,z]],color);
  }
  function floor(left,right,front,back,y,color){
    world([[left,y,front],[right,y,front],[right,y,back],[left,y,back]],color);
  }
  function disc(x,y,z,rx,rz,color){
    const stripe=camera.focal*Math.max(rx,rz)/Math.max(1,depth(y,z,x))<21?2:1;
    const coords=[];
    for(let i=0;i<discRing.length;i+=stripe){
      const [dx,dz]=discRing[i];
      coords.push([x+rx*dx,y,z+rz*dz]);
    }
    world(coords,color);
  }
  function glowFloor(x,z,r,colors){
    colors.forEach((color,i)=>{
      const radius=r*(1-i/(colors.length+1));
      disc(x,.033+i*.002,z,radius,radius*.8,color);
    });
  }
  function wallStrip(side,low,high,start,end,color,inset=0){
    const x=side*(19.9-inset);
    world([[x,low,start],[x,high,start],[x,high,end],[x,low,end]],color);
  }
  rect(0,0,w,h,'#150e17');
  floor(-20,20,-5,57,0,'#24151c');
  floor(-19.84,19.84,1.3,37.4,.003,'#351e24');
  for(let z=2.1;z<37.4;z+=.90){
    floor(-19.84,19.84,z,z+.028,.009,'#573027');
  }
  for(let x=-19.6;x<20;x+=1.18){
    floor(x,x+.025,1.7,37.4,.010,'#4b2828');
  }
  floor(-1.75,1.75,.7,57,.04,'#37131e');
  floor(-1.59,1.59,.7,57,.041,'#521c2b');
  for(const side of [-1,1]){
    wallStrip(side,0,11.5,-4,57,'#22141d');
    wallStrip(side,.16,2.61,-4,57,'#382320',.01);
    wallStrip(side,.21,.34,-4,57,'#704533',.04);
    wallStrip(side,2.61,2.76,-4,57,'#a47145',.04);
    wallStrip(side,2.77,2.85,-4,57,'#4c2d2b',.04);
    wallStrip(side,7.78,8.03,-4,57,'#724431',.04);
    for(let z=-3.9;z<55.4;z+=4.20){
      wallStrip(side,2.93,7.71,z+.13,z+4.05,'#160f17',.055);
      wallStrip(side,3.06,7.56,z+.27,z+3.91,'#511b2b',.075);
      for(let pleat=0;pleat<7;pleat++){
        const line=z+.39+pleat*.53;
        wallStrip(side,3.08,7.51,line,line+.10,'#351525',.09);
      }
      wallStrip(side,.47,2.44,z+.18,z+3.97,'#54342b',.055);
      wallStrip(side,.58,2.34,z+.31,z+3.83,'#382421',.065);
      wallStrip(side,.65,2.24,z+.42,z+.47,'#603b31',.075);
      wallStrip(side,.13,8.03,z+.03,z+.14,'#66422f',.084);
      const lampZ=z+1.67;
      wallStrip(side,3.47,4.15,lampZ-.13,lampZ+.13,'#ad754b',.11);
      wallStrip(side,3.80,4.14,lampZ-.24,lampZ+.24,'#e7a65c',.13);
      wallStrip(side,3.90,4.14,lampZ-.14,lampZ+.14,'#fff0b0',.15);
      wallStrip(side,3.75,3.80,lampZ-.22,lampZ+.22,'#92532f',.15);
    }
    const x=side*1.66;
    floor(x-.032,x+.032,1.7,57,.055,'#8a5037');
    for(let z=2.6;z<53;z+=1.96){
      if(z-.22>=camera.z)break;
      floor(x-.145,x+.145,z-.24,z+.24,.074,'#813a29');
      floor(x-.087,x+.087,z-.105,z+.105,.081,'#f8c376');
      floor(x-.038,x+.038,z-.076,z+.076,.087,'#ffe9a4');
    }
  }

  const vault=x=>12.95-3.02*Math.pow(x/20,2);
  for(let x=-20;x<20;x+=2.5){
    world([[x,vault(x),-4.4],[x+2.5,vault(x+2.5),-4.4],
      [x+2.5,vault(x+2.5),39],[x,vault(x),39]],Math.abs(x+.625)<7?'#231821':'#2b1b25');
  }
  for(const z of [-4.2,1.2,7.2,13.2,19.2,25.2,31.2,37.2,43.2,49.2,55.2]){
    for(let x=-20;x<20;x+=2.5){
      world([[x,vault(x)-.015,z],[x+2.5,vault(x+2.5)-.015,z],
        [x+2.5,vault(x+2.5)-.045,z+.17],[x,vault(x)-.045,z+.17]],'#4a322e');
      world([[x,vault(x)-.049,z],[x+2.5,vault(x+2.5)-.049,z],
        [x+2.5,vault(x+2.5)-.06,z+.045],[x,vault(x)-.06,z+.045]],'#76503a');
    }
  }

  flat(-20,0,40,11.02,-4.76,'#291720');
  for(let x=-19.8;x<20;x+=.58){
    flat(x,.72,.33,9.24,-4.72,Math.round(x*10)%2?'#491a29':'#361522');
  }

  function screenPoint(x,y){
    return [x,y,-4.32+1.22*Math.pow(x/17.65,2)];
  }
  const midY=4.42;
  function capsule(halfWidth,halfHeight,color){
    const r=halfHeight*1.15;
    const center=halfWidth-r;
    const points=[];
    for(const sign of [1,-1]){
      for(let i=0;i<=26;i++){
        const angle=-Math.PI/2+i*Math.PI/26;
        points.push(screenPoint(sign*(center+r*Math.cos(angle)),midY+sign*halfHeight*Math.sin(angle)));
      }
    }
    world(points,color);
  }
  function panelEdge(x,width,height){
    const radius=height*1.15;
    const curved=Math.max(0,(Math.abs(x)-width+radius)/radius);
    return height*Math.sqrt(Math.max(0,1-curved*curved));
  }
  function paintPanel(left,right,low,high,color){
    const a=panelEdge(left,17.21,3.12), b=panelEdge(right,17.21,3.12);
    world([screenPoint(left,midY+Math.max(low,-a)),screenPoint(right,midY+Math.max(low,-b)),
      screenPoint(right,midY+Math.min(high,b)),screenPoint(left,midY+Math.min(high,a))],color);
  }
  capsule(17.74,3.59,'#221724');
  capsule(17.56,3.44,'#85482e');
  capsule(17.47,3.32,'#d08544');
  capsule(17.40,3.24,'#ffca74');
  capsule(17.31,3.185,'#8f4d2d');
  capsule(17.23,3.125,'#591f26');

  const wingColors=['#662630','#87332b','#b34d30','#d16738','#e48542',
    '#f3a74f','#ffc96c','#d88436','#b55f30'];
  const wingShadows=['#a04e34','#87402e','#a95333','#8b412d'];
  for(let x=-17.20,index=0;x<17.20;x+=.24,index++){
    const right=Math.min(17.20,x+.252);
    const radial=1-Math.abs(x+.12)/17.22;
    const shade=Math.min(8,Math.floor(radial*8.7));
    const flute=Math.sin(x*1.26)+Math.sin(x*3.8)*.30;
    const color=wingColors[Math.max(0,Math.min(8,shade+(flute>.66?1:flute<-.6?-1:0)))];
    paintPanel(x,right,-3.12,3.12,color);
    if(Math.abs(x)>3.45&&index%5===0){
      paintPanel(x,right,-3.12,3.12,wingShadows[shade%4]);
      paintPanel(x-.033,x+.007,-3.12,3.12,'#ffc98077');
    }
    if(index%7===2&&Math.abs(x)>3){
      for(let y=-2.6;y<2.85;y+=.42){
        if(panelEdge(x,17.21,3.12)>Math.abs(y)+.14)
          paintPanel(x,x+.14,y,y+.035,'#ffe3a258');
      }
    }
  }

  const displayDim=smoother(clamp01((progress-.56)/.39))*(reactionShot?1:1-shotRead);
  if(displayDim>0){
    const panelSpan=Array.from({length:24},(_,i)=>2.72+i*.49);
    world([
      ...panelSpan.map(x=>screenPoint(x,1.35)),
      ...panelSpan.reverse().map(x=>screenPoint(x,7.48))
    ],'rgba(31,13,27,'+(.91*displayDim)+')');
    for(let y=-2.77;y<2.9;y+=.131){
      paintPanel(3.12,13.7,y,y+.024,'rgba(255,183,127,'+(.15*displayDim)+')');
    }
  }

  function ring(cx,cy,outer,inner,palette,offset=0){
    for(let i=0;i<64;i++){
      const a=i*Math.PI/32,b=(i+1)*Math.PI/32;
      const rim=(r,t)=>screenPoint(cx+r*Math.cos(t),cy+r*Math.sin(t));
      const light=(Math.sin(a+offset)+1)*.499;
      const color=Array.isArray(palette)?palette[Math.floor(light*palette.length)]:palette;
      world([rim(outer,a),rim(outer,b),rim(inner,b),rim(inner,a)],color);
    }
  }
  const ringGold=['#8f442a','#ad5b2c','#d68235','#f0aa4a','#ffd880','#fff0aa'];
  const recess=['#ed9b42','#ffd279','#d28b36','#a05222','#713423'];
  ring(0,4.24,3.36,3.06,'#6c332bc0');
  ring(0,4.24,3.27,3.06,ringGold,.72);
  ring(0,4.24,3.14,3.04,['#8e4627','#c47738','#ffbd60','#fff0ab'],.86);
  ring(0,4.24,3.03,2.86,['#f7bf63','#d78732','#864524','#623123'],.86);
  ring(0,4.24,2.86,2.42,recess,.86);
  ring(0,4.24,2.43,1.97,['#c77730','#e5a23d','#ca7829','#a14b20','#753620'],.87);
  ring(0,4.06,1.94,1.37,['#a95b24','#c77528','#bd631e','#8b411c'],.72);
  ring(0,3.99,1.43,1.27,['#92431d','#b15d20','#e9a744','#ffc46c'],.86);
  ring(0,3.92,1.24,.94,['#d98e32','#a15423','#793617','#69321b'],.86);
  ring(0,3.89,.94,.69,['#9e4f20','#a85d25','#72341a','#592c1c'],.74);
  ring(0,3.87,.70,0,'#69321e');

  const rig=-3.14;
  flat(-18.4,8.21,36.8,.085,rig,'#694536');
  flat(-18.4,8.32,36.8,.045,rig,'#8b6143');
  for(let x=-17.75,i=0;x<18.1;x+=1.05,i++){
    flat(x-.085,8.08,.17,.16,rig+.04,'#694137');
    flat(x-.053,8.12,.106,.074,rig+.052,i%4===0?'#fff0aa':'#e8a45b');
    if(i%4===1){
      const landing=x*.82;
      world([[x-.035,8.12,rig+.06],[x+.035,8.12,rig+.06],
        [landing+.98,1.16,.47],[landing-.98,1.16,.47]],'#f6ad4a12');
    }
  }

  function arc(width,edge,y){
    return Array.from({length:37},(_,i)=>{
      const n=(i-18)/18;
      return [n*width,y,edge-1.51*n*n];
    });
  }
  for(let step=0;step<4;step++){
    const width=18.1-step*.16, edge=3.46-step*.51, y=.17+step*.191;
    const crest=arc(width,edge,y);
    world([...crest,[width,y,-4.65],[-width,y,-4.65]],step%2?'#422831':'#38232d');
    for(let i=1;i<crest.length;i++){
      const a=crest[i-1],b=crest[i];
      world([a,b,[b[0],y-.15,b[2]],[a[0],y-.15,a[2]]],'#754634');
      world([a,b,[b[0],y-.043,b[2]+.008],[a[0],y-.043,a[2]+.008]],'#e8a95f');
      world([[a[0],y-.045,a[2]+.008],[b[0],y-.045,b[2]+.008],
        [b[0],y-.068,b[2]+.008],[a[0],y-.068,a[2]+.008]],'#9d5d38');
    }
  }
  const crest=arc(17.52,1.58,1.01);
  world([...crest,[17.52,1.01,-4.65],[-17.52,1.01,-4.65]],'#2d222b');
  for(let i=1;i<crest.length;i++){
    const a=crest[i-1],b=crest[i];
    world([a,b,[b[0],.73,b[2]],[a[0],.73,a[2]]],'#915639');
    world([a,b,[b[0],.96,b[2]+.014],[a[0],.96,a[2]+.014]],'#f9ce85');
  }
  for(const sign of [-1,1]){
    world([[sign*2.5,1.023,-4.1],[sign*10.9,1.023,-3.3],
      [sign*15.6,1.023,.12],[sign*7.3,1.023,.95]],'#543739');
    world([[sign*4.1,1.025,-3.8],[sign*8.6,1.025,-3.42],
      [sign*11.6,1.025,.36],[sign*8.1,1.025,.75]],'#695039');
  }
  disc(0,1.026,-.14,2.41,1.04,'#4b3537');
  disc(0,1.03,-.14,1.68,.73,'#543b3a');

  const trophyX=3.38,trophyZ=-1.90;
  if(mode==='winner'){
    disc(trophyX,1.036,trophyZ,.88,.57,'#5a403f');
    disc(trophyX,1.05,trophyZ,.71,.48,'#17131e');
    flat(trophyX-.40,1.06,.80,.23,trophyZ+.16,'#25202c');
    flat(trophyX-.40,1.25,.80,.035,trophyZ+.165,'#c69053');
    disc(trophyX,1.29,trophyZ,.41,.28,'#4c3b40');
  }


  const proofOverlays=[];
  function drawProofFrame(frame,x,y,z,height,chair){
    if(!frame?.sheet||depth(y,z,x)<.36)return;
    const [center,floor]=point(x,y,z);
    const scale=frame.staticFit
      ? (floor-point(x,chair.height,z)[1])/(frame.model.floor-frame.reviewSeatRow)
      : Math.max(1,floor-point(x,y+height,z)[1])/frame.model.floor;
    const top=floor-frame.model.floor*scale;
    const left=center-frame.model.originX*scale;
    const registeredLeft=left+(frame.registration??0)*scale;
    const drawWidth=Math.round(frame.width*scale);
    if(!frame.debug?.hideBase){
      ctx.save();
      if(frame.mirror){
        ctx.translate(Math.round(2*center-registeredLeft)-drawWidth,0);
        ctx.translate(drawWidth,0);
        ctx.scale(-1,1);
      }
      ctx.drawImage(frame.sheet,frame.x,frame.y,frame.width,frame.height,
        frame.mirror?0:Math.round(registeredLeft),Math.round(top),drawWidth,Math.round(frame.height*scale));
      ctx.restore();
    }
    if(!frame.debug?.anchors)return;
    proofOverlays.push(()=>{
      ctx.save();
      ctx.strokeStyle='#ffd774';
      ctx.lineWidth=1;
      const bounds=frame.metrics?.bounds||[0,0,frame.width,frame.height];
      const pixelX=x=>frame.mirror?2*center-registeredLeft-x*scale:registeredLeft+x*scale;
      ctx.strokeRect(pixelX(bounds[frame.mirror?2:0]),top+bounds[1]*scale,
        (bounds[2]-bounds[0])*scale,(bounds[3]-bounds[1])*scale);
      ctx.strokeStyle='#6ef8bc';
      ctx.beginPath();ctx.moveTo(left,floor);ctx.lineTo(left+frame.width*scale,floor);ctx.stroke();
      const mark=(px,py,label,color)=>{
        ctx.fillStyle=color;
        ctx.fillRect(px-2,py-2,5,5);
        if(scale>.75){ctx.font='11px sans-serif';ctx.fillText(label,px+4,py-3);}
      };
      for(const contact of frame.contacts){
        mark(pixelX(contact[0]),top+contact[1]*scale,contact[2],contact[3]);
      }
      if(chair){
        const [sx,sy]=point(chair.x,chair.height??.50,chair.z-(chair.profile?0:.025));
        const [bx,by]=point(chair.backX??chair.x,chair.height===undefined?1:chair.height+.49,chair.backZ??chair.z+.21);
        mark(sx,sy,'Seat','#ff8db1');
        mark(bx,by,'Backrest','#ff8db1');
      }
      ctx.restore();
    });
  }

  function drawPilotFigure(image,x,y,z,height){
    if(!image.naturalWidth || depth(y,z,x)<.36)return;
    const [center,foot]=point(x,y,z);
    const [,head]=point(x,y+height,z);
    const spriteHeight=Math.max(1,foot-head);
    const spriteWidth=Math.max(1,Math.round(spriteHeight*image.naturalWidth/image.naturalHeight));
    ctx.drawImage(image,Math.round(center-spriteWidth/2),head,spriteWidth,spriteHeight);
  }

  if(animationProof&&!animationProof.productionShow){
    const target=animationProof.furniture?.target;
    drawProofFrame(animationProof.presenter,target?.x??0,1.03,target?.z??-.30,animationProof.presenter?.model.worldHeight??2.11);
  } else if(artPilot&&!recovery&&!animationProof?.productionShow){
    drawPilotFigure(artPilot.presenter,0,1.03,-.30,2.11);
    if(artPilot.lineup){
      artPilot.guests.forEach((image,i)=>{
        const offset=i<4?i-4:i-3;
        drawPilotFigure(image,offset*.97,1.03,-.6-Math.abs(offset)*.2,1.84+(i%3)*.08);
      });
    }
  } else if(mode!=='story'){
    const frame=presenterCel(look,mode,time,still);
    if(frame)drawProofFrame(frame,0,1.03,-.30,frame.model.worldHeight);
    else if(!recovery&&wardrobeSprites[look])drawPilotFigure(wardrobeSprites[look],0,1.03,-.30,2.11);
  }

  function guest(x,z,person,gala=false,reaction=0){
    const age=reactionTime-reaction;
    const motion=castMotion[person.sprite];
    const active=reactionShot&&age>0;
    const stand=active&&motion.standing;
    const rise=stand?smoother(clamp01(age/.86)):0;
    const pivot=stand?Math.sin(Math.PI*rise)*.20:0;
    const guestZ=z-pivot,guestX=x+Math.sign(x)*pivot*.30;
    const projected=depth(.95,guestZ,guestX);
    if(projected<.36)return;
    const unit=camera.focal/projected;
    const [cx]=point(guestX,1.22,guestZ);
    if(cx+unit*1.12<0||cx-unit*1.12>w)return;
    const principal=principalGuests?.[person.pilotIndex];
    if(principal?.frame){
      drawFurnitureStation(person.pilotIndex,principal.frame,undefined,undefined,principal.orientation);
      return;
    }
    const proof=animationProof?.guests[person.pilotIndex];
    if(animationProof?.furniture&&person.pilotIndex<2&&
      (!animationProof.productionShow||person.pilotIndex===animationProof.furniture.subject)){
      drawFurnitureStation(person.pilotIndex,proof);
      return;
    }
    if(proof){
      const scale=proof.model.worldHeight/proof.model.floor;
      const seatOffset=(proof.seat.x-proof.model.originX)*scale;
      const seatHeight=(proof.model.floor-proof.seat.y)*scale;
      const depthOffset=(proof.seat.rear?-.16:.13)+proof.chairBack;
      const clearance=proof.seat.clearance??0;
      const chairX=x+(seatOffset-clearance)*camera.forward+depthOffset*camera.side;
      const chairZ=z+(seatOffset-clearance)*camera.side-depthOffset*camera.forward;
      const footMarkers=proof.seat.profile
        ? [[(proof.metrics?.feet[1]??proof.model.originX)-8]]
        : proof.contacts.filter(([,,label])=>label.endsWith(' foot'));
      for(const [footX] of footMarkers){
        const offset=(footX+(proof.registration??0)-proof.model.originX)*proof.model.worldHeight/proof.model.floor;
        disc(x+offset*camera.forward,.012,z+offset*camera.side,.11,.076,'#2c1e2a');
      }
      if(proof.seat.profile){
        const sideOffset=seatOffset-proof.chairBack;
        const cx=x+sideOffset*camera.forward;
        const cz=z+sideOffset*camera.side;
        const chair={x:cx,z:cz,height:seatHeight,profile:true,
          backX:cx-.39*camera.forward,backZ:cz-.39*camera.side};
        proofProfileChair(chair);
        drawProofFrame(proof,x,0,z,proof.model.worldHeight,chair);
        return;
      }
      const paintBack=()=>proofChair(chairX,chairZ,seatHeight,'back');
      if(!proof.seat.rear)paintBack();
      proofChair(chairX,chairZ,seatHeight,'base');
      drawProofFrame(proof,x,0,z,proof.model.worldHeight,{x:chairX,z:chairZ,height:seatHeight});
      if(proof.seat.rear)paintBack();
      return;
    }
    const paintGuest=()=>{
    const sample=artPilot?.guests&&!artPilot.lineup&&gala&&person.pilotIndex!==undefined
      ? artPilot.guests[person.pilotIndex] : null;
    if(sample){
      drawPilotFigure(sample,guestX,0,guestZ,1.87+(person.pilotIndex%3)*.07);
    } else if((!artPilot||animationProof?.productionShow)&&!person.empty){
      const heading=sidewaysHeading({x:guestX,z:guestZ},stageAttention);
    const viewingAngle=sidewaysHeading({x:guestX,z:guestZ},camera);
    const front=Math.cos(viewingAngle-heading)>=0;
      const sheet=front?pixelSprites.audienceFront:pixelSprites.audienceRear;
      if(sheet.naturalWidth){
        const [center,shoe]=point(guestX,0,guestZ);
        const stature=motion.height+(person.height||0)*.34;
        const full=Math.max(1,Math.round(unit*stature));
        const size=Math.max(1,Math.round(full*guestTile.width/guestTile.height));
        const sourceX=(person.sprite%guestTile.columns)*guestTile.width;
        const sourceY=Math.floor(person.sprite/guestTile.columns)*guestTile.height;
        const torsoSource=105;
        const torsoHeight=Math.max(1,Math.round(full*torsoSource/guestTile.height));
        const sit=Math.round(full*.20*(1-rise));
        const legHeight=Math.max(1,full-torsoHeight-sit);
        const torsoY=shoe-legHeight-torsoHeight;
        const left=Math.round(center-size/2);
        // Background sprites retain their painted arms and their original
        // head-to-torso registration. Featured guests supply authored claps.
        ctx.drawImage(sheet,sourceX,sourceY+torsoSource,guestTile.width,guestTile.height-torsoSource,
          left,shoe-legHeight,size,legHeight);
        ctx.drawImage(sheet,sourceX,sourceY,guestTile.width,torsoSource,
          left,torsoY,size,torsoHeight);
      }
    }
    };
    if(gala&&production){
      const yaw=person.chairYaw??sidewaysHeading({x,z},stageAttention);
      const station={x,z,height:.45,travel:.13,seatDepthOffset:.06};
      drawFurnitureStation(-1,null,station,paintGuest,{chair:yaw},unit,person.empty?7:Math.round(rise*7));
      return;
    }
    paintGuest();
    if(depth(.75,z+.17,x)<.36)return;
    const [xx,yy]=point(x,.75,z+.17);
    const u=camera.focal/depth(.75,z+.17,x);
    function seat(shape,color){poly(shape.map(([a,b])=>[Math.round(xx+a*u),Math.round(yy+b*u)]),color);}
    if(gala){
      seat([[-.34,.20],[-.24,.16],[-.28,.70],[-.33,.72]],'#a36b49');
      seat([[.24,.16],[.34,.20],[.33,.72],[.28,.70]],'#a36b49');
      seat([[-.39,.16],[-.43,-.10],[-.36,-.30],[-.21,-.39],[.19,-.39],
        [.35,-.30],[.42,-.10],[.39,.16],[.29,.26],[-.28,.26]],'#40222a');
      seat([[-.34,.13],[-.37,-.10],[-.29,-.26],[-.16,-.33],[.15,-.33],
        [.29,-.26],[.36,-.11],[.33,.13],[.25,.20],[-.24,.20]],'#852d41');
      seat([[-.29,-.09],[-.26,-.22],[-.13,-.29],[.15,-.29],[.27,-.21],
        [.30,-.11],[.21,-.16],[-.14,-.19]],'#b6555b');
      seat([[-.25,.06],[.27,.05],[.23,.15],[-.23,.15]],'#622437');
      return;
    }
    seat([[-.53,.25],[-.54,-.15],[-.45,-.29],[.43,-.29],[.53,-.16],[.54,.26],[.45,.385],[-.45,.385]],'#220c16');
    seat([[-.49,.20],[-.49,-.13],[-.40,-.245],[.38,-.245],[.47,-.15],[.47,.21],[.39,.31],[-.39,.31]],'#6c1c31');
    seat([[-.46,-.10],[-.37,-.216],[.37,-.216],[.44,-.12],[.37,-.145],[-.35,-.145]],'#b34250');
    seat([[-.36,-.10],[.37,-.10],[.37,.15],[.28,.22],[-.31,.22],[-.37,.16]],'#822238');
    seat([[-.36,-.09],[.37,-.09],[.37,-.044],[-.36,-.044]],'#a93445');
    seat([[-.35,.12],[.36,.12],[.29,.20],[-.29,.20]],'#55172a');
    rect(xx-.58*u,yy+.19*u,.105*u,.075*u,'#b77d52');
    rect(xx+.46*u,yy+.19*u,.105*u,.075*u,'#b77d52');
  }

  function drawFurnitureStation(index,frame,station=furnitureStations[index],
    paintOccupant=null,orientation=null,unit=Infinity,step=frame?.furnitureStep??0){
    const spec=banquetChair;
    const proof=animationProof?.furniture??{};
    const chair=furnitureState(station,proof.empty?0:step);
    if(station.reviewHeight)chair.height=station.reviewHeight;
    const cushionY=chair.height-(proof.empty?0:chair.load*.024);
    const facing=orientation??proof.orientations?.[index];
    const yaw=facing?.chair??0;
    const cosine=Math.cos(yaw),sine=Math.sin(yaw);
    const fitted=station.fitView??(index===proof.subject?proof.sideways:null);
    const seatOffset=fitted?.cushionOffset??0;
    const setback=fitted ? .12 : 0;
    const baseX=station.x+(station.fitX??(seatOffset*camera.forward+setback*camera.side));
    const baseZ=station.z+(station.fitZ??(seatOffset*camera.side-setback*camera.forward));
    const local=(u,y,v)=>[baseX+u*cosine-(v+chair.z-station.z)*sine,y,
      baseZ+u*sine+(v+chair.z-station.z)*cosine];
    const [seatX,,seatZ]=local(0,0,-.045);
    const [backX,,backZ]=local(0,0,spec.back);
    if(unit<52){
      // Distant seating retains the same seat plane and curved backrest. One
      // surface per component is sufficient at this projected size.
      const face=(points,color)=>world(points.map(([u,y,v])=>local(u,y,v)),color);
      const back=[[ -.31,cushionY+.07,.34],[-.31,cushionY+.38,.34],
        [-.23,cushionY+.50,.34],[0,cushionY+.55,.34],[.23,cushionY+.50,.34],
        [.31,cushionY+.38,.34],[.31,cushionY+.07,.34]];
      const paintBack=()=>{
        face(back,'#a97851');
        face(back.map(([u,y,v])=>[u*.88,cushionY+.29+(y-cushionY-.29)*.84,v]),'#873450');
      };
      const frontBack=forward(backX,backZ)<forward(station.x,station.z);
      if(!frontBack)paintBack();
      face([[-.28,cushionY,-.26],[.28,cushionY,-.26],[.32,cushionY,.20],
        [-.32,cushionY,.20]],'#8f3550');
      if(unit>=15){
        for(const [u,v] of spec.feet)face([[u-.018,0,v],[u+.018,0,v],
          [u+.020,cushionY-.05,v],[u-.020,cushionY-.05,v]],'#966443');
      }
      paintOccupant?.();
      if(frontBack)paintBack();
      return;
    }
    const faces=banquetFaces(local,cushionY,unit,frame?.staticFit,disc);
    if((frame||paintOccupant)&&chair.occupied&&!proof.empty){
      disc(seatX,cushionY+.011,seatZ,.18,.14,'#693046');
    }

    const occupantX=frame?.staticFit?station.x:frame?.reviewSeatRow?seatX:station.x+(fitted?0:.035*sine);
    const occupantZ=frame?.staticFit?station.z:frame?.reviewSeatRow?seatZ:station.z-(fitted?0:.035*cosine);
    if(frame?.staticFit){
      const [cx,fy]=point(occupantX,0,occupantZ);
      const scale=(fy-point(occupantX,cushionY,occupantZ)[1])/(207-frame.reviewSeatRow);
      const shadows=frame.contacts.length?frame.contacts:[[frame.model.originX]];
      for(const [sx] of shadows){
        const foot=cx+(sx-frame.model.originX)*scale*(frame.mirror?-1:1);
        ctx.fillStyle='#140d17';ctx.beginPath();
        ctx.ellipse(foot,fy,scale*(frame.contacts.length?15:32),scale*3.4,0,0,Math.PI*2);ctx.fill();
      }
    }else if(frame&&!proof.empty){
      const contacts=frame.seat.profile&&frame.metrics?[[frame.metrics.feet[1]-8]]
        :frame.contacts.filter(([,,name])=>name.endsWith(' foot'));
      for(const [footX] of contacts){
        const offset=(footX+frame.registration-frame.model.originX)*frame.model.worldHeight/frame.model.floor*(frame.mirror?-1:1);
        disc(occupantX+offset*camera.forward,.009,occupantZ+offset*camera.side,.09,.065,'#30202a');
      }
    }
    const depthOf=points=>points.reduce((sum,[x,,z])=>sum+forward(x,z),0)/points.length;
    const occupantDepth=forward(occupantX,occupantZ);
    // The authored take looks in through the open side. The guest's silhouette
    // is in front of this chair, including the two floor-level shoe contacts.
    const rear=frame?.staticFit&&Math.cos(sidewaysHeading(station,camera)-station.gaze)<-.38;
    const planes=faces.map(({points,color,component})=>{
      let d=depthOf(points);
      if(frame?.staticFit&&component==='backrest'){
        // Sort the facets inside one solid backrest. Its two surfaces must
        // stay on the same side of the occupant, even when viewed edge-on.
        const backDepth=forward(backX,backZ);
        d=occupantDepth+(backDepth<occupantDepth?-.12:.12)+(d-backDepth)*.1;
      }
      if(frame?.staticFit&&component==='rim'&&!rear)d=Math.max(occupantDepth+.008,d);
      if(fitted||component==='cushion'||frame?.reviewSeatRow&&!rear&&component==='base')
        d=Math.max(occupantDepth+.018,d);
      return {depth:d,paint:()=>world(points,color)};
    });
    if(paintOccupant)planes.push({depth:occupantDepth-.012,paint:paintOccupant});
    if(frame&&!proof.empty)planes.push({
      depth:occupantDepth-.012,
      paint:()=>drawProofFrame(frame,occupantX,0,occupantZ,frame.model.worldHeight,
        {x:seatX,z:seatZ,height:cushionY,backX,backZ})
    });
    planes.sort((a,b)=>b.depth-a.depth);
    for(const part of planes)part.paint();
    if(proof.bounds&&index===proof.subject&&index>=0){
      proofOverlays.push(()=>{
        const ring=(x,z,r,color)=>{
          const points=Array.from({length:24},(_,i)=>point(x+Math.cos(i*Math.PI/12)*r,.024,z+Math.sin(i*Math.PI/12)*r));
          ctx.save();ctx.strokeStyle=color;ctx.lineWidth=1;ctx.beginPath();
          points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.stroke();ctx.restore();
        };
        ring(station.tableX,station.tableZ,.74,'#ffb36d');
        ring(station.x,station.z,.30,'#75efbe');
        ring(chair.x,chair.z,Math.hypot(spec.halfWidth,spec.halfDepth),'#f1a7ba');
        for(const [u,v] of spec.feet){
          const [x,,z]=local(u,0,v);
          ring(x,z,.035,'#ffe5a4');
        }
        if(facing){
          const vector=(heading,height,length,color)=>{
            const [x,y]=point(occupantX,height,occupantZ);
            const [tipX,tipY]=point(occupantX+Math.sin(heading)*length,height,occupantZ-Math.cos(heading)*length);
            ctx.save();
            ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();
            ctx.moveTo(x,y);ctx.lineTo(tipX,tipY);ctx.stroke();
            ctx.restore();
          };
          vector(facing.chair,.06,.85,'#ffd774');
          vector(facing.pelvis,cushionY,.64,'#ff8db1');
          vector(facing.torso,cushionY+.31,.53,'#f5bf91');
          vector(facing.head,cushionY+.58,.46,'#b7b9ff');
          vector(facing.toward,cushionY+.69,.74,'#75efbe');
        }
        const guides=[
          ['Backrest',backX,cushionY+.41,backZ,'#f1a7ba'],
          ['Cushion',seatX,cushionY,seatZ,'#ffe5a4'],
          ['Table edge',station.tableX,.92,station.tableZ-.74,'#ffb36d']
        ];
        ctx.save();ctx.font='12px sans-serif';
        for(const [name,x,y,z,color] of guides){
          const [px,py]=point(x,y,z);
          ctx.fillStyle=color;ctx.fillRect(px-2,py-2,5,5);ctx.fillText(name,px+6,py-6);
        }
        ctx.restore();
      });
    }
  }

  function proofProfileChair(chair){
    const local=(along,y,across)=>[
      chair.x+along*camera.forward+across*camera.side,
      y,chair.z+along*camera.side-across*camera.forward
    ];
    const face=(shape,fill)=>world(shape.map(([u,y,v])=>local(u,y,v)),fill);
    const y=chair.height;
    const seat=[[-.31,-.21],[-.23,-.29],[.22,-.29],[.32,-.21],
      [.36,-.11],[.36,.13],[.29,.24],[.19,.29],[-.24,.29],[-.31,.22]];
    for(const [u,v] of [[-.23,-.22],[.24,-.22],[-.23,.22],[.24,.22]]){
      const splay=u<0?-.046:.046;
      face([[u+splay-.018,0,v],[u+splay+.02,0,v],[u+.025,y-.045,v],
        [u-.021,y-.045,v]],v>0?'#bf8b58':'#865b48');
      face([[u+splay-.018,0,v],[u+splay+.02,0,v],[u+splay+.014,.045,v],
        [u+splay-.021,.045,v]],'#d5a66d');
    }
    for(let i=0;i<seat.length;i++){
      const [u,v]=seat[i];
      const [nextU,nextV]=seat[(i+1)%seat.length];
      face([[u,y-.066,v],[nextU,y-.066,nextV],[nextU,y,nextV],[u,y,v]],'#542438');
    }
    face(seat.map(([u,v])=>[u,y,v]),'#8d384f');
    face(seat.map(([u,v])=>[u*.86,y+.004,v*.84]),'#a3465e');
    const back=[[-.31,y,-.27],[-.36,y+.39,-.29],[-.39,y+.49,-.18],
      [-.40,y+.52,0],[-.39,y+.49,.18],[-.36,y+.39,.29],[-.31,y,.27]];
    face(back,'#4d2238');
    face(back.map(([u,v,w])=>[u+.026,y+(v-y)*.91,w*.88]),'#b15b68');
    face(back.map(([u,v,w])=>[u+.037,y+(v-y)*.86,w*.81]),'#84314a');
    face([[-.359,y+.14,-.19],[-.375,y+.30,-.21],[-.375,y+.30,.19],
      [-.359,y+.14,.18]],'#92394f');
  }

  function proofChair(x,z,height,layer){
    if(layer==='base'){
      for(const side of [-1,1]){
        for(const dz of [-.25,.24])flat(x+side*.27-.025,0,.05,height-.025,z+dz,'#b27a52');
      }
      disc(x,height-.049,z-.025,.36,.33,'#4d2032');
      disc(x,height-.014,z-.025,.35,.31,'#b35b6a');
      disc(x,height,z-.025,.32,.28,'#8d384f');
      return;
    }
    const panel=(half,top,bottom,inset,color)=>{
      const left=x-half,right=x+half;
      world([[left,bottom,z+.21],[left,top-inset,z+.21],[left+inset,top,z+.21],
        [right-inset,top,z+.21],[right,top-inset,z+.21],[right,bottom,z+.21]],color);
    };
    panel(.38,height+.52,height-.06,.14,'#401d2c');
    panel(.34,height+.47,height-.018,.11,'#b15b68');
    panel(.31,height+.44,height+.006,.10,'#84314a');
    panel(.27,height+.42,height+.29,.09,'#a44955');
  }

  function galaTable(x,z,layer){
    if(recovery||animationProof?.camera?forward(x,z)<1:z+.78>=camera.z)return;
    const [px,py]=point(x,.9,z);
    const margin=camera.focal*1.45/depth(.9,z,x);
    if(px+margin<0||px-margin>w||py+margin<0||py-margin>h)return;
    const height=seatedReview ? .76 : .91;
    if(layer!=='surface'){
      disc(x,seatedReview ? .042 : .06,z,.40,.26,'#211722');
      if(seatedReview){
        const stem=(u,w,color)=>world([[u,.04],[u+w,.04],[u+w,height-.025],[u,height-.025]]
          .map(([r,h])=>[x+r*camera.forward,h,z+r*camera.side]),color);
        stem(-.065,.13,'#aa6c43');stem(-.035,.048,'#d09860');
      }else flat(x-.065,.08,.13,.74,z,'#aa6c43');
      if(!seatedReview)flat(x-.035,.11,.048,.68,z+.005,'#d09860');
      if(layer==='base')return;
    }
    disc(x,height-.043,z,.74,.74,'#58322d');
    disc(x,height,z,.74,.74,'#d2915a');
    disc(x,height+.014,z,.69,.69,'#633630');
    if(margin>35){
      disc(x-.07,height+.018,z-.03,.58,.59,'#78443a');
      disc(x+.06,height+.021,z+.045,.34,.36,'#9a5944');
    }
    const lampZ=z-.16;
    // Turn the round lamp and glasses in projection, keeping their centres fixed.
    function accessory(left,y,width,h,plane,color){
      if(!seatedReview)return flat(left,y,width,h,plane,color);
      const mid=left+width/2;
      world([[-1,y],[1,y],[1,y+h],[-1,y+h]].map(([sign,v])=>
        [mid+sign*width*.5*camera.forward,v,plane+sign*width*.5*camera.side]),color);
    }
    if(!recovery&&!animationProof?.camera&&lampZ>=camera.z-.25)return;
    disc(x,height+.035,lampZ,.18,.14,'#d89b60');
    accessory(x-.035,height+.04,.072,.36,lampZ,'#d39653');
    accessory(x-.009,height+.05,.031,.36,lampZ+.005,'#ffda90');
    world([[x-.20,height+.37,lampZ],[x-.18,height+.48,lampZ],
      [x-.13,height+.55,lampZ],[x+.13,height+.55,lampZ],[x+.18,height+.48,lampZ],
      [x+.20,height+.37,lampZ]].map(([u,y,v])=>seatedReview?
        [x+(u-x)*camera.forward,y,v+(u-x)*camera.side]:[u,y,v]),'#fff0b3');
    accessory(x-.195,height+.37,.39,.048,lampZ+.008,'#ffc87b');
    if(margin<26)return;
    const vaseX=x+.19;
    disc(vaseX,height+.023,z+.10,.17,.13,'#87513d');
    for(const [dx,dy,color] of [[-.10,.12,'#ba673d'],[0,.17,'#df8952'],[.09,.115,'#f4b461'],[.16,.15,'#bc7049']]){
      accessory(vaseX+dx-.035,height+.07+dy*.25,.065,dy*.52,z+.11,'#65523c');
      disc(vaseX+dx,height+.09+dy,z+.115,.085,.071,color);
      accessory(vaseX+dx-.043,height+.08+dy,.084,.064,z+.128,color);
    }
    for(const [dx,dz] of [[-.38,.01],[-.18,.33],[.37,.24]]){
      if(!recovery&&!animationProof?.camera&&z+dz>=camera.z-.25)continue;
      accessory(x+dx-.013,height+.022,.026,.11,z+dz,'#d18b64');
      accessory(x+dx-.053,height+.109,.105,.088,z+dz,'#b27a61');
      accessory(x+dx-.041,height+.169,.08,.027,z+dz+.004,'#f8cfaa');
      accessory(x+dx-.044,height+.018,.091,.018,z+dz,'#d9a77d');
    }
  }
  const furniture=[];
  if(crowd){
    drawBanquet({camera,ctx,w,h,point,depth,forward,glowFloor,galaTable},artPilot,reactionTime);
  }else if(recovery){
    const fitCamera=recoveryGuestCamera(w,h,0);
    const objects=[{...recoveryTable,layer:'base'},{x:recoveryTable.x,z:recoveryTable.z+.12,layer:'surface'}];
    const visibleSeats=seatedReview?staticSeatLayout(seatedReview.preset):recoveryTable.seats;
    visibleSeats.forEach((seat,index)=>objects.push({...seat,index}));
    glowFloor(recoveryTable.x,recoveryTable.z,1.48,['#4d292b','#59302c','#66392e']);
    objects.sort((a,b)=>forward(b.x,b.z)-forward(a.x,a.z));
    for(const object of objects){
      if(object.layer){
        galaTable(recoveryTable.x,recoveryTable.z,object.layer);
        continue;
      }
      const {index,x,z}=object;
      if(forward(x,z)<.62)continue;
      if(seatedReview){
        const frame=staticSeatedCel(object,camera);
        drawFurnitureStation(-1,frame,object,null,{chair:object.chair});
        if(seatedReview.debug){
          const chairState=furnitureState(object,0);
          const px=x,pz=z;
          const cushion=chairState.height-.024;
          const markers=[[object.chair,.08,.72,'#ffc276'],[object.pelvis,cushion,.67,'#fa90bf'],
            [object.torso,.92,.60,'#acb6ff'],[object.gaze,1.30,.93,'#78ffc2']];
          proofOverlays.push(()=>{
            ctx.save();
            for(const [yaw,y,length,color] of markers){
              const ox=px+(y===.08?object.fitX:0),oz=pz+(y===.08?object.fitZ:0);
              const [ax,ay]=point(ox,y,oz);
              const [bx,by]=point(ox+Math.sin(yaw)*length,y,oz-Math.cos(yaw)*length);
              ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=2;
              ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.stroke();
              ctx.fillRect(ax-2,ay-2,5,5);
              ctx.fillRect(bx-2,by-2,5,5);
            }
            const [ax,ay]=point(px,cushion,pz);
            ctx.font='bold 14px sans-serif';ctx.lineWidth=3;
            ctx.strokeStyle='#261922';ctx.strokeText(object.id,ax+8,ay+10);
            ctx.fillStyle='#fff1c9';ctx.fillText(object.id,ax+8,ay+10);
            const [fx,fy]=point(px,0,pz);
            const scale=(fy-ay)/(207-frame.reviewSeatRow);
            ctx.fillStyle='#78ffc2';
            for(const [shoe] of frame?.contacts??[])ctx.fillRect(fx+(shoe-frame.model.originX)*scale*(frame.mirror?-1:1)-2,ay+(207-frame.reviewSeatRow)*scale-2,5,5);
            ctx.restore();
          });
        }
        continue;
      }
      const {frame,front,chair}=recoveryTableGuest(object,index,camera,reactionShot?reactionTime:0,Boolean(seatedReview));
      const fit=object.fit??0;
      const station={...object,seatDepthOffset:.14,
        reviewHeight:seatedReview?[.50,.50,.46,.49][index]:null,
        fitX:fit*fitCamera.forward+.12*fitCamera.side,
        fitZ:fit*fitCamera.side-.12*fitCamera.forward,
        fitView:front&&object.sideways!==undefined?{}:null};
      const paintRear=!front&&object.atlas!==undefined?()=>{
        // This rear silhouette is an existing atlas view held beneath the
        // chair back. Rafael and Kenji have authored motion from the front.
        const image=pixelSprites.audienceRear;
        if(!image.naturalWidth)return;
        const [,shoe]=point(x,0,z);
        const [center,top]=point(x,1.38,z);
        const scale=(shoe-top)/guestTile.height;
        const width=guestTile.width*scale;
        ctx.drawImage(image,(object.atlas%guestTile.columns)*guestTile.width,
          Math.floor(object.atlas/guestTile.columns)*guestTile.height,guestTile.width,guestTile.height,
          Math.round(center-width/2),top,Math.round(width),shoe-top);
      }:null;
      drawFurnitureStation(-1,frame,station,paintRear,{chair});
    }
  }
  if(!recovery){
  for(const row of roomRows){
    if(row.z+.28>=camera.z)break;
    for(const person of row.guests){
      if(row.z<36.0&&Math.abs(person.x)<18.4)continue;
      furniture.push({z:row.z,x:person.x,person,gala:false});
    }
  }
  for(const table of galaSeating){
    if(animationProof?.camera?forward(table.x,table.z)<1:table.z-1.35>=camera.z)continue;
    const tableDepth=depth(.8,table.z,table.x);
    if(tableDepth>2.25){
      const [px,py]=point(table.x,.8,table.z);
      const margin=2.9*camera.focal/tableDepth;
      if(px+margin<0||px-margin>w||py+margin<0||py-margin>h)continue;
    }
    glowFloor(table.x,table.z,1.48,tableDepth>22?['#4d292b']:['#4d292b','#59302c','#66392e']);
    if(animationProof||production){
      furniture.push({...table,layer:'base'});
      furniture.push({x:table.x,z:table.z+.12,tableZ:table.z,layer:'surface'});
    } else furniture.push(table);
    for(const seat of table.guests){
      if(principalGuests?.[seat.person.pilotIndex]?.frame){
        const station=furnitureStations[seat.person.pilotIndex];
        if(forward(station.x,station.z)>.55)furniture.push({...seat,x:station.x,z:station.z});
      }else if(animationProof?.furniture&&seat.person.pilotIndex<2&&
        (!animationProof.productionShow||seat.person.pilotIndex===animationProof.furniture.subject)){
        const station=furnitureStations[seat.person.pilotIndex];
        if(forward(station.x,station.z)>.55)furniture.push({...seat,x:station.x,z:station.z});
      }else if(animationProof?.furniture?.sideways&&
        Math.hypot(seat.x-furnitureStations[animationProof.furniture.subject].x,
          seat.z-furnitureStations[animationProof.furniture.subject].z)<1.45){
        const shifted={...seat,z:seat.z-.55,x:seat.x+Math.sign(seat.x)*.45};
        if(forward(shifted.x,shifted.z)>.55)furniture.push(shifted);
      }else if(animationProof?.furniture&&table.x===3.22&&table.z===8.50&&seat.z>9.33){
        // Leave the aisle-side test station an open profile sightline while
        // retaining the vacant chair at the same banquet table.
        const vacant={...seat,z:seat.z+.70};
        if(forward(vacant.x,vacant.z)>.55)furniture.push(vacant);
      }else if(animationProof?.camera?forward(seat.x,seat.z)>.55:seat.z+.29<camera.z)furniture.push(seat);
    }
  }
  furniture.sort((a,b)=>forward(b.x,b.z)-forward(a.x,a.z));
  for(const item of furniture){
    if(item.person)guest(item.x,item.z,item.person,item.gala,item.reaction);
    else galaTable(item.x,item.tableZ??item.z,item.layer);
  }

  }
  for(const overlay of proofOverlays)overlay();

  if(mode==='winner'&&depth(1.28,trophyZ,trophyX)>.35){
    const [x,y]=point(trophyX,1.28,trophyZ);
    const [,top]=point(trophyX,2.01,trophyZ);
    const height=y-top, width=height*.8;
    ctx.save();
    const end=Math.min(time/1.24,1);
    const alpha=.32*(1-smoother(end))+.05;
    const aim=blend(w*.91,x+width*.45,smoother(end));
    poly([[aim-3,0],[aim+3,0],[x+width*.82,y],[x-width*.72,y]],'rgba(249,189,105,'+alpha+')');
    ctx.restore();
    const sprite=pixelSprites.trophy;
    if(sprite.complete&&sprite.naturalWidth)ctx.drawImage(sprite,Math.round(x-width/2),top,Math.round(width),height);
    const shine=Math.max(0,1-Math.abs(time-.73)*6);
    if(shine>0){
      const length=Math.max(2,Math.round(height*.17*shine));
      const gx=Math.round(x+width*.32),gy=Math.round(top+height*.16);
      rect(gx-length,gy,2*length+1,1,'#fff5cf');
      rect(gx,gy-length,1,2*length+1,'#fff5cf');
      rect(gx-1,gy-1,3,3,'#fff5cf');
    }
    if(time>0&&time<1.8){
      for(const grain of confetti){
        const x=(grain.x/100)*w;
        const y=h*.36+(grain.y/100)*h*.33+h*.17*time;
        if(y>h*.8||Math.sin(grain.x+time*12)<=0)continue;
        rect(x,y,1+(grain.y%2),1+(grain.x%2),grain.color);
      }
    }
  }
}

let roomGeneration=0;
let introStarted=0;
function paintShow(phase,look,reduceMotion,onFinish,recovery) {
  const canvas=document.querySelector('#room');
  const section=phase==="winner"&&Math.random()<.5?1:-1;
  const generation=++roomGeneration;
  if(!canvas)return;
  productionSheets();
  loadPresenterSheets();
  loadSidewaysSheets();
  let start=phase==='intro'?introStarted:performance.now();
  // Keep the five-second glide independent of local atlas decode time.
  const loading=phase==='intro'&&recovery&&!reduceMotion&&typeof packedTakes!=='undefined';
  const title=loading?canvas.parentElement.querySelector('.opening-title'):null;
  if(title)title.style.animationPlayState='paused';
  let prepared=!loading,painted=false;
  let lastFrame=-Infinity;
  function draw(now){
    if(roomGeneration!==generation||!canvas.isConnected)return;
    const ratio=canvas.clientWidth/Math.max(1,canvas.clientHeight);
    const interval=15;
    if(now-lastFrame<interval){requestAnimationFrame(draw);return;}
    lastFrame=now;
    const width=ratio<1.15?480:840;
    const height=Math.round(width/(ratio||1));
    const resized=canvas.width!==width||canvas.height!==height;
    if(resized){canvas.width=width;canvas.height=height;}
    if(!prepared){
      if(packedTakes.size<illustratedSheets.size && now-introStarted<8000){
        if(!painted||resized){
          drawAuditorium(canvas,0,'intro',look,0,false,{recovery:true});
          painted=true;
        }
        requestAnimationFrame(draw);return;
      }
      // Render the fully populated first frame before timing the glide.
      drawAuditorium(canvas,0,'intro',look,0,false,{recovery:true});
      if(title)title.style.animationPlayState='running';
      prepared=true;start=performance.now();
      requestAnimationFrame(draw);return;
    }
    const seconds=Math.max(0,now-start)/1000;

    const progress=phase==='intro'?(reduceMotion?0:Math.min(seconds/5,1)):1;
    drawAuditorium(canvas,progress,phase,look,reduceMotion?5:seconds,reduceMotion,recovery?{recovery:true,section,originalTable:location.search.includes("originalTable=1")}:null);
    // Hold the last rendered frame underneath the composited portrait.
    if(phase==='winner'&&seconds>=winnerHold+audienceFinish){onFinish();return;}
    if(phase==='intro'&&!reduceMotion&&progress===1){onFinish();return;}
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}
