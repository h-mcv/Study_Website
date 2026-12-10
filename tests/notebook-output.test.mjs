import test from 'node:test';
import assert from 'node:assert/strict';
import {noteCropFromPoints,boundedNoteCrop} from '../preview/src/features/classes/notebook-output-model.ts';
test('question crop uses the displayed image scale and supports reverse drags',()=>{
 const display={width:400,height:200},source={width:2000,height:1000};
 assert.deepEqual(noteCropFromPoints(display,source,{x:300,y:150},{x:100,y:50}),{x:500,y:250,width:1000,height:500});
 assert.deepEqual(noteCropFromPoints(display,source,{x:-20,y:10},{x:500,y:250}),{x:0,y:50,width:2000,height:950});
 assert.equal(noteCropFromPoints(display,source,{x:100,y:100},{x:102,y:104}),null);
 assert.equal(noteCropFromPoints({width:0,height:200},source,{x:0,y:0},{x:400,y:200}),null);
 assert.equal(noteCropFromPoints(display,source,{x:NaN,y:0},{x:400,y:200}),null);
});
test('question crop limits output pixels without enlarging or reading outside the source',()=>{
 const source={width:2400,height:1800};
 assert.deepEqual(boundedNoteCrop(source,{x:0,y:0,width:2400,height:1800}),{width:1700,height:1275});
 assert.deepEqual(boundedNoteCrop(source,{x:100,y:100,width:200,height:300}),{width:200,height:300});
 assert.equal(boundedNoteCrop(source,{x:2300,y:0,width:200,height:300}),null);
 assert.equal(boundedNoteCrop(source,{x:0,y:0,width:0,height:300}),null);
 assert.equal(boundedNoteCrop({width:9000,height:9000},{x:0,y:0,width:200,height:300}),null);
});
