// Use the approved typeface as a coverage mask, with a separate grid for small type.
const goldType = (() => {
  const palette = ['#784021','#985422','#ba7938','#d5984a','#ebaf5a','#f7ca79','#ffe3a0','#fff2c3','#fff9df'];
  function goldType(small) {
    const em = small ? 16 : 48;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const font = (small ? 650 : 550)+' '+em+'px "Lobby Bodoni"';
    ctx.font = font;
    const width = canvas.width = Math.ceil(ctx.measureText('(A)').width);
    const height = canvas.height = em * 1.25;
    ctx.font = font;
    ctx.lineWidth=small ? .54 : .44;
    ctx.strokeText('(A)',0,em);
    ctx.fillText('(A)',0,em);
    const coverage = ctx.getImageData(0,0,width,height).data;
    const ink = (x,y) => x>=0 && y>=0 && x<width && y<height && coverage[(y*width+x)*4+3] >= (small ? 94 : 88);
    ctx.clearRect(0,0,width,height);
    // Champagne reflection over a recessed bronze band. Quantize the diagonal
    // into short runs and bevel against the glyph contours, including counters.
    for(let y=0;y<height;y++) for(let x=0;x<width;x++){
      if(!ink(x,y))continue;
      const t=(y+Math.floor(x/6))/em;
      let tone=t<.28?4:t<.38?6:t<.46?7:t<.54?5:t<.62?4:t<.68?2:
        t<.74?1:t<.78?8:t<.84?6:t<.95?5:t<1.07?3:4;
      if(!ink(x,y-1))tone+=2;
      else if(!ink(x,y+1))tone-=2;
      else if(!ink(x-1,y))tone+=1;
      else if(!ink(x+1,y))tone-=1;
      ctx.fillStyle=palette[Math.min(8,Math.max(0,tone))];
      ctx.fillRect(x,y,1,1);
    }
    canvas.style.width=width/em+'em';
    canvas.textContent='(A)';
    canvas.setAttribute('aria-hidden','true');
    return canvas;
  }
  return goldType;
})();
const renderLandingBrand = (() => {
  const nav=document.querySelector('.mast .gold');
  let customLogo
  let stopFlashes
  return async function renderLandingBrand(active,host){
    const program=app.querySelector(".fa-program")
    stopFlashes?.()
    stopFlashes=undefined
    document.body.classList.toggle('landing',active);
    document.querySelector('.mast .public-links')?.remove();
    document.body.classList.toggle('fa-ui',!!program)
    document.body.classList.toggle('host-page',host)
    if(active)stopFlashes=mountLanding();
    const lineup=!!app.querySelector('.line-body')
    if(host||lineup||app.querySelector('.casting'))drawHostWings(app.querySelector('.fa-wings'));
    if(lineup){
      const c=app.querySelector('.fa-wings').getContext('2d')
      for(const [x,y,dx] of [[91,26,1],[122,12,-1],[148,23,1],[106,57,-1],[79,71,1],[137,63,1],[160,41,-1],[403,16,1],[430,50,1],[447,33,-1],[479,51,1],[455,11,-1],[495,74,-1],[394,37,-1]]){
        c.fillStyle=x%2?'#d99844':'#b74248'
        c.fillRect(x,y,2,2);c.fillRect(x+dx,y+2,2,2)
        c.fillStyle='#ffdb8a';c.fillRect(x,y,1,1)
      }
    }
    const hero=app.querySelector('.hero h1 em, .opening-title h2 .gold');
    const scope=hero || program || app.querySelector(".show")
    if(!scope || !nav || !document.fonts)return;
    try{
      const faces=await document.fonts.load('550 56px "Lobby Bodoni"','(A)');
      if(!faces.length || !scope.isConnected)return;
      for(const part of [hero,nav].filter(Boolean))part.parentElement.setAttribute('aria-label','Finst(A)wards');
      if(hero)hero.replaceChildren(goldType(false));
      nav.replaceChildren(goldType(true));
      if(app.querySelector('.line-body,.casting')){
        customLogo??=goldType(false).toDataURL()
        scope.parentElement.style.setProperty('--custom-art','url('+customLogo+')')
      }
    }catch{
      // The original live text remains legible if font loading is unavailable.
      if(hero)hero.textContent='(A)';
      nav.textContent='(A)';
    }
  };
})();
// All dialogs are local to the landing page. The original form and demo
// action stay inside #app so the existing handlers own both flows.
function landingIcon(name){
  const paths={
    cup:'M4 2h8v2h3v4h-1v1h-3v1h-1v1H9v2h3v2H4v-2h3v-2H6v-1H5V9H2V8H1V4h3ZM4 5H2v2h1v1h1Zm8 0v3h1V7h1V5Z',
    play:'M2 2h12v1h1v10h-1v1H2v-1H1V3h1Zm1 2v8h10V4Zm3 1h2v1h2v1h1v2h-1v1H8v1H6Z',
    pass:'M6 1h4v2h4v12H2V3h4Zm1 1v2h2V2ZM6 6v3h4V6Zm-1 5v2h6v-2Z',
    people:'M6 2h4v4H6ZM1 5h3v4H1Zm11 0h3v4h-3ZM5 8h6v1h1v5H4V9h1ZM0 10h3v4H0Zm13 0h3v4h-3Z',
    film:'M1 4h4V3h5V2h5v3h-5v1H5v1h10v8H1Zm2 5v4h10V9Z',
    lock:'M5 1h6v1h1v2h1v3h1v8H2V7h1V4h1V2h1Zm1 2v1H5v3h6V4h-1V3Zm1 6v3h2V9Z'
  }
  return `<svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" fill-rule="evenodd" d="${paths[name]}"/></svg>`
}

