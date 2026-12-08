import {useState} from 'react';
import {sitePath} from '../portable/site-path';
import type {Company} from '@/lib/companies';
import related from '@/lib/related-company-marks.json';
const sourceNotes: Record<string, string> = related;

export function CompanyMark({c, showSource = false}: {c: Company; showSource?: boolean}) {
  const key = c.stockCode || c.id;
  const [failed, setFailed] = useState('');
  if (failed === key) return null;
  const mark = <img className="entity-logo" src={sitePath('/company-logos/' + key + '.webp')}
    width={64} height={64} alt="" decoding="async" onError={() => setFailed(key)}/>;
  if (!showSource || !sourceNotes[key]) return mark;
  return <figure className="profile-mark">{mark}<figcaption>{sourceNotes[key]}</figcaption></figure>;
}
