const steps=[['host','Host'],['categories','Awards'],['people','Nominees'],['winners','Winners'],['review','Review']]
// The atlas cells are independent of editable titles and rundown positions.
const awardLibrary=[
  ['photo','Best Photo Dump'],['comedy','Funniest Mutual'],
  ['support','Best Supporting Mutual'],['flame','Biggest Crashout'],
  ['story','Most Iconic Story'],['viral','Most Likely to Go Viral'],
  ['dress','Best Dressed'],['shock','Most Unhinged Comments'],
  ['devil','Biggest Instigator'],['detective','Most Mysterious Mutual'],
  ['mic','Main Character Energy'],['popcorn','Top Lurker'],
  ['dm','Best DM Responder'],['reels','Reel Sender of the Year'],
  ['first','First on the Scene'],['return','Comeback of the Year'],['mvp','Finsta MVP']
].map(([id,label],cell)=>({id,label,cell}))
const categoryKey=s=>s.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase()
function identifyAward(a){
  const key=categoryKey(a.label)
  a.artId=key?(awardLibrary.find(item=>categoryKey(item.label)===key)?.id||'custom'):''
}
function awardArt(id){
  const preset=awardLibrary.find(item=>item.id===id)
  if(preset)return '<span aria-hidden="true" class="line-art" style="--cell:'+preset.cell+'"></span>'
  return '<span aria-hidden="true" class="line-art '+(id?'line-custom':'line-empty')+'"></span>'
}
function updateOptions(){
  const used=new Set(draft.awards.map(a=>a.artId))
  for(const option of document.querySelectorAll('.line-options button')){
    const selected=used.has(option.dataset.preset)
    option.disabled=selected
    option.querySelector('small').hidden=!selected
  }
}
function lineSlot(a,i){
  if(a.artId==null)identifyAward(a)
  return `<article class="line-slot" data-slot="${i}">
    <i class="corners" aria-hidden="true"></i><i class="corners bottom" aria-hidden="true"></i>
    <label for="award-${i}">0${i+1}</label>${awardArt(a.artId)}
    <input id="award-${i}" data-label="${i}" maxlength="75" placeholder="Award title" aria-label="Award ${i+1}" value="${safe(a.label)}">
    <span class="line-grip" draggable="true" title="Drag to reorder" aria-hidden="true"></span>
    <div class="line-tools">
    ${['up','down'].map((d,j)=>`<button data-action="${d}:${i}" aria-label="Move award ${i+1} ${d}" ${i===(j?5:0)?'disabled':''}>${j?'↓':'↑'}</button>`).join('')}
    <button data-action="clearaward:${i}" aria-label="Remove award ${i+1}" ${a.label?'':'hidden'}>Remove</button>
    </div></article>`
}
function suggestion(item,i){
  return `<button data-action="suggest:${i}" data-preset="${item.id}">${awardArt(item.id)}<span>${item.label}<small hidden>In lineup</small></span></button>`
}
function categoryView(){
  return setup('The program',laurel()+'Set the lineup'+laurel(),'Pick six suggestions or write your own awards. Drag or use the arrows to reorder.',
    `<div class="line-body"><section class="rundown">
      <h3>Show rundown (6 slots)</h3><div class="line-grid">${draft.awards.map(lineSlot).join('')}</div>
    </section>
    <section class="line-options fa-panel"><h3>Suggested categories (click to add)</h3>
      <div class="line-chips">${awardLibrary.slice(0,10).map(suggestion).join('')}</div>
      <details><summary>7 more categories</summary>
      <div class="line-chips">${awardLibrary.slice(10).map((item,i)=>suggestion(item,i+10)).join('')}</div></details>
    </section></div>
    <div class="line-nav"><button class="fa-back" data-action="host">← &nbsp; Back</button>
    <button class="primary fa-next" data-action="choose">Select nominees &nbsp;→</button></div>`)
}
function refreshLineup(){
  const grid=document.querySelector('.line-grid')
  grid.innerHTML=draft.awards.map(lineSlot).join('')
  updateOptions();notify('');persist()
}
function moveAward(from,to){
  if(![from,to].every(n=>Number.isInteger(n)&&n>=0&&n<6)||from===to)return
  draft.awards.splice(to,0,draft.awards.splice(from,1)[0])
  refreshLineup()
  document.querySelector('#award-'+to).focus({preventScroll:true})
}
let dragSlot=null
document.addEventListener('dragstart',e=>{
  if(!e.target.matches('.line-grip'))return
  const slot=e.target.closest('.line-slot')
  dragSlot=Number(slot.dataset.slot)
  e.dataTransfer.effectAllowed='move'
  e.dataTransfer.setData('text/plain','Award '+(dragSlot+1))
  e.dataTransfer.setDragImage(slot,slot.offsetWidth-20,18)
})
function clearDrag(){
  document.querySelector('.line-slot.over')?.classList.remove('over')
  dragSlot=null
}
document.addEventListener('dragover',e=>{
  if(dragSlot===null)return
  const slot=e.target.closest('.line-slot')
  document.querySelector('.line-slot.over')?.classList.remove('over')
  if(slot){e.preventDefault();slot.classList.add('over')}
})
document.addEventListener('dragend',clearDrag)
document.addEventListener('drop',e=>{
  if(dragSlot===null)return
  e.preventDefault()
  const slot=e.target.closest('.line-slot')
  if(slot)moveAward(dragSlot,Number(slot.dataset.slot))
  clearDrag()
})
function categoryError(){
  const keys=draft.awards.map(a=>categoryKey(a.label))
  if(keys.length!==6||keys.some(k=>!k))return 'Name all six awards to continue.'
  if(new Set(keys).size!==6)return 'Give each award a different name.'
  return ''
}
function navigation(back,next,label){
  return '<div class="row navrow">'+button(back,'← Back')+button(next,label+' &nbsp;→',true)+'</div>'
}
function wizardClick(action,id,target){
  if(action==='categories'){go('categories')}
  else if(action==='up'||action==='down'){
    const i=Number(id),j=i+(action==='up'?-1:1)
    moveAward(i,j)
  }else if(action==='clearaward'){
    const award=draft.awards[id]
    if(award.nominees.length&&!confirm('Remove this award and its nominations?'))return true
    Object.assign(award,{label:'',artId:'',nominees:[],winner:'',stat:''})
    refreshLineup()
    document.querySelector('#award-'+id).focus()
  }else if(action==='suggest'){
    const field=draft.awards.find(a=>!a.label.trim())
    const item=awardLibrary[id]
    if(!field)notify('Clear an award title first to make room.')
    else if(draft.awards.some(a=>a.artId===item.id))notify('That award is already on the program.')
    else{field.label=item.label;field.artId=item.id;refreshLineup()}
  }else if(action==='choose'){
    if(categoryError())notify(categoryError())
    else{draft.awards.forEach(a=>a.label=a.label.trim());persist();go('people')}
  }else if(action==='winner'){
    const [i,h]=id.split('/')
    const a=draft.awards[i]
    if(a.nominees.includes(h)){
      a.winner=h
      for(const b of target.parentElement.children)b.setAttribute('aria-pressed',String(b===target))
      notify('');persist()
    }
  }else if(action==='review'||action==='winners'){
    const issue=invalidSetup(action==='review')
    if(issue)notify(issue)
    else go(action)
  }else if(directoryClick(action,id,target))return true
  else return false
  return true
}
document.addEventListener('input',e=>{
  const i=e.target.dataset.label
  if(i===undefined)return
  const a=draft.awards[i],prev=a.artId,slot=e.target.closest('.line-slot')
  a.label=e.target.value
  identifyAward(a)
  if(prev!==a.artId){
    slot.querySelector('.line-art').outerHTML=awardArt(a.artId)
    updateOptions()
  }
  slot.querySelector('[data-action^="clearaward"]').hidden=!a.label
  notify('');persist()
})
window.addEventListener('beforeunload',e=>{
  if(steps.some(([id])=>id===view)){e.preventDefault();e.returnValue=true}
})