// Stepped leaves and stem, mirrored at the opposite end of the label.
function laurel(){
  return `<svg class="laurel" viewBox="0 0 20 32" aria-hidden="true" shape-rendering="crispEdges">
    <path fill="#926034" d="M10 5h1v3H9v4H8v6h1v4h2v3h3v2h3v2h3v1h-4v-2h-4v-2H9v-3H7v-4H6v-8h1V8h2V5Z"/>
    <path fill="#d7a95f" d="M10 7V4h2V2h4v2h-2v2h-2v1ZM7 11H5V9H4V4h1v1h2v2h1v3H7Zm2 2v-3h2V9h4v2h-2v1h-2v1ZM6 18H4v-2H2v-5h1v1h2v2h1Zm3 0v-3h2v-1h3v2h-2v2ZM8 23H5v-1H3v-2H1v-2h3v1h2v1h2Zm2-1v-3h2v-1h2v3h-2v2Zm2 5H7v-1H5v-2h4v1h3Zm2-2v-3h2v1h1v4h-2v-2Z"/>
    <path fill="#fbe4a1" d="M12 2h3v1h-3zM4 5h1v3H4zM11 9h3v1h-3zM2 12h1v2H2zM11 14h2v1h-2zM2 18h2v1H2zM5 24h3v1H5z"/>
  </svg>`
}

