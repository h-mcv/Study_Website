// Legacy fallback estimates, not verified official SEC statistics. Original index.html 13723–13782.
export const GRADE_EXPLORER_BANDS = [
                { label: 'H1', color: '#ef476f' }, { label: 'H2', color: '#f78c6b' },
                { label: 'H3', color: '#ffd166' }, { label: 'H4', color: '#b7d96b' },
                { label: 'H5', color: '#66c7a5' }, { label: 'H6', color: '#3a9d9b' },
                { label: 'H7', color: '#6f83d9' }, { label: 'H8', color: '#a66dd4' }
            ];
            export const GRADE_EXPLORER_EXCLUDED = ['Physics and Chemistry', 'Arabic', 'Greek', 'Italian', 'Japanese', 'Latin', 'Lithuanian', 'Mandarin-Chinese', 'Polish', 'Portuguese', 'Russian', 'Ukrainian'];
            const GRADE_EXPLORER_SUBJECTS = ['Accounting', 'Agricultural Science', 'Applied Maths', 'Arabic', 'Art', 'Biology', 'Business', 'Chemistry', 'Classical Studies', 'Computer Science', 'Construction Technology', 'Design and Comm Graphics', 'Economics', 'Engineering', 'English', 'French', 'Geography', 'German', 'Greek', 'History', 'Home Economics', 'Irish', 'Italian', 'Japanese', 'Latin', 'Lithuanian', 'Mandarin-Chinese', 'Mathematics', 'Music', 'Physical Education', 'Physics', 'Physics and Chemistry', 'Polish', 'Politics and Society', 'Portuguese', 'Religious Education', 'Russian', 'Spanish', 'Technology', 'Ukrainian'];
            const GRADE_EXPLORER_CANDIDATES_2026:Record<string,number> = {
                Accounting:5124, 'Agricultural Science':6775, 'Applied Maths':1954, Arabic:307, Art:9735,
                Biology:33046, Business:18349, Chemistry:9168, 'Classical Studies':683, 'Computer Science':3358,
                'Construction Technology':12286, 'Design and Comm Graphics':5927, Economics:4589, Engineering:6643,
                English:49851, French:14616, Geography:19353, German:6010, Greek:18, History:10990,
                'Home Economics':9592, Irish:26252, Italian:560, Japanese:242, Latin:43, Lithuanian:387,
                'Mandarin-Chinese':630, Mathematics:26157, Music:7456, 'Physical Education':11239, Physics:6855,
                'Physics and Chemistry':321, Polish:1641, 'Politics and Society':2939, Portuguese:358,
                'Religious Education':1426, Russian:1112, Spanish:10301, Technology:2889, Ukrainian:647
            };
            const GRADE_EXPLORER_FALLBACK_PROFILES:Record<string,number[]> = {
                'Accounting':[7,12,17,18,18,14,9,5], 'Agricultural Science':[8,15,20,20,17,11,6,3],
                'Applied Maths':[9,17,22,22,16,9,4,1], Arabic:[36,36,13,7,4,2,1,1], 'Art':[12,19,22,20,14,8,4,1],
                'Biology':[14,20,22,19,13,7,3,2], 'Business':[10,17,23,21,14,8,5,2],
                'Chemistry':[9,16,22,22,16,9,4,2], 'Classical Studies':[11,18,23,21,15,8,3,1],
                'Computer Science':[9,20,19,19,17,10,4,1], 'Construction Technology':[7,22,22,20,15,9,3,2], 'Design and Comm Graphics':[8,20,19,20,17,11,4,1],
                'Economics':[10,18,23,22,15,8,3,1], 'Engineering':[9,17,22,22,16,9,4,1],
                'English':[8,16,23,23,17,8,4,1], 'French':[12,19,22,20,14,8,4,1],
                'Geography':[10,18,23,22,15,8,3,1], 'German':[13,20,22,19,13,8,4,1],
                'History':[8,20,19,20,17,10,4,2], 'Home Economics':[6,16,18,20,19,13,6,2],
                'Irish':[4,27,27,19,13,6,3,1], Italian:[7,24,21,19,16,9,3,1], Japanese:[5,27,24,20,14,7,2,1],
                Latin:[8,21,20,20,17,9,4,1], Lithuanian:[4,31,26,19,12,6,2,0], 'Mandarin-Chinese':[2,65,28,3,1,1,0,0],
                Mathematics:[5,19,21,22,17,10,4,2], 'Music':[8,26,28,21,11,4,1,1], 'Physical Education':[4,24,23,20,15,8,4,2],
                Physics:[9,20,19,20,17,10,4,1], 'Physics and Chemistry':[4,21,26,19,14,10,4,2],
                Polish:[6,28,23,21,13,6,2,1], 'Politics and Society':[6,24,22,20,16,8,3,1], Portuguese:[8,31,25,18,11,5,2,0],
                'Religious Education':[5,22,27,23,15,6,2,0], Russian:[5,32,28,18,11,4,2,0], Spanish:[6,22,24,20,15,8,4,1],
                Technology:[5,16,26,23,16,9,4,1], Ukrainian:[5,30,27,19,12,5,2,0]
            };
            const GRADE_EXPLORER_H1:Record<string,number> = {
                'Mandarin-Chinese':90, Russian:73, Portuguese:49, Lithuanian:47, Greek:39, Polish:33, Latin:33,
                Italian:33, Ukrainian:30, Japanese:30, Arabic:27, 'Applied Maths':22, Chemistry:18, Physics:16,
                French:15, Accounting:14, Biology:14, 'Design and Comm Graphics':14, Spanish:13, German:13,
                English:13, Music:13, History:12, Art:12, 'Computer Science':12, 'Classical Studies':11, Irish:11,
                Technology:10, 'Home Economics':10, 'Politics and Society':9, Engineering:9, Mathematics:9,
                'Agricultural Science':8, Business:8, Geography:7, 'Physics and Chemistry':6,
                'Religious Education':5, Economics:5, 'Construction Technology':5, 'Physical Education':4
            };
            const GRADE_EXPLORER_GRADE_POINTS = [100, 88, 77, 66, 56, 46, 37, 0];
            
