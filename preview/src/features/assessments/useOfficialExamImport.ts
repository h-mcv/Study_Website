import {useEffect,useRef} from 'react';
import {variant} from '../../site';
import {todayInIreland} from './assessment-model';
import {officialExamCandidate} from './official-exam-import';
import type {AssessmentProps} from './AssessmentsView';

export function useOfficialExamImport(snapshot:AssessmentProps['snapshot'],save:AssessmentProps['saveExamSetup']){
 const attempted=useRef('');
 useEffect(()=>{
  if(!save)return;
  const cycle=variant==='jc'?'jc':'lc';
  const exam=officialExamCandidate(snapshot,cycle,todayInIreland());
  if(!exam)return;
  const key=JSON.stringify([exam.id,exam.sittings.map(s=>s.subjectId)]);
  if(attempted.current===key)return;
  attempted.current=key;
  void save({kind:cycle,name:exam.name,start:exam.start,end:exam.end,sittings:[],supervised:[],officialImport:{cycle,year:exam.officialYear}}).catch(()=>{});
 },[snapshot,save]);
}