function landingPage(host){
  const steps=[
    ['pass','Host Pass','Confirm your account.'],['cup','Set Lineup','Customize your awards.'],
    ['people','Nominate','Select your mutuals.'],['film','Broadcast','Reveal the winners.']
  ]
  const panel=(id,title,body)=>`<dialog class="fa-panel${id==='pass'?' fa-invite':''}" id="${id}" aria-labelledby="${id}-title">
    ${id==='pass'?`<div class="credential">${landingIcon('pass')}</div>`:''}
    <button type="button" class="dismiss" aria-label="Close">×</button><h2 id="${id}-title">${title}</h2>${body}</dialog>`
  return `<section class="hero">
    <div class="theater" role="img" aria-label="Gold camera trophy above red carpet steps, with photographers peeking from the curtains"><canvas width="320" height="244"></canvas></div>
    <div class="hero-copy"><div class="festival">${laurel()}<div class="eyebrow">The annual mutuals awards</div>${laurel()}</div>
    <h1>Finst<em>(A)</em>wards</h1>
    <p class="tagline">Your inner circle. In the spotlight.</p>
    <p class="description">An award show for those who made your finsta worth posting on.</p>
    <div class="invitations">
      <button class="fa-primary" data-panel="pass" aria-haspopup="dialog">${landingIcon('cup')}Host Your Ceremony <span aria-hidden="true">→</span></button>
      <button class="fa-secondary" data-action="demo">${landingIcon('play')}View Sample Show</button>
    </div></div>
  </section>
  <section class="guide" id="how-it-works" tabindex="-1"><h2>How it’s done in 4 steps</h2>
    <ol>${steps.map(([icon,title,description])=>`<li class="fa-panel"><span>${landingIcon(icon)}</span><div><h3>${title}</h3><p>${description}</p></div></li>`).join('')}</ol>
  </section>
  ${panel('pass','Host Pass',`<p>Enter your Instagram username or profile link.</p>
      <form id="lobby-form">${handleField('Instagram username','lobby-handle',host)}
      <button class="fa-primary">Continue &nbsp; →</button></form>
      ${host?button('discard','Clear private draft'):''}${note}`)}
  ${panel('awards','The awards','<p>Choose from these six awards or write your own.</p><ol>'+categories.map(([title])=>'<li>'+title+'</li>').join('')+'</ol>')}
  ${panel('privacy','Privacy','<p>Your ceremony draft stays in this browser tab. Screenshots and recordings are processed on your device. You can save approved profiles in your browser and clear them in the import dialog.</p><p>Vercel Web Analytics counts visits and page views on the hosted site. Your photos, nominees and award choices stay out of analytics.</p><p>Account lookups send the username to the server. If configured, the server can check eligible profiles with Instagram. Sharing results is up to you.</p>')}
  ${panel('faq','FAQ','<h3>Who can I nominate?</h3><p>Add friends manually or import a list. Choose one to four nominees per award. Friends can appear in several categories.</p><h3>Who picks the winners?</h3><p>You choose a winner for each award and can write a personal caption before the show.</p><h3>What does the sample show include?</h3><p>Watch a complete ceremony with fictional profiles and stats.</p>')}`
}

