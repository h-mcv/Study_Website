import {type PaperDocument,schemeMatches} from '../papers/paper-catalogue.ts';
import {readArchive,type ArchiveSelection} from './exam-evidence.ts';
/** Resolve only the saved original paper, never a scheme or an arbitrary URL.
 * The current catalogue must still confirm the original paper/scheme pair. */
export function resolveArchiveQuestionPaper(archive:ArchiveSelection,documents:readonly PaperDocument[]){
 const checked=readArchive(archive,archive.subjectKey);
 if(!checked||checked.paperPage===undefined)return null;
 const papers=documents.filter(d=>d.id===checked.paperId),schemes=documents.filter(d=>d.id===checked.schemeId);
 const paper=papers[0],scheme=schemes[0];
 if(papers.length!==1||schemes.length!==1||!paper||!scheme||paper.kind!=='paper'||scheme.kind!=='scheme'||paper.subjectId!==checked.subjectKey||paper.year!==checked.paperYear||!schemeMatches(paper,documents).some(m=>m.document.id===scheme.id))return null;
 return {paper,page:checked.paperPage};
}
