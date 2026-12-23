// Lazy local bundle. No requests are made once these four static files load.
let assets
async function prepareReader(){
  if(!assets){
    assets=Promise.all(['rows.js','ocr/lstm.wasm.js','ocr/worker.min.js','ocr/eng.traineddata.gz'].map(async path=>{
      const response=await fetch('./'+path,{mode:'same-origin',redirect:'error'})
      if(!response.ok)throw Error('Local OCR asset unavailable')
      return response.blob()
    })).catch(e=>{assets=null;throw e})
  }
  return assets
}
function waitFor(target,event,signal,work){
  signal.throwIfAborted()
  return new Promise((resolve,reject)=>{
    const finish=error=>{
      clearTimeout(timer)
      signal.removeEventListener('abort',abort)
      target.removeEventListener('error',fail)
      target.removeEventListener(event,done)
      if(error)reject(error)
      else resolve()
    }
    const done=()=>finish(),abort=()=>finish(signal.reason)
    const fail=()=>finish(Error('Video unavailable. Try a browser-compatible MP4 or WebM, or use screenshots.'))
    const timer=setTimeout(fail,18000)
    signal.addEventListener('abort',abort)
    target.addEventListener(event,done)
    target.addEventListener('error',fail)
    try{work()}catch(e){finish(e)}
  })
}
// At most one pending job per worker. Stop closes both workers, including mid-OCR.
function localWorker(parts,signal){
  // Emscripten decodes its embedded WASM through a data URL. Reject all network URLs.
  const guard="const decode=self.fetch.bind(self);self.importScripts=()=>{throw Error('Offline worker')};self.fetch=url=>url.startsWith('data:application/octet-stream;base64,')?decode(url):Promise.reject(Error('Offline worker'));\n"
  const url=URL.createObjectURL(new Blob([guard,...parts],{type:'text/javascript'}))
  let worker
  try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
  signal.addEventListener('abort',()=>worker.terminate(),{once:true})
  return (packet,transfer=[])=>{
    signal.throwIfAborted()
    return new Promise((resolve,reject)=>{
      const finish=(e,data)=>{
        clearTimeout(timer);signal.removeEventListener('abort',abort)
        worker.onmessage=worker.onerror=null
        if(e)reject(e)
        else resolve(data)
      }
      const abort=()=>finish(signal.reason)
      const fail=()=>finish(Error('Local recognition failed. Try a smaller, sharper capture.'))
      const timer=setTimeout(fail,30000)
      signal.addEventListener('abort',abort)
      worker.onerror=fail
      worker.onmessage=({data})=>{
        if(data.status==='progress')return
        if(data.status==='reject'||data.error)return fail()
        finish(null,data.status==='resolve'?data.data:data)
      }
      worker.postMessage(packet,transfer)
    })
  }
}
async function extractLists(files,controller,report){
  const {signal}=controller
  const start=performance.now(),stats={decoded:0,potential:0,photos:0,recognized:0,review:0,failed:[],frames:0,unchanged:0,reused:0,blurred:0,ocr:0,duplicates:0,unreadable:0}
  const profiles=new Map(),registered=new Map()
  let filename=''
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})
  try{
    const [vision,core,engine,language]=await prepareReader()
    signal.throwIfAborted()
    const inspect=localWorker([vision],signal)
    const run=localWorker([core,'\n;\n',engine],signal)
    // Pinned Tesseract.js 6 worker protocol accepts language bytes separately
    // from the init language. Never permit automatic core or language downloads.
    const call=(action,payload,transfer)=>run({action,payload,jobId:action,workerId:'local'},transfer)
    await call('load',{options:{lstmOnly:true,corePath:'local.js'}})
    const data=new Uint8Array(await language.arrayBuffer())
    await call('loadLanguage',{langs:[{code:'eng',data}],options:{cacheMethod:'none',gzip:true,lstmOnly:true}},[data.buffer])
    await call('initialize',{langs:'eng',oem:1,config:{}})
    async function scan(source,width,height,still,progress){
      signal.throwIfAborted()
      const scale=Math.min(1,(still?2160:1080)/width,(still?3600:2400)/height)
      const w=Math.round(width*scale),h=Math.round(height*scale)
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      ctx.drawImage(source,0,0,w,h)
      const image=ctx.getImageData(0,0,w,h)
      stats.frames++
      const result=await inspect({image,still},[image.data.buffer])
      if(result.unchanged)stats.unchanged++
      stats.reused+=result.reused||0
      stats.blurred+=result.blurred||0
      stats.potential+=result.visible||0
      function reference(box){
        const [x,y,d]=box
        return {file:filename,time:still?null:source.currentTime,
          rect:[(x-d/2)*width/w,(y-d/2)*height/h,d*width/w,d*height/h]}
      }
      for(const repeat of result.overlap||[]){
        const p=profiles.get(registered.get(repeat.id))
        if(p){p.sources.push(reference(repeat.box));stats.duplicates++}
      }
      const accepted=[]
      for(const row of result.rows){
        stats.photos++
        if(scale<1&&still){
          const dest=document.createElement('canvas')
          dest.width=dest.height=Math.min(240,Math.round(row.box[2]/scale))
          dest.getContext('2d').drawImage(source,...reference(row.box).rect,0,0,dest.width,dest.height)
          row.photo=await new Promise(resolve=>dest.toBlob(resolve,'image/jpeg',.92))
        }
        const image=new Uint8Array(await row.sample.arrayBuffer())
        stats.ocr++
        const {text,confidence}=await call('recognize',{image,options:{tessedit_pageseg_mode:row.lines===1?'7':'6',user_defined_dpi:'300'},output:{text:true}},[image.buffer])
        const [raw,...rest]=text.trim().split(/\n+/)
        const base=handle(raw).replace(/\s/g,'')
        const [v,n]=await inspect({check:row.id,value:base,name:rest.join(' ')})
        const id=v.value
        const reliable=valid(id)&&(v.verified||confidence>=75&&!/\s/.test(raw.trim()))
        const name=row.lines>1?n.value.trim().slice(0,65):''
        const key=valid(id)?id:'#'+row.id
        if(!valid(id))stats.unreadable++
        const old=profiles.get(key)
        const sources=old?.sources||[]
        if(still||!sources.length)sources.push(reference(row.box))
        if(old)stats.duplicates++
        if(!old||confidence>old.confidence||confidence===old.confidence&&row.quality>old.quality){
          profiles.set(key,{handle:id.slice(0,30),name,confidence,quality:row.quality,sources,
            photo:row.photo,sample:row.preview,include:!!reliable,
            review:!reliable||row.lines>1&&(!name||(!n.verified&&row.box[2]<70))})
        }
        if(valid(id)&&(confidence>=45||v.verified)){accepted.push(row.id);registered.set(row.id,id)}
        report(progress,stats,profiles.size)
      }
      if(accepted.length)await inspect({accepted})
      report(progress,stats,profiles.size)
      return result
    }
    for(const [index,file] of files.entries()){
      signal.throwIfAborted()
      filename=file.name
      try{
        const video=file.type.startsWith('video/')||/\.(mp4|mov|webm|m4v)$/i.test(file.name)
        if(!video){
          if(!/^image\/(png|jpeg|webp)$/.test(file.type))throw Error('Use PNG, JPEG or WebP screenshots, MP4 or WebM recordings.')
          const bitmap=await createImageBitmap(file).catch(()=>{throw Error('Could not decode this image. Try a PNG screenshot.')})
          stats.decoded++
          try{await scan(bitmap,bitmap.width,bitmap.height,true,index/files.length)}finally{bitmap.close()}
        }else{
          const player=document.createElement('video'),url=URL.createObjectURL(file)
          player.muted=true;player.playsInline=true;player.preload='auto'
          try{
            await waitFor(player,'loadeddata',signal,()=>{player.src=url})
            // MediaRecorder WebM files may omit duration until the final cluster is sought.
            if(player.duration===Infinity){
              await waitFor(player,'seeked',signal,()=>{player.currentTime=1e7})
              await waitFor(player,'seeked',signal,()=>{player.currentTime=0})
            }
            if(!Number.isFinite(player.duration)||player.duration<=0)throw Error('This recording has no seekable duration. Export it as MP4.')
            const end=Math.max(0,player.duration-.045)
            let t=0,step=.32
            for(;;){
              if(t)await waitFor(player,'seeked',signal,()=>{player.currentTime=t})
              const r=await scan(player,player.videoWidth,player.videoHeight,false,(index+t/player.duration)/files.length)
              if(t>=end)break
              // Slow down on blur, big shifts or complete loss of overlap.
              step=r.unchanged?Math.min(.65,step*1.28):
                r.blurred||r.shift>.34||(!r.reused&&t>0)?Math.max(.14,step*.65):Math.min(.45,step*1.12)
              t=Math.min(end,t+step)
            }
          }finally{player.removeAttribute('src');player.load();URL.revokeObjectURL(url)}
        }
      }catch(e){
        if(signal.aborted)throw e
        stats.failed.push(file.name+' — '+(e.message||'Unable to read file'))
      }
      report((index+1)/files.length,stats,profiles.size)
    }
    stats.recognized=profiles.size-stats.unreadable
    stats.review=[...profiles.values()].filter(p=>p.review).length
    return {profiles:[...profiles.values()],stats:{...stats,seconds:(performance.now()-start)/1000}}
  }finally{
    controller.abort()
    canvas.width=canvas.height=1
  }
}
