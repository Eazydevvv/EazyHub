import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import ts from "typescript";

const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024});
const tracked=git("ls-files","-z").split("\0").filter(Boolean);
let issues=0;
for (const path of tracked) {
  const flagged=/(^|\/)(\.env($|\.)|firebase-admin\/|[^/]*(-admin|adminsdk[^/]*|service[-_]?account[^/]*|credentials)\.json$)|\.(zip|key|p12|pem|pfx)$/i.test(path);
  const file=join(process.cwd(),path);
  const code=existsSync(file)&&/\.(tsx?|[cm]?js|json|txt|md|ya?ml|css|html|jsx)$/i.test(path)?readFileSync(file,"utf8"):"";
  if (flagged || /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----|\bsk_(?:test|live)_[a-zA-Z0-9]{28,}|sk-proj-[\w-]{30,}|NEXT_PUBLIC_\w*(?:SECRET|PRIVATE_KEY|ADMIN_SERVICE_ACCOUNT_JSON)\s*=/.test(code)) {
    console.error("Review before pushing:",path);
    issues++;
  }
}
if(issues) throw Error("Review the listed files locally. Do not share secrets.");
const mod={exports:{}};
const source=readFileSync("lib/paystack-config.ts","utf8");
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
const env={NODE_ENV:"production",PAYSTACK_MODE:"test",EAZYHUB_APP_ORIGIN:"http://localhost:3000"};
new Function("exports","require","process",compiled.outputText)(mod.exports,name=>name==="server-only"?{}:createRequire(import.meta.url)(name),{env});
assert.equal(mod.exports.callbackOrigin(),null);
env.EAZYHUB_APP_ORIGIN="https://www.geteazyhub.com.ng";
assert.equal(mod.exports.callbackOrigin(),env.EAZYHUB_APP_ORIGIN);
console.log("PASS local file checks and callback logic. Hosting settings, Git history and live DNS require separate checks.");
