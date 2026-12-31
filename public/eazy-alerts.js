// Notification-only worker. No requests, pages or checkout data are intercepted.
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
async function destination(channel){
  if(!/^[a-f0-9]{64}$/.test(channel))return;
  const cache=await caches.open("eh-push-devices");
  const stored=await cache.match("/_device/"+channel);
  if(!stored)return;
  const row=await stored.json();
  if(row.expires<Date.now()){await cache.delete("/_device/"+channel);return}
  if(row.path==="/admin"||row.path==="/dashboard"||/^\/orders#[0-9a-f]{32}$/.test(row.path))return row.path;
}
self.addEventListener("push",event=>event.waitUntil((async()=>{
  const d=event.data?.json()?.data;
  if(d?.type!=="eh-alert")return;
  const path=await destination(d.channel);
  if(!path)return;
  const tabs=await self.clients.matchAll({type:"window",includeUncontrolled:true});
  for(const tab of tabs)tab.postMessage({type:"eh-refresh",channel:d.channel});
  await self.registration.showNotification("EazyHub · "+d.title,{
    body:d.title==="Transfer reported"?"Verify the credit in your bank first.":"Tap to view the update privately.",
    tag:d.event,icon:"/eazyhub/apple-icon.png",data:{channel:d.channel,billing:d.path==="/dashboard/billing"}
  });
})()));
self.addEventListener("notificationclick",event=>{
  event.notification.close();
  const data=event.notification.data;
  event.waitUntil((async()=>{
    const path=await destination(data.channel);
    if(!path)return;
    const url=path==="/dashboard"?(data.billing?"/dashboard/billing":"/dashboard/orders"):path;
    await self.clients.openWindow(new URL(url,self.location.origin).href);
  })());
});
