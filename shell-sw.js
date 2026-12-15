// Store only content-addressed public HTML. Never retain launch URLs or API responses.
const version=new URL(self.location.href).searchParams.get('v')
if(!/^[a-f0-9]{12}$/.test(version))throw Error('Invalid release')
const path=new URL('yamato-'+version+'.html',self.registration.scope).pathname,bucket='yamato-shell-'+version
async function prime(){
 const response=await fetch(path,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'})
 if(!response.ok||!response.headers.get('content-type')?.startsWith('text/html'))throw Error('Missing shell')
 const digest=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer())
 const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')
 if(!hash.startsWith(version))throw Error('Unexpected release')
 const cache=await caches.open(bucket)
 await cache.put(path,response)
 await self.skipWaiting()
}
self.addEventListener('install',e=>e.waitUntil(prime()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await self.clients.claim()
 for(const key of await caches.keys())if(key.startsWith('yamato-shell-')&&key!==bucket)await caches.delete(key)
})()))
self.addEventListener('fetch',e=>{
 const req=e.request
 if(req.method!=='GET'||req.mode!=='navigate')return
 const url=new URL(req.url)
 if(url.origin!==self.location.origin||url.pathname!==path)return
 e.respondWith((async()=>{
  const hit=await caches.match(path,{cacheName:bucket}).catch(()=>null)
  if(hit)return hit
  return fetch(req)
 })())
})
