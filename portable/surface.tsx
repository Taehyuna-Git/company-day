import {PolicyPage,policyTitles,SiteFooter} from '../app/site-policies';
import {UnsubscribePage} from '../app/unsubscribe';
import {AccountProvider} from '../app/email-account';
import {FollowsProvider} from '../app/follows';
import type {Discovery} from '../lib/discovery';
import React from 'react';
import Explorer from '../app/explorer';
import Detail from '../app/companies/[id]/detail';
import Anniversaries from '../app/anniversaries/page';
import NotFound from '../app/not-found';
import {companies} from '../lib/companies';
function Content({path,discovery={}}:{path:string;discovery?:Discovery}){if(policyTitles[path])return <PolicyPage path={path}/>;if(path==='/')return <Explorer discovery={discovery}/>;if(path==='/anniversaries')return <Anniversaries/>;const c=companies.find(c=>path==='/companies/'+c.id);return c?<Detail c={c}/>:<NotFound/>}


export function Surface(props:Parameters<typeof Content>[0]){if(props.path==='/unsubscribe')return <><UnsubscribePage/><SiteFooter/></>;return <AccountProvider><FollowsProvider><a className="skip-link" href="#main-content">본문으로 건너뛰기</a><Content {...props}/><SiteFooter/></FollowsProvider></AccountProvider>}
