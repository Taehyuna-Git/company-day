'use client';
import {BrandMark,CatalogOverview,MotionButton,UpcomingPreview} from './design-motion';
import {CompanyMark} from './company-mark';
import {motion,MotionConfig} from 'motion/react';
import {AccountContent,useAccount} from './email-account';
import {FollowButton,MyCompanies} from './follows';
import type {Discovery} from '@/lib/discovery';
import {FollowedAnniversaries} from './followed-anniversaries';
import {SegmentedControl,SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Button} from '@astryxdesign/core/Button';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Badge} from '@astryxdesign/core/Badge';
import {Theme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {Search,ArrowUpRight,Bookmark} from 'lucide-react';
import {companies,companyMarkets,matches,Company,catalogMeta,commemoration} from '@/lib/companies';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
const searchHistoryKey='companyday-search-history';
export function Login({open,onOpenChange,panel='favorites'}:{open:boolean;onOpenChange:(v:boolean)=>void;panel?:'favorites'|'account'}){
 const {user,verificationFlow,clearVerification}=useAccount();
 return <Dialog open={open} onOpenChange={value=>{if(!value&&verificationFlow)clearVerification();onOpenChange(value)}}><DialogContent className="login-dialog"><DialogTitle>{verificationFlow?'알림 이메일 인증':user?(panel==='favorites'?'저장한 기업 · 알림 설정':'계정 관리'):'기업의 날에 로그인'}</DialogTitle><DialogDescription>{verificationFlow?'메일에서 열어 주신 인증 결과를 안내해 드려요.':user?(panel==='favorites'?'챙겨볼 기업을 모으고 알림 시간을 설정하세요.':'알림 이메일과 로그인 계정을 관리하세요.'):'사용할 계정으로 로그인해 주세요.'}</DialogDescription>{user&&!verificationFlow&&panel==='favorites'&&<MyCompanies/>}<AccountContent panel={panel}/></DialogContent></Dialog>
}
export function Header(){
 const {user,loading,needsAction}=useAccount();const[login,setLogin]=useState(false),[panel,setPanel]=useState<'favorites'|'account'>('account');
 useEffect(()=>{if(needsAction){setPanel(new URLSearchParams(location.search).get('account')==='notifications'?'favorites':'account');setLogin(true)}},[needsAction]);
 function show(view:'favorites'|'account'){setPanel(view);setLogin(true)}
 return <MotionConfig reducedMotion="user"><header className="topbar"><Link className="brand" href="/"><BrandMark/>기업의 날</Link><motion.nav initial={false} whileHover={{opacity:1}}><motion.a href="/" whileHover={{y:-2}}>기업 탐색</motion.a><motion.a href="/anniversaries" whileHover={{y:-2}}>기념일</motion.a><MotionButton onClick={()=>show('favorites')}><Bookmark size={16}/> 저장한 기업</MotionButton></motion.nav><MotionButton className="login-button" onClick={()=>show('account')}>{loading?'확인 중…':user?'계정 관리':'로그인'} <ArrowUpRight size={15}/></MotionButton></header><Login open={login} onOpenChange={setLogin} panel={panel}/></MotionConfig>
}
function DirectoryRow({c,onLogin,onOpen}:{c:Company;onLogin:()=>void;onOpen:()=>void}){
 const event=commemoration(c);
 return <article className="company-card">
   <Link href={'/companies/'+c.id} className="directory-link" onClick={onOpen}>
     <CompanyMark c={c}/><span className="directory-identity"><b>{c.name}</b><small>{c.en.split(' 네이버')[0]}</small></span>
     <span className="directory-industry">{c.sector}</span>
     <span><Badge label={c.market} className="directory-market"/></span>
     <span className="directory-date">{event?event.date.slice(5).replace('-','.'):'확인 중'}<small>{event?.label}</small></span>
     <ArrowUpRight size={18} aria-hidden="true"/>
   </Link>
   <FollowButton id={c.id} name={c.name} compact onLogin={onLogin}/>
 </article>;
}
export default function Explorer({discovery}:{discovery:Discovery}){
 const [limit,setLimit]=useState(18),[q,setQ]=useState(''),[market,setMarket]=useState('전체');
 const [login,setLogin]=useState(false),[recent,setRecent]=useState<string[]>([]);
 const [searchHistory,setSearchHistory]=useState<string[]>([]);
 const historyRef=useRef<string[]>([]);
 const searchTimer=useRef<number>(undefined);
 const composing=useRef(false);
 const input=useRef<HTMLInputElement>(null);
 useEffect(()=>{
   function focusSearch(event:KeyboardEvent){
     if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'&&!document.querySelector('[role="dialog"]')){
       event.preventDefault(); input.current?.focus();
     }
   }
   window.addEventListener('keydown',focusSearch);
   try{if(localStorage.getItem('companyday-recent-enabled')==='yes'){
     const saved=JSON.parse(localStorage.getItem('company-recent')||'[]');
     if(Array.isArray(saved))setRecent(saved.filter(id=>companies.some(c=>c.id===id)).slice(0,5));
   }}catch{}
   try{
     const saved=JSON.parse(localStorage.getItem(searchHistoryKey)||'[]');
     if(Array.isArray(saved)){
       historyRef.current=saved.filter((term):term is string=>typeof term==='string'&&Boolean(term.trim())).slice(0,3);
       setSearchHistory(historyRef.current);
     }
   }catch{}
   return ()=>{
     window.removeEventListener('keydown',focusSearch);
     window.clearTimeout(searchTimer.current);
   };
 },[]);
 const filtered=companies.filter(c=>matches(c,q)&&(market==='전체'||c.market===market));
 function saveSearchHistory(terms:string[]){
   historyRef.current=terms;
   setSearchHistory(terms);
   try{
     if(terms.length)localStorage.setItem(searchHistoryKey,JSON.stringify(terms));
     else localStorage.removeItem(searchHistoryKey);
   }catch{}
 }
 function rememberSearch(value:string){
   window.clearTimeout(searchTimer.current);
   const term=value.trim();
   if(!term)return;
   const key=term.toLowerCase();
   saveSearchHistory([term,...historyRef.current.filter(previous=>previous.toLowerCase()!==key)].slice(0,3));
 }
 function search(value:string){
   setQ(value);
   setLimit(18);
   window.clearTimeout(searchTimer.current);
   if(value.trim()&&!composing.current)searchTimer.current=window.setTimeout(()=>rememberSearch(value),800);
 }
 const searching=Boolean(q.trim());
 const result=searching?filtered.slice(0,limit):(discovery[market]||[]).flatMap(id=>companies.find(c=>c.id===id)||[]);
 return <><Header/><main id="main-content" tabIndex={-1} className="shell yearbook">
   <div className="search-studio" data-searching={searching}><section className="search-studio-main"><h1>어느 기업을 <br/>찾고 계세요?</h1><p>국내 기업 {companies.length.toLocaleString('ko-KR')}곳의 연락처와 기념일을 찾아보세요.</p>
   <div className="lookup">
     <form className="searchbox" onSubmit={e=>{e.preventDefault();if(!composing.current)rememberSearch(q)}}>
       <Search size={21} aria-hidden="true"/>
       <input ref={input} aria-label="기업 검색" aria-keyshortcuts="Control+K Meta+K" value={q} onChange={e=>search(e.target.value)}
         onCompositionStart={()=>{composing.current=true;window.clearTimeout(searchTimer.current)}}
         onCompositionEnd={e=>{composing.current=false;search(e.currentTarget.value)}}
         placeholder="기업명, 초성, 종목코드 검색"/>
       {q?<button type="button" onClick={()=>{search('');input.current?.focus()}} aria-label="검색어 지우기">✕</button>:<span className="shortcut" aria-hidden="true"><Theme theme={neutralTheme}><Kbd keys="mod+k"/></Theme></span>}
     </form>
     <div className="search-history" role="group" aria-label="최근 검색어">
       <span>최근 검색어</span>
       {searchHistory.length?<>
         {searchHistory.map(term=><button key={term} type="button" className="search-history-term" title={term} onClick={()=>{search(term);rememberSearch(term)}}>{term}</button>)}
         <button type="button" className="search-history-clear" aria-label="최근 검색어 지우기" onClick={()=>{
           window.clearTimeout(searchTimer.current);
           saveSearchHistory([]);
           input.current?.focus();
         }}>지우기</button>
       </>:<span>아직 검색 기록이 없어요.</span>}
     </div>
   </div>
   </section><UpcomingPreview/></div>
   {recent.length>0&&<div className="recent">이 기기에서 본 기업 {recent.map(id=>{const c=companies.find(c=>c.id===id);return c?<Link key={id} href={'/companies/'+id}>{c.name} ↗</Link>:null})}<button onClick={()=>{localStorage.removeItem('company-recent');setRecent([])}}>지우기</button></div>}

   <div className="workspace"><section className="discovery-results" aria-labelledby="directory-title">
     <div className="directory-heading"><div><h2 id="directory-title">{searching?'검색 결과':'기업 둘러보기'}</h2><p aria-live="polite">{searching?filtered.length.toLocaleString('ko-KR')+'곳': '무작위로 선정한 기업 '+result.length+'곳'}</p></div>
     <Theme theme={neutralTheme}><SegmentedControl className="market-control" label="시장 필터" value={market} onChange={value=>{setMarket(value);setLimit(18)}}>{companyMarkets.map(m=><SegmentedControlItem key={m} value={m} label={m==='KOSPI'?'코스피':m==='KOSDAQ'?'코스닥':m}/>)}</SegmentedControl></Theme></div>
     <Theme theme={neutralTheme}><div className="directory-table">

       {result.map(c=><DirectoryRow key={c.id} c={c} onLogin={()=>setLogin(true)} onOpen={()=>rememberSearch(q)}/>)}
     </div></Theme>
     {searching&&filtered.length>result.length&&<Theme theme={neutralTheme}><Button variant="secondary" label={`검색 결과 더 보기 (${result.length} / ${filtered.length})`} onClick={()=>setLimit(n=>n+18)}/></Theme>}
     {!result.length&&<div className="empty"><Search size={28}/><h3>일치하는 기업이 없어요</h3><p>기업명이나 종목코드를 확인해 주세요.</p><Theme theme={neutralTheme}><Button label="전체 기업 보기" onClick={()=>{search('');setMarket('전체')}}/></Theme></div>}
   </section><FollowedAnniversaries/></div>
   <details className="statistics-drawer"><summary>월별 기념일 통계 보기</summary><CatalogOverview/></details><p className="data-note">KRX 상장법인 기준 · {catalogMeta.collectedAt.slice(0,10)} 수집</p>
 </main><Login open={login} onOpenChange={setLogin}/></>;
}
