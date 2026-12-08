export type Item={id:string;name:string;date:string;days:number;age:number;basis?:'official'|'incorporation'};
export type Job={id:string;user_id:string;recipient:string;kind:'test'|'anniversary';payload:{date:string;items:Item[]}};
export type Mail={to:string;subject:string;text:string;html:string;messageId:string;subscription?:{userId:string;kind:"news"|"anniversary"}};
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const itemLabel=(i:Item)=>i.basis==='incorporation'?'설립기념일 · 법인 설립일 기준':'창립기념일';
export function makeMessage(job:Job,site:string):Mail{
  const test=job.kind==='test',items=job.payload.items;
  const title=test?'[기업의 날] 테스트 메일입니다':`[기업의 날] ${items.length}개 기업의 다가오는 기념일`;
  const intro=test?'이 메일이 도착했다면 기념일 알림을 받을 준비가 되었습니다. 아래는 저장한 기업 중 날짜가 확인된 기업입니다.':'설정하신 D-Day에 해당하는 기업들의 기념일을 알려드립니다.';
  const lines=items.map(i=>`${i.name} · ${itemLabel(i)} · ${i.date} · ${i.age}주년 · ${i.days===0?'오늘':i.days+'일 후'}\n${site}/companies/${encodeURIComponent(i.id)}`);
  const empty='날짜가 확인된 저장 기업이 아직 없어도 테스트 메일은 받을 수 있습니다.';
  const footer=`알림 설정 변경·중지: ${site}/?account=notifications\n창립기념일과 법인 설립일 기준 설립기념일을 구분하며, 한국 시간으로 발송합니다.`;
  return {subscription:{userId:job.user_id,kind:"anniversary"},to:job.recipient,subject:title,messageId:`<${job.id}@companyday.mail>`,
    text:[intro,...(lines.length?lines:[empty]),footer].join('\n\n'),
    html:`<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f6f5f3;color:#27232a;font-family:Arial,'Malgun Gothic',sans-serif;line-height:1.7"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#ffffff;border:1px solid #dedad7;border-radius:16px"><tr><td style="padding:24px;border-bottom:1px solid #dedad7"><strong style="font-size:18px;color:#552a51">기업의 날</strong></td></tr><tr><td style="padding:24px;font-size:16px;word-break:keep-all;overflow-wrap:anywhere"><h1 style="margin:0 0 16px;font-size:26px;line-height:1.4">다가오는 기업 기념일</h1><p>${escape(intro)}</p>${items.length?items.map(i=>`<div style="padding:16px;margin:12px 0;border-radius:12px;background:#ffffff;border:1px solid #dedad7"><strong>${escape(i.name)}</strong> · ${escape(itemLabel(i))} · ${i.age}주년${i.age>0&&i.age%5===0?' 기념주년':''}<br>${escape(i.date)} · <b style="display:inline-block;padding:4px 10px;background:#ffc260;color:#442712;border-radius:6px">${i.days===0?'D-DAY':'D-'+i.days}</b><br><a style="color:#552a51;text-decoration:underline" href="${site}/companies/${encodeURIComponent(i.id)}">기업 정보 보기</a></div>`).join(''):`<p>${empty}</p>`}<p style="font-size:13px;color:#5f5960"><a style="color:#552a51;text-decoration:underline" href="${site}/?account=notifications">알림 설정 변경·중지</a><br>기념일별 날짜 기준 표시 · 한국 시간</p><!-- companyday-mail-footer --></td></tr></table></td></tr></table>`};
}
type Deps={site:string;configured:()=>boolean;enabled:()=>Promise<boolean>;verifyUser:(token:string)=>Promise<string|null>;verifyScheduler:(token:string)=>Promise<boolean>;checkSmtp?:()=>Promise<unknown>;reserve:(user:string|null)=>Promise<Job|null>;revalidate:(job:Job)=>Promise<Job|null>;finish:(id:string,status:string,provider?:string)=>Promise<void>;send:(mail:Mail)=>Promise<string>};
export function createHandler(d:Deps){
  return async(request:Request)=>{
    const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Access-Control-Allow-Origin':d.site,'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Vary':'Origin'};
    const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
    if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
    if(request.method==='GET'){let enabled=false;try{enabled=await d.enabled()}catch{}return reply({configured:d.configured(),enabled:d.configured()&&enabled})}
    if(request.method!=='POST')return reply({error:'POST 요청이 필요합니다.'},405);
    let action:string;
    try{const raw=await request.text();if(raw.length>2048)return reply({error:'요청이 너무 큽니다.'},413);action=JSON.parse(raw)?.action}catch{return reply({error:'잘못된 요청입니다.'},400)}
    let user:string|null=null;
    if(action==='test'){
      if(request.headers.get('Origin')!==d.site)return reply({error:'허용되지 않은 요청입니다.'},403);
      const auth=request.headers.get('Authorization')||'';
      if(!auth.startsWith('Bearer ')||auth.length>16000)return reply({error:'로그인이 필요합니다.'},401);
      user=await d.verifyUser(auth.slice(7));if(!user)return reply({error:'인증된 계정으로 로그인해 주세요.'},401);
    }else if(action==='dispatch'||action==='check-smtp'){
      const token=request.headers.get('x-job-token')||'';
      if(token.length!==72||!await d.verifyScheduler(token))return reply({error:'허용되지 않은 요청입니다.'},401);
    }else return reply({error:'지원하지 않는 요청입니다.'},400);
    if(!d.configured())return reply({error:'메일 발송 서버 연결을 마무리하고 있습니다.'},503);
    // Operator-only connectivity check. Does not reserve a job or send an email.
    if(action==='check-smtp')return d.checkSmtp?reply(await d.checkSmtp()):reply({error:'연결 확인을 사용할 수 없습니다.'},503);
    if(action==='dispatch'&&!await d.enabled())return reply({processed:0});
    let processed=0;const started=Date.now();
    try{
      for(let n=0;n<(user?1:10)&&Date.now()-started<45000;n++){
        const reserved=await d.reserve(user);if(!reserved)break;
        const job=await d.revalidate(reserved);
        if(!job){await d.finish(reserved.id,'skipped');if(user)return reply({error:'수신 주소나 설정이 변경되어 발송을 취소했습니다. 새로고침 후 다시 시도해 주세요.'},409);continue}
        let provider:string;
        try{provider=await d.send(makeMessage(job,d.site))}
        catch(error){
          // SMTP authentication fails before Gmail can accept any message.
          const authFailed=(error as {code?:string})?.code==='EAUTH';
          await d.finish(job.id,authFailed?'failed':'uncertain');
          if(user)return reply({error:authFailed?'메일 발송 계정 연결에 문제가 있어 보내지 못했습니다. 관리자가 연결을 확인한 뒤 다시 이용해 주세요.':'발송 결과를 확인하지 못했습니다. 받은 편지함과 스팸함을 확인해 주세요.'},502);
          continue;
        }
        // Never resend an already reserved job, even if acknowledgement is lost.
        await d.finish(job.id,'sent',provider);processed++;
      }
      return reply(user?{ok:true}:{processed});
    }catch(error){
      const message=error instanceof Error?error.message:'';
      if(/cooldown|test_daily_limit/.test(message))return reply({error:'테스트 메일은 1분 간격, 하루 최대 3번 받을 수 있어요.'},429);
      if(/daily_budget|monthly_budget/.test(message))return reply({error:'무료 발송 한도에 도달했습니다. 다음 한도 갱신 후 다시 이용해 주세요.'},429);
      if(/verified_recipient_required/.test(message))return reply({error:'인증된 알림 이메일을 먼저 등록해 주세요.'},400);
      return reply({error:'발송 상태를 확인하지 못했습니다. 잠시 후 다시 확인해 주세요.'},503);
    }
  };
}