function mountLanding(){
  const mast=document.querySelector('.mast')
  const links=document.createElement('nav')
  links.className='public-links'
  links.setAttribute('aria-label','About the ceremony')
  links.innerHTML='<a href="#how-it-works">How It Works</a>'+['Awards','Privacy','FAQ'].map(name=>
    `<button data-panel="${name.toLowerCase()}" aria-haspopup="dialog">${name}</button>`).join('')
  mast.insertBefore(links,mast.querySelector('.private'))
  for(const trigger of document.querySelectorAll('.landing [data-panel]')){
    trigger.onclick=()=>{
      const panel=document.getElementById(trigger.dataset.panel)
      panel.showModal()
      panel.querySelector('input')?.focus()
    }
  }
  for(const modal of app.querySelectorAll('dialog')){
    modal.querySelector('.dismiss').onclick=()=>modal.close()
  }
  const stage=app.querySelector('.theater')
  const canvas=stage.querySelector('canvas')
  const trophy=pixelSprites.trophy
  const paint=()=>{if(canvas.isConnected)drawLobbyStage(canvas,trophy)}
  if(trophy.naturalWidth)paint()
  else trophy.addEventListener('load',paint,{once:true})
  return schedulePressFlashes(stage)
}
// Static pixel scenery at its own resolution. No ceremony renderer or frame loop.
function drawLobbyStage(canvas,trophy){
  const c=canvas.getContext('2d'),cx=164
  c.imageSmoothingEnabled=false
  const box=(x,y,w,h,color)=>{
    c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
  }
  function oval(x,y,w,h,color){
    for(let j=-h;j<=h;j++){
      const a=Math.round(w*Math.sqrt(1-j*j/(h*h)))
      box(x-a,y+j,2*a+1,1,color)
    }
  }
  const {shade,brass}=velvetPalette()
  drawVelvet(box,oval,cx,shade,brass,()=>{
    box(0,198,320,46,'#25121b')
    for(let k=0;k<9;k++)oval(cx,213,152-k*12,31-k*3,'#f3943d0d')
    drawPress(box,oval)
  })
  // Overhead cone with terraced penumbra and a central pool of light.
  for(let y=0;y<214;y++){
    const r=34+y*.41
    for(let k=0;k<9;k++){
      const half=Math.round(r*(1.14-.083*k))
      box(cx-half,y,2*half,1,'#ffca7508')
    }
    box(cx-r,y,2*r,1,y<40?'#ffe1a325':'#ffe09b13')
  }
  for(let k=0;k<8;k++)oval(cx,147,92-k*9,87-k*7,'#ffac4109')
  oval(cx,210,111,14,'#ffcb6444')
  // Foreshortened marble stairs and a continuous woven runner.
  for(let i=0;i<4;i++){
    const y=184+i*16, w=59+i*12
    for(let j=0;j<16;j++){
      const span=w+Math.min(j,7)
      const carpet=span-14
      const lit=j<8
      box(cx-span,y+j,span*2,1,j===8?'#ffe7b1':lit?'#dfb68c':j===9?'#b58465':'#775046')
      box(cx-carpet,y+j,carpet*2,1,j===8?'#d25547':lit?'#9e2336':j===9?'#4a1323':'#691429')
      for(const sign of [-1,1]){
        box(cx+sign*(carpet-4),y+j,2,1,lit?brass[3]:brass[1])
        box(cx+sign*(carpet-7),y+j,1,1,lit?brass[2]:brass[0])
      }
    }
  }
  // Velvet ropes sag between successive brass posts.
  for(const sign of [-1,1]){
    const posts=[[85,195,36],[108,211,44],[139,235,57]]
    for(let i=1;i<posts.length;i++){
      const [a,y,h]=posts[i-1],[b,z,k]=posts[i]
      for(let d=a;d<b;d++){
        const u=(d-a)/(b-a),top=y-h+(z-k-y+h)*u+u*(1-u)*56+3
        const x=cx+sign*d
        box(x,top,1,5,'#390d1b');box(x,top,1,3,'#8b1b30');box(x,top,1,1,'#d4524d')
      }
    }
    for(const [d,y,h] of posts){
      const x=cx+sign*d,r=Math.round(h/12)
      oval(x,y+2,r*2+2,3,'#1d0e16')
      oval(x,y,r*2,3,brass[1]);oval(x,y-1,r*2-1,2,brass[3])
      box(x-2,y-h,5,h,brass[0]);box(x-1,y-h,3,h,brass[2]);box(x-1,y-h,1,h,brass[4])
      for(const j of [y-h+5,y-5]){box(x-3,j,7,3,brass[1]);box(x-3,j,7,1,brass[3])}
      oval(x,y-h,r,r,brass[1]);oval(x-1,y-h-1,r-1,r-1,brass[3]);box(x-2,y-h-2,2,2,brass[4])
    }
  }
  oval(cx,189,49,4,'#3a1020')
  oval(cx,189,45,2,'#1c0e15')
  c.drawImage(trophy,cx-56,44,112,146)
  // Inset plaque on the pedestal face, using a tiny engraved alphabet.
  box(cx-41,164,82,20,'#342330')
  box(cx-41,164,82,1,'#81534a')
  box(cx-37,167,74,16,'#201421')
  box(cx-36,167,72,14,'#ffe09a')
  box(cx-35,168,70,13,'#be813e')
  box(cx-35,168,70,11,'#efbc6d')
  box(cx-35,168,70,4,'#f5cc82')
  for(const x of [cx-34,cx+32])for(const y of [169,176]){
    box(x,y,2,2,'#a86b38');box(x,y,1,1,'#ffeab0')
  }
  const letters={
    F:[15,8,8,14,8,8,8],i:[1,0,1,1,1,1,1],n:[0,0,14,9,9,9,9],
    s:[0,0,7,8,6,1,14],t:[2,2,7,2,2,2,1],'(':[1,2,2,2,2,2,1],
    A:[4,10,17,17,31,17,17],')':[2,1,1,1,1,1,2],w:[0,0,17,17,21,21,10],
    a:[0,0,14,1,15,9,15],r:[0,0,5,6,4,4,4],d:[1,1,7,9,9,9,7]
  }
  let cursor=cx-28
  for(const glyph of 'Finst(A)wards'){
    const rows=letters[glyph],width=Math.floor(Math.log2(Math.max(...rows)))+1
    rows.forEach((bits,j)=>{
      for(let i=0;i<width;i++)if(bits&(1<<(width-1-i)))box(cursor+i,170+j,1,1,'#673820')
    })
    cursor+=width+1
  }
  function star(x,y,r){
    oval(x,y,r+2,r+2,'#ffc9441a')
    box(x-r,y,r*2+1,1,'#ffce76');box(x,y-r,1,r*2+1,'#ffce76')
    if(r>3)box(x-1,y-1,3,3,'#ffe991')
    box(x,y,1,1,'#fffde6')
  }
  for(const s of [[85,68,2],[96,114,3],[119,57,5],[228,78,3],[235,117,3],[212,136,2],[196,56,2]])star(...s)
  for(const [x,y] of [[99,47],[80,97],[62,117],[78,127],[236,55],[257,91],[225,112],[103,140],[208,40],[246,148],[231,94],[91,86],[265,113]]){
    const tilt=x%2===0?1:-1
    for(let j=0;j<(y%3?2:4);j++)box(x+tilt*j,y+j,2,2,brass[j===1?3:2])
  }
}

