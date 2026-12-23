const manual={async lookup(){return null},async followers(){return {source:'import'}}}
const {META_ACCESS_TOKEN:token,META_GRAPH_VERSION:version,META_IG_USER_ID:owner}=process.env
async function portrait(src,signal){
  if(!src)return ''
  const url=new URL(src)
  if(url.protocol!=='https:'||url.port||!/(^|\.)(cdninstagram\.com|fbcdn\.net)$/.test(url.hostname))return ''
  const r=await fetch(url,{signal,redirect:'error'})
  const type=r.headers.get('content-type')?.split(';')[0]
  if(!r.ok||!['image/jpeg','image/png','image/webp'].includes(type))return ''
  let size=0
  const chunks=[]
  for await(const chunk of r.body){
    size+=chunk.length
    if(size>512000)return ''
    chunks.push(chunk)
  }
  return 'data:'+type+';base64,'+Buffer.concat(chunks).toString('base64')
}
const meta={...manual,async lookup(handle,signal){
  const url=new URL('https://graph.facebook.com/'+version+'/'+owner)
  url.searchParams.set('fields','business_discovery.username('+handle+'){username,name,profile_picture_url,followers_count}')
  const r=await fetch(url,{headers:{Authorization:'Bearer '+token},redirect:'error',signal})
  if(!r.ok)throw Error('provider')
  const p=(await r.json()).business_discovery
  if(p?.username?.toLowerCase()!==handle)return null
  return {handle,name:String(p.name||'').slice(0,65),count:Number.isSafeInteger(p.followers_count)?p.followers_count:null,
    photo:await portrait(p.profile_picture_url,signal).catch(()=>'')}
}}
const provider=token&&/^v\d{1,3}\.\d+$/.test(version)&&/^\d+$/.test(owner)?meta:manual
const cache=new Map()
let reset=0,requests=0
module.exports=async function instagramRoute(req,res){
  const source=provider
  function send(status,data={}){
    res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'})
    res.end(JSON.stringify(data))
  }
  if(req.method!=='POST')return send(405)
  if(!req.headers.host||req.headers.origin!=='https://'+req.headers.host||req.headers['content-type']!=='application/json')return send(403)
  const now=Date.now()
  if(now>=reset){requests=0;reset=now+60000}
  if(++requests>30)return send(429)
  if(Number(req.headers['content-length'])>256)return send(413)
  let handle
  try{
    let body=req.body
    if(body===undefined){
      body=''
      for await(const chunk of req){
        body+=chunk
        if(body.length>256)return send(413)
      }
    }
    if(Buffer.isBuffer(body))body=body.toString()
    if(typeof body==='string')body=JSON.parse(body)
    if(Buffer.byteLength(JSON.stringify(body))>256)return send(413)
    handle=body.handle
  }catch{return send(400)}
  if(typeof handle!=='string'||!/^(?!\.)(?!.*\.\.)(?!.*\.$)[a-z0-9._]{1,30}$/.test(handle))return send(400)
  if(source===manual)return send(200,{status:'manual',followers:await source.followers()})
  if(cache.get(handle)?.until>now)return send(200,cache.get(handle).data)
  try{
    const signal=AbortSignal.timeout(6000)
    const profile=await source.lookup(handle,signal)
    const data={status:profile?'found':'unavailable',profile,followers:await source.followers(handle,signal)}
    if(cache.size>=24)cache.delete(cache.keys().next().value)
    const entry={data,until:now+120000}
    cache.set(handle,entry)
    setTimeout(()=>{if(cache.get(handle)===entry)cache.delete(handle)},120000).unref()
    return send(200,data)
  }catch{return send(503)}
}
