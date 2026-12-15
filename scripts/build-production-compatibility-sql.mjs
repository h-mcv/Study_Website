import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

// Package only. This never connects to a database. The listed release-only
// adaptations deliberately replace incompatible historical migrations.
const base='docs/migration/sql/';
export const compatibilityParts=Object.freeze([
 [base+'production-react-preflight.sql',false],
 [base+'production-exam-paper-answers.sql',true],
 ['supabase/migrations/0027_private_chat_lookup.sql',false],
 ['supabase/migrations/0028_verified_ultimate_moves.sql',false],
 [base+'production-game-scores.sql',true],
 [base+'production-community-reports.sql',true],
 ['supabase/migrations/0031_admin_revision_checked_study_patch.sql',false],
 [base+'production-browser-grants.sql',false],
 [base+'production-react-postflight.sql',false]
].map(Object.freeze));
export async function buildProductionCompatibilitySql(){
 const parts=[];
 for(const [file,wrapped] of compatibilityParts){
  const source=await readFile(new URL('../'+file,import.meta.url),'utf8');
  const begin=source.match(/^begin;[ \t]*$/gim)??[],commit=source.match(/^commit;[ \t]*$/gim)??[];
  if(begin.length!==(wrapped?1:0)||commit.length!==(wrapped?1:0)||/^rollback;[ \t]*$/im.test(source))throw Error('Unexpected transaction boundary in '+file);
  if(wrapped&&!/\ncommit;\s*$/i.test(source))throw Error('Unexpected trailing SQL in '+file);
  const sql=wrapped?source.replace(/^begin;[ \t]*$/im,'').replace(/^commit;[ \t]*$/im,''):source;
  parts.push('-- '+file+' SHA256 '+createHash('sha256').update(source).digest('hex')+'\n'+sql.trim());
 }
 return '-- REVIEW ONLY: verify target project, approved source SHA, backup and maintenance window.\n-- All reviewed database compatibility changes succeed together or roll back.\n-- Do not apply to a partially migrated database or replay historical migrations.\nbegin;\nset local lock_timeout = \'5s\';\nset local statement_timeout = \'90s\';\n\n'+parts.join('\n\n')+'\n\ncommit;\n';
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const file=process.argv[2];if(!file||!file.endsWith('.sql')||process.argv.length!==3)throw Error('Usage: node scripts/build-production-compatibility-sql.mjs /path/to/review-only.sql');
 await writeFile(file,await buildProductionCompatibilitySql(),{flag:'wx'});
 console.log('Prepared review-only compatibility SQL. No database connection or execution.');
}