// The side drapes and ropes are painted over these two static figures.
// Each hot shoe has one position shared by the camera and its flash.
const pressCameras = [{x:49,y:147},{x:278,y:142}]
function drawPress(box,oval){
  const coat='#100e19', lapel='#241b29', edge='#473040', rim='#83503d'
  const hair='#1d131d', black='#100c15'
  // Left: swept hair, leaning in, raised shutter elbow and pale shirt cuff.
  for(let j=0;j<46;j++){
    const width=Math.round(33-j*.39-Math.max(0,j-25)*.29)
    box(21,151+j,width,1,coat)
    box(20+width,151+j,1,1,lapel)
  }
  oval(40,141,10,11,hair)
  oval(39,138,9,7,'#35202a')
  box(35,131,9,1,rim);box(43,132,4,1,'#a76746')
  box(46,133,3,2,'#613a33');box(40,134,5,2,'#492831')
  oval(42,145,7,9,'#955036')
  box(38,140,9,5,'#c17c53');box(35,139,3,9,hair)
  box(38,151,6,5,'#774032')
  box(37,154,8,3,'#cba389');box(39,156,4,3,lapel)
  for(let j=0;j<12;j++){
    box(33+Math.floor(j/2),154+j,4,1,lapel)
    box(41+Math.floor(j/3),157+j,2,1,edge)
  }
  oval(53,161,5,8,coat);box(48,160,7,9,lapel)
  box(49,157,7,3,'#dbb296');box(55,160,2,5,edge)
  oval(33,156,5,8,lapel);box(32,150,5,4,'#caa588')

  // Right: higher viewpoint, rounded curls and a tucked supporting arm.
  for(let j=0;j<51;j++){
    const x=271+Math.round(j*.31+Math.max(0,j-27)*.32)
    box(x,146+j,32,1,coat)
    box(x,146+j,2,1,lapel)
  }
  oval(288,136,11,12,black)
  for(const [x,y,r] of [[279,132,4],[282,129,4],[287,128,5],[292,130,5],[296,135,5]]){
    oval(x,y,r,r,'#482a27');oval(x+1,y+1,r,r,hair)
  }
  box(280,126,3,1,rim);box(285,123,4,1,rim)
  oval(286,140,8,9,'#814636')
  box(281,133,10,5,'#ae6544');box(291,135,3,8,hair)
  box(283,147,7,5,'#754130');box(282,150,9,2,'#d2aa86')
  box(284,151,4,4,black)
  for(let j=0;j<14;j++){
    box(291-Math.floor(j*.67),150+j,4,1,edge)
    box(290-Math.floor(j*.67),150+j,1,1,lapel)
  }
  oval(273,157,6,9,coat);box(268,153,3,8,lapel)
  box(270,151,6,2,'#d9ac86');box(290,147,5,6,lapel)

  for(const [index,{x,y}] of pressCameras.entries()){
    const light=index?'#e29b6e':'#f2ad79',skin=index?'#ac644a':'#c57b58',shadow='#774037'
    // DSLR body, speedlight, focus ring and lens reflections.
    box(x-10,y-5,20,12,black);box(x-8,y-6,15,2,'#3e3541')
    box(x-3,y-8,6,4,'#292631');box(x-4,y-13,8,6,black)
    box(x-3,y-12,6,4,'#75616a');box(x-2,y-11,4,2,'#fbe2b4')
    box(x-9,y-4,17,1,'#8d7a73');box(x-9,y-3,4,7,'#36313b')
    box(x+5,y-3,4,7,'#2d2832');box(x+6,y-2,2,1,'#d7ab74')
    oval(x,y,6,6,black);oval(x,y,5,5,'#85746b')
    oval(x,y+1,5,4,'#433c46');oval(x,y,4,4,'#141521')
    oval(x,y,3,3,'#2d3448');oval(x,y,2,2,'#10111b')
    box(x-2,y-3,3,1,'#8297a1');box(x-2,y-2,1,1,'#fbebd1')
    box(x+2,y+1,1,2,'#52677d')
    // One index finger on the release, the other palm under the lens.
    const dir=index?1:-1
    const grip=x+dir*10, palm=x-dir*5
    oval(grip,y+1,3,5,shadow);box(grip-2,y-3,5,7,skin)
    box(grip-2,y-4,4,2,light);box(grip-dir*3-1,y-5,3,2,skin)
    box(grip-2,y,4,1,shadow);box(grip-1,y+2,3,1,shadow)
    oval(palm,y+7,4,3,shadow);box(palm-3,y+6,7,3,skin)
    box(palm-2,y+5,5,1,light);box(palm-dir*3,y+2,2,4,skin)
    box(palm-1,y+7,4,1,shadow)
  }
}