let currentAward=0,query='',page=0
const perPage=30
function resetDirectory(){editing=null;currentAward=0;page=0;query=''}
// The visual positions are local to an award. Keep the ceremony nominee array dense.
const seatMaps=new WeakMap()
const requestedSeats=new WeakMap()
function seatOrder(a){
  const seats=(seatMaps.get(a)||Array(4).fill(null)).map(id=>a.nominees.includes(id)?id:null)
  for(const id of a.nominees)if(!seats.includes(id)){
    const requested=requestedSeats.get(a)
    seats[seats[requested]===null?requested:seats.indexOf(null)]=id
    requestedSeats.delete(a)
  }
  seatMaps.set(a,seats)
  return seats
}
function nominationTabs(){
  return draft.awards.map((award,i)=>{
    if(award.artId==null)identifyAward(award)
    const active=i===currentAward,done=award.nominees.length>0
    return `<button data-action="tab:${i}" title="${safe(award.label)}" aria-label="Award ${i+1}, ${safe(award.label)}, ${award.nominees.length} selected" aria-pressed="${active}" class="${done?'filled':''}">
      <b>0${i+1}</b>${awardArt(award.artId)}<span>${safe(award.label)}</span>${active?'<small>✦ Active</small>':done?'<em>✓</em>':''}
    </button>`
  }).join('')
}
function peopleView(){
  const a=draft.awards[currentAward],p=editing?draft.people[editing]:null
  const next=draft.awards[currentAward+1]
  const forms=directoryForms(p)
  return setup('','Choose your nominees','Select up to 4 people for each award. Current category: <strong>'+safe(a.label)+'</strong>',
    `<div class="casting">
      <div class="category-tabs" role="group" aria-label="Choose award">${nominationTabs()}</div>
      <div class="directory">
        <div class="bill-line"><h3 class="bill"><span>Category 0${currentAward+1}: ${safe(a.label)}</span>${awardArt(a.artId)}</h3></div>
        <div id="chosen">${chosen()}</div>
        <div class="library-bar">
          <input id="search" aria-label="Search followers" type="search" value="${safe(query)}" placeholder="Search username or display name">
          <button type="button" id="scan-open" title="Import screenshots or screen recordings">Screenshots &amp; video</button>
          ${forms}
        </div>
        <div id="directory">${directoryList()}</div>
      </div>
    </div>
    <div class="casting-nav"><button class="fa-back" data-action="${currentAward?'tab:'+(currentAward-1):'categories'}">← Back</button>
    <button class="primary fa-next" data-action="continue-list"><span>${next?'Next award: '+safe(next.label):'Choose winners'}</span> →</button></div>`)
}
function directoryForms(p){
  return '<details><summary>Import list</summary><form id="import-form"><p>In Instagram’s Accounts Center, export followers for all time. Unzip the archive and select all followers files together. JSON, HTML and plain text stay in this page. Import again after reloading for unselected followers.</p>'+
    '<div class="field"><label for="followers">Followers files</label><input id="followers" type="file" accept=".json,.html,.txt" multiple required></div>'+
    '<div class="field"><label for="following">Optional · add Following files to import only mutuals</label><input id="following" type="file" accept=".json,.html,.txt" multiple></div><button class="primary">Import list</button></form></details>'+
    '<details class="manual" '+(editing?'open':'')+'><summary>'+(editing?'Edit @'+safe(editing):'＋ Add manually')+'</summary><form id="people-form">'+
    (editing?profile(p):'')+(!editing||p.sources?handleField('Instagram username','person-handle',editing||''):'')+field('Display name','person-name',p?.name,'maxlength="65" placeholder="Optional"')+photoInput('person-photo')+
    '<div class="row"><button class="primary">'+(editing?'Save profile':'Add profile')+'</button>'+(p?.sources?button('remove-capture','Remove profile'):button('enrich','Check Instagram'))+(editing?button('cancel-person','Cancel'):'')+'</div><small class="status">Check Instagram looks up this username only, where supported.</small></form></details>'
}
function chosen(added){
  const a=draft.awards[currentAward]
  const slots=seatOrder(a).map((id,i)=>{
    const label='Nominee '+(i+1)
    if(!id)return `<div class="seat"><span class="seat-number">${label} (empty)</span>
      <button class="vacant" data-action="find-person:${i}" aria-label="Add nominee ${i+1}"><b>+</b>Add nominee<small>Empty seat</small></button></div>`
    return `<div class="seat reserved${id===added?' arriving':''}">
      <span class="seat-number">${label}</span>
      <span class="vip-photo">${avatar(draft.people[id])}</span>
      <strong class="${id.length>18?'long extra-long':id.length>13?'long':''}" title="@${safe(id)}">${safe(id)}</strong>
      <span class="plaque">★ Nominated</span>
      <button class="portrait-link" data-action="portrait:${safe(id)}" aria-label="Ceremony portrait for @${safe(id)}">${portraitFor(draft,id)?'✓ ':''}Ceremony portrait</button>
      <button class="unseat" data-action="pick:${safe(id)}" aria-label="Remove @${safe(id)}">×</button>
    </div>`
  })
  return '<p aria-live="polite">Nominee seats ('+a.nominees.length+' / 4 selected)</p><div class="seating">'+slots.join('')+'</div>'
}
function positionAwardTabs(){
  const tabs=document.querySelector('.casting .category-tabs')
  if(!tabs)return
  const current=tabs.querySelector('[aria-pressed=true]')
  tabs.scrollLeft+=current.getBoundingClientRect().left-tabs.getBoundingClientRect().left+(current.offsetWidth-tabs.clientWidth)/2
}
function directoryList(){
  const search=handle(query)
  const list=Object.values(draft.people).filter(p=>p.handle.includes(search)||(p.name||'').toLowerCase().includes(search))
  const selected=draft.awards[currentAward].nominees
  if(!list.length)return '<p class="empty">'+(query?'No matches. Try another name.':'Import followers or add your first nominee above.')+'</p>'
  page=Math.min(page,Math.ceil(list.length/perPage)-1)
  return '<div class="followers">'+list.slice(page*perPage,(page+1)*perPage).map(p=>{
    const on=selected.includes(p.handle)
    return '<div class="follower"><button data-action="edit-person:'+p.handle+'" aria-label="Edit @'+p.handle+'"><span class="vip-photo">'+avatar(p)+'</span><span><strong>'+safe(p.handle)+'</strong><small>'+safe(p.name||'Edit profile')+'</small></span></button>'+
    '<button class="primary" data-action="pick:'+p.handle+'" aria-label="'+(on?'Selected, remove @':'Nominate @')+''+p.handle+'" aria-pressed="'+on+'" '+(!on&&selected.length>=4?'disabled':'')+'>'+(on?'Selected':'Nominate')+'</button></div>'
  }).join('')+'</div><div class="row pager">'+(page?button('page:-1','← Previous'):'')+'<small>'+(page*perPage+1)+'–'+Math.min(list.length,(page+1)*perPage)+' of '+list.length+'</small>'+((page+1)*perPage<list.length?button('page:1','More →'):'')+'</div>'
}
function refreshList(keep=false,added){
  const scroll=keep?app.querySelector('.followers')?.scrollTop:0
  if(keep){
    app.querySelector('#chosen').innerHTML=chosen(added)
    app.querySelector('.category-tabs').innerHTML=nominationTabs()
    positionAwardTabs()
  }
  app.querySelector('#directory').innerHTML=directoryList()
  if(scroll)app.querySelector('.followers').scrollTop=scroll
}
function selectAward(i){
  currentAward=i;editing=null;page=0;query='';go('people')
}
function directoryClick(action,id,target){
  if(action==='portrait')editPortrait(id)
  else if(action==='find-person'){
    requestedSeats.set(draft.awards[currentAward],Number(id))
    const search=app.querySelector('#search')
    search.focus()
    search.scrollIntoView({block:'center'})
  }else if(action==='pick'){
    const a=draft.awards[currentAward]
    if(a.nominees.includes(id)){
      a.nominees=a.nominees.filter(n=>n!==id)
      if(a.winner===id){a.winner='';a.stat=''}
    }else if(a.nominees.length<4)a.nominees.push(id)
    const fromSeat=target.classList.contains('unseat')
    refreshList(true,id);notify('');persist()
    const replacement=fromSeat?app.querySelector('.vacant'):Array.from(app.querySelectorAll('.follower [data-action]')).find(b=>b.dataset.action===target.dataset.action)
    replacement?.focus({preventScroll:true})
  }else if(action==='page'){page+=Number(id);refreshList()}
  else if(action==='edit-person'||action==='cancel-person'){
    editing=id||null;render(false)
    app.querySelector(editing?'#people-form':'.manual summary').scrollIntoView({block:'nearest'})
  }else if(action==='remove-capture'){
    const key=editing,model=draft
    removeCapture(target.form).then(()=>{
      if(!Object.hasOwn(model.people,key)&&portraitFor(model,key)){
        deletePortrait(model.portraits[key]);delete model.portraits[key]
      }
    })
  }
  else if(action==='enrich')enrich(target)
  else if(action==='tab'||action==='people')selectAward(Number(id??currentAward))
  else if(action==='continue-list'){
    if(!draft.awards[currentAward].nominees.length)notify('Select at least one nominee.')
    else if(currentAward<5)selectAward(currentAward+1)
    else{
      const missing=draft.awards.findIndex(a=>!a.nominees.length)
      if(missing>=0){selectAward(missing);notify('This award still needs nominees.')}
      else go('winners')
    }
  }else return false
  return true
}
document.addEventListener('input',e=>{
  if(e.target.id==='search'){query=e.target.value;page=0;refreshList()}
})
async function enrich(target){
  const form=target.form
  const id=editing||handle(form.querySelector('#person-handle').value)
  if(!valid(id))return notify('Enter a valid username first.')
  target.disabled=true;notify('Checking @'+id+'…')
  const result=await lookupProfile(id)
  target.disabled=false
  if(!form.isConnected||id!==(editing||handle(form.querySelector('#person-handle').value)))return
  if(!result.profile)return notify(result.text.replace('Confirm your username manually.','Enter this profile manually.'))
  form.querySelector('#person-name').value ||= result.profile.name
  form.checkedProfile=result.profile
  let preview=form.querySelector('.profile')
  if(!preview){preview=document.createElement('div');form.prepend(preview)}
  preview.outerHTML=profile(result.profile)
  notify('Check this profile and save to use it.')
}
async function updateDirectory(form,value,file){
  let message=''
  if(form.id==='people-form'){
    const prior=editing&&draft.people[editing]
    const id=prior?.sources?handle(value('person-handle')):editing||handle(value('person-handle'))
    if(!valid(id)||id===draft.host.handle)throw Error('Enter another person’s Instagram username.')
    if(id!==editing&&Object.hasOwn(draft.people,id))throw Error('Already on your list. Tap their name to edit.')
    const photo=await resizePhoto(file('person-photo'),form.checkedProfile?.handle===id&&form.checkedProfile.photo||prior?.photo)
    if(!form.isConnected)return
    const entry={...prior,handle:id,name:value('person-name'),photo}
    if(prior?.sources)await changeCapture(form,editing,entry)
    if(!form.isConnected)return
    if(prior&&editing!==id&&portraitFor(draft,editing)){
      Object.defineProperty(draft.portraits,id,{value:draft.portraits[editing],enumerable:true,writable:true,configurable:true})
      delete draft.portraits[editing]
    }
    Object.defineProperty(draft.people,id,{value:entry,enumerable:true,writable:true,configurable:true})
    message='Saved @'+id+'.'+(draft.awards[currentAward].nominees.includes(id)?'':' Select Nominate to add them to this award.')
    editing=null;query=id;page=0
  }else{
    notify('Reading files on this device…')
    const names=new Map(),followers=await imported(form.querySelector('#followers').files,names)
    const extra=form.querySelector('#following').files
    const following=extra.length?await imported(extra):null
    if(!form.isConnected)return
    if(!followers.size||following&&!following.size)throw Error('No usernames found in a selected list. Check the export files.')
    let count=0
    for(const id of followers){
      if(id===draft.host.handle||following&&!following.has(id)||Object.hasOwn(draft.people,id))continue
      Object.defineProperty(draft.people,id,{value:{handle:id,name:names.get(id)||'',photo:''},enumerable:true,writable:true,configurable:true})
      count++
    }
    query='';page=0
    message=count+' new profiles added. '+(following?'Only matching mutuals were added. ':'')+'Missing someone? Check all export parts or add them manually.'
  }
  render(false);notify(message);persist()
}

