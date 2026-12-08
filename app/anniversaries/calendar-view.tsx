'use client';
import Link from 'next/link';
import {CompanyMark} from '../company-mark';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import {useState,useEffect} from 'react';
import {Header} from '../explorer';
import {MotionButton} from '../design-motion';
import SavedAnniversaries from './saved-anniversaries';
import {companies,koreaDate,occasion,commemoration} from '@/lib/companies';
export default function Anniversaries(){
  const [limit,setLimit]=useState(30),[monthLimit,setMonthLimit]=useState(20);
  const today=koreaDate();
  const [selected,setSelected]=useState(today);
  useEffect(()=>{
    function readDate(){
      const value=new URLSearchParams(location.search).get('date');
      const stamp=value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? Date.parse(value) : NaN;
      setSelected(value && Number.isFinite(stamp) && new Date(stamp).toISOString().startsWith(value) ? value : today);
      setMonthLimit(20);
    }
    readDate();
    window.addEventListener('popstate',readDate);
    return ()=>window.removeEventListener('popstate',readDate);
  },[today]);
  function selectDate(value:string){
    if(value===selected)return;
    const url=new URL(location.href);
    url.searchParams.set('date',value);
    history.pushState(null,'',url);
    if(value.slice(0,7)!==selected.slice(0,7))setMonthLimit(20);
    setSelected(value);
  }
  const activeMonth=selected.slice(0,7),first=new Date(activeMonth+'-01T00:00:00Z');
  const monthDays=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
  function changeMonth(delta:number){const d=new Date(first);d.setUTCMonth(d.getUTCMonth()+delta);selectDate(d.toISOString().slice(0,10))}
  const events=companies.flatMap(c=>{const event=commemoration(c),next=occasion(c);return event&&next?[{c,event,next}]:[]});
  const month=events.filter(({event})=>event.date.slice(0,4)<=selected.slice(0,4)&&event.date.slice(5,7)===selected.slice(5,7)).sort((a,b)=>a.event.date.slice(5).localeCompare(b.event.date.slice(5)));
  const now=month.filter(({event})=>event.date.slice(5)===selected.slice(5)),upcoming=events.sort((a,b)=>a.next.days-b.next.days||a.c.name.localeCompare(b.c.name,'ko'));
  const rows=(list:typeof events,nearest=false)=> <ul className="saved-anniversary-list">{list.map(({c,event,next})=>{
    const date=nearest?next.date:selected.slice(0,4)+event.date.slice(4);
    const days=Math.round((Date.parse(date)-Date.parse(today))/86400000);
    const age=Number(date.slice(0,4))-Number(event.date.slice(0,4));
    return <li key={c.id}><Link className={'saved-anniversary-card'+(age>0&&age%5===0?' milestone':'')} href={'/companies/'+c.id}>
      <span className="saved-anniversary-date">{Number(event.date.slice(5,7))}월 {Number(event.date.slice(8))}일</span>
      <CompanyMark c={c}/><span className="saved-anniversary-info"><strong>{c.name} ↗</strong><span>{event.label} · {date.slice(0,4)}년 {age}주년</span>{event.basis==='incorporation'&&<small>법인 설립일 기준</small>}</span>
      <span className="saved-anniversary-dday">{days===0?'D-DAY':days>0?'D-'+days:'D+'+(-days)}</span>
    </Link></li>;
  })}</ul>;
  return <><Header/><main id="main-content" tabIndex={-1} className="detail-shell calendar-page"><div className="breadcrumb"><Link href="/">기업 탐색</Link> / 기념일</div><header className="calendar-mast"><h1>기념일 캘린더</h1></header>
    <p className="footnote">한국 시간 {today} 기준 · 회사 공식 창립일은 ‘창립기념일’, 별도 창립일이 확인되지 않은 경우는 ‘설립기념일’로 표시합니다. 설립기념일은 법인 설립일을 기준으로 한 일정입니다.</p>
    <div className="planner-layout"><section className="month-picker" aria-label="날짜 선택"><div className="month-nav"><button aria-label="이전 달" onClick={()=>changeMonth(-1)}><ChevronLeft size={18}/></button><h2>{first.getUTCFullYear()}년 {first.getUTCMonth()+1}월</h2><button aria-label="다음 달" onClick={()=>changeMonth(1)}><ChevronRight size={18}/></button></div>
    <div className="month-grid">{['일','월','화','수','목','금','토'].map(day=><b key={day}>{day}</b>)}{Array.from({length:first.getUTCDay()},(_,i)=><span key={'space'+i}/>)}{Array.from({length:monthDays},(_,i)=>{const key=activeMonth+'-'+String(i+1).padStart(2,'0');return <button key={key} aria-pressed={key===selected} aria-label={key} onClick={()=>selectDate(key)}>{i+1}</button>})}</div><button className="pick-today" onClick={()=>selectDate(today)}>오늘로 이동</button></section><div className="planner-agenda">
    <section className="detail-section" style={{marginTop:25}}><h2>{Number(selected.slice(5,7))}월 {Number(selected.slice(8))}일 기념일 · {now.length}곳</h2>{now.length?rows(now):<p>이날 기념일을 맞는 등록 기업이 없어요.</p>}</section>
    <section className="detail-section"><h2>{Number(selected.slice(5,7))}월 전체 기념일 · {month.length}곳</h2>{rows(month.slice(0,monthLimit))}{month.length>monthLimit&&<MotionButton className="load-more" onClick={()=>setMonthLimit(n=>n+20)}>이 달 일정 더 보기</MotionButton>}</section>
    </div></div><SavedAnniversaries/><section className="detail-section"><h2>다가오는 기념일</h2>{rows(upcoming.slice(0,limit),true)}{upcoming.length>limit&&<MotionButton className="load-more" onClick={()=>setLimit(n=>n+30)}>더 보기 ({Math.min(limit,upcoming.length)} / {upcoming.length})</MotionButton>}</section>
  </main></>;
}