// One tiny opacity animation per shutter release. Nothing repaints the stage.
function schedulePressFlashes(stage){
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  if(document.documentElement.classList.contains('reduce'))return
  let last=-Infinity
  const stops=pressCameras.map(({x,y})=>{
    const star=document.createElement('canvas')
    star.width=star.height=19
    star.className='press-flash'
    star.setAttribute('aria-hidden','true')
    star.style.left=(x+.5)/320*100+'%'
    star.style.top=(y-9.5)/244*100+'%'
    const c=star.getContext('2d')
    for(let i=-9;i<=9;i++){
      c.fillStyle=Math.abs(i)<5?'#fffada':'#ffdb8fc0'
      c.fillRect(9+i,9,1,1);c.fillRect(9,9+i,1,1)
      if(Math.abs(i)<6){
        c.fillRect(9+i,9+i,1,1);c.fillRect(9-i,9+i,1,1)
      }
    }
    c.fillStyle='#fff9dc';c.fillRect(7,7,5,5)
    stage.append(star)
    let timer,burst
    function schedule(){
      timer=setTimeout(()=>{
        if(!stage.isConnected || motion.matches || document.hidden)return
        if(performance.now()-last>1200 && !document.querySelector('dialog[open]')){
          last=performance.now()
          burst=star.animate([{opacity:1},{opacity:0}],{duration:185,easing:'ease-out'})
        }
        schedule()
      },3600+Math.random()*6400)
    }
    function stop(){clearTimeout(timer);burst?.cancel()}
    function sync(){
      stop()
      if(!motion.matches && !document.hidden)schedule()
    }
    motion.addEventListener('change',sync)
    document.addEventListener('visibilitychange',sync)
    sync()
    return ()=>{
      stop()
      motion.removeEventListener('change',sync)
      document.removeEventListener('visibilitychange',sync)
    }
  })
  return ()=>stops.forEach(stop=>stop())
}

