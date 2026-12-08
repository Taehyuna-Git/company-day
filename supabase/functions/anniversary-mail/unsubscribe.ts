import type {Mail} from './core.ts';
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
