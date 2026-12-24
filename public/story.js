// All measurements are in final Story pixels. Only decorative layers use nearest-neighbor sampling.
let resultsFile=null
const storyCards=(()=>{
  const ivory='#fff1d7', gold='#f4cb88', muted='#dfbcae'
  const serif='"Lobby Bodoni",Georgia,serif',sans='"Lobby DM",sans-serif'
  function surface(w=1080,h=1920){
    const canvas=document.createElement('canvas')
    canvas.width=w;canvas.height=h
    return canvas.getContext('2d')
  }
  function rect(c,x,y,w,h,color){
    c.fillStyle=color;c.fillRect(x,y,w,h)
  }
  function gradient(c,x,y,w,h,colors){
    const g=c.createLinearGradient(x,y,x+w,y+h)
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
    return g
  }
  function metal(c,x,y,w,h){
    return gradient(c,x,y,w,h,['#a55826','#ffcc72','#fff1b4','#cf843a','#ffdc87','#b66931','#ffe59e'])
  }
  function glow(c,x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,color);g.addColorStop(1,'transparent')
    rect(c,x-r,y-r,2*r,2*r,g)
  }
  function star(c,x,y,r){
    glow(c,x,y,r*2,'#ffb24755')
    c.fillStyle='#ffe49c';c.beginPath()
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,b=i%2?r*.26:r
      c.lineTo(x+Math.cos(a)*b,y+Math.sin(a)*b)
    }
    c.closePath();c.fill()
  }
  function pixels(c,img,x,y,w,h){
    c.save();c.imageSmoothingEnabled=false;c.drawImage(img,x,y,w,h);c.restore()
  }
  function pair(c,x,y,gap,height,leaf){
    for(const sign of [1,-1]){
      c.save();c.translate(x,y);c.scale(sign,1)
      pixels(c,leaf,-gap-height*leaf.width/leaf.height,-height/2,height*leaf.width/leaf.height,height);c.restore()
    }
  }
  // A larger branch for the portrait, with distinct facets on the paired leaves.
  function garland(){
    const g=surface(46,92)
    const stem=new Path2D('M45 89 Q4 66 17 20 L23 9')
    g.strokeStyle='#ba7836';g.lineWidth=1.5;g.stroke(stem)
    function blade(x,y,angle,len){
      g.save();g.translate(x,y);g.rotate(angle);g.scale(len/10,len/16)
      g.fillStyle=gradient(g,0,-16,0,0,['#fff9bb','#ffde7a','#b45a19'])
      g.fill(new Path2D('M0 0 Q-9 -8 0 -16 Q8 -7 0 0'))
      g.fillStyle='#ffde8599';g.fill(new Path2D('M0 -1 L0 -15 Q-7 -6 0 -1'))
      g.restore()
    }
    blade(17,23,.51,20)
    for(const [x,y,a] of [[15,33,-.05],[14,45,-.12],[16,57,-.31],[21,68,-.5],[29,78,-.8],[40,86,-1.08]]){
      blade(x,y,a-.59,16);blade(x+1,y,a+1,14)
    }
    const bits=g.getImageData(0,0,46,92)
    for(let i=3;i<bits.data.length;i+=4)bits.data[i]=bits.data[i]>80?255:0
    g.putImageData(bits,0,0)
    return g.canvas
  }
  function backdrop(c,group){
    rect(c,0,0,1080,1920,'#21060f')
    glow(c,520,980,1020,'#80192eab')
    const cloth=surface(328,212),{shade,brass}=velvetPalette()
    drawVelvet((...args)=>rect(cloth,...args),(x,y,w,h,t)=>rect(cloth,x-w,y-h,w*2,h*2,t),
      164,shade,brass,()=>cloth.clearRect(0,0,328,212))
    cloth.globalCompositeOperation='destination-in'
    rect(cloth,0,0,328,212,gradient(cloth,0,0,0,212,group?['white','white','white','white','white','#ffffff99']:['white','white','#ffffff66','transparent','transparent']))
    for(const side of [1,-1]){
      c.save()
      if(side<0){c.translate(1080,0);c.scale(-1,1)}
      c.save();c.imageSmoothingEnabled=false;c.globalAlpha=group?.85:.52
      c.drawImage(cloth.canvas,0,44,90,167,-85,0,group?358:373,group?1110:1400)
      c.restore()
      for(const top of [true,false]){
        c.save()
        if(!top){c.translate(0,1920);c.scale(1,-1)}
        const strength=top?(group?'#ffd89062':'#ffba4918'):'#feab4866'
        const length=top?885:442
        for(let y=0;y<length;y+=3){
          const mid=34+y*(top?.51:.36),spread=80+y*(top?.26:.16)
          c.globalAlpha=(1-y/length)**1.4
          rect(c,mid-spread,y,spread*2,3,gradient(c,mid-spread,y,spread*2,0,
            ['#ffb75e00',strength,strength,'#ffb75e00']))
        }
        c.restore()
      }
      c.restore()
    }
    if(group)for(const [x,y,r] of [[97,290,19],[973,327,22],[959,725,11],[981,607,6],[83,1120,13],[981,1251,13],[971,1304,7],[386,346,4],[692,351,4],[841,402,6],[80,202,4],[986,812,4]])star(c,x,y,r)
  }
  function frame(c){
    const edge=metal(c,0,0,870,1660)
    c.strokeStyle=edge
    for(const [inset,line] of [[24,6],[36,3]]){
      c.lineWidth=line;c.strokeRect(inset,inset,1080-inset*2,1920-inset*2)
    }
    for(const x of [0,1080])for(const y of [0,1920]){
      c.save();c.translate(x,y);c.scale(x?-1:1,y?-1:1)
      for(let i=0;i<4;i++)rect(c,36+i*9,63-i*9,10,10,'#e4aa57')
      rect(c,42,42,10,10,'#ffe7a1');rect(c,51,51,7,7,'#d39442')
      c.restore()
    }
  }
  function label(c,text,x,y,size,color=gold,face=sans,weight=500,spacing=0){
    c.save();c.fillStyle=color;c.font=weight+' '+size+'px '+face;c.textAlign='center'
    c.textBaseline='middle';c.letterSpacing=spacing+'px';c.fillText(text,x,y);c.restore()
  }
  // Fit whole graphemes even for long, unbroken handles and custom award titles.
  const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null
  function fit(c,text,width,height,size,face,weight=500,rows=1,spacing=0){
    const chars=segmenter?Array.from(segmenter.segment(text),s=>s.segment):Array.from(text)
    for(let n=size;n>=5;n--){
      const font=weight+' '+n+'px '+face
      c.font=font;c.letterSpacing=spacing+'px'
      let rest=chars.slice(),lines=[]
      while(rest.length&&lines.length<rows){
        let end=rest.length
        if(c.measureText(rest.join('')).width>width){
          if(rows===1)break
          let lo=0,hi=end
          while(hi-lo>1){
            const mid=(lo+hi)>>1
            if(c.measureText(rest.slice(0,mid).join('')).width<=width)lo=mid
            else hi=mid
          }
          if(!lo)break
          const gap=rest.lastIndexOf(' ',lo)
          end=gap>lo*.45?gap:lo
        }
        lines.push(rest.splice(0,end).join('').trim())
        while(rest[0]===' ')rest.shift()
      }
      if(!rest.length&&lines.length*n*1.16<=height){
        // Balance a short final line without splitting a word or losing text.
        if(lines.length===2&&lines.join(' ')===text){
          const words=text.split(' ')
          let best=Infinity
          for(let i=1;i<words.length;i++){
            const pair=[words.slice(0,i).join(' '),words.slice(i).join(' ')]
            const span=Math.max(...pair.map(l=>c.measureText(l).width))
            if(span<=width&&span<best){best=span;lines=pair}
          }
        }
        const w=Math.max(...lines.map(l=>c.measureText(l).width))
        c.letterSpacing='0px'
        return {width:w,paint(x,y,color,align='center'){
          c.save();c.font=font;c.fillStyle=color;c.textBaseline='middle';c.textAlign=align;c.letterSpacing=spacing+'px'
          lines.forEach((line,i)=>c.fillText(line,x,y+(i-(lines.length-1)/2)*n*1.16));c.restore()
        }}
      }
    }
    throw Error('Text cannot fit the Story')
  }
  function header(c,art,group){
    const y=group?116:126
    label(c,'THE ANNUAL MUTUALS AWARDS',540,y,group?28:29,gold,sans,650,3)
    for(const x of [205,815])rect(c,x,y-2,60,4,metal(c,x,y,66,0))
    pair(c,540,y,341,73,art.leaf)
    const em=group?94:115
    c.save();c.font='550 '+em+'px '+serif;c.letterSpacing=-(em*.045)+'px';c.fillStyle=ivory
    const a=c.measureText('Finst').width,b=c.measureText('wards').width,w=art.mark.width*em/48
    const x=(1080-a-b-w)/2,base=group?229:255
    c.fillText('Finst',x,base);pixels(c,art.mark,x+a,base-em,w,em*1.25);c.fillText('wards',x+a+w,base)
    c.restore()
    if(group){
      label(c,new Date().getFullYear()+' · ALL WINNERS',540,288,28,gold,sans,600,4)
      star(c,342,288,10);star(c,738,288,10)
    }
  }
  function footer(c,art,host){
    const base=host?1792:1818
    // Stepped runners, brass nosings and shadowed risers.
    for(let i=0;i<4;i++){
      const y=base-78+i*43,w=245+i*60
      if(i===3&&host)break
      for(let j=0;j<43;j++){
        const half=w+Math.min(16,j)*3.25
        rect(c,540-half,y+j,half*2,1,gradient(c,540-half,0,half*2,0,
          j===0?['#ae5726','#ffe788','#ad4224','#ffdc80','#ae5726']:j<15?['#4e1016','#a62123','#d83c2a','#a32122','#4e1016']:['#270813','#6e0c19','#72101b','#620b18','#250711']))
        for(const sign of [-1,1]){
          const x=Math.round((540+sign*(w*.78+Math.min(16,j)*2.65))/3)*3
          rect(c,x-7,y+j,14,1,j<15?'#ae4b29':'#893323')
          for(const d of [-6,5])rect(c,x+d,y+j,3,1,j<15?'#ffbe66':'#c16836')
        }
      }
      rect(c,540-w-52,y+15,2*w+104,3,'#ffac5559')
      rect(c,540-w-52,y+39,2*w+104,4,'#240415')
    }
    if(host){
      rect(c,150,base+43,780,57,gradient(c,0,base+43,0,57,['#6a0d18','#340812']))
      for(const x of [206,863])rect(c,x,base+43,10,57,metal(c,x,0,10,0))
    }
    glow(c,540,base-123,183,'#ffa93d40')
    pair(c,540,base-87,72,98,art.leaf)
    star(c,458,base-179,11);star(c,631,base-165,8)
    rect(c,446,base-7,188,10,'#210610')
    pixels(c,art.trophy,459,base-211,162,211)
    rect(c,478,base-40,124,31,'#341424')
    rect(c,481,base-37,118,25,metal(c,481,0,118,0))
    label(c,'Finst(A)wards',540,base-24,16,'#341420',sans,800)
    if(host)fit(c,'Hosted by @'+host,548,46,30,sans).paint(540,1840,ivory)
  }

  function portrait(c,img,crop,x,y,r){
    const step=r<100?7:3, radius=Math.ceil(r/step),d=radius*2
    const ring=surface(d,d)
    for(let j=0;j<d;j++)for(let i=0;i<d;i++){
      const a=i+.5-radius,b=j+.5-radius,t=radius-Math.hypot(a,b)
      if(t<0)continue
      const band=Math.sin(Math.atan2(b,a)*5+.6)*.5+.5
      const tone=['#975023','#d59444','#f9bb5f','#ffdb83','#fff2b3'][Math.round(band*4)]
      rect(ring,i,j,1,1,r<100?(t<.5?'#c48241':t<1.8?tone:'#945120'):(t<1?'#b97030':t<2?'#ffe8a3':t<radius*.055+2?tone:'#703318'))
    }
    pixels(c,ring.canvas,x-r,y-r,2*r,2*r)
    const inner=r-(r<100?14:17),diam=2*inner
    const {zoom=1,x:fx=50,y:fy=38}=crop||{}
    const side=Math.min(img.naturalWidth||img.width,img.naturalHeight||img.height)/zoom
    c.save();c.beginPath();c.arc(x,y,inner,0,2*Math.PI);c.clip()
    c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high'
    c.drawImage(img,((img.naturalWidth||img.width)-side)*fx/100,((img.naturalHeight||img.height)-side)*fy/100,side,side,x-inner,y-inner,diam,diam)
    c.restore()
  }
  function badge(c,y,n,leaf){
    pair(c,882,y,41,70,leaf)
    c.save();c.translate(855,y-10);c.beginPath()
    for(let i=0;i<10;i++){
      const a=Math.PI*i/5-Math.PI/2,r=i%2?7:15
      c.lineTo(r*Math.cos(a),r*Math.sin(a))
    }
    c.fillStyle=gold;c.fill();c.restore()
    label(c,n+'x',893,y-10,37,gold,sans,800)
    label(c,'WINNER',882,y+20,19,gold,sans,650,1)
  }
  function row(c,art,index,award,p,count,img,crop){
    const y=437+201*index,w=count>1?494:669
    portrait(c,img,crop,190,y,75)
    fit(c,award.label,w,56,31,sans,500,2).paint(291,y-59,gold,'left')
    fit(c,p.name||p.handle,w,69,53,serif,550,2).paint(291,y+1,ivory,'left')
    fit(c,'@'+p.handle,w,40,29,sans,450).paint(291,y+57,muted,'left')
    if(count>1)badge(c,y,count,art.leaf)
    for(let x=115;x<964;x+=16)rect(c,x,y+100,9,2,'#dda67469')
  }
  function crown(c){
    const g=surface(41,23)
    for(let i=0;i<41;i++){
      const t=Math.abs(i-20),y=Math.round(t<9?1+t*1.45:14-(t-9)*.85)
      const end=Math.min(22,Math.round((21-t)*3.4+4))
      if(end>y){
        rect(g,i,y,1,end-y,gradient(g,0,y,0,22-y,['#fff3b2','#ffc562','#af5626','#e59232']))
        rect(g,i,y,1,2,'#ffea98')
      }
    }
    for(const x of [2,20,38]){
      rect(g,x-1,x===20?0:4,3,4,'#ffe498')
      rect(g,x-2,x===20?1:5,4,2,'#ffe498')
    }
    rect(g,5,19,31,3,metal(g,5,0,31,0));rect(g,5,19,31,1,'#ffed97')
    rect(g,19,12,3,5,'#781b21');rect(g,18,13,5,3,'#781b21');rect(g,19,12,1,2,'#ffdf89')
    pixels(c,g.canvas,481,317,118,66)
  }
  function ribbon(c){
    const g=surface(144,27)
    for(let j=0;j<19;j++){
      const inset=Math.round((9-Math.abs(j-9))*.77)
      for(const x of [inset,116])rect(g,x,j+7,28-inset,1,gradient(g,0,7,0,19,['#ffe6a3','#e59e3a','#ac571a','#ffcc68']))
      rect(g,16,7+j,12,1,'#7b3619');rect(g,116,7+j,12,1,'#7b3619')
    }
    for(let i=19;i<125;i++){
      const y=Math.round(3*((i-72)/53)**2)
      rect(g,i,y,1,22,'#793412')
      rect(g,i,y,1,20,gradient(g,0,y,0,19,['#fff1a8','#ffcd63','#e59029']))
      rect(g,i,y+1,1,1,'#fff1b5');rect(g,i,y+18,1,1,'#f9be51')
    }
    pixels(c,g.canvas,252,903,576,108)
    label(c,'WINNER',540,956,46,'#4d101a',serif,850,9)
  }
  function individual(c,art,a,p,img,crop){
    glow(c,540,660,440,'#e0783830')
    portrait(c,img,crop,540,665,283)
    crown(c);pair(c,540,666,255,315,art.branch)
    star(c,256,419,24);star(c,824,419,24)
    ribbon(c)
    const icon=awardLibrary.find(it=>a.artId?it.id===a.artId:categoryKey(it.label)===categoryKey(a.label))
    const category=fit(c,a.label.toUpperCase(),675,92,39,sans,550,2,3)
    const start=540-(category.width+168)/2
    c.save();c.imageSmoothingEnabled=false
    if(icon)c.drawImage(art.icons,icon.cell*32,0,32,32,start,1050,80,80)
    else pixels(c,art.mark,start,1048,art.mark.width*1.38,83)
    c.restore()
    for(const x of [start+106,start+166+category.width])rect(c,x,1065,2,49,gold)
    category.paint(start+136+category.width/2,1090,gold)
    const caption=a.stat?.trim()
    const offset=caption?0:68
    fit(c,p.name||p.handle,915,146,88,serif,600,2).paint(540,1212+offset,ivory)
    fit(c,'@'+p.handle,890,54,38,sans).paint(540,1311+offset,muted)
    const rule=caption?1373:1493
    for(const x of [170,579])rect(c,x,rule,331,2,metal(c,x,0,331,0))
    star(c,540,rule,15)
    if(caption){
      c.save();c.translate(540,1476);c.transform(1,0,-.14,1,0,0)
      const quote='“'+caption+'”'
      const full=fit(c,quote,844,151,40,serif,500,4)
      full.paint(0,0,ivory);c.restore()
    }
  }
  async function resources(){
    const svg=laurel().replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="40" height="64" ')
    const [leaf,trophy,icons,display,body]=await Promise.all([
      imageFrom('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)),
      imageFrom(files.statuette),imageFrom('assets/lineup.png'),
      document.fonts.load('550 96px "Lobby Bodoni"'),document.fonts.load('500 32px "Lobby DM"')
    ])
    if(!display.length||!body.length)throw Error('Story fonts unavailable')
    return {leaf,branch:garland(),trophy,icons,mark:goldType(false)}
  }
  async function picture(model,p){
    const crop=portraitFor(model,p.handle)
    if(crop){
      try{return [await decodePortrait(await portraitFile(crop)),crop]}
      catch(error){
        const cached=portraitFrames.get(p.handle)?.main
        if(cached)return [cached,crop]
        throw error
      }
    }
    return [await imageFrom(p.photo||demoAvatar),null]
  }
  async function png(c,name){
    const blob=await new Promise(resolve=>c.canvas.toBlob(resolve,'image/png'))
    if(!blob)throw Error('Could not encode Story')
    return new File([blob],name,{type:'image/png'})
  }
  async function render(model,active,ready){
    const art=await resources()
    const all=surface(),one=surface()
    backdrop(all,true);header(all,art,true);footer(all,art,model.host.handle);frame(all)
    const wins=new Map()
    let failure
    model.awards.forEach((a,i)=>{
      if(!wins.has(a.winner))wins.set(a.winner,[])
      wins.get(a.winner).push(i)
    })
    // Decode one original at a time, including for winners with several awards.
    for(const [id,indices] of wins){
      if(!active())return
      const p=model.people[id]
      let photo
      try{photo=await picture(model,p)}catch(error){failure=error;continue}
      for(const i of indices){
        if(!active())return
        const a=model.awards[i]
        row(all,art,i,a,p,indices.length,...photo)
        backdrop(one,false);header(one,art,false);footer(one,art);frame(one)
        individual(one,art,a,p,...photo)
        try{ready(i,await png(one,'finstawards-'+p.handle+'-'+(i+1)+'.png'))}catch(error){failure=error}
      }
    }
    if(failure)throw failure
    if(active())ready('all',await png(all,'FinstAwards-winners.png'))
  }
  return {render}
})()

