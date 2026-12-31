const origin=process.env.EAZYHUB_APP_ORIGIN;
const key=process.env.ALERT_CRON_SECRET;
if(!origin||!/^https:\/\/[a-z0-9.-]+$/.test(origin)||!key||key.length<32)throw Error("Check EAZYHUB_APP_ORIGIN and ALERT_CRON_SECRET.");
const res=await fetch(origin+"/api/alerts",{method:"POST",redirect:"error",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({action:"run"})});
if(!res.ok||!(await res.json()).ok)throw Error("Check scheduled alerts configuration. HTTP "+res.status);
console.log("EazyHub alerts checked.");