function invalidSetup(requireWinner=true){
  if(!valid(draft.host.handle))return 'Confirm your host account first.'
  if(categoryError())return categoryError()
  for(const a of draft.awards){
    const ids=a.nominees
    if(!ids.length||ids.length>4||new Set(ids).size!==ids.length||ids.some(h=>!Object.hasOwn(draft.people,h)))return 'Check nominees for '+a.label+'.'
    if(requireWinner&&!ids.includes(a.winner))return 'Choose a winner for '+a.label+'.'
  }
  return ''
}
function winnerView(){
  return setup('Private ballot','Choose the winners','Choose one person per award. Your choices stay backstage until each reveal.',
    draft.awards.map((a,i)=>'<article class="card"><div class="kicker">Award 0'+(i+1)+'</div><h3>'+safe(a.label)+'</h3>'+
    '<div class="ballot">'+a.nominees.map(id=>'<button data-action="winner:'+i+'/'+id+'" aria-pressed="'+(a.winner===id)+'">'+profile(draft.people[id])+'</button>').join('')+'</div>'+
    field('Winner caption · optional','caption-'+i,a.stat,'data-caption="'+i+'" maxlength="120" placeholder="What won them the award?"')+'</article>').join('')+navigation('people','review','Review ceremony'))
}
document.addEventListener('input',e=>{
  const i=e.target.dataset.caption
  if(i!==undefined){draft.awards[i].stat=e.target.value;persist()}
})
function reviewView(){
  return setup('Private preview','Your show is ready','Check your lineup before handing over the screen. Only the show will be visible once you start.',
    '<div class="tile">'+profile(draft.host)+button('host','Edit host')+'</div><div class="row">'+button('categories','Edit awards')+button('winners','Edit winners')+'</div>'+
    portraitReadiness()+draft.awards.map((a,i)=>'<article class="card"><div class="kicker">Award 0'+(i+1)+'</div><h3>'+safe(a.label)+'</h3><p>'+a.nominees.map(h=>'@'+safe(h)).join(' · ')+'</p>'+
      '<div class="kicker">Winner</div>'+profile(draft.people[a.winner])+(a.stat?'<p>'+safe(a.stat)+'</p>':'')+
      button('tab:'+i,'Edit nominees')+'</article>').join('')+navigation('winners','start','Start Ceremony'))
}

