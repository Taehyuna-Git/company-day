import miniflare from 'miniflare';
const {Miniflare,convertV4MiniflareOptions,Response:RuntimeResponse}=miniflare;
import fs from 'node:fs/promises';
import ts from 'typescript';
import assert from 'node:assert/strict';
const origin='https://companyday.example',upstream='https://example.supabase.co';
const source=ts.transpileModule(await fs.readFile('cloudflare/account-api.ts','utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
let upstreamCalls=0;
// The v5 conversion API keeps this runtime test independent of removed fetchMock.
const runtime=new Miniflare(convertV4MiniflareOptions({modules:true,compatibilityDate:'2026-05-15',
 outboundService:async request=>{assert.equal(request.url,upstream+'/functions/v1/anniversary-mail/email/confirm');assert.equal(request.method,'POST');upstreamCalls++;return new RuntimeResponse(JSON.stringify({error:'verified account required'}),{status:401})},
 bindings:{PUBLIC_SITE_URL:origin,SUPABASE_URL:upstream,SUPABASE_PUBLISHABLE_KEY:'test-public-key'},script:source+'\nexport default {fetch:accountApi};'}));
const options=()=>({method:'POST',headers:{Origin:origin,Authorization:'Bearer invalid-test-token'},body:'{"token":"invalid"}'});
try{
  const response=await runtime.dispatchFetch(origin+'/api/account/email/confirm',options());
  assert.equal(response.status,401);assert.equal((await response.json()).error,'verified account required');
  assert.equal(upstreamCalls,1);
  console.log('PASS: actual Workers engine supports the proxy request options and forwards the upstream authentication response.');
}finally{await runtime.dispose()}
