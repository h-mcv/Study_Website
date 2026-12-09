import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
test('feature controls use shared components rather than standalone native form markup',()=>{
 const root=new URL('../preview/src/features/',import.meta.url);
 const violations=[];
 function visit(dir){for(const entry of readdirSync(dir,{withFileTypes:true})){const path=new URL(entry.name+(entry.isDirectory()?'/':''),dir);if(entry.isDirectory())visit(path);else if(entry.name.endsWith('.tsx')&&/<(?:button|input|select|textarea)\b/.test(readFileSync(path,'utf8')))violations.push(path.pathname);}}
 visit(root);assert.deepEqual(violations,[]);
});
