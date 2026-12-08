'use client';
import {useEffect,useState,type ReactNode} from 'react';
import {getAccountClient} from '../lib/supabase-client';
import {PolicyLinks,policyVersion} from './site-policies';
export function AgreementFields({checked,onChange}:{checked:boolean;onChange:(v:boolean)=>void}){return <div className="agreement-fields"><PolicyLinks/><p>회원 기능에 이메일·계정 ID와 직접 저장한 설정을 사용합니다. 개인정보처리방침의 외부 서비스·국외 처리 안내를 확인해 주세요.</p><label><input type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)} required/>만 14세 이상이며 이용약관에 동의합니다. (필수)</label><p>기념일·뉴스 이메일은 여기 포함되지 않습니다. 가입 후 별도로 선택하며 언제든 해지할 수 있습니다.</p></div>}
export function ServiceAgreement({userId,children,allowAccount=false}:{userId:string;children:ReactNode;allowAccount?:boolean}){
 const [state,setState]=useState('loading'),[checked,setChecked]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const client=getAccountClient()!;
 async function load(){const {data,error}=await client.from('account_agreements').select('terms_version').eq('user_id',userId).maybeSingle();if(error){setState('error');return}setState(data?.terms_version===policyVersion?'accepted':'pending')}
 useEffect(()=>{void load()},[userId]);
 if(state==='accepted')return <>{children}</>;
 return <div className="account-content">{state==='loading'?<p role="status">이용 안내를 확인하고 있어요.</p>:state==='error'?<><p role="alert">이용 안내 확인 상태를 불러오지 못했습니다.</p><button onClick={()=>void load()}>다시 확인</button></>:<><h3>회원 기능 이용 안내</h3><p>검색은 가입 없이 무료로 이용할 수 있어요. 계정을 계속 사용하기 전에 아래 내용을 확인해 주세요.</p><AgreementFields checked={checked} onChange={setChecked}/><button className="oauth" disabled={!checked||busy} onClick={async()=>{setBusy(true);setError('');const {error}=await client.rpc('accept_service_terms',{p_version:policyVersion});setBusy(false);if(error)setError('저장하지 못했습니다. 다시 시도해 주세요.');else setState('accepted')}}>동의하고 계속하기</button>{error&&<p role="alert">{error}</p>}<p className="notice">동의하지 않아도 공개 검색을 이용할 수 있습니다. 계정 삭제·열람 요청은 <a href="/rights">개인정보 요청 안내</a>에서 할 수 있습니다.</p><button onClick={()=>void client.auth.signOut()}>로그아웃</button></>}{allowAccount&&<><hr/><p className="notice">동의 여부와 관계없이 아래에서 계정 관리·탈퇴를 할 수 있습니다.</p>{children}</>}</div>;
}