export async function unsubscribeHash(token:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)))).map(n=>n.toString(16).padStart(2,'0')).join('')}
export async function addUnsubscribe(mail:Mail,site:string,store:(hash:string,user:string,recipient:string,kind:string)=>Promise<void>):Promise<Mail>{
 if(!mail.subscription)return mail; // Verification/reset messages are transactional.
 const token=Array.from(crypto.getRandomValues(new Uint8Array(32))).map(n=>n.toString(16).padStart(2,'0')).join('');
 await store(await unsubscribeHash(token),mail.subscription.userId,mail.to,mail.subscription.kind);
 const url=site+'/unsubscribe#token='+token;
 const label=mail.subscription.kind==='news'?'뉴스 이메일 수신거부':'기념일 이메일 수신거부';
 const contact='운영자: 정태현 (TaeHyuna) · 문의: taehyuna.github@gmail.com';
 const footer=`<div style="margin-top:24px;padding-top:20px;border-top:1px solid #dedad7;font:13px/1.8 Arial,sans-serif;color:#5f5960"><a href="${url}" style="color:#552a51;text-decoration:underline">${label} · 로그인 없이 중지</a><br>${contact}</div>`;
 const marker='<!-- companyday-mail-footer -->';
 return {...mail,text:mail.text+'\n\n'+label+' (로그인 없이): '+url+'\n'+contact,
 html:mail.html.includes(marker)?mail.html.replace(marker,footer):mail.html+footer};
}
type UnsubscribeResult={status:'ready'|'done'|'invalid';kind?:'news'|'anniversary'};
export function createUnsubscribeHandler(site:string,use:(hash:string,confirm:boolean)=>Promise<UnsubscribeResult>){return async(request:Request)=>{
 const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Access-Control-Allow-Origin':site,'Access-Control-Allow-Headers':'content-type, apikey','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'};
 const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method!=='POST')return reply({error:'POST 요청이 필요합니다.'},405);
 if(request.headers.get('Origin')!==site)return reply({error:'허용되지 않은 요청입니다.'},403);
 let data:{token?:string;action?:string};
 try{const text=await request.text();if(text.length>1024)return reply({error:'요청이 너무 큽니다.'},413);data=JSON.parse(text)}catch{return reply({error:'잘못된 요청입니다.'},400)}
 if(!data||!['status','unsubscribe'].includes(data.action||'')||typeof data.token!=='string'||!/^[a-f0-9]{64}$/.test(data.token))return reply({status:'invalid'},400);
 try{return reply(await use(await unsubscribeHash(data.token),data.action==='unsubscribe'))}catch{return reply({error:'처리하지 못했습니다. 잠시 후 다시 시도해 주세요.'},503)}
};}

