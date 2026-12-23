// Isolate review from the active draft. Store only explicitly approved profiles.
async function localLibrary(mode,people,oldId){
  const owner=draft.host.handle
  const db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('finstawards-library',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('profiles')
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>resolve(req.result)
  })
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('profiles',mode==='load'?'readonly':'readwrite')
      const store=tx.objectStore('profiles')
      const req=store.get(owner)
      req.onsuccess=()=>{
        if(mode==='save')store.put({...req.result,...people},owner)
        if(mode==='edit'&&Object.hasOwn(req.result||{},oldId)){
          const entries={...req.result}
          delete entries[oldId]
          store.put({...entries,...people},owner)
        }
        if(mode==='clear')store.delete(owner)
      }
      tx.oncomplete=()=>resolve(req.result||{})
      tx.onabort=()=>reject(tx.error)
    })
  }finally{db.close()}
}
function mergeProfiles(people){
  for(const [id,p] of Object.entries(people)){
    if(!valid(id)||id===draft.host.handle)continue
    const prior=Object.hasOwn(draft.people,id)?draft.people[id]:null
    Object.defineProperty(draft.people,id,{enumerable:true,configurable:true,writable:true,
      value:{...p,handle:id,name:prior?.name||p.name,photo:prior?.photo||p.photo}})
  }
  query='';page=0;editing=null
  render(false);persist()
}
document.addEventListener('click',e=>{
  if(e.target.id==='scan-open')openScan()
})
function openScan(){
  const dialog=document.createElement('dialog')
  dialog.id='scan';dialog.setAttribute('aria-labelledby','scan-title')
  dialog.innerHTML=`<div class="row"><div class="kicker">Private import · On this device</div>
    <button type="button" id="close-scan" aria-label="Close import">×</button></div>
    <h3 id="scan-title">Read your follower list</h3>
    <p>Choose desktop or mobile screenshots, or a slow recording of your list. Pause briefly after each scroll. English text works best.</p>
    <label class="field">Screenshots or recording<input type="file" id="captures" multiple accept="image/png,image/jpeg,image/webp,video/mp4,video/webm,video/quicktime"></label>
    <div class="row"><button id="read" class="primary" disabled>Read profiles</button><button id="stop" hidden>Cancel</button></div>
    <progress hidden max="1" value="0"></progress><p id="scan-status" role="status">Loading local reader…</p>
    <input hidden type="search" id="review-find" aria-label="Search captured profiles" placeholder="Search username or display name">
    <div id="review-rows"></div>
    <div id="approve" hidden>
      <label><input type="checkbox" id="remember" checked> Save approved profiles on this device for @${safe(draft.host.handle)}</label>
      <p>Anyone using this browser can reopen saved profiles by entering this handle. Clear them separately below.</p>
      <button class="primary" id="confirm-rows">Add checked profiles</button>
    </div>
    <details><summary>On-device library</summary><p>Only profiles you choose to save are kept here. Approved profiles include the source filename and OCR confidence. Screenshots and recordings stay out of the library.</p>
    <div class="row"><button id="restore">Load saved profiles</button><button id="forget">Clear saved profiles</button></div></details>`
  document.body.append(dialog);dialog.showModal()
  const get=s=>dialog.querySelector(s)
  const label=get('#scan-status'),meter=get('progress'),files=get('#captures'),read=get('#read')
  let controller,rows=[],current=0,ready=false,urls=[]
  const clear=()=>{
    urls.forEach(url=>URL.revokeObjectURL(url));urls=[]
    get('#review-rows').replaceChildren()
  }
  const link=blob=>{const url=URL.createObjectURL(blob);urls.push(url);return url}
  function dispose(){controller?.abort();clear();dialog.remove()}
  dialog.onclose=dispose
  get('#close-scan').onclick=()=>dialog.close()
  get('#stop').onclick=()=>controller?.abort()
  const busy=value=>{
    files.disabled=value;read.disabled=value||!ready||!files.files.length
    meter.hidden=get('#stop').hidden=!value
    get('#restore').disabled=get('#forget').disabled=value
  }
  files.onchange=()=>busy(false)
  prepareReader().then(()=>{
    ready=true;busy(false);label.textContent='Ready offline. Files are processed here and never uploaded.'
  }).catch(()=>{label.textContent='Local reader unavailable. Reopen this panel with the local server running.'})
  const find=get('#review-find')
  find.oninput=()=>{current=0;review()}
  function review(){
    clear()
    const target=get('#review-rows')
    const term=handle(find.value)
    const visible=rows.filter(p=>p.handle.includes(term)||p.name.toLowerCase().includes(term))
    const begin=current*12
    if(!visible.length){target.textContent='No matching profiles.';return}
    target.innerHTML='<div class="kicker">Review your profiles</div><p>Uncheck unwanted accounts. Compare flagged names with the original text, especially symbols. Search filters the view only.</p>'+
      visible.slice(begin,begin+12).map((p,i)=>`<div class="candidate" data-index="${p.index}">
      <input type="checkbox" aria-label="Include row ${begin+i+1}" ${p.include?'checked':''}>
      <img class="avatar" alt="Cropped profile" src="${link(p.photo)}">
      <div><img class="sample" alt="Original text crop" src="${link(p.sample)}">
      <small>${p.review?'Review · ':''}${Math.round(p.confidence)}% OCR confidence</small>
      <small class="source">${safe(p.sources.map(s=>s.file+(s.time==null?'':' @ '+s.time.toFixed(1)+'s')).join(' · '))}</small>
      <input aria-label="Username" maxlength="30" placeholder="username" value="${safe(p.handle)}" autocapitalize="none" spellcheck="false">
      <input aria-label="Display name" maxlength="65" placeholder="Display name" value="${safe(p.name)}"></div></div>`).join('')+
      '<div class="row"><button id="prior" '+(!current?'disabled':'')+'>Previous</button> '+(begin+1)+'–'+Math.min(rows.length,begin+12)+' / '+visible.length+' <button id="more" '+(begin+12>=visible.length?'disabled':'')+'>Next</button></div>'
    for(const item of target.querySelectorAll('.candidate')){
      const p=rows[item.dataset.index], [on,id,name]=item.querySelectorAll('input')
      item.oninput=()=>{p.include=on.checked;p.handle=handle(id.value);p.name=name.value.trim()}
    }
    for(const [id,step] of [['#prior',-1],['#more',1]])get(id).onclick=()=>{
      current+=step;review();target.scrollIntoView()
    }
  }
  read.onclick=async()=>{
    clear();rows=[];current=0;find.value='';find.hidden=true;get('#approve').hidden=true
    controller=new AbortController()
    busy(true);meter.value=0;label.textContent='Starting on-device OCR…'
    try{
      const result=await extractLists(Array.from(files.files),controller,(progress,s,count)=>{
        meter.value=progress;label.textContent=Math.round(progress*100)+'% · '+s.frames+' samples · '+s.ocr+' OCR reads · '+count+' candidates'
      })
      const s=result.stats
      rows=result.profiles.map((p,index)=>({...p,index}))
      label.textContent=[
        s.decoded+' images decoded',s.frames+' samples',s.potential+' potential rows',
        s.recognized+' unique usernames',s.photos+' pictures extracted',s.duplicates+' duplicates removed',
        s.review+' to review',s.ocr+' OCR reads',s.reused+' repeat rows skipped',s.seconds.toFixed(1)+'s'
      ].join(' · ')
      if(!rows.length)label.textContent+=s.decoded||s.frames?' — No matching avatar and text pairs. Check that the list is visible and try another capture.':' — No media could be decoded.'
      if(s.failed.length)label.textContent+=' — '+s.failed.join(' · ')
      if(rows.length){find.hidden=false;review();get('#approve').hidden=false}
    }catch(e){label.textContent=e.name==='AbortError'?'Canceled. Nothing added.':e.message||'Could not read the capture.'}
    finally{controller=null;busy(false)}
  }
  const confirmRows=get('#confirm-rows')
  confirmRows.onclick=async()=>{
    const selected=Object.create(null)
    for(const [i,p] of rows.entries()){
      if(!p.include)continue
      if(!valid(p.handle)||p.handle===draft.host.handle||Object.hasOwn(selected,p.handle)){
        find.value='';current=Math.floor(i/12);review()
        label.textContent='Check row '+(i+1)+'. Use a unique, valid username other than your own.'
        label.scrollIntoView();return
      }
      selected[p.handle]={handle:p.handle,name:p.name,photo:p.photo,confidence:p.confidence,sources:p.sources,saved:get('#remember').checked}
    }
    if(!Object.keys(selected).length){label.textContent='Check at least one profile first.';label.scrollIntoView();return}
    confirmRows.disabled=true;read.disabled=true
    try{
      for(const p of Object.values(selected)){
        if(!dialog.open)return
        p.photo=await new Promise((resolve,reject)=>{
          const reader=new FileReader()
          reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(p.photo)
        })
      }
      if(!dialog.open)return
      if(get('#remember').checked)await localLibrary('save',selected)
      if(dialog.open){dialog.close();mergeProfiles(selected);notify(Object.keys(selected).length+' profiles reviewed. Choose your nominees below.')}
    }catch{label.textContent='Could not save. Uncheck device storage and try again.';label.scrollIntoView()}
    finally{confirmRows.disabled=false;busy(false)}
  }
  get('#restore').onclick=async()=>{
    try{
      const data=await localLibrary('load')
      if(!Object.keys(data).length){label.textContent='No saved profiles for this host.';return}
      if(dialog.open){dialog.close();mergeProfiles(data)}
    }catch{label.textContent='Device storage is unavailable.'}
  }
  get('#forget').onclick=async()=>{
    if(!confirm('Clear saved profiles for this host on this device? This will not change your current draft.'))return
    try{await localLibrary('clear');label.textContent='Saved library cleared.'}
    catch{label.textContent='Device storage is unavailable.'}
  }
}
async function changeCapture(form,oldId,replacement){
  const old=draft.people[oldId]
  if(old.saved)await localLibrary('edit',replacement?{[replacement.handle]:replacement}:{},oldId)
  if(!form.isConnected)return
  delete draft.people[oldId]
  for(const a of draft.awards){
    a.nominees=a.nominees.flatMap(id=>id!==oldId?[id]:replacement?[replacement.handle]:[])
    if(a.winner===oldId){
      a.winner=replacement?.handle||''
      if(!replacement)a.stat=''
    }
  }
}
async function removeCapture(form){
  const id=editing
  if(!confirm('Remove @'+id+' from the library and all nominations?'))return
  try{
    await changeCapture(form,id,null)
    if(form.isConnected){editing=null;query='';page=0;render(false);persist()}
  }catch{notify('Unable to remove this saved profile. Try again.')}
}
