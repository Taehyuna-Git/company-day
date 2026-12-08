'use client';
import {useEffect,useRef,useState} from 'react';
import {animate,createScope,stagger} from 'animejs';
import {motion,useReducedMotion} from 'motion/react';
import NumberFlow from '@number-flow/react';
import {BarChart} from '@/components/charts/bar-chart';
import {Bar} from '@/components/charts/bar';
import {companies,commemoration,koreaDate,occasion} from '@/lib/companies';
import Link from 'next/link';
import {ChevronLeft,ChevronRight,CalendarDays} from 'lucide-react';
import {CompanyMark} from './company-mark';

export function BrandMark(){
 const root=useRef<HTMLSpanElement>(null);
 useEffect(()=>{if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;const scope=createScope({root}).add(()=>{animate('.brand-stroke',{scaleY:[0,1],opacity:[0,1],delay:stagger(90),duration:650,ease:'out(3)'});});return()=>scope.revert()},[]);
 return <span ref={root} className="brand-icon" aria-hidden="true"><svg width="25" height="25" viewBox="0 0 25 25" fill="none"><path className="brand-stroke" d="M4 21V9h6v12" stroke="currentColor" strokeWidth="2"/><path className="brand-stroke" d="M10 21V4h7v17" stroke="currentColor" strokeWidth="2"/><path className="brand-stroke" d="M17 12h4v9H3" stroke="currentColor" strokeWidth="2"/></svg></span>;
}
export function Intro(){
 return <div className="cover-title"><h1>기업 연감</h1><p>국내 기업 {companies.length.toLocaleString('ko-KR')}곳의 연락처와 기념일</p></div>;
}
const monthly=Array.from({length:12},(_,i)=>({month:`${i+1}월`,count:companies.filter(c=>Number(commemoration(c)?.date.slice(5,7))===i+1).length}));
const known=monthly.reduce((sum,v)=>sum+v.count,0);
export function CatalogOverview(){
 const reduced=useReducedMotion();
 return <section className="catalog-overview" aria-labelledby="catalog-title"><div className="catalog-summary"><h2 id="catalog-title">월별 기념일 통계</h2><p>창립·설립기념일이 확인된 기업을 월별로 집계했습니다.</p><div className="catalog-numbers"><div><NumberFlow value={companies.length} animated={!reduced} locales="ko-KR"/><span>등록 기업</span></div><div><NumberFlow value={known} animated={!reduced} locales="ko-KR"/><span>날짜가 있는 기업</span></div></div></div><div className="catalog-chart"><div className="chart-heading"><strong>월별 기념일 분포</strong><span>단위 · 기업 수</span></div><div aria-hidden="true" className="bklit-frame"><BarChart data={monthly} xDataKey="month" aspectRatio="3 / 1" margin={{top:28,right:6,bottom:2,left:6}} animationDuration={reduced?0:900}><Bar dataKey="count" fill="var(--chart-accent)" lineCap={4} showValue valueLabelColor="var(--paper)"/></BarChart></div><div className="month-labels" aria-hidden="true">{monthly.map(v=><span key={v.month}>{v.month}</span>)}</div><p className="chart-note">공식 창립일과 법인 설립일 기준 기념일을 함께 집계했습니다.</p><details><summary>월별 기업 수 보기</summary><dl className="chart-values">{monthly.map(v=><div key={v.month}><dt>{v.month}</dt><dd>{v.count.toLocaleString('ko-KR')}곳</dd></div>)}</dl></details></div></section>;
}
export function MotionButton({children,...props}:React.ComponentProps<typeof motion.button>){const reduced=useReducedMotion();return <motion.button {...props} whileHover={reduced?undefined:{y:-2}} whileTap={reduced?undefined:{scale:0.97}} transition={{duration:0.18}}>{children}</motion.button>}

export function UpcomingPreview(){
 const today=koreaDate();
 const [offset,setOffset]=useState(0);
 const date=new Date(today+'T00:00:00Z');
 date.setUTCDate(date.getUTCDate()+offset);
 const key=date.toISOString().slice(0,10);
 const events=companies.filter(c=>commemoration(c)?.date.slice(5)===key.slice(5)).sort((a,b)=>a.name.localeCompare(b.name,'ko'));
 const week=new Intl.DateTimeFormat('ko-KR',{weekday:'long',timeZone:'UTC'}).format(date);
 return <section className="day-viewer" aria-label="날짜별 기업 기념일">
   <div className="day-viewer-head"><b><CalendarDays size={18}/> 기념일 캘린더</b><div>
    <button aria-label="이전 날짜" onClick={()=>setOffset(n=>n-1)}><ChevronLeft size={20}/></button>
    <button aria-label="다음 날짜" onClick={()=>setOffset(n=>n+1)}><ChevronRight size={20}/></button></div></div>
   <div className="day-entry" aria-live="polite"><div className="date-stamp"><span>{date.getUTCMonth()+1}월</span><strong>{date.getUTCDate()}</strong><small>{week}</small></div>
    <div className="day-entry-list"><h2>{offset===0?'오늘의 기념일':(date.getUTCMonth()+1)+'월 '+date.getUTCDate()+'일 기념일'}</h2>
    {events.slice(0,2).map(c=><Link href={'/companies/'+c.id} key={c.id}><CompanyMark c={c}/><span>{c.name}</span></Link>)}
    {!events.length&&<p>등록된 기념일이 없습니다.</p>}</div></div>
    <Link className="day-open" href={'/anniversaries?date='+key}>{events.length}곳 일정 보기 <ChevronRight size={16}/></Link>
 </section>;
}
export function CalendarSummary({todayCount,monthCount}:{todayCount:number;monthCount:number}){
 return <dl className="calendar-tally"><div><dt>오늘</dt><dd>{todayCount.toLocaleString('ko-KR')}곳</dd></div><div><dt>이번 달</dt><dd>{monthCount.toLocaleString('ko-KR')}곳</dd></div><div><dt>등록 기업</dt><dd>{companies.length.toLocaleString('ko-KR')}곳</dd></div></dl>;
}
