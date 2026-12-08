import test from 'node:test';
import assert from 'node:assert/strict';
import {buildMathsRequest,buildMathsStepQuestion,decodeMathsAnswer,equationKeys,mathsLevelAvailable,mathsModes} from '../preview/src/features/assistant/maths-helper-model.ts';
import {createStudyAiJson} from '../preview/src/data/study-ai-json.ts';

const raw={summary:'Solve the equation',steps:[{title:'Subtract 2',math:'x=3',explanation:'Subtract 2 from both sides.',why:'Equality is preserved.',rule:'Subtraction',check:'3+2=5'}],finalAnswer:'x=3',note:'Check your result.'};
test('Maths Helper validates course, level and all four answer modes',()=>{
 assert.equal(mathsLevelAvailable('jc','higher'),false);
 assert.equal(mathsLevelAvailable('lc','common'),false);
 assert.equal(mathsLevelAvailable('jc','common'),true);
 assert.equal(mathsLevelAvailable('lc','ordinary'),true);
 assert.throws(()=>buildMathsRequest('x=3','jc','higher','solve',[]));
 assert.throws(()=>buildMathsRequest(' '.repeat(5),'lc','higher','solve',[]));
 assert.throws(()=>buildMathsRequest('x'.repeat(6001),'lc','higher','solve',[]));
 for(const mode of mathsModes)assert.ok(buildMathsRequest('Find x','lc','higher',mode,[]).system.includes('Leaving Certificate'));
 assert.deepEqual(decodeMathsAnswer(raw,'solve'),{summary:'',steps:[],finalAnswer:'x=3',note:''});
 assert.deepEqual(decodeMathsAnswer(raw,'normal')?.steps[0],{title:'Subtract 2',math:'x=3',explanation:'',why:'',rule:'',check:''});
 assert.deepEqual(decodeMathsAnswer(raw,'help'),raw);
 assert.deepEqual(decodeMathsAnswer(raw,'ultra'),raw);
 assert.equal(decodeMathsAnswer({...raw,finalAnswer:42},'solve'),undefined);
 assert.equal(decodeMathsAnswer({...raw,steps:[{math:'x=3'}]},'help'),undefined);
 assert.equal(decodeMathsAnswer({...raw,steps:Array(41).fill(raw.steps[0])},'help'),undefined);
 assert.ok(equationKeys.some(([label,latex])=>label==='Fraction'&&latex==='\\frac{a}{b}'));
});
test('Step follow-up retains only the selected working and original question',()=>{
 const exchange={question:'Find x',mode:'help',answer:raw};
 assert.match(buildMathsStepQuestion(exchange,0),/Original question: Find x/);
 assert.match(buildMathsStepQuestion(exchange,0),/Working: x=3/);
 assert.throws(()=>buildMathsStepQuestion(exchange,1));
});
test('Maths Helper limits history and sends no other study data',()=>{
 const history=Array.from({length:5},(_,i)=>({question:'question '+i,mode:'help',answer:raw}));
 const input=buildMathsRequest('follow up','jc','common','ultra',history);
 const sent=JSON.parse(input.text);
 assert.deepEqual(Object.keys(sent),['question','recent']);
 assert.deepEqual(sent.recent.map(x=>x.question),['question 3','question 4']);
 assert.equal(sent.question,'follow up');
 assert.match(input.system,/Junior Cycle/);
 assert.ok(input.system.length+input.text.length<=22000);
});
test('Maths Helper uses the existing authenticated JSON service and rejects stale sessions',async()=>{
 let snapshot={status:'guest'},listener;
 const session={getSnapshot:()=>snapshot,subscribe:fn=>{listener=fn;return()=>{listener=undefined;}}};
 let calls=0,resolve;
 const client={invoke(name,{body}){calls++;assert.equal(name,'ai-chat');assert.equal(JSON.parse(body.contents[0].parts[0].text).question,'Find x');return new Promise(r=>{resolve=r;});}};
 const request=createStudyAiJson(client,session);
 const input=buildMathsRequest('Find x','lc','higher','help',[]);
 const decode=value=>decodeMathsAnswer(value,'help');
 assert.deepEqual(await request(input,decode),{status:'blocked'});
 assert.equal(calls,0);
 snapshot={status:'account',accountId:'a'};
 const pending=request(input,decode);
 snapshot={status:'account',accountId:'b'};listener();
 assert.deepEqual(await pending,{status:'cancelled'});
 resolve({data:{candidates:[{content:{parts:[{text:JSON.stringify(raw)}]}}]},error:null});
 const next=request(input,decode);
 resolve({data:{candidates:[{content:{parts:[{text:JSON.stringify(raw)}]}}]},error:null});
 assert.deepEqual(await next,{status:'ready',value:raw});
 assert.equal(listener,undefined);
 assert.equal(calls,2);
});

test('AI port rejects oversized or invalid photo data and keeps the existing vision routing',async()=>{
 const session={getSnapshot:()=>({status:'account',accountId:'test'}),subscribe:()=>()=>{}};
 let sent;
 const request=createStudyAiJson({async invoke(name,{body}){sent=body;return {data:{candidates:[{content:{parts:[{text:JSON.stringify(raw)}]}}]},error:null};}},session);
 const input=buildMathsRequest('Read the image','lc','higher','help',[]);
 const decode=value=>decodeMathsAnswer(value,'help');
 for(const image of [{mimeType:'image/svg+xml',data:'/9j/'},{mimeType:'image/jpeg',data:'not base64'},{mimeType:'image/jpeg',data:'/9j/'+'A'.repeat(150000)}]){
  assert.deepEqual(await request({...input,image},decode),{status:'invalid-request'});
 }
 assert.equal(sent,undefined);
 const image={mimeType:'image/jpeg',data:'/9j/AA=='};
 assert.deepEqual(await request({...input,image,preferProvider:'groq'},decode),{status:'ready',value:raw});
 assert.deepEqual(sent.contents[0].parts[1],{inlineData:image});
 assert.equal(sent.preferProvider,undefined);
 assert.ok(JSON.stringify(sent).length<190000);
});
