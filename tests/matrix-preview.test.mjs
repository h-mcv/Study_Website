import assert from 'node:assert/strict';
import {test} from 'node:test';
import {calculateMatrix,needsSecondMatrix} from '../preview/src/features/tools/matrix-preview.ts';

test('matrix scalar multiplication and existing operations',()=>{
 assert.deepEqual(calculateMatrix('1 2\n3 4','','-2','scalar'),[[-2,-4],[-6,-8]]);
 assert.deepEqual(calculateMatrix('1 2\n3 4','','0','scalar'),[[0,0],[0,0]]);
 assert.deepEqual(calculateMatrix('1 2\n3 4','','','transpose'),[[1,3],[2,4]]);
 assert.equal(needsSecondMatrix('solve'),true);
 assert.equal(needsSecondMatrix('scalar'),false);
 assert.throws(()=>calculateMatrix('1 2','','','scalar'));
 assert.throws(()=>calculateMatrix('1e308','','10','scalar'));
});
test('solve uses existing matrix operations with residual and condition validation',()=>{
 const solution=calculateMatrix('2 1\n1 3','5\n5','','solve');
 assert.ok(Math.abs(solution[0][0]-2)<1e-12);
 assert.ok(Math.abs(solution[1][0]-1)<1e-12);
 const identity=calculateMatrix('2 1\n1 3','2 1\n1 3','','solve');
 for(let i=0;i<2;i++)for(let j=0;j<2;j++)assert.ok(Math.abs(identity[i][j]-Number(i===j))<1e-12);
 assert.throws(()=>calculateMatrix('1 2\n2 4','1\n2','','solve'),/singular/);
 assert.throws(()=>calculateMatrix('1 0\n0 1e-14','1\n1','','solve'),/ill-conditioned/);
 assert.throws(()=>calculateMatrix('1 2 3\n4 5 6','1\n2','','solve'));
 assert.throws(()=>calculateMatrix('1 0\n0 1','1','','solve'));
});