// Static UI scenery. Leave the central field quiet for the host credential.
function velvetPalette(){
  const reds=['#180e19','#240e1b','#310e20','#400f23','#531227','#6b192b','#852233','#a1313d','#bc4644']
  const brass=['#50232a','#8d4e29','#c78841','#eeb965','#fff0b0']
  const shade=(n)=>reds[Math.max(0,Math.min(8,Math.floor(n)))]
  return {shade,brass}
}

function drawVelvet(box,oval,cx,shade,brass,drawBehind){
  for(let x=0;x<320;x++){
    const fold=Math.sin(x*.41+Math.sin(x*.15))+.37*Math.cos(x*1.19)
    box(x,0,1,200,shade(2.5+fold*1.68))
  }
  drawBehind()
  for(const sign of [-1,1]){
    const side=(d,y,w,h,col)=>box(cx+sign*d-(sign<0?w:0),y,w,h,col)
    for(let y=0;y<211;y++){
      const edge=Math.round(y<130?79+54*Math.sin(y/130*1.57):133-22*((y-130)/81)**1.6)
      for(let d=edge;d<=164;d++){
        const u=(d-edge)/(174-edge)
        const v=3.85+2.7*Math.cos(30*u-.6)+.8*Math.sin(57*u)-u*2+Math.sin(y*.024)-1.3*Math.exp(-((y-129)**2)/280)
        side(d,y,1,1,shade(v+(y>119&&y<142?-1:0)))
      }
      side(edge,y,1,1,'#a25738')
      side(edge+2,y,1,1,'#5d2026')
    }
    for(let d=129;d<165;d++){
      const y=124+Math.round(5*Math.sin((d-129)/14))
      side(d,y,1,6,brass[1]);side(d,y,1,2,brass[3]);side(d,y+4,1,1,brass[2])
    }
    side(131,129,2,16,brass[2])
    for(let j=0;j<9;j++)side(131-Math.floor(j/4),145+j,3+2*Math.floor(j/4),1,brass[j%3?2:1])
    oval(cx+sign*132,144,2,3,brass[3])
  }
  // Scalloped valance with folds following the arc of each swag.
  for(const [mid,r,drop] of [[24,51,36],[304,51,36],[82,51,31],[246,51,31],[164,56,39]]){
    for(let x=-r;x<=r;x++){
      const h=Math.round(drop*Math.sqrt(1-(x/r)**2))
      for(let y=0;y<h;y++){
        const u=y/(h+5)
        box(mid+x,y,1,1,shade(3.3+2.5*Math.sin(22*u-.5)+u*1.65-1.4*Math.abs(x/r)+.36*Math.cos(x*.46)))
      }
      box(mid+x,h,1,3,'#421a20')
      box(mid+x,h,1,1,Math.abs(x)%7<2?brass[3]:brass[2])
      if(x%7===0)box(mid+x,h+1,1,2,brass[2])
    }
  }
}