// Stage photos are private to the shortlist. Only the tab keeps the decryption
// key and normalized framing. The original file never enters the profile library.
const portraitFrames=new Map()
function portraitFor(model,id){
  return model.portraits && Object.hasOwn(model.portraits,id)?model.portraits[id]:null
}
function portraitStore(operation){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('finstawards-stage-portraits',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('images').createIndex('saved','saved')
    open.onerror=()=>reject(open.error)
    open.onsuccess=()=>{
      const db=open.result
      const tx=db.transaction('images','readwrite')
      const store=tx.objectStore('images')
      tx.oncomplete=()=>{db.close();resolve(request?.result)}
      tx.onabort=()=>{db.close();reject(tx.error)}
      let request
      try{request=operation(store)}catch(error){tx.abort();reject(error)}
    }
  })
}
async function storePortrait(file){
  const id=crypto.randomUUID(),key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt','decrypt'])
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,await file.arrayBuffer())
  const secret=await crypto.subtle.exportKey('jwk',key)
  await portraitStore(store=>{
    const cursor=store.index('saved').openKeyCursor(IDBKeyRange.upperBound(Date.now()-30*86400000))
    cursor.onsuccess=()=>{
      const row=cursor.result
      if(!row)return
      if(!Object.values(draft.portraits||{}).some(p=>p.id===row.primaryKey))store.delete(row.primaryKey)
      row.continue()
    }
    return store.put({bytes,iv,type:file.type,saved:Date.now()},id)
  })
  return {id,secret}
}
async function portraitFile(ref){
  const saved=await portraitStore(store=>store.get(ref.id))
  if(!saved)throw Error('Portrait unavailable')
  const key=await crypto.subtle.importKey('jwk',ref.secret,'AES-GCM',false,['decrypt'])
  const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:saved.iv},key,saved.bytes)
  return new Blob([data],{type:saved.type})
}
function deletePortrait(ref){
  if(ref)portraitStore(store=>store.delete(ref.id)).catch(()=>{})
}
function discardPortraits(){
  Object.values(draft.portraits||{}).forEach(deletePortrait)
  portraitFrames.clear()
}
function photoCanvas(source,limit){
  const width=source.naturalWidth||source.width,height=source.naturalHeight||source.height
  const ratio=Math.min(1,limit/Math.max(width,height))
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(width*ratio))
  canvas.height=Math.max(1,Math.round(height*ratio))
  const ctx=canvas.getContext('2d')
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(source,0,0,canvas.width,canvas.height)
  return canvas
}
async function decodePortrait(file){
  const url=URL.createObjectURL(file)
  try{return await imageFrom(url)}finally{URL.revokeObjectURL(url)}
}
async function preparePortraits(model){
  portraitFrames.clear()
  if(model.demo)return
  // One decode at a time, before the ceremony clock starts. Keep one master
  // per guest and a small simultaneous copy for the winner's lower third.
  for(const person of Object.values(model.people)){
    const ref=portraitFor(model,person.handle)
    if(!ref)continue
    try{
      const image=await decodePortrait(await portraitFile(ref))
      const solo=model.awards.some(a=>a.nominees.includes(person.handle)&&a.nominees.length===1)
      const limit=solo?2400:1800
      portraitFrames.set(person.handle,{main:photoCanvas(image,limit),cue:photoCanvas(image,256)})
    }catch{
      delete model.portraits[person.handle]
      if(portraitFor(draft,person.handle)?.id===ref.id)delete draft.portraits[person.handle]
    }
  }
}
function broadcastAvatar(person,cue=false){
  if(show.demo||!portraitFrames.has(person.handle))return avatar(person,show.demo)
  return '<span class="avatar stage-photo" data-person="'+safe(person.handle)+'" data-copy="'+(cue?'cue':'main')+'"></span>'
}
function broadcastProfile(person,cue=false){
  if(show.demo||!portraitFrames.has(person.handle))return profile(person)
  return '<div class="profile">'+broadcastAvatar(person,cue)+'<div><strong>'+safe(person.name||person.handle)+'</strong><small>@'+safe(person.handle)+'</small></div></div>'
}
function framePortrait(el,{zoom,x,y}){
  el.style.width=el.style.height=zoom*100+'%'
  el.style.left=(1-zoom)*x+'%'
  el.style.top=(1-zoom)*y+'%'
  el.style.objectPosition=x+'% '+y+'%'
}
function mountPortraits(){
  const used=new Set()
  for(const slot of app.querySelectorAll('.stage-photo')){
    const {person,copy}=slot.dataset
    const source=portraitFrames.get(person)[copy]
    // Repeated winners can occupy several recap cards simultaneously.
    const canvas=used.has(source)?photoCanvas(source,180):source
    used.add(source)
    framePortrait(canvas,portraitFor(show,person))
    slot.append(canvas)
  }
}
function portraitReadiness(){
  const ids=[...new Set(draft.awards.flatMap(a=>a.nominees))]
  const ready=ids.filter(id=>portraitFor(draft,id)).length
  return `<details class="portrait-check"><summary>${ready} of ${ids.length} ceremony portraits added</summary>
    ${ids.map(id=>`<div>${profile(draft.people[id])}<button data-action="portrait:${safe(id)}">${portraitFor(draft,id)?'Edit portrait':'Add portrait'}</button></div>`).join('')}
    <small>Nominees without a ceremony portrait use their profile picture or initials.</small></details>`
}
// Measure the existing responsive CSS grid, including the wide first cell
// in the three-nominee phone layout. Never impose a fixed aspect ratio.
function stageCell(award,id){
  const probe=document.createElement('div')
  probe.className='show personal portrait-probe'
  probe.innerHTML='<div class="stage"><div class="nominee-wall count-'+award.nominees.length+'">'+
    award.nominees.map(()=>'<div class="nominee"></div>').join('')+'</div></div>'
  app.append(probe)
  const cell=probe.querySelectorAll('.nominee')[award.nominees.indexOf(id)].getBoundingClientRect()
  probe.remove()
  return cell
}
function editPortrait(id){
  const person=draft.people[id],old=portraitFor(draft,id)
  const awards=draft.awards.filter(a=>a.nominees.includes(id))
  if(!person||!awards.length)return
  const dialog=document.createElement('dialog')
  dialog.className='portrait-dialog fa-panel fa-invite'
  dialog.setAttribute('aria-labelledby','portrait-title')
  dialog.innerHTML=`<button type="button" class="dismiss" aria-label="Close">×</button>
    <div class="portrait-who">${avatar(person)}<div><div class="fa-label">Nominee · @${safe(id)}</div>
    <h2 id="portrait-title">Ceremony portrait</h2></div></div>
    <p>Choose a higher-quality photo for this nominee's appearance on the big screen.</p>
    <div class="portrait-editor">
      <div class="preview-box"><div class="portrait-window"><div class="portrait-image"></div>
        <div class="preview-caption"><strong>${safe(person.name||id)}</strong><small>@${safe(id)}</small></div></div></div>
      <div class="portrait-controls">
        <label class="portrait-pick fa-secondary"><span>${old?'Replace photo':'Choose photo'}</span>
          <input type="file" id="portrait-file" accept="image/jpeg,image/png,image/webp,image/avif"></label>
        <label ${awards.length===1?'hidden':''}>Preview award<select id="portrait-award">${awards.map((a,i)=>'<option value="'+i+'">'+safe(a.label)+'</option>').join('')}</select></label>
        ${[['zoom','Zoom',1,4,.01],['x','Horizontal',0,100,1],['y','Vertical',0,100,1]].map(([key,text,min,max,step])=>`<label>${text}<input type="range" id="portrait-${key}" min="${min}" max="${max}" step="${step}" disabled></label>`).join('')}
        <small>One portrait across all awards. Your profile picture stays unchanged.</small>
      </div>
    </div>
    <div class="portrait-warning" role="status"></div>
    <div class="portrait-actions"><button class="remove-photo" ${old?'':'hidden'}>Remove</button>
      <button class="fa-secondary cancel-photo">Cancel</button>
      <button class="fa-primary save-photo" disabled>Save portrait</button></div>`
  document.body.append(dialog)
  const get=s=>dialog.querySelector(s),file=get('#portrait-file'),select=get('select'),panel=get('.portrait-window')
  const warning=get('.portrait-warning'),saveBtn=get('.save-photo')
  const ranges=['zoom','x','y'].map(key=>get('#portrait-'+key))
  const crop=()=>({zoom:+ranges[0].value,x:+ranges[1].value,y:+ranges[2].value})
  select.value=String(Math.max(0,awards.indexOf(draft.awards[currentAward])))
  let photo,upload,busy=false,cell,drag
  function layout(){
    const award=awards[+select.value]
    cell=stageCell(award,id)
    const ratio=cell.width/cell.height
    panel.style.aspectRatio=String(ratio)
    panel.style.width='min(100%,'+ratio*(innerWidth<=560?210:314)+'px)'
    panel.classList.toggle('contain',award.nominees.length===1||(innerWidth<=620&&award.nominees.length===3&&award.nominees[0]===id))
    draw()
  }
  function draw(){
    if(!photo)return
    framePortrait(photo,crop())
    const fit=panel.classList.contains('contain')?Math.min:Math.max
    const scale=fit(cell.width/photo.naturalWidth,cell.height/photo.naturalHeight)*crop().zoom
    warning.textContent=scale>1.05?'This crop may look soft on the big screen. You can still save it.':''
  }
  function controls(disabled){
    busy=disabled
    ranges.forEach(r=>r.disabled=disabled||!photo)
    saveBtn.disabled=disabled||!photo
    file.disabled=disabled
    get('.remove-photo').disabled=disabled
  }
  async function load(source,initial=false){
    controls(true)
    warning.textContent='Opening photo…'
    try{
      const blob=initial?await portraitFile(old):source
      const img=await decodePortrait(blob)
      if(!dialog.open)return
      photo=img
      if(!initial)upload=blob
      img.alt='Stage preview for @'+id
      img.draggable=false
      get('.portrait-image').replaceChildren(img)
      get('.portrait-pick span').textContent='Replace photo'
      ranges.forEach((r,i)=>r.value=initial?old[['zoom','x','y'][i]]:[1,50,38][i])
      draw()
    }catch{warning.textContent='Could not open this photo. Choose a different image.'}
    finally{controls(false)}
  }
  async function finish(remove){
    if(busy||(!remove&&!photo))return
    controls(true)
    try{
      const ref=remove?null:upload?await storePortrait(upload):old
      draft.portraits??=Object.create(null)
      if(remove)delete draft.portraits[id]
      else Object.defineProperty(draft.portraits,id,{value:{...ref,...crop()},enumerable:true,writable:true,configurable:true})
      if(old&&old.id!==ref?.id)deletePortrait(old)
      dialog.close()
      if(view==='review'){
        const check=app.querySelector('.portrait-check')
        check.outerHTML=portraitReadiness()
        app.querySelector('.portrait-check').open=true
      }else{
        app.querySelector('#chosen').innerHTML=chosen()
      }
      app.querySelector('[data-action="portrait:'+id+'"]')?.focus({preventScroll:true})
      persist()
    }catch{warning.textContent='Unable to save locally. Check available browser storage and try again.';controls(false)}
  }
  ranges.forEach(r=>r.oninput=draw)
  panel.onpointerdown=e=>{
    if(!photo||busy)return
    panel.setPointerCapture(e.pointerId)
    drag={left:e.clientX,top:e.clientY,...crop()}
  }
  panel.onlostpointercapture=()=>drag=null
  panel.onpointermove=e=>{
    if(!drag||busy)return
    const w=panel.clientWidth,h=panel.clientHeight
    const fit=panel.classList.contains('contain')?Math.min:Math.max
    const scale=fit(w/photo.naturalWidth,h/photo.naturalHeight)*drag.zoom
    const dx=w-photo.naturalWidth*scale,dy=h-photo.naturalHeight*scale
    if(Math.abs(dx)>1)ranges[1].value=drag.x+100*(e.clientX-drag.left)/dx
    if(Math.abs(dy)>1)ranges[2].value=drag.y+100*(e.clientY-drag.top)/dy
    draw()
  }
  file.onchange=()=>{if(file.files[0])load(file.files[0]);file.value=''}
  select.onchange=layout
  get('.dismiss').onclick=get('.cancel-photo').onclick=()=>dialog.close()
  get('.remove-photo').onclick=()=>finish(true)
  saveBtn.onclick=()=>finish(false)
  dialog.onclose=()=>{window.removeEventListener('resize',layout);dialog.remove()}
  window.addEventListener('resize',layout)
  dialog.showModal()
  get('.portrait-image').innerHTML=avatar(person)
  ranges.forEach((r,i)=>r.value=[1,50,38][i])
  layout()
  if(old)load(null,true)
}
