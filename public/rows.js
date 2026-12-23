// Measure each screenshot or sampled frame directly, independent of DPR.
// A single frame is in flight. Retain only small templates after recognition.
const frame=new OffscreenCanvas(1,1),ctx=frame.getContext('2d',{willReadFrequently:true})
const chip=new OffscreenCanvas(1,1),pen=chip.getContext('2d',{willReadFrequently:true})
const known=new Map()
let last,previous=[],seq=0
function runs(hist,threshold,hole){
  const out=[]
  for(let i=0;i<hist.length;i++)if(hist[i]>=threshold){
    const tail=out.at(-1)
    if(!tail||i-tail[1]>hole)out.push([i,i+1])
    else tail[1]=i+1
  }
  return out
}
function thumb(x,y,w,h,W,H){
  chip.width=W;chip.height=H
  pen.imageSmoothingQuality='high'
  pen.drawImage(frame,x,y,w,h,0,0,W,H)
  return pen.getImageData(0,0,W,H).data
}
function delta(a,b){
  if(!a||a.length!==b.length)return 255
  let total=0
  for(let i=0;i<a.length;i+=4)total+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])
  return total*4/(3*a.length)
}
function median(a){return a.sort((x,y)=>x-y)[a.length>>1]}
// Locate round components against the dominant list surface. Text, buttons
// and sidebars have different aspect ratios or filled square corners.
function circles(data,w,h){
  const hist=new Uint32Array(4096)
  let peak=0
  for(let i=0;i<data.length;i+=28){
    const bin=(data[i]>>4)*256+(data[i+1]>>4)*16+(data[i+2]>>4)
    if(++hist[bin]>hist[peak])peak=bin
  }
  const samples=[[],[],[]]
  for(let i=0;i<data.length;i+=124){
    if((data[i]>>4)*256+(data[i+1]>>4)*16+(data[i+2]>>4)===peak)
      for(let c=0;c<3;c++)samples[c].push(data[i+c])
  }
  const [red,green,blue]=samples.map(median)
  const base=(red+green*2+blue)/4
  const mask=new Uint8Array(w*h),queue=new Int32Array(w*h)
  for(let j=0;j<mask.length;j++){
    const i=j*4
    mask[j]=Math.max(Math.abs(data[i]-red),Math.abs(data[i+1]-green),Math.abs(data[i+2]-blue))>=12
  }
  const out=[]
  for(let i=0;i<mask.length;i++){
    if(!mask[i])continue
    let left=w,right=0,top=h,end=0,count=1
    queue[0]=i;mask[i]=0
    for(let k=0;k<count;k++){
      const at=queue[k],x=at%w,y=(at-x)/w
      left=Math.min(left,x);right=Math.max(right,x+1);top=Math.min(top,y);end=Math.max(end,y+1)
      for(let v=Math.max(0,y-1);v<=Math.min(h-1,y+1);v++)
        for(let j=v*w+Math.max(0,x-1);j<=v*w+Math.min(w-1,x+1);j++)
          if(mask[j]){queue[count++]=j;mask[j]=0}
    }
    const dx=right-left,dy=end-top,size=Math.max(dx,dy)
    if(size<18||size>h*.8||dx<dy*.83||dy<dx*.83||count<dx*dy*.31||right+size>w)continue
    const cx=(left+right)/2,cy=(top+end)/2
    let corners=0
    for(let k=0;k<count;k++){
      const x=queue[k]%w+.5-cx,y=Math.floor(queue[k]/w)+.5-cy
      if(x*x+y*y>size*size*.28)corners++
    }
    if(corners<count*.055)out.push({cx,cy,size})
  }
  // Use repeated column geometry to stabilize slightly noisy compressed edges.
  for(const row of out){
    const peers=out.filter(b=>Math.abs(row.cx-b.cx)<row.size*.1&&Math.abs(row.size-b.size)<row.size*.13)
    if(peers.length>=3){
      row.cx=median(peers.map(b=>b.cx));row.size=median(peers.map(b=>b.size))
    }
  }
  return {out,base}
}
function detect(image){
  const {width:w,height:h,data}=image
  const {out,base}=circles(data,w,h)
  const dark=base<125
  const ink=i=>{
    const l=(data[4*i]+2*data[4*i+1]+data[4*i+2])/4
    return dark?l-base:base-l
  }
  const rows=[]
  for(const {cx,cy,size} of out){
    const top=Math.max(1,Math.round(cy-size/2)),end=Math.min(h-1,top+size)
    const left=Math.round(cx+size*.58),right=Math.min(w-1,Math.round(cx+size*6))
    if(right<=left||end<=top)continue
    const cols=new Uint16Array(right-left)
    for(let y=top;y<end;y++)for(let x=left;x<right;x++)if(ink(y*w+x)>56)cols[x-left]++
    const span=runs(cols,1,Math.round(size*.25)).find(([a,b])=>b-a>=size*.16)
    if(!span||span[0]>size*.57)continue
    const tx=left+span[0],tw=span[1]-span[0]
    const lines=new Uint16Array(end-top)
    let sharp=0,count=0
    for(let y=top;y<end;y++)for(let x=tx;x<tx+tw;x++){
      const i=y*w+x
      if(ink(i)>48){
        lines[y-top]++
        sharp+=Math.abs(4*ink(i)-ink(i-1)-ink(i+1)-ink(i-w)-ink(i+w));count++
      }
    }
    const bands=runs(lines,1,Math.floor(size*.023)).filter(([a,b])=>b-a>=size*.08)
    if(!bands.length||bands.length>2)continue
    const y0=top+bands[0][0],y1=top+bands.at(-1)[1]
    if(y1-y0>size*.93||bands[0][1]-bands[0][0]>size*.48)continue
    const face=thumb(cx-size*.46,cy-size*.46,size*.92,size*.92,9,9)
    const text=thumb(tx,y0,tw,y1-y0,48,10)
    rows.push({cy,cx,size,tx,tw,y0,y1,face,text,sharp:sharp/count,dark,base,lines:bands.length,bands:bands.map(([a,b])=>[top+a,top+b])})
  }
  return rows.sort((a,b)=>a.cy-b.cy)
}
// Verify ambiguous narrow letters and baseline dots against the original
// small UI text. Only accept changes with a close full-line raster match.
const proof=new OffscreenCanvas(1,1),type=proof.getContext('2d',{willReadFrequently:true})
function verifyText(row,value,second=false){
  const [top,end]=row.bands[second?1:0]||[]
  if(!value||value.length>45||!top||end-top>21)return {value}
  const height=end-top,w=row.tw+8,h=height+6
  const pixels=ctx.getImageData(row.tx-4,top-3,w,h).data
  const original=new Uint8ClampedArray(w*h)
  let peak=0,extent=0,energy=0
  for(let y=3;y<h-3;y++)for(let x=3;x<w-3;x++){
    const i=y*w+x
    original[i]=Math.abs(pixels[4*i+1]-row.base)
    peak=Math.max(peak,original[i])
    if(original[i]>60)extent=Math.max(extent,x)
  }
  if(peak<80)return {value}
  for(let i=0;i<w*h;i++){original[i]*=255/peak;energy+=original[i]**2}
  proof.width=w;proof.height=h
  function score(text,font){
    type.font=font
    if(Math.abs(type.measureText(text).width-extent+3)>height*.77)return Infinity
    type.fillStyle='#000';type.fillRect(0,0,w,h)
    type.fillStyle='#fff'
    type.fillText(text,4,h-4)
    const raster=type.getImageData(0,0,w,h).data
    let best=Infinity
    for(let dy=-4;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
      let err=0
      for(let y=3;y<h-3&&err<best;y++)for(let x=2;x<w-2;x++){
        const i=y*w+x
        const diff=original[i]-(raster[(i-dy*w-dx)*4+1]||0)
        err+=diff*diff
      }
      best=Math.min(best,err)
    }
    return best/energy
  }
  const fonts=[]
  for(const face of (second?['400 SIZEpx Segoe UI','400 SIZEpx Arial']:['600 SIZEpx Segoe UI','bold SIZEpx Arial','bold SIZEpx Segoe UI'])){
    type.font=face.replace('SIZE',16)
    const estimate=Math.round(16*(extent-3)/type.measureText(value).width)
    for(let size=estimate-1;size<=estimate+1;size++)if(size>=8&&size<=28){
      const font=face.replace('SIZE',size)
      fonts.push({font,cost:score(value,font)})
    }
  }
  fonts.sort((a,b)=>a.cost-b.cost)
  if(!fonts.length)return {value}
  let best=fonts[0].cost,answer=value
  const options=new Set()
  for(let i=0;i<value.length;i++){
    const alternatives=second?{m:['rn','ri'],l:['I'],I:['l'],u:['n'],n:['u','ri'],i:['l'],r:['i']}:
      {i:['l','1'],l:['i','1'],1:['l','i'],o:['0'],0:['o'],_:['','__']}
    for(const alt of alternatives[value[i]]||[])options.add(value.slice(0,i)+alt+value.slice(i+1))
    if(!second&&i>0&&!value.slice(i-1,i+1).includes('.'))options.add(value.slice(0,i)+'.'+value.slice(i))
  }
  for(const text of options)for(const {font} of fonts.slice(0,3)){
    const cost=score(text,font)
    if(cost<best){best=cost;answer=text}
  }
  const verified=best<(second ? .12 : .055)
  return {value:verified&&best<fonts[0].cost*.94?answer:value,verified}
}
function matches(a,b){
  return Math.abs(a.tw-b.tw)<Math.max(5,a.tw*.035)&&a.lines===b.lines&&
    delta(a.face,b.face)<13&&delta(a.text,b.text)<14
}
async function extract(r){
  const {cx,cy,size,tx,y0,y1,tw,dark,base}=r
  // Keep a clean, unthresholded reference for review (including emoji).
  chip.width=tw+4;chip.height=y1-y0+4
  pen.drawImage(frame,tx-2,y0-2,chip.width,chip.height,0,0,chip.width,chip.height)
  const preview=await chip.convertToBlob()
  const edge=Math.min(160,size)
  chip.width=chip.height=edge
  pen.drawImage(frame,cx-size/2,cy-size/2,size,size,0,0,edge,edge)
  const photo=await chip.convertToBlob({type:'image/jpeg',quality:.90})
  const scale=Math.min(4,Math.max(1,Math.round(68*r.lines/(y1-y0))))
  chip.width=(tw+4)*scale+30;chip.height=(y1-y0+4)*scale+30
  pen.fillStyle=dark?'black':'white';pen.fillRect(0,0,chip.width,chip.height)
  pen.drawImage(frame,tx-2,y0-2,tw+4,y1-y0+4,15,15,chip.width-30,chip.height-30)
  const pixels=pen.getImageData(0,0,chip.width,chip.height),p=pixels.data
  for(let i=0;i<p.length;i+=4){
    const l=(p[i]+2*p[i+1]+p[i+2])/4
    p[i]=p[i+1]=p[i+2]=255-((dark?l-base:base-l)-24)*1.95
  }
  pen.putImageData(pixels,0,0)
  return {box:[cx,cy,size],preview,photo,sample:await chip.convertToBlob(),quality:r.sharp,lines:r.lines,id:r.id}
}
async function analyze(image,still){
  const {width:w,height:h}=image
  if(frame.width!==w||frame.height!==h){frame.width=w;frame.height=h;last=null;previous=[]}
  ctx.putImageData(image,0,0)
  const signature=thumb(0,0,w,h,64,128)
  if(!still&&last&&delta(last,signature)<.85)return {rows:[],unchanged:true}
  last=signature
  const found=detect(image)
  const shifts=[]
  for(const row of found){
    const same=previous.find(x=>matches(x,row))
    if(same)shifts.push(row.cy-same.cy)
  }
  const shift=shifts.length?median(shifts):0
  const rows=[],overlap=[]
  let reused=0,blurred=0
  for(const row of found){
    // Predict overlap from scroll displacement, then verify both patches.
    const prior=previous.find(x=>Math.abs(row.cy-x.cy-shift)<5&&known.has(x.id)&&matches(x,row))
    const hit=prior||Array.from(known.values()).find(x=>matches(x,row))
    if(hit&&row.sharp<hit.sharp*1.5&&(!still||(delta(row.face,hit.face)<2&&delta(row.text,hit.text)<2))){
      row.id=hit.id;reused++
      if(still)overlap.push({id:hit.id,box:[row.cx,row.cy,row.size]})
      continue
    }
    if(!still&&row.sharp<13){blurred++;continue}
    row.id=++seq
    rows.push(await extract(row))
  }
  previous=found
  return {rows,overlap,reused,blurred,shift:Math.abs(shift)/h,visible:found.length}
}
self.onmessage=async({data})=>{
  if(data.check){
    const row=previous.find(r=>r.id===data.check)
    postMessage([verifyText(row,data.value),verifyText(row,data.name,true)])
    return
  }
  if(data.accepted){
    for(const row of previous)if(data.accepted.includes(row.id)){
      known.set(row.id,row)
      if(known.size>512)known.delete(known.keys().next().value)
    }
    postMessage({})
    return
  }
  try{postMessage(await analyze(data.image,data.still))}
  catch{postMessage({error:'Could not inspect this frame. Try a smaller screenshot.'})}
}