export type NewsItem={companyId:string;company:string;title:string;url:string;source:string;publishedAt:string;fingerprint:string;important:boolean;reason:string};
export type NewsJob={id:string;user_id:string;recipient:string;payload:{date:string;items:NewsItem[]}};
const newsEscape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function newsImportance(title:string):string{
  const rules:[RegExp,string][]=[[/대표이사.{0,15}(선임|교체|사임|해임)|CEO.{0,15}(교체|선임|사임)|신임\s*(대표|CEO)/i,'대표이사 변경'],[/(인수|합병|M&A|공개매수)/i,'인수·합병'],[/(상장폐지|거래정지|회생절차|법정관리|파산)/,'주요 경영 변화'],[/(유상증자|분할|대규모.{0,10}(투자|계약|수주|공시)|조\s*원.{0,10}(투자|계약|수주))/,'투자·공시 관련']];
  return rules.find(([pattern])=>pattern.test(title))?.[1]||'';
}
export async function normalizeNews(companyId:string,company:string,raw:unknown,now=Date.now()):Promise<NewsItem[]>{
  if(!Array.isArray(raw))return [];
  const out:NewsItem[]=[],seen=new Set<string>();
  for(const input of raw.slice(0,10)){
    if(!input||typeof input!=='object')continue;
    const a=input as Record<string,unknown>;
    if(typeof a.title!=='string'||typeof a.url!=='string'||typeof a.publishedAt!=='string')continue;
    const title=a.title.replace(/<[^>]*>/g,'').trim().slice(0,300),time=Date.parse(a.publishedAt);
    const compact=(s:string)=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
    if(!title||!compact(title).includes(compact(company))||!Number.isFinite(time)||time>now+300000||time<now-72*3600000)continue;
    let url:URL;try{url=new URL(a.url)}catch{continue}
    if(url.protocol!=='https:'||url.hostname!=='news.google.com'||url.username||url.password)continue;
    const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(compact(title))))).map(n=>n.toString(16).padStart(2,'0')).join('');
    if(seen.has(fingerprint))continue;seen.add(fingerprint);
    const reason=newsImportance(title);
    out.push({companyId,company:company.slice(0,100),title,url:url.href,source:typeof a.source==='string'?a.source.replace(/<[^>]*>/g,'').slice(0,100):'',publishedAt:new Date(time).toISOString(),fingerprint,important:Boolean(reason),reason});
  }
  return out.sort((a,b)=>Number(b.important)-Number(a.important)||Date.parse(b.publishedAt)-Date.parse(a.publishedAt)).slice(0,3);
}
export function makeNewsMessage(job:NewsJob,site:string):Mail{
  const important=job.payload.items.some(i=>i.important);
  const subject=`${important?'[중요 후보] ':''}[기업의 날] 관심 기업 뉴스 ${job.payload.items.length}건`;
  const intro='저장한 기업의 최근 72시간 뉴스 중 아직 보내지 않은 소식을 모았습니다.';
  const note='중요 후보는 기사 제목의 키워드로 분류합니다. AI 요약이나 사실 검증 결과가 아니므로 원문을 확인해 주세요.';
  const text=[intro,...job.payload.items.map(i=>`${i.important?'[중요 후보 · '+i.reason+'] ':''}${i.company}\n${i.title}\n${i.source} · ${i.publishedAt.slice(0,10)}\n${i.url}`),note,`수신 설정 변경·중지: ${site}/?account=notifications`].join('\n\n');
  const html=`<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f6f5f3;color:#27232a;font-family:Arial,'Malgun Gothic',sans-serif;line-height:1.7"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#ffffff;border:1px solid #dedad7;border-radius:16px"><tr><td style="padding:24px;border-bottom:1px solid #dedad7"><strong style="font-size:18px;color:#552a51">기업의 날</strong></td></tr><tr><td style="padding:24px;font-size:16px;word-break:keep-all;overflow-wrap:anywhere"><h1 style="margin:0 0 16px;font-size:26px;line-height:1.4">오늘의 관심 기업 소식</h1><p>${intro}</p>${job.payload.items.map(i=>`<div style="padding:18px;margin:14px 0;border-radius:14px;background:#ffffff;border:1px solid #dedad7">${i.important?`<strong style="color:#a23d21">중요 후보 · ${newsEscape(i.reason)}</strong><br>`:''}<small>${newsEscape(i.company)}</small><h2 style="font-size:17px;margin:8px 0"><a style="color:#27232a" href="${newsEscape(i.url)}">${newsEscape(i.title)}</a></h2><small>${newsEscape(i.source)} · ${new Date(i.publishedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})}</small><br><a style="color:#552a51;text-decoration:underline" href="${newsEscape(i.url)}">기사 원문 보기 ↗</a></div>`).join('')}<p style="font-size:13px;color:#5f5960">${note}</p><p style="font-size:13px;color:#5f5960">최대 15건 · 원문 링크 제공 · Google 뉴스 피드<br><a style="color:#552a51;text-decoration:underline" href="${site}/?account=notifications">뉴스 이메일 설정·수신 중지</a></p><!-- companyday-mail-footer --></td></tr></table></td></tr></table>`;
  return {subscription:{userId:job.user_id,kind:"news"},to:job.recipient,subject,text,html,messageId:`<${job.id}@companyday.news>`};
}
type NewsDeps={site:string;configured:()=>boolean;enabled:()=>Promise<boolean>;verifyUser:(token:string)=>Promise<string|null>;verifyScheduler:(token:string)=>Promise<boolean>;collect:(user:string|null)=>Promise<void>;preview:(user:string)=>Promise<unknown>;reserve:()=>Promise<NewsJob|null>;revalidate:(job:NewsJob)=>Promise<NewsJob|null>;send:(mail:Mail)=>Promise<string>;finish:(id:string,status:string,provider?:string)=>Promise<void>};
export function createNewsHandler(d:NewsDeps){return async(request:Request)=>{
 const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Access-Control-Allow-Origin':d.site,'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Vary':'Origin'};
 const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method==='GET')return reply({configured:d.configured(),enabled:d.configured()&&await d.enabled()});
 if(request.method!=='POST')return reply({error:'POST 요청이 필요합니다.'},405);
 let action:string;try{const raw=await request.text();if(raw.length>2048)return reply({error:'요청이 너무 큽니다.'},413);action=JSON.parse(raw)?.action}catch{return reply({error:'잘못된 요청입니다.'},400)}
 let user:string|null=null;
 if(action==='preview'){
  if(request.headers.get('Origin')!==d.site)return reply({error:'허용되지 않은 요청입니다.'},403);
  const auth=request.headers.get('Authorization')||'';
  if(!auth.startsWith('Bearer ')||auth.length>16000)return reply({error:'로그인이 필요합니다.'},401);
  user=await d.verifyUser(auth.slice(7));if(!user)return reply({error:'다시 로그인해 주세요.'},401);
 }else if(action==='dispatch'){
  const token=request.headers.get('x-job-token')||'';
  if(token.length!==72||!await d.verifyScheduler(token))return reply({error:'허용되지 않은 요청입니다.'},401);
 }else return reply({error:'지원하지 않는 요청입니다.'},400);
 if(!await d.enabled())return reply({error:'뉴스 서비스를 잠시 점검하고 있습니다.'},503);
 const started=Date.now();
 try{
  await d.collect(user);
  if(user)return reply(await d.preview(user)); // Preview never reserves mail or calls SMTP.
  if(!d.configured())return reply({error:'메일 발송 서버 연결이 필요합니다.'},503);
  let processed=0;
  for(let n=0;n<3&&Date.now()-started<40000;n++){
   const reserved=await d.reserve();if(!reserved)break;
   const job=await d.revalidate(reserved);
   if(!job){await d.finish(reserved.id,'skipped');continue}
   let provider:string;
   try{provider=await d.send(makeNewsMessage(job,d.site))}catch(e){await d.finish(job.id,(e as {code?:string})?.code==='EAUTH'?'failed':'uncertain');continue}
   await d.finish(job.id,'sent',provider);processed++;
  }
  return reply({processed});
 }catch(e){if(/daily_budget|monthly_budget/.test(e instanceof Error?e.message:''))return reply({processed:0,limited:true});return reply({error:'뉴스를 준비하지 못했습니다. 잠시 후 다시 확인해 주세요.'},503)}
};}