export const gradeRows=GRADE_EXPLORER_SUBJECTS.map(name=>{
 const profile=GRADE_EXPLORER_FALLBACK_PROFILES[name]??[12,19,22,20,14,8,4,1];
 const h1=GRADE_EXPLORER_H1[name]??profile[0]!;
 const tail=profile.slice(1),total=tail.reduce((a,b)=>a+b,0);
 const raw=tail.map(v=>v*(100-h1)/total);
 const rounded=raw.map(Math.floor);
 const left=100-h1-rounded.reduce((a,b)=>a+b,0);
 for(const {i} of raw.map((v,i)=>({i,fraction:v-rounded[i]!})).sort((a,b)=>b.fraction-a.fraction).slice(0,left))rounded[i]=rounded[i]!+1;
 const distribution=[h1,...rounded];
 return {name,distribution,candidates:GRADE_EXPLORER_CANDIDATES_2026[name]??null,averagePoints:Math.round(distribution.reduce((s,v,i)=>s+v*GRADE_EXPLORER_GRADE_POINTS[i]!,0)/100)};
});
const subjectKey=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]/g,'');
const aliases:Readonly<Record<string,string>>={maths:'mathematics',appliedmathematics:'appliedmaths',constructionstudies:'constructiontechnology',designandcommunicationgraphics:'designandcommgraphics',dcg:'designandcommgraphics',agscience:'agriculturalscience',pe:'physicaleducation',mandarinchinese:'mandarinchinese'};
export function gradeExplorerSubjectMatches(name:string,subjects:readonly string[]){
 const key=subjectKey(name);return subjects.some(subject=>{const source=subjectKey(subject);return (aliases[source]??source)===key;});
}
export function sortedGradeRows(query:string,coreOnly:boolean,sort:string,subjects?:readonly string[]){
 const rows=gradeRows.filter(r=>r.name.toLowerCase().includes(query.trim().toLowerCase())&&(!coreOnly||!GRADE_EXPLORER_EXCLUDED.includes(r.name))&&(!subjects||gradeExplorerSubjectMatches(r.name,subjects)));
 const value=(r:typeof gradeRows[number])=>sort==='average'?r.averagePoints:sort==='candidates'?r.candidates??0:sort==='pass'?100-r.distribution[7]!:['bracket-2','bracket-4','bracket-5'].includes(sort)?r.distribution.slice(0,Number(sort.slice(8))).reduce((sum,value)=>sum+value,0):sort.startsWith('grade-')?r.distribution[Number(sort.slice(6))]??0:0;
 return rows.sort((a,b)=>value(b)-value(a)||a.name.localeCompare(b.name));
}
