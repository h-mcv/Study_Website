import {createElement as h} from 'react';
export function ReferencePage({model,brand}){
 return h('main',{className:'reference-shell','aria-label':'Study reference'},
  h('nav',{className:'reference-nav','aria-label':'Study navigation'},h('a',{href:'/'},brand),h('a',{href:'/past-papers'},'Past papers'),h('a',{href:'/tools'},'Study tools')),
  h('h1',null,model.title),h('p',null,model.description),
  model.kind==='timetable'?h('section',{className:'sl-card sl-stack'},
   h('h2',null,'Examination dates'),
   model.rows.length?h('ul',null,model.rows.map((row,index)=>h('li',{key:index},h('time',{dateTime:row.date},row.date),' · '+row.title+' · '+row.start+'–'+row.end))):h('p',null,'No confirmed written timetable is included for this year. Check the SEC source.'),
   h('a',{href:model.source},'SEC schedule source'),
   h('a',{href:model.action},'Personalise my timetable'))
   :h('section',{className:'sl-card sl-stack'},h('h2',null,'What to practise'),h('ul',null,model.tips.map((tip,index)=>h('li',{key:index},tip))),
    h('h2',null,'Official past questions'),h('ul',null,model.examples.map((example,index)=>h('li',{key:index},h('a',{href:example.paper},example.label),' · ',h('a',{href:example.scheme},'Marking scheme')))),
    h('a',{href:model.action},'Find past papers and marking schemes')));
}