export async function hashToken(token:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,'0')).join('')}
export function validRecipient(value:unknown):value is string{return typeof value==='string'&&value.length<=254&&/^[^\s@<>,;"\\]+@[^\s@<>,;"\\]+\.[^\s@<>,;"\\]+$/.test(value)}
type VerificationDeps={site:string;configured:()=>boolean;verifyUser:(token:string)=>Promise<string|null>;reserve:(user:string,email:string,hash:string,id:string)=>Promise<void>;confirm:(hash:string)=>Promise<'verified'|'already_verified'|'expired'|'invalid'>;cancel:(user:string)=>Promise<void>;finish:(id:string,status:'sent'|'failed',provider?:string)=>Promise<void>;send:(mail:Mail)=>Promise<string>};
export function createVerificationHandler(d:VerificationDeps){return async(request:Request)=>{
  const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Access-Control-Allow-Origin':d.site,'Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'};
  const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(request.method!=='POST')return reply({error:'POST 요청이 필요합니다.'},405);
  if(request.headers.get('Origin')!==d.site)return reply({error:'허용되지 않은 요청입니다.'},403);
  const action=new URL(request.url).pathname.split('/').pop();
  if(!['request','confirm','cancel'].includes(action||''))return reply({error:'주소를 찾을 수 없습니다.'},404);
  let body:{email?:unknown;token?:unknown};
  try{const raw=await request.text();if(raw.length>4096)return reply({error:'요청이 너무 큽니다.'},413);body=JSON.parse(raw);if(!body||typeof body!=='object')throw Error()}catch{return reply({error:'입력 값을 확인해 주세요.'},400)}
  if(action==='confirm'){
    if(typeof body.token!=='string'||!/^[a-f0-9]{64}$/.test(body.token))return reply({error:'인증 링크가 올바르지 않습니다.'},400);
    try{const status=await d.confirm(await hashToken(body.token));return reply({ok:status==='verified'||status==='already_verified',status},status==='expired'?410:status==='invalid'?400:200)}
    catch{return reply({error:'연결이 잠시 원활하지 않아요. 다시 확인을 눌러 주세요.'},503)}
  }
  const auth=request.headers.get('Authorization')||'';
  if(!auth.startsWith('Bearer ')||auth.length>16000)return reply({error:'로그인이 필요합니다.'},401);
  const user=await d.verifyUser(auth.slice(7));
  if(!user)return reply({error:'인증된 계정으로 다시 로그인해 주세요.'},401);
  if(action==='cancel'){await d.cancel(user);return reply({ok:true})}
  const email=typeof body.email==='string'?body.email.trim():body.email;
  if(!validRecipient(email))return reply({error:'올바른 이메일 주소를 입력해 주세요.'},400);
  if(!d.configured())return reply({error:'메일 발송 서버 연결을 확인 중입니다. 기존 알림 이메일은 유지됩니다.'},503);
  const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join(''),id=crypto.randomUUID();
  try{await d.reserve(user,email,await hashToken(token),id)}
  catch(error){const limited=/cooldown|user_daily_limit|daily_budget|monthly_budget/.test(String(error));return reply({error:limited?'인증 메일은 1분 간격, 하루 최대 5번 요청할 수 있어요. 발송 한도에 도달했다면 나중에 다시 이용해 주세요.':'인증 요청을 저장하지 못했습니다. 기존 알림 이메일은 유지됩니다.'},limited?429:503)}
  const link=new URL('/',d.site);link.searchParams.set('account','verify-email');link.hash='verify-email='+token;
  const intro='알림을 받을 이메일 변경을 요청하셨습니다. 아래 버튼을 누르면 로그인 없이 이 이메일의 인증이 완료됩니다.';
  const footer='링크는 30분 동안 한 번만 사용할 수 있습니다. 새 인증 메일을 요청하면 이전 링크는 사용할 수 없습니다. 인증 전까지 기존 알림 이메일은 유지됩니다. 직접 요청하지 않았다면 이 메일을 무시해 주세요.';
  let provider:string;
  try{provider=await d.send({to:email,subject:'[기업의 날] 알림 이메일 주소를 확인해 주세요',messageId:`<${id}@companyday.mail>`,text:`${intro}\n\n${link.href}\n\n${footer}`,html:`<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f6f5f3;color:#27232a;font-family:Arial,'Malgun Gothic',sans-serif;line-height:1.7"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#ffffff;border:1px solid #dedad7;border-radius:16px"><tr><td style="padding:24px;border-bottom:1px solid #dedad7"><strong style="font-size:18px;color:#552a51">기업의 날</strong></td></tr><tr><td style="padding:24px;font-size:16px;word-break:keep-all;overflow-wrap:anywhere"><h1 style="margin:0 0 16px;font-size:26px;line-height:1.4">알림 이메일 확인</h1><p>${intro}</p><p><a href="${link.href}" style="display:inline-block;padding:12px 20px;border-radius:12px;background:#552a51;color:#ffffff">알림 이메일 인증하기</a></p><p style="font-size:13px">${footer}</p><!-- companyday-mail-footer --></td></tr></table></td></tr></table>`})}
  catch(error){
    if((error as {code?:string})?.code==='EAUTH'){await d.finish(id,'failed');return reply({error:'발송 계정 연결 문제로 메일을 보내지 못했습니다. 기존 알림 이메일은 유지됩니다.'},502)}
    // Keep the reservation after an ambiguous SMTP response. Never retry automatically.
    return reply({error:'메일 발송 결과를 확인하지 못했습니다. 받은 편지함과 스팸함을 먼저 확인해 주세요. 기존 알림 이메일은 유지됩니다.'},502);
  }
  // SMTP acceptance is definitive even if recording its acknowledgement fails.
  try{await d.finish(id,'sent',provider)}catch{}
  return reply({ok:true});
}}

import {createClient} from 'npm:@supabase/supabase-js@2.116.0';
import nodemailer from 'npm:nodemailer@9.1.1';

const site='https://company-day-kr.taehyuna-github.workers.dev';
const admin=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
const username='taehyuna.github@gmail.com';
const configured=()=>Boolean(Deno.env.get('SMTP_PASSWORD'));
const transport=()=>nodemailer.createTransport({host:'smtp.gmail.com',port:465,secure:true,auth:{user:username,pass:Deno.env.get('SMTP_PASSWORD')!.replace(/\s/g,'')},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000,disableFileAccess:true,disableUrlAccess:true});
function smtpDiagnostic(error:unknown){
  const e=error as {code?:string;command?:string;responseCode?:number;response?:string};
  return {code:['EAUTH','ESOCKET','ECONNECTION','ETIMEDOUT','EDNS','EENVELOPE','EMESSAGE','ESTREAM'].includes(e?.code||'')?e.code:'UNKNOWN',command:['CONN','AUTH PLAIN','AUTH LOGIN','MAIL FROM','RCPT TO','DATA'].includes(e?.command||'')?e.command:'OTHER',responseCode:Number.isInteger(e?.responseCode)?e.responseCode:null,enhancedCode:typeof e?.response==='string'?e.response.match(/\b[245]\.\d{1,3}\.\d{1,3}\b/)?.[0]||null:null};
}
const rpc=async(name:string,args:Record<string,unknown>={})=>{const {data,error}=await admin.rpc(name,args);if(error)throw Error(error.message);return data};
const enabled=async()=>{const {data,error}=await admin.from('anniversary_mail_settings').select('enabled').eq('id',true).single();if(error)throw Error('settings');return data.enabled};
async function revalidate(job:Job):Promise<Job|null>{
  const [recipient,prefs,follows]=await Promise.all([
    admin.from('notification_emails').select('email').eq('user_id',job.user_id).maybeSingle(),
    admin.from('notification_preferences').select('anniversary_enabled,lead_days,send_hour').eq('user_id',job.user_id).maybeSingle(),
    admin.from('company_follows').select('company_id,anniversary_enabled').eq('user_id',job.user_id)
  ]);
  if(recipient.error||prefs.error||follows.error)throw Error('settings');
  if(recipient.data?.email!==job.recipient)return null;
  const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',hour:'2-digit',hourCycle:'h23'}).format(new Date()));
  if(job.kind==='anniversary'&&(!prefs.data?.anniversary_enabled||hour<prefs.data.send_hour))return null;
  const items=job.payload.items.filter(i=>follows.data?.some(f=>f.company_id===i.id&&(job.kind==='test'||f.anniversary_enabled))&&(job.kind==='test'||prefs.data?.lead_days.includes(i.days)));
  return job.kind==='anniversary'&&!items.length?null:{...job,payload:{...job.payload,items}};
}
const verifyUser=async(token:string)=>{const {data,error}=await admin.auth.getUser(token);return !error&&data.user?.email_confirmed_at?data.user.id:null};
const send=async(mail:Mail)=>{
  const prepared=await addUnsubscribe(mail,site,async(token_hash,user_id,recipient,kind)=>{const {error}=await admin.from('mail_unsubscribe_tokens').insert({token_hash,user_id,recipient,kind});if(error)throw Error('unsubscribe setup')});
  const {subscription,...content}=prepared;
  const client=transport();
  try{const result=await client.sendMail({from:{name:'기업의 날',address:username},...content});if(!result.accepted?.length)throw Error('not accepted');return result.messageId}catch(error){console.error('SMTP delivery failure',smtpDiagnostic(error));throw error}finally{client.close()}
};
const verificationHandler=createVerificationHandler({site,configured,verifyUser,send,
  reserve:async(user,email,hash,id)=>{await rpc('request_notification_email',{p_user_id:user,p_email:email,p_token_hash:hash,p_request_id:id})},
  confirm:async hash=>await rpc('confirm_notification_email_link',{p_token_hash:hash}),
  cancel:async user=>{await rpc('cancel_notification_email',{p_user_id:user})},
  finish:async(id,status,provider)=>{const {error}=await admin.from('email_delivery_logs').update({status,provider_id:provider||null}).eq('id',id);if(error)throw Error('delivery log')}
});
const handler=createHandler({site,configured,enabled,verifyUser,send,
  verifyScheduler:async token=>Boolean(await rpc('check_anniversary_scheduler',{p_token:token})),
  checkSmtp:async()=>{const client=transport();try{await client.verify();return {ok:true}}catch(error){return {ok:false,...smtpDiagnostic(error)}}finally{client.close()}},
  reserve:async user=>await rpc('reserve_anniversary_mail',{p_test_user:user}),
  revalidate,
  finish:async(id,status,provider)=>{await rpc('finish_anniversary_mail',{p_id:id,p_status:status,p_provider_id:provider||null})}
});

const newsEnabled=async()=>{const {data,error}=await admin.from('news_mail_settings').select('enabled').eq('id',true).single();if(error)throw Error('settings');return data.enabled};
async function collectNews(user:string|null){
 const rows=await rpc('claim_news_feeds',{p_user:user}) as {company_id:string}[];
 for(let start=0;start<rows.length;start+=4)await Promise.all(rows.slice(start,start+4).map(async row=>{
  const checked_at=new Date().toISOString();
  try{
   const response=await fetch(site+'/api/news/'+encodeURIComponent(row.company_id),{redirect:'manual',signal:AbortSignal.timeout(10000)});
   if(!response.ok)throw Error('feed');
   const raw=await response.text();if(raw.length>100000)throw Error('size');
   const data=JSON.parse(raw);if(data.stale||typeof data.companyName!=='string'||!Array.isArray(data.articles))throw Error('stale');
   const articles=await normalizeNews(row.company_id,data.companyName,data.articles);
   const {error}=await admin.from('news_feed_cache').update({articles,checked_at,refreshed_at:checked_at,retry_after:new Date(Date.now()+6*3600000).toISOString()}).eq('company_id',row.company_id);if(error)throw Error('cache');
  }catch{const {error}=await admin.from('news_feed_cache').update({checked_at,retry_after:new Date(Date.now()+15*60000).toISOString()}).eq('company_id',row.company_id);if(error)throw Error('cache')}
 }));
}
async function revalidateNews(job:NewsJob):Promise<NewsJob|null>{
 const [recipient,prefs,follows]=await Promise.all([
  admin.from('notification_emails').select('email').eq('user_id',job.user_id).maybeSingle(),
  admin.from('notification_preferences').select('news_digest_enabled,send_hour').eq('user_id',job.user_id).maybeSingle(),
  admin.from('company_follows').select('company_id').eq('user_id',job.user_id)
 ]);
 if(recipient.error||prefs.error||follows.error)throw Error('settings');
 const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',hour:'2-digit',hourCycle:'h23'}).format(new Date()));
 if(!await newsEnabled()||recipient.data?.email!==job.recipient||!prefs.data?.news_digest_enabled||hour<prefs.data.send_hour)return null;
 const items=job.payload.items.filter(i=>follows.data?.some(f=>f.company_id===i.companyId));
 return items.length?{...job,payload:{...job.payload,items}}:null;
}
const newsHandler=createNewsHandler({site,configured,enabled:newsEnabled,verifyUser,send,
 verifyScheduler:async token=>Boolean(await rpc('check_anniversary_scheduler',{p_token:token})),
 collect:collectNews,preview:async user=>await rpc('preview_news_digest',{p_user:user}),
 reserve:async()=>await rpc('reserve_news_mail'),revalidate:revalidateNews,
 finish:async(id,status,provider)=>{await rpc('finish_news_mail',{p_id:id,p_status:status,p_provider_id:provider||null})}
});

const unsubscribeHandler=createUnsubscribeHandler(site,async(hash,confirm)=>await rpc('use_mail_unsubscribe',{p_hash:hash,p_confirm:confirm}));
Deno.serve(async request=>{try{return await (new URL(request.url).pathname.endsWith('/email/unsubscribe')?unsubscribeHandler:new URL(request.url).pathname.endsWith('/news')?newsHandler:new URL(request.url).pathname.includes('/email/')?verificationHandler:handler)(request)}catch{return new Response(JSON.stringify({error:'메일 서비스를 잠시 이용할 수 없습니다.'}),{status:503,headers:{'Content-Type':'application/json','Access-Control-Allow-Origin':site,'Cache-Control':'no-store'}})}});