// Use the same pixel folds, valance stitching and brass tassels as the lobby.
// Only the wings are visible. The center is left open for the credential.
function drawHostWings(canvas){
  const c=canvas.getContext('2d')
  c.imageSmoothingEnabled=false
  const fabric=document.createElement('canvas')
  fabric.width=328;fabric.height=212
  const ink=fabric.getContext('2d')
  const rect=ctx=>(x,y,w,h,col)=>{
    ctx.fillStyle=col;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
  }
  const paint=rect(ink),box=rect(c)
  const oval=(x,y,w,h,color)=>{
    for(let j=-h;j<=h;j++){
      const a=Math.round(w*Math.sqrt(1-j*j/(h*h)))
      paint(x-a,y+j,2*a+1,1,color)
    }
  }
  const {shade,brass}=velvetPalette()
  drawVelvet(paint,oval,164,shade,brass,()=>ink.clearRect(0,0,328,212))
  // The backstage floor starts behind the curtain hem. Pool light near the credential.
  for(let x=0;x<560;x++){
    const fold=Math.sin(x*.27+Math.sin(x*.08))+.35*Math.sin(x*.58)
    box(x,0,1,244+Math.round(fold*1.6),shade(1.7+fold))
  }
  c.save()
  c.translate(280,271)
  c.scale(7,1)
  const pool=c.createRadialGradient(0,0,0,0,0,31)
  pool.addColorStop(0,'#794322')
  pool.addColorStop(.65,'#422519')
  pool.addColorStop(1,'#160d13')
  box(-40,-30,80,62,pool)
  c.restore()
  for(let side=0;side<2;side++){
    c.save()
    if(side){c.translate(560,0);c.scale(-1,1)}
    // Keep the full swag over the lamp. Drop the side folds onto the stage floor.
    c.globalAlpha=.62
    c.drawImage(fabric,0,0,164,211,-8,-8,184,278)
    c.drawImage(fabric,111,0,53,46,165,-11,115,46)
    c.globalAlpha=1
    for(let x=0;x<52;x++){
      const hem=259+Math.round(8*Math.sin(x*.16)**2+4*Math.cos(x*.4))
      box(x,hem,1,271-hem,'#190e16')
    }
    // Suspended spot with metal yoke, amber Fresnel lens and a splayed beam.
    for(const [cx,cy,size] of [[98,48,1],[204,32,.58]]){
      c.save()
      c.translate(cx,cy)
      c.scale(size,size)
      box(-12,-62,3,49,'#160d14');box(-11,-62,1,47,'#513233')
      for(let y=0;y<15;y++){
        const left=-19+Math.abs(6-y)
        box(left,y-20,15,1,'#110b12')
        box(left+2,y-20,2,1,'#422930')
        box(left+6,y-20,5,1,'#291920')
      }
      for(let i=-9;i<=9;i++){
        const h=Math.round(Math.sqrt(81-i*i)*.7)
        box(i,-i*.75-h,1,2*h+1,'#160e15')
        if(h>2)box(i,-i*.75-h+2,1,2*h-3,'#815030')
        if(h>3)box(i,-i*.75-h+3,1,2*h-5,'#f4bf66')
      }
      for(let y=0;y<168;y++){
        c.globalAlpha=(1-y/168)*(size===1 ? .14 : .065)
        box(-6+y*.48,5+y,14+y*.95,1,'#ffbf54')
        box(-3+y*.62,5+y,9+y*.61,1,'#ffc56a44')
      }
      c.restore()
    }
    const stars=side?[[140,47,3],[77,85,1],[113,69,2],[85,186,4],[95,201,1],[65,113,1]]:[[140,57,4],[79,98,2],[114,138,1],[64,145,4],[101,202,2],[86,232,1],[115,183,2],[155,43,1]]
    for(const [x,y,r] of stars){
      box(x-r,y,r*2+1,1,'#e9a857');box(x,y-r,1,2*r+1,'#ffe89e')
      if(r>=3)box(x-1,y-1,3,3,'#e7a456')
      box(x,y,1,1,'#fff8bd')
    }
    c.restore()
  }
}
