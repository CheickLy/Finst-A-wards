let resultsFile=null
function fitLine(ctx,text,y,maxWidth,size,style='Georgia'){
  ctx.font=size+'px '+style
  const width=ctx.measureText(text).width
  if(width>maxWidth)ctx.font=Math.floor(size*maxWidth/width)+'px '+style
  ctx.fillText(text,ctx.textAlign==='center'?540:292,y)
}
async function createStory(model){
  const c=document.createElement('canvas')
  c.width=1080;c.height=1920
  const ctx=c.getContext('2d')
  const bg=ctx.createRadialGradient(540,0,50,540,540,1470)
  bg.addColorStop(0,'#692735');bg.addColorStop(.55,'#301321');bg.addColorStop(1,'#100910')
  ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1920)
  ctx.strokeStyle='#d1a368';ctx.lineWidth=3
  ctx.strokeRect(42,42,996,1836);ctx.strokeRect(55,55,970,1810)
  ctx.fillStyle='#f4d097';ctx.textAlign='center'
  fitLine(ctx,title,215,900,94)
  fitLine(ctx,'✦     A L L   W I N N E R S     ✦',295,900,28,'system-ui')
  for(const [i,a] of model.awards.entries()){
    const y=440+i*202,p=model.people[a.winner]
    let photo
    if(p.photo)try{photo=await imageFrom(p.photo)}catch{}
    ctx.save()
    ctx.beginPath();ctx.arc(190,y,71,0,Math.PI*2);ctx.clip()
    if(photo)ctx.drawImage(photo,119,y-71,142,142)
    else{
      ctx.fillStyle='#592234';ctx.fillRect(119,y-71,142,142)
      ctx.font='54px Georgia';ctx.fillStyle='#f4d097';ctx.fillText(initials(p),190,y+17)
    }
    ctx.restore();ctx.stroke()
    ctx.textAlign='left';ctx.fillStyle='#f4d097'
    ctx.font='31px system-ui'
    const labels=wrap(ctx,a.label,670)
    labels.slice(0,2).forEach((line,j)=>fitLine(ctx,j?labels.slice(1).join(' '):line,y-43-(Math.min(2,labels.length)-1-j)*33,680,31,'system-ui'))
    ctx.fillStyle='#fff3dc';fitLine(ctx,p.name||p.handle,y+15,680,53)
    ctx.fillStyle='#dab5ab';fitLine(ctx,'@'+p.handle,y+59,680,29,'system-ui')
    ctx.textAlign='center'
    if(i<5){ctx.fillStyle='#87484a';ctx.fillRect(120,y+92,840,2)}
  }
  const trophy=await imageFrom(files.statuette)
  const scale=Math.min(160/trophy.width,172/trophy.height)
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(trophy,540-trophy.width*scale/2,1570,trophy.width*scale,trophy.height*scale)
  ctx.fillStyle='#f4d097'
  fitLine(ctx,model.demo?'FICTIONAL DEMO':'Hosted by @'+model.host.handle,1790,850,29,'system-ui')
  const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'))
  if(!blob)throw Error()
  return new File([blob],'FinstAwards-winners.png',{type:'image/png'})
}
async function prepareStory(model){
  const status=app.querySelector('#story-status')
  const controls=app.querySelectorAll('[data-action="share"],[data-action="save-all"]')
  resultsFile=null
  controls.forEach(b=>b.disabled=true)
  try{
    const file=await createStory(model)
    if(!status.isConnected)return
    resultsFile=file
    controls.forEach(b=>b.disabled=false)
    status.textContent='Choose Instagram Stories in your share menu if available, or upload the saved PNG yourself.'
  }catch{status.textContent='Could not create the results image. Individual cards are still available.'}
}
async function shareResults(native){
  if(!resultsFile)return
  const payload={files:[resultsFile]}
  if(native&&navigator.share&&navigator.canShare?.(payload)){
    try{await navigator.share(payload);return}
    catch(err){if(err.name==='AbortError')return}
  }
  const link=document.createElement('a')
  const url=URL.createObjectURL(resultsFile)
  link.href=url;link.download=resultsFile.name;link.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
  document.querySelector('#story-status').textContent='Download requested. Choose the saved PNG in Instagram Stories to publish it.'
}
