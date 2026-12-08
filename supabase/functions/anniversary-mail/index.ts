import {addUnsubscribe,createUnsubscribeHandler} from './unsubscribe.ts';
import {createClient} from 'npm:@supabase/supabase-js@2.116.0';
import nodemailer from 'npm:nodemailer@9.1.1';
import {createHandler,type Job,type Mail} from './core.ts';
import {createVerificationHandler} from './verification.ts';
import {createNewsHandler,normalizeNews,type NewsJob} from './news.ts';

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
