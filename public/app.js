const app = document.querySelector('#app');
const title = 'Finst(A)wards';
const categories = [
  ['Reel Sender of the Year', 'Sent you the most reels', 'Sent me 143 reels this year. I watched at least 11.'],
  ['First on the Scene', 'Always first to view or reply to your story', 'Saw my close friends story before I did.'],
  ['Best Photo Dump', 'The most memorable carousel', '17 slides, 3 blurry pigeons, 1 masterpiece.'],
  ['Best Supporting Mutual', 'Always in the comments hyping you up', 'Commented “delete this” with 4 heart emojis.'],
  ['Comeback of the Year', 'Disappeared, then returned with a legendary post', 'Disappeared for three months and came back with a photo dump.'],
  ['Finsta MVP', 'The host’s pick for mutual of the year', 'Made the group chat worth keeping unmuted.']
];
// Shared by the sample show, its recap and both PNG exports.
const demoAvatar='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 100 100">
  <rect width="100" height="100" fill="#696460"/>
  <g fill="#d4d0cb">
    <circle cx="50" cy="35" r="15"/>
    <path d="M18 81c0-16 14-26 32-26s32 10 32 26c-15 9-49 9-64 0Z"/>
  </g>
</svg>`)
const fictional = ['Maya Rao', 'Mateo Cruz', 'Zora Bell', 'Jin Park', 'Kai West', 'Nina Vale'].map((name,i) => ({
  name, handle: ['mayas.outtakes','mateoafterdark','zoragoesoff','jin.jpg','kaifromcomments','ninavault'][i], photo: demoAvatar
}));
const files = {lobby:pixelFiles.lobby, statuette:pixelFiles.trophy};
const handle = value => value.trim().replace(/^@/,'').toLowerCase();
const valid = value => /^(?!\.)(?!.*\.\.)(?!.*\.$)[a-z0-9._]{1,30}$/.test(value);
const safe = value => String(value ?? '').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const blank = () => ({host:{handle:'',name:'',photo:''},people:{},awards:Array.from({length:6},()=>({label:'',nominees:[],winner:'',stat:''}))});
let draft = blank();
let view = 'lobby';
let editing = null;

let show = null;
let round = 0;
let introTimer, holdTimer, applauseTimer;
let ready = true;
let muted = true;
let reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let audio;
let cueSource;
let advanceLocked = false;
const recoveryPresentation = true;
let previewMode=new URLSearchParams(location.search).get('preview')==='1';
let previewTimer;
function schedulePreview(){
  clearTimeout(previewTimer);
  if(!previewMode||!show?.demo)return;
  const cue={category:['nominees',2650],nominees:['envelope',3300],
    envelope:['reveal',4100],winner:['next',13500]}[view];
  if(cue)previewTimer=setTimeout(()=>app.querySelector('[data-action="'+cue[0]+'"]')?.click(),cue[1]);
}
const wardrobeKey = 'finstawards-wardrobe-v2';
const sessionKey = 'finstawards-active-ceremony-v3';
const ceremonyPhases = ['intro','category','nominees','envelope','winner','recap'];
let wardrobeCursor = null;

function claimWardrobe(){
  let look=wardrobeCursor??0;
  try {
    const raw=localStorage.getItem(wardrobeKey);
    const saved=Number(raw);
    if(raw!==null&&Number.isInteger(saved)&&saved>=0&&saved<presenterLooks)look=saved;
  } catch {}
  wardrobeCursor=(look+1)%presenterLooks;
  try {localStorage.setItem(wardrobeKey,String(wardrobeCursor));}catch{}
  return look;
}

function saveCeremony(){
  if(previewMode)return;
  try {
    if(!ceremonyPhases.includes(view)||!show){sessionStorage.removeItem(sessionKey);return;}
    const checkpoint={view,round,look:show.presenterLook,demo:show.demo,muted,reduce};
    // The tab-local shortlist holds the photos. Never duplicate the directory here.
    sessionStorage.removeItem(sessionKey);
    sessionStorage.setItem(sessionKey,JSON.stringify(checkpoint));

  } catch {}
}
// Unselected followers never leave memory. Keep just the shortlist for tab recovery.
const draftKey='finstawards-private-v2'
function shortlist(){
  const ids=new Set(draft.awards.flatMap(a=>a.nominees))
  return {...draft,portraits:Object.fromEntries(Object.entries(draft.portraits||{}).filter(([id])=>ids.has(id))),people:Object.fromEntries([...ids].filter(id=>Object.hasOwn(draft.people,id)).map(id=>[id,draft.people[id]]))}
}
try{
  const saved=JSON.parse(sessionStorage.getItem(draftKey)||'null')
  if(saved?.host&&saved.people&&saved.awards?.length===6)draft=saved
}catch{}
const save=()=>{
  try{sessionStorage.setItem(draftKey,JSON.stringify(shortlist()));return true}
  catch{try{sessionStorage.removeItem(draftKey)}catch{}return false}
}
const notify = message => {
  const node = app.querySelector('.notice');
  if (node) node.textContent = message;
};
const persist = () => {
  if (!save()) notify('Browser storage is full or unavailable. This draft is available until you close the page.');
};
const initials = p => (p.name || p.handle || '?').trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase();
function avatar(p, pixel=false) {
  if(p.photo&&pixel&&p.photo!==demoAvatar) return '<canvas class="avatar pixel-face" width="60" height="60" data-photo="'+safe(p.photo)+'" aria-hidden="true"></canvas>';
  return p.photo
    ? '<img class="avatar" src="'+safe(p.photo)+'" alt="">'
    : '<span aria-hidden="true" class="avatar">'+safe(initials(p))+'</span>';
}
const profile = p => '<div class="profile">'+avatar(p)+'<div><strong>'+safe(p.name || p.handle)+'</strong><small>@'+safe(p.handle)+'</small></div></div>';
const button = (action,label,primary=false) => '<button type="button" data-action="'+action+'"'+(primary?' class="primary"':'')+'>'+label+'</button>';
const note = '<div class="notice" role="status"></div>';
const field = (label,id,value='',extras='') => '<div class="field"><label for="'+id+'">'+label+'</label><input id="'+id+'" value="'+safe(value)+'" '+extras+'></div>';
const handleField = (label,id,value='') => '<div class="field"><label for="'+id+'">'+label+'</label><div class="handle"><span aria-hidden="true">@</span><input id="'+id+'" value="'+safe(value)+'" placeholder="your.username" maxlength="100" autocapitalize="none" autocomplete="off" spellcheck="false" required></div></div>';
function setup(kicker,heading,description,content){
  const i=steps.findIndex(([id])=>id===view)
  const nav=steps.map(([id,label],n)=>'<button type="button" data-action="'+id+'" '+(i===n?'aria-current="step" disabled':n>i?'disabled':'')+'>'+label+'</button>').join('')
  const backdrop=(view==='host'||view==='categories'||view==='people')?'<canvas class="fa-wings" width="560" height="300" aria-hidden="true"></canvas>':''
  return '<section class="setup">'+backdrop+'<nav class="fa-program" aria-label="Setup">'+nav+'</nav><div class="eyebrow">'+kicker+'</div><h2 tabindex="-1">'+heading+'</h2><p class="sub">'+description+'</p>'+content+note+'</section>'
}
function lobby() {
  return landingPage(draft.host.handle);
}
function photoInput(id) {
  return '<div class="field"><label for="'+id+'">Profile picture</label><input type="file" id="'+id+'" accept="image/*"></div>';
}
let lookupStatus=''
async function lookupProfile(id){
  try{
    const r=await fetch('/api/instagram',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({handle:id}),signal:AbortSignal.timeout(8000)})
    if(r.status===429)return {text:'Too many lookups. Try again in a minute or enter details manually.'}
    if(!r.ok)throw Error()
    const data=await r.json()
    return {profile:data.profile,text:data.profile?'Professional profile found. Check the details before confirming.':
      data.status==='manual'?'Check your username and confirm your host details.':'No eligible public profile was returned. Enter your details manually.'}
  }catch{return {text:'Lookup unavailable. Check the username and enter your details manually.'}}
}
function hostCredential(host){
  const handle=safe(host.handle)
  const profiles=Object.keys(draft.people).length
  const count=Number.isInteger(host.count)?'<span>'+host.count.toLocaleString()+' followers</span>':''
  return `<div class="fa-portrait">
    <div class="portrait-mat">${avatar(host)}</div>
    <span class="host-sash"><b>Host</b></span>
  </div>
  <div class="host-identity">
    <strong>${safe(host.name?.trim() || host.handle)}</strong>
    <div class="host-account"><span>@${handle}</span>${count}</div>
    <a href="https://www.instagram.com/${handle}/" target="_blank" rel="noreferrer"><span class="mark" aria-hidden="true"><i></i></span> View on Instagram ↗</a>
    <div class="host-list">Nominee library · ${profiles ? profiles.toLocaleString()+' profile'+(profiles===1?'':'s') : 'No profiles added yet'}</div>
    <div class="host-billing">
      <span>Stage lower-third preview</span>
      <div class="fa-lower"><div aria-hidden="true">${laurel()}<b>FA</b>${laurel()}</div>
        <strong>Hosted by ${safe(host.name?.trim() || '@'+host.handle)}</strong><i aria-hidden="true"></i>
      </div>
    </div>
  </div>`
}
function hostView() {
  return setup('Host Profile','Is this your account?',safe(lookupStatus || 'Confirm your details before the ceremony.'),`
    <form id="host-form" class="fa-frame fa-credential">
      <div id="host-preview">${hostCredential(draft.host)}</div>
      <div class="host-fields">
        <div class="field"><label for="host-name">Display name</label>
          <div class="fa-edit"><input id="host-name" value="${safe(draft.host.name || '')}" maxlength="65" placeholder="Your name"></div>
        </div>
        <div class="field">
          <label for="host-photo">Host photo / avatar</label>
          <div class="fa-upload">
            <span aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" shape-rendering="crispEdges"><path d="M7 1h2v2h2v2h2v2h-2V6H9v5H7V6H5v1H3V5h2V3h2zM1 9h2v4h10V9h2v6H1z"/></svg> Upload Image</span>
            <span id="host-filename">${draft.host.photo?'Current photo':'No photo selected'}</span>
            <input type="file" id="host-photo" accept="image/*" aria-describedby="host-filename">
          </div>
        </div>
      </div>
      <div class="host-actions">
        <button class="primary fa-primary">Confirm &amp; Choose Awards &nbsp;→</button>
        <button type="button" class="fa-secondary" data-action="lobby">Change Account</button>
      </div>
    </form>`);
}
const room = '<canvas id="room" class="room" width="480" height="280" aria-hidden="true"></canvas>';
const illustrated = label => {
  const i=categories.findIndex(([name])=>name===label);
  return '<span class="award-icon icon-'+(i<0?'custom':i)+'" aria-hidden="true"></span>';
};
const shot = phase => '<div class="stage" aria-label="'+phase+'">';
const controls = () => '<div class="showbar"><span class="micro">'+(show.demo?'Fictional demo':'Private ceremony')+' · '+(view==='recap'?'Finale':view==='intro'?'Opening shot':'Award '+(round+1)+' / '+show.awards.length)+'</span><div class="row"><button type="button" data-action="mute" aria-pressed="'+muted+'">'+(muted?'Sound Off':'Sound On')+'</button><button type="button" data-action="motion" aria-pressed="'+reduce+'">Reduced Motion '+(reduce?'On':'Off')+'</button>'+button('exit','Exit')+'</div></div>';
function ceremony() {
  if (view==='recap') return '<section class="show">'+controls()+'<div class="eyebrow">The final bow</div><h2 tabindex="-1">All Winners</h2><p class="sub">Save all six winners together or choose individual Story cards.</p><div class="row story-tools">'+button('share','Share to Story',true)+button('save-all','↓ Save results PNG')+button('replay','↻ Replay Ceremony')+'</div><p class="status" id="story-status" role="status">Preparing your 9:16 Story…</p><div class="recap">'+show.awards.map((a,i)=>'<article class="card"><div class="kicker">Winner</div><h3>'+safe(a.label)+'</h3>'+broadcastProfile(show.people[a.winner],true)+'<p>'+safe(a.stat)+'</p>'+button('download:'+i,'↓ Download Story Card',true)+'</article>').join('')+'</div>'+note+'</section>';
  const a = show.awards[round];
  const p = show.people[a.winner];
  let scene, actions;
  if(view==='intro') {
    scene=shot('Continuous glide down the auditorium aisle')+room+'<div class="opening-title"><div class="micro">Now presenting</div><h2>Finst<span class="gold">(A)</span>wards</h2></div>';
    actions=button('skip','Skip Intro',true);
  } else if(view==='nominees') {
    scene=shot('And the nominees are')+'<div class="nominee-wall '+'count-'+a.nominees.length+'">'+a.nominees.map(id=>{
      const n=show.people[id];
      return '<div class="nominee">'+broadcastAvatar(n)+'<div class="lower"><strong>'+safe(n.name || n.handle)+'</strong><small>@'+safe(id)+'</small></div></div>';
    }).join('')+'</div>';
    actions='<p class="cue">The nominees · '+safe(a.label)+'</p>'+button('envelope','Open the Envelope &nbsp;→',true);
  } else if(view==='winner') {
    scene=shot('Winner spotlight')+room+'<div class="led winner-led"><div class="micro">The winner · '+safe(a.label)+'</div>'+broadcastAvatar(p)+'<h2>'+safe(p.name || p.handle)+'</h2>'+(show.demo?'':'<small>@'+safe(p.handle)+'</small>')+(a.stat?'<p>'+safe(a.stat)+'</p>':'')+'</div>';
    actions=(show.demo?'<p class="cue" aria-live="polite">@'+safe(p.handle)+' wins '+safe(a.label)+'</p>':'<div class="result-cue" aria-live="polite">'+broadcastProfile(p,true)+'<div><strong>'+safe(a.label)+'</strong>'+(a.stat?'<br>'+safe(a.stat):'')+'</div></div>')+button('next',round===show.awards.length-1?'All Winners &nbsp;→':'Next Award &nbsp;→',true);
  } else {
    const envelope=view==='envelope';
    scene=shot(envelope?'The presenter opens the gold envelope':'The presenter introduces the award')+room+'<div class="led">'+(envelope?'':illustrated(a.label))+'<div class="micro">'+(envelope?safe(a.label):'The award for')+'</div><h2>'+(envelope?'And the Finst(A)ward goes to…':safe(a.label))+'</h2></div>';
    actions=envelope?'<button class="primary" type="button" data-action="reveal" '+(ready?'':'disabled')+'>Reveal Winner &nbsp;✦</button>':button('nominees','Meet the Nominees &nbsp;→',true);
  }
  return '<section class="show '+(show.demo?'fiction':'personal')+'">'+controls()+scene+'</div><div class="show-actions">'+actions+'</div></section>';
}
function render(scroll=true) {
  document.documentElement.classList.toggle('reduce',reduce);
  app.innerHTML = view==='lobby'?lobby():view==='host'?hostView():view==='categories'?categoryView():view==='people'?peopleView():view==='winners'?winnerView():view==='review'?reviewView():ceremony();

  if(view==='categories')updateOptions()
  if(view==='people')positionAwardTabs()
  if(portraitFrames.size)mountPortraits()
  renderLandingBrand(view==='lobby',view==='host');
  for(const face of app.querySelectorAll('.pixel-face')){
    const photo=pixelPortrait(face.dataset.photo);
    const paint=()=>{
      if(face.isConnected) face.getContext('2d').drawImage(photo.canvas,0,0);
    };
    if(photo.ready)paint();
    else{
      const prior=photo.update;
      photo.update=()=>{prior?.();paint();};
    }
  }
  if(ceremonyPhases.includes(view))app.dataset.wardrobe=String(show.presenterLook);
  else delete app.dataset.wardrobe;
  if(app.querySelector('#room')){
    paintShow(view,show.presenterLook,reduce,()=>go('category',false),recoveryPresentation);
  }
  if(view==="recap")prepareStory(show);
  if (scroll) window.scrollTo(0,0);
}
function go(next, scroll=true) {
  clearTimeout(introTimer);
  clearTimeout(holdTimer);
  clearTimeout(applauseTimer);
  if (view==='host' && next!=='host' && hostPhotoUrl) {
    URL.revokeObjectURL(hostPhotoUrl);
    hostPhotoUrl='';
  }
  view=next;
  saveCeremony();
  if(next==='intro') introStarted=performance.now();
  ready=next!=='envelope'||reduce;
  render(scroll);
  schedulePreview();
  if(next==='intro'&&reduce) introTimer=setTimeout(()=>go('category',false),2000);
  if(next==='envelope'&&!ready) holdTimer=setTimeout(()=>{
    ready=true;
    const reveal=app.querySelector('[data-action="reveal"]');
    if(reveal) reveal.disabled=false;
  },envelopeDuration*1000);
}
function makeShow(demo) {
  const people=Object.fromEntries(fictional.map(p=>[p.handle,p]));
  return demo?{
    demo,host:fictional[5],people,awards:categories.map(([label,,stat],i)=>{
      const count=[4,2,4,3,4,2][i];
      return {label,stat,winner:fictional[i].handle,nominees:Array.from({length:count},(_,j)=>fictional[(i+j)%fictional.length].handle)};
    })
  }:{...structuredClone(shortlist()),demo:false};
}
async function start(demo) {
  if(!demo&&invalidSetup())return notify(invalidSetup())
  if(!demo&&!save()&&!confirm('This show won’t survive a reload because browser storage is unavailable. Start anyway?'))return
  const model=makeShow(demo)
  if(Object.keys(model.portraits||{}).length){
    app.inert=true
    notify('Preparing ceremony portraits…')
    try{await preparePortraits(model)}finally{app.inert=false}
  }else portraitFrames.clear()
  show=model;
  show.presenterLook=claimWardrobe();
  round=0;
  go('intro');
}
function imageFrom(src) {
  return new Promise((resolve,reject)=>{
    const img=new Image();
    img.onload=()=>resolve(img);
    img.onerror=()=>reject(new Error('This image could not be opened.'));
    img.src=src;
  });
}
async function resizePhoto(file, prior) {
  if(!file) return prior || '';
  const url=URL.createObjectURL(file);
  try {
    const img=await imageFrom(url);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=480;
    const side=Math.min(img.width,img.height);
    canvas.getContext('2d').drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,480,480);
    return canvas.toDataURL('image/jpeg',.84);
  } finally { URL.revokeObjectURL(url); }
}
async function imported(files,labels=new Map()) {
  const names=new Set();
  const add=value=>{
    const username=handle(value);
    if(valid(username)) names.add(username);
  };
  const fromUrl=href=>{
    try {
      const url=new URL(href);
      if(!/^(www\.)?instagram\.com$/i.test(url.hostname)) return;
      const parts=url.pathname.split('/').filter(Boolean);
      const value=parts[0]==='_u'&&parts.length===2?parts[1]:parts.length===1?parts[0]:'';
      if(value) add(decodeURIComponent(value));
    } catch {}
  };
  function walk(value) {
    if(Array.isArray(value)) for(const entry of value) walk(entry);
    else if(value&&typeof value==='object') {
      if(Array.isArray(value.string_list_data)) {
        for(const item of value.string_list_data) {
          if(item.value) add(item.value);
          if(item.href) fromUrl(item.href);
        }
        if(value.title&&!value.string_list_data.some(v=>v.value||v.href))add(value.title);
      } else if(typeof value.username==='string'){add(value.username);const name=value.full_name||value.display_name||value.name;if(typeof name==='string')labels.set(handle(value.username),name.slice(0,65))}
      else for(const node of Object.values(value)) if(node&&typeof node==='object') walk(node);
    } else if(typeof value==='string') value.startsWith('http')?fromUrl(value):add(value);
  }
  for(const file of files) {
    if(file.size>25*1024*1024||!(/\.(json|html|txt)$/i.test(file.name)))throw Error('Select extracted JSON, HTML or TXT files up to 25 MB each.')
    const raw=await file.text();
    if(/\.json$/i.test(file.name)) {
      try {walk(JSON.parse(raw));} catch {throw new Error('Could not read '+file.name+' as JSON.');}
    } else if(/\.html$/i.test(file.name)) {
      const template=document.createElement('template');template.innerHTML=raw
      for(const link of template.content.querySelectorAll('a[href]')) fromUrl(link.getAttribute('href'));
    } else for(const item of raw.split(/[\n,\s;]+/)) item.startsWith('http')?fromUrl(item):add(item);
  }
  return names;
}
function applause() {
  if(muted) return;
  try {
    audio ||= new AudioContext();
    void audio.resume().catch(()=>{});
    const duration=1.7;
    const buffer=audio.createBuffer(1,Math.floor(audio.sampleRate*duration),audio.sampleRate);
    const samples=buffer.getChannelData(0);
    let previous=0;
    for(let i=0;i<samples.length;i++){
      const noise=Math.random()*2-1;
      const t=i/audio.sampleRate;
      const claps=.24+.35*Math.pow(Math.max(0,Math.sin(t*89)),7)+.28*Math.pow(Math.max(0,Math.sin(t*137)),8)+.2*Math.random();
      samples[i]=(noise-.52*previous)*claps*Math.min(t*15,1)*Math.pow(1-t/duration,1.35)*.43;
      previous=noise;
    }
    cueSource=audio.createBufferSource();
    cueSource.buffer=buffer;
    const tone=audio.createBiquadFilter();
    tone.type='bandpass';
    tone.frequency.value=1800;
    tone.Q.value=.45;
    cueSource.connect(tone).connect(audio.destination);
    cueSource.start();
  } catch {}
}
function wrap(ctx,value,width) {
  const lines=[];
  for(const paragraph of String(value).split('\n')) {
    let line='';
    for(const word of paragraph.split(/\s+/)) {
      const candidate=(line+' '+word).trim();
      if(ctx.measureText(candidate).width<=width){line=candidate;continue;}
      if(line) lines.push(line);
      line='';
      for(const char of word) {
        if(ctx.measureText(line+char).width>width){lines.push(line);line='';}
        line+=char;
      }
    }
    lines.push(line);
  }
  return lines;
}
function storyText(ctx,value,font,y,lineHeight,width=890) {
  ctx.font=font;
  for(const line of wrap(ctx,value,width)){
    ctx.fillText(line,540,y);
    y+=lineHeight;
  }
  return y;
}
async function download(index) {
  const a=show.awards[index], p=show.people[a.winner];
  const canvas=document.createElement('canvas');
  canvas.width=1080; canvas.height=1920;
  const ctx=canvas.getContext('2d');
  const bg=ctx.createLinearGradient(0,0,1080,1920);
  bg.addColorStop(0,'#10090e');bg.addColorStop(.46,'#542333');bg.addColorStop(1,'#10090e');
  ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1920);
  try{
    const scene=document.createElement('canvas');
    scene.width=270;scene.height=190;
    drawAuditorium(scene,.12,'story',0);
    ctx.globalAlpha=.37;
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(scene,0,1160,1080,760);
    ctx.globalAlpha=1;
  } catch {}
  ctx.strokeStyle='#d6a770';ctx.lineWidth=3;
  ctx.strokeRect(40,40,1000,1840);ctx.strokeRect(56,56,968,1808);
  ctx.textAlign='center';ctx.fillStyle='#f3d59d';
  storyText(ctx,title,'68px Georgia',187,70);
  storyText(ctx,'✦   W I N N E R   ✦','bold 28px system-ui',260,35);
  storyText(ctx,a.label,'59px Georgia',335,63);
  ctx.save();
  ctx.beginPath();ctx.arc(540,680,157,0,Math.PI*2);ctx.clip();
  ctx.fillStyle='#6d3442';ctx.fillRect(383,523,314,314);
  let photo;
  if(p.photo) try{photo=await imageFrom(p.photo);}catch{}
  if(photo&&p.photo===demoAvatar){
    ctx.drawImage(photo,383,523,314,314);
  } else if(photo){
    const tile=pixelPortrait(p.photo);
    if(!tile.ready) await new Promise(resolve=>{
      const prior=tile.update;
      tile.update=()=>{prior?.();resolve();};
    });
    if(tile.ready){
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(tile.canvas,383,523,314,314);
    } else {
      ctx.drawImage(photo,383,523,314,314);
    }
  } else {
    ctx.fillStyle='#f3d59d';ctx.font='italic 100px Georgia';ctx.fillText(initials(p),540,715);
  }
  ctx.restore();
  ctx.beginPath();ctx.arc(540,680,160,0,Math.PI*2);ctx.stroke();
  ctx.fillStyle='#fff1e1';
  let y=storyText(ctx,p.name || p.handle,'74px Georgia',940,79);
  ctx.fillStyle='#f3d59d';
  y=storyText(ctx,'@'+p.handle,'34px system-ui',y-17,56);
  ctx.fillStyle='#fff1e1';
  storyText(ctx,a.stat,'42px system-ui',y+18,56,870);
  try {
    const trophy=await imageFrom(files.statuette);
    const scale=Math.min(330/trophy.width,355/trophy.height);
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(trophy,540-trophy.width*scale/2,1430,trophy.width*scale,trophy.height*scale);
  } catch {
    ctx.strokeStyle='#f2cd88';ctx.lineWidth=23;
    ctx.beginPath();ctx.roundRect(440,1450,200,200,50);ctx.stroke();
    ctx.beginPath();ctx.arc(540,1550,44,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle='#f2cd88';ctx.beginPath();ctx.arc(600,1490,14,0,Math.PI*2);ctx.fill();
  }
  if(show.demo){ctx.fillStyle='#f3d59d';storyText(ctx,'FICTIONAL DEMO','bold 22px system-ui',1825,24);}
  const link=document.createElement('a');
  link.download='finstawards-'+p.handle+'-'+(index+1)+'.png';
  link.href=canvas.toDataURL('image/png');
  document.body.append(link);
  link.click();
  link.remove();
}
app.addEventListener('submit',async e=>{
  e.preventDefault();
  const form=e.target;
  const value=id=>form.querySelector('#'+id).value.trim();
  const file=id=>form.querySelector('#'+id).files[0];
  const submit=form.querySelector('button:not([type=button])');
  if(submit) submit.disabled=true;
  try {
    if(form.id==='lobby-form'){
      const submitted=handle(value('lobby-handle'))
      const id=handle(value('lobby-handle').replace(/^https?:\/\/(www\.)?instagram\.com\/([^/?#]+)\/?([?#].*)?$/i,'$2'));
      if(!valid(id)) throw new Error('Enter a valid Instagram username.');
      notify('Checking @'+id+'…')
      const result=await lookupProfile(id)
      if(!form.isConnected||handle(value('lobby-handle'))!==submitted)return
      lookupStatus=result.text
      if(id!==draft.host.handle){
        if(draft.host.handle&&!confirm('Switch accounts and discard this private draft?'))return
        discardPortraits();draft=blank();resetDirectory()
      }
      draft.host={...result.profile,handle:id,name:draft.host.name||result.profile?.name||'',photo:draft.host.photo||result.profile?.photo||''}
      go('host');persist();
    } else if(form.id==='host-form'){
      const photo=await resizePhoto(file('host-photo'),draft.host.photo);
      if(!form.isConnected) return;
      draft.host={...draft.host,name:value('host-name'),photo};
      go('categories');persist();
    }else if(form.id==='people-form'||form.id==='import-form')await updateDirectory(form,value,file)
  } catch(err){notify(err.message);}
  finally{if(submit) submit.disabled=false;}
});
app.addEventListener('input',e=>{
  if(e.target.id==='host-name') document.querySelector('#host-preview').innerHTML=hostCredential({...draft.host,name:e.target.value,photo:hostPhotoUrl || draft.host.photo});
});
let hostPhotoUrl='';
app.addEventListener('change',e=>{
  const node=e.target;
  if(node.id==='host-photo'){
    if(hostPhotoUrl) URL.revokeObjectURL(hostPhotoUrl);
    document.getElementById('host-filename').textContent=node.files[0]?.name || (draft.host.photo?'Current photo':'No photo selected');
    hostPhotoUrl=node.files[0]?URL.createObjectURL(node.files[0]):'';
    document.querySelector('#host-preview').innerHTML=hostCredential({...draft.host,name:document.querySelector('#host-name').value,photo:hostPhotoUrl || draft.host.photo});
  }
});
function nextAward(){
  if(view!=='winner') return;
  round+=1;
  go(round===show.awards.length?'recap':'category',false);
}
app.addEventListener('click',async e=>{
  const target=e.target.closest('[data-action]');
  if(!target) return;
  const [action,id]=target.dataset.action.split(':');
  if(action==='discard'){
    if(confirm('Delete your private ceremony, photos and imported profiles from this tab?')){
      discardPortraits();draft=blank();resetDirectory();show=null;resultsFile=null
      try{sessionStorage.removeItem(draftKey)}catch{}
      render(false)
    }
    return
  }
  if(wizardClick(action,id,target))return
  if(action==='lobby'||action==='host'){
    if(action==='lobby'&&!confirm('Leave setup? Your saved shortlist stays in this tab.'))return
    go(action)
  }
  else if(action==='demo'||action==='start') start(action==='demo');
  else if(action==='exit'){
    if(previewMode){location.assign('./');return;}
    if(show.demo)go('lobby')
    else{
      if(!confirm('Exit the show and return to the private winner review?'))return
      portraitFrames.clear();go('review')
    }
  }
  else if(action==='replay'){round=0;go('intro');}
  else if(action==='skip') go('category',false);
  else if(action==='nominees'||action==='envelope') go(action,false);
  else if(action==='reveal'&&view==='envelope'&&ready){go('winner',false);advanceLocked=true;setTimeout(()=>{advanceLocked=false;},900);applauseTimer=setTimeout(()=>{if(view==='winner')applause();},reduce?0:winnerHold*1000);}
  else if(action==='next') nextAward();
  else if(action==='mute'){
    muted=!muted;
    saveCeremony();
    if(muted) try{cueSource?.stop();}catch{}
    target.textContent=muted?'Sound Off':'Sound On';
    target.setAttribute('aria-pressed',muted);
  } else if(action==='motion'){
    reduce=!reduce;
    saveCeremony();
    document.documentElement.classList.toggle('reduce',reduce);
    if(view==='intro'){
      clearTimeout(introTimer);
      if(reduce) introTimer=setTimeout(()=>go('category',false),1700);
      else introStarted=performance.now();
    }
    if(app.querySelector('#room')) paintShow(view,show.presenterLook,reduce,()=>go('category',false),recoveryPresentation);
    target.textContent='Reduced Motion '+(reduce?'On':'Off');
    target.setAttribute('aria-pressed',reduce);
    if(reduce&&view==='envelope'){
      ready=true;
      app.querySelector('[data-action=reveal]').disabled=false;
    }
  } else if(action==='share'||action==='save-all'){
    await shareResults(action==='share')
  } else if(action==='download'){
    target.disabled=true;
    try{await download(Number(id));}catch{notify('Could not create the Story card. Try downloading it again.');}
    finally{target.disabled=false;}
  }
});
app.addEventListener('wheel',e=>{
  if(view==='winner'&&!advanceLocked&&e.deltaY>30){
    e.preventDefault();nextAward();
  }
},{passive:false});
let touchStart;
app.addEventListener('touchstart',e=>{touchStart=e.touches[0].clientY;},{passive:true});
app.addEventListener('touchend',e=>{
  if(view==='winner'&&!advanceLocked&&touchStart-e.changedTouches[0].clientY>60) nextAward();
},{passive:true});
function resumeCeremony(){
  try {
    const state=JSON.parse(sessionStorage.getItem(sessionKey)||'null');
    if(!state||!ceremonyPhases.includes(state.view)||!Number.isInteger(state.look)
      ||state.look<0||state.look>=presenterLooks||!Number.isInteger(state.round))return false;
    const restored=makeShow(state.demo)
    if(!state.demo){
      if(!draft.host.handle||invalidSetup())return false
      if(restored.awards.length!==6||restored.awards.some(a=>!a.nominees.includes(a.winner)))return false
      const {host,people,awards,portraits}=structuredClone(restored)
      draft={host,people,awards,portraits}
    }
    if(!restored.people||!restored.awards?.length||state.round<0||state.round>restored.awards.length||
       (state.round===restored.awards.length&&state.view!=='recap'))return false;
    show=restored;
    show.presenterLook=state.look;
    round=state.round;
    muted=state.muted!==false;
    if(typeof state.reduce==='boolean')reduce=state.reduce;
    if(Object.keys(restored.portraits||{}).length){
      app.textContent='Restoring ceremony portraits…'
      preparePortraits(restored).then(()=>go(state.view))
    }else go(state.view);
    return true;
  } catch {
    return false;
  }
}
if(previewMode){
  const requested=wardrobe.indexOf(new URLSearchParams(location.search).get('look'));
  show=makeShow(true);
  show.presenterLook=Math.max(0,requested);
  go('intro');
}else if(!resumeCeremony()){
  const params=new URLSearchParams(location.search)
  const nominees=params.get('nominees')==='1'
  const lineup=nominees||params.get('lineup')==='1'
  if(nominees&&draft.host.handle&&!categoryError())go('people')
  else if(lineup&&draft.host.handle)go('categories')
  else{
    render()
    if(lineup)app.querySelector('[data-panel="pass"]')?.click()
  }
}
