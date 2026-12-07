import { matrixOperation, parseMatrix } from '../../../../study-prep/math.js';

export const matrixOperations={
 add:'Add',subtract:'Subtract',multiply:'Multiply',transpose:'Transpose',
 determinant:'Determinant',inverse:'Inverse',scalar:'Scalar multiplication',solve:'Solve A × X = B'
} as const;
export type MatrixOperation=keyof typeof matrixOperations;
export function needsSecondMatrix(operation:MatrixOperation){return ['add','subtract','multiply','solve'].includes(operation);}
function finite(rows:number[][]){if(rows.some(row=>row.some(value=>!Number.isFinite(value))))throw new Error('The result is too large to calculate. Try smaller values.');return rows;}
const norm=(rows:number[][])=>Math.max(...rows.map(row=>row.reduce((sum,value)=>sum+Math.abs(value),0)));

export function calculateMatrix(source:string,second:string,scalar:string,operation:MatrixOperation){
 if(!Object.hasOwn(matrixOperations,operation))throw new Error('Choose a supported operation.');
 const a:number[][]=parseMatrix(source);
 if(operation==='scalar'){
  if(!scalar.trim()||!Number.isFinite(Number(scalar)))throw new Error('Enter a finite scalar.');
  return finite(a.map(row=>row.map(value=>value*Number(scalar))));
 }
 const b:number[][]|null=needsSecondMatrix(operation)?parseMatrix(second):null;
 if(operation==='solve'){
  if(a.length!==a[0]!.length||!b||b.length!==a.length)throw new Error('Use a square coefficient matrix A and the same number of rows in B.');
  // Reuse the established pivoting and multiplication engine. This small
  // numerical solver rejects ill-conditioned results rather than displaying
  // an unreliable answer as if it were exact.
  const inverse=finite(matrixOperation(a,null,'inverse'));
  const condition=norm(a)*norm(inverse);
  if(!Number.isFinite(condition)||condition>1e12)throw new Error('This system is numerically ill-conditioned; a reliable approximate solution is unavailable.');
  const solution=finite(matrixOperation(inverse,b,'multiply'));
  const reconstructed=finite(matrixOperation(a,solution,'multiply'));
  const residual=norm(reconstructed.map((row,i)=>row.map((value,j)=>value-b[i]![j]!)));
  const scale=norm(a)*norm(solution)+norm(b);
  if(!Number.isFinite(scale)||residual>1e-10*Math.max(Number.MIN_VALUE,scale))throw new Error('The numerical solution could not be verified.');
  return solution;
 }
 return finite(matrixOperation(a,b,operation));
}