const downloads=new Map()
function clearStories(){
  for(const item of downloads.values())URL.revokeObjectURL(item.url)
  downloads.clear()
  resultsFile=null
  document.querySelector('.story-preview')?.close()
}
async function prepareStory(model){
  clearStories()
  const status=app.querySelector('#story-status')
  const controls=app.querySelectorAll('[data-action="share"],[data-action="save-all"],[data-action^="download:"],[data-action^="preview-story:"]')
  controls.forEach(b=>b.disabled=true)
  const active=()=>status.isConnected
  try{
    await storyCards.render(model,active,(key,file)=>{
      if(!active())return
      downloads.set(String(key),{file,url:URL.createObjectURL(file)})
      if(key==='all')resultsFile=file
      const selector=key==='all'?'[data-action="share"],[data-action="save-all"]':'[data-action="download:'+key+'"]'
      app.querySelectorAll(selector+',[data-action="preview-story:'+key+'"]').forEach(b=>b.disabled=false)
    })
    if(active())status.textContent='Preview a card or save the full-size PNG.'
  }catch(error){
    if(!active())return
    console.error('Story preparation failed',error)
    status.textContent='Some cards could not be prepared. '
    const retry=document.createElement('button')
    retry.textContent='Try again';retry.onclick=()=>{status.textContent='Preparing cards…';prepareStory(model)}
    status.append(retry)
  }
}
function download(key){
  const item=downloads.get(key)
  if(!item)return
  const link=document.createElement('a')
  link.href=item.url;link.download=item.file.name
  document.body.append(link);link.click();link.remove()
}
function previewStory(key){
  const item=downloads.get(key)
  if(!item)return
  const dialog=document.createElement('dialog')
  dialog.className='story-preview'
  dialog.setAttribute('aria-label','Story preview')
  dialog.innerHTML='<img alt="Winner Story"><div class="row"><button>Close</button><button class="primary">Save PNG</button></div>'
  dialog.querySelector('img').src=item.url
  dialog.querySelector('button').onclick=()=>dialog.close()
  dialog.querySelector('.primary').onclick=()=>download(key)
  dialog.onclose=()=>dialog.remove()
  document.body.append(dialog);dialog.showModal()
}
async function shareResults(native){
  if(!resultsFile)return
  const payload={files:[resultsFile]}
  if(native&&navigator.share&&navigator.canShare?.(payload)){
    try{await navigator.share(payload);return}
    catch(err){if(err.name==='AbortError')return}
  }
  download('all')
}
