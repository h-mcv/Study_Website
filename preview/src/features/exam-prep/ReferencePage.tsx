import {localPath} from '../../pages-path';
import { officialExams,examSources,courseworkSource,topicExamples } from './reference-content';
import { topicPages } from './reference-topics';
import { site,variant } from '../../site';

import {PublicAnnouncements} from '../account/PublicAnnouncements';
import type {StudyAccountConfig} from '../../data/account-config';

const topics=topicPages;
const archive='https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/';
export function ReferencePage({noticeConfig=null}:{noticeConfig?:StudyAccountConfig|null}={}){
 const path=localPath(location.pathname).replace(/\/$/,'');
 const cycle=variant==='jc'?'jc':'lc';
 const prefix=cycle==='jc'?'junior-cycle':'leaving-cert';
 const match=new RegExp('^/'+prefix+'/exam-timetable/(2026|2027)$').exec(path);
 const year=match?Number(match[1]):null;
 const topic=cycle==='lc'?topics.find(([subject,slug])=>path==='/leaving-cert/'+subject+'/'+slug):undefined;
 const rows=year?officialExams(cycle,year):[];
 const name=cycle==='lc'?'Leaving Certificate':'Junior Cycle';
 const source=year===2026?examSources[cycle]:rows.length?courseworkSource:'https://www.examinations.ie/';
 const examples=topic?Object.entries(topicExamples).find(([id])=>id===topic[0])?.[1]??[]:[];
 return <div className="preview-shell sl-ui app-shell" data-theme="system">
  <header className="preview-header"><a className="brand" href="/">{site.brand}</a><nav aria-label="Study navigation" className="sl-row"><a href="/past-papers">Past papers</a><a href="/tools">Tools</a><a href="/exam-prep">Exam preparation</a></nav></header>
  <main className="preview-content sl-stack" id="content">
   {noticeConfig&&<PublicAnnouncements config={noticeConfig}/> }
   {year?<><h1>{name} exam timetable {year}</h1><p>{year===2026?'Historical written timetable reference.':'Selected provisional reference dates only; check the current SEC schedule.'}</p>
   <section className="sl-card sl-stack" aria-label="Exam dates">{rows.length?rows.map(row=><div key={row.id}><strong>{row.title}</strong><p><time dateTime={String(row.date)}>{String(row.date)}</time> · {row.start}–{row.end}</p></div>):<p>No exam sessions are recorded in this reference for that year.</p>}</section>
   <a href={source} target="_blank" rel="noopener noreferrer">SEC schedule source</a><a href="/exam-prep">Select exams and download calendar</a><a href={'/tests-and-exams?section=exams&year='+year}>Personalise my timetable</a></>:topic?<><h1>Leaving Cert {topic[2]} questions</h1><p>{topic[3]}</p><section className="sl-card sl-stack"><h2>What to practise</h2><ul>{topic[4].map(tip=><li key={tip}>{tip}</li>)}</ul></section><section className="sl-card sl-stack"><h2>Official past questions</h2>{examples.map(entry=><article key={String(entry[1])}><strong>{String(entry[1])}</strong><p><a href={archive+entry[3]+'#page='+entry[2]} target="_blank" rel="noopener noreferrer">Open original question</a> · <a href={archive+entry[4]} target="_blank" rel="noopener noreferrer">Marking scheme</a></p></article>)}</section><a href={'/past-papers?section=questions&subject='+encodeURIComponent(topic[0])+'&topic='+encodeURIComponent(topic[2])}>Find past papers and marking schemes</a></>:<><h1>Reference not available</h1><a href="/exam-prep">Return to exam preparation</a></>}
  </main>
 </div>;
}
