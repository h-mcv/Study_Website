import {isRecord} from '../../data/legacy-snapshot.ts';

/** Use question wording and explicit numeric metadata, never the expected answer. */
export function needsPracticeCalculator(question:{question?:unknown;type?:unknown;taskData?:unknown}):boolean{
 const prompt=typeof question.question==='string'?question.question:'';
 if(/\b(?:without (?:a |using a |using the )?calculator|non[- ]calculator|mental (?:maths|math|arithmetic))\b/i.test(prompt))return false;
 if(question.type==='timeline'||question.type==='list'||typeof question.type==='string'&&question.type.startsWith('diagram_'))return false;
 const task=question.taskData;
 if(isRecord(task)&&(Object.hasOwn(task,'numericCriterion')||Object.hasOwn(task,'workingCriterion')))return true;
 if(/^\s*(?:define|state the formula|recall|write (?:down )?the formula|explain how|describe how|what is the formula)\b/i.test(prompt))return false;
 return /\b(?:calculate|compute|work out|evaluate|estimate|determine|find|how (?:much|many|long|fast|far))\b/i.test(prompt)&&(/\d/.test(prompt)||/\b(?:calculate|compute|work out|evaluate)\b/i.test(prompt))||/\b(?:substitute|numerical (?:value|result)|percentage change)\b/i.test(prompt)&&/\d/.test(prompt)||/\bwhat (?:is|are)\b/i.test(prompt)&&/\d\s*(?:[+×÷*/^−]|%\s+of\b|\s+(?:plus|minus|times|divided by)\b)\s*\d/i.test(prompt);
}

/** Arithmetic only. No evaluation of JavaScript, assignments, names or external calls. */
export function calculatePracticeExpression(input:string):string|null{
 if(!input.trim()||input.length>160)return null;
 const source=input.replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-').replace(/√\s*\(/g,'sqrt(').replace(/π/g,'pi');
 let pos=0,depth=0;
 const space=()=>{while(/\s/.test(source.charAt(pos))&&pos<source.length)pos++;};
 const eat=(token:string)=>{space();if(source.slice(pos,pos+token.length)!==token)return false;pos+=token.length;return true;};
 function atom():number{
  if(++depth>32)throw Error('Too deeply nested');
  try{
   if(eat('(')){const value=sum();if(!eat(')'))throw Error('Missing parenthesis');return value;}
   if(eat('sqrt')){if(!eat('('))throw Error('Missing parenthesis');const value=sum();if(!eat(')'))throw Error('Missing parenthesis');return Math.sqrt(value);}
   if(eat('pi'))return Math.PI;
   space();const match=/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(source.slice(pos));
   if(!match)throw Error('Expected number');pos+=match[0].length;return Number(match[0]);
  }finally{depth--;}
 }
 function power():number{let value=atom();if(eat('%'))value/=100;if(eat('^'))value=Math.pow(value,signed());return value;}
 function signed():number{if(eat('+'))return signed();if(eat('-'))return -signed();return power();}
 function product():number{let value=signed();for(;;){if(eat('*'))value*=signed();else if(eat('/'))value/=signed();else return value;}}
 function sum():number{let value=product();for(;;){if(eat('+'))value+=product();else if(eat('-'))value-=product();else return value;}}
 try{const value=sum();space();if(pos!==source.length||!Number.isFinite(value))return null;return String(Number(value.toPrecision(12)));}catch{return null;}
}
