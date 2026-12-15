import { useContext, useState, type MouseEvent,type ReactNode } from 'react';
import {ParityContext} from '../parity/presentation';
import { Button, TextInput } from './controls';
import { workspaceRoutes, toolGroups, legacyRoutes, type WorkspaceRoute } from '../workspace-routes';
import { previewTools, previewToolPath, toolAvailable, type PreviewTool } from '../tools';
import { designPreview, site, variant } from '../site';

export function SidebarFrame({mode,children}:{mode:'hover'|'expanded'|'collapsed';children:ReactNode}){
 const [manual,setManual]=useState(false),[hovered,setHovered]=useState(false),[focused,setFocused]=useState(false);
 const open=mode==='expanded'||manual||mode==='hover'&&(hovered||focused);
 return <div className="account-sidebar-frame" data-open={open} onMouseEnter={()=>setHovered(true)} onMouseLeave={()=>setHovered(false)}>
  {mode!=='expanded'&&<Button variant="outline" aria-expanded={open} aria-controls="account-sidebar-content" onClick={()=>{if(mode==='hover'&&hovered&&!manual){setHovered(false);return;}setManual(v=>!v);}}>{open?'Hide navigation':'Show navigation'}</Button>}
  <div id="account-sidebar-content" hidden={!open} onFocusCapture={()=>setFocused(true)} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget))setFocused(false);}}>{children}</div>
 </div>;
}

export function ApplicationNavigation({mobile,tool,workspace,onNavigate,onOpenAdmin}:{mobile:boolean;tool:PreviewTool|null;workspace:WorkspaceRoute|null;onNavigate?:(event:MouseEvent<HTMLAnchorElement>)=>void;onOpenAdmin?:()=>void}){
 const [query,setQuery]=useState('');
 const search=query.trim().toLocaleLowerCase();
 return <nav className="preview-nav app-sidebar" aria-label="Preview">
   <div className="app-nav-group">
    <span className="app-nav-caption">Workspace</span>
    <a href="/" onClick={onNavigate} aria-current={!mobile&&!tool&&!workspace?'page':undefined}>Web</a>
    <a href="/mobile/" onClick={onNavigate} aria-current={mobile?'page':undefined}>Mobile</a>
    {Object.entries(workspaceRoutes).filter(([,item])=>!('lcOnly' in item)||variant==='lc').map(([id,item])=><a key={id} href={'/'+id} onClick={onNavigate} aria-current={workspace===id?'page':undefined}>{item.label}</a>)}
    {designPreview&&<a href="/design-system/" onClick={onNavigate}>Design system</a>}
   </div>
   <div className="app-nav-group">
    <TextInput label="Find a study tool" type="search" value={query} onChange={event=>setQuery(event.target.value)} onClear={()=>setQuery('')}/>
    {search==='admin'&&onOpenAdmin&&<Button variant="outline" onClick={()=>{setQuery('');onOpenAdmin();}}>Open admin dashboard</Button>}
    {toolGroups.map(group=>{
      const slugs=group.slugs.filter(slug=>toolAvailable(slug,variant)&&previewTools[slug].toLocaleLowerCase().includes(search));
      return slugs.length>0?<div key={group.label} className="app-nav-group">
       <span className="app-nav-caption">{group.label}</span>
       {slugs.map(slug=><a key={slug} href={previewToolPath(slug)} onClick={onNavigate} aria-current={tool===slug?'page':undefined}>{previewTools[slug]}</a>)}
      </div>:null;
    })}
    {search&&!(search==='admin'&&onOpenAdmin)&&!'maths helper'.includes(search)&&!Object.entries(previewTools).some(([slug,label])=>toolAvailable(slug as PreviewTool,variant)&&label.toLocaleLowerCase().includes(search))&&<p role="status">No matching study tools.</p>}
   </div>
   {legacyRoutes.length>0&&<div className="app-nav-group app-legacy-links">
    <span className="app-nav-caption">Still on the original site</span>
    {legacyRoutes.filter(item=>!('lcOnly' in item)||variant==='lc').map(item=><a key={item.path} href={site.origin+item.path}>{item.label} <span aria-label="Original website">↗</span></a>)}
    <span className="sl-help">These links leave the preview. Production data is not connected here.</span>
   </div>}
 </nav>;
}

const originalTools=[
 ['formula-book','📘','Formula Book','The official Formulae & Tables booklet allowed in the exam — searchable and browsable.'],
 ['maths-helper','∑','Maths Helper','Ask an AI tutor questions, enter equations and get exam-style worked solutions.'],
 ['scientific-calculator','▦','Scientific Calculator','A digital scientific calculator with FX-85GTX and FX-85GT CW layouts.'],
 ['cao-points-calculator','◎','CAO Points Calculator','Work out your best-6 CAO points, or find grade combinations that reach a target.'],
 ['quadratic-solver','➗','Quadratic Solver','Enter a, b and c and see the roots instantly — as exact fractions or decimals.'],
 ['translate','🌐','Translate','Quick translations between languages — free, instant, no sign-in needed.'],
 ['suvat-calculator','🚀','Motion Solver','Enter any 3 of u, v, a, t, s and the rest are solved for — for Physics mechanics.'],
 ['statistics-calculator','📊','Statistics Calculator','Mean, median, mode, quartiles and standard deviation from a list of numbers.'],
 ['periodic-table','🧪','Periodic Table','All 118 elements — searchable, with atomic mass and category at a glance.'],
 ['unit-converter','📐','Unit Converter','Length, mass, volume, temperature, time and speed, converted instantly.'],
 ['word-counter','📝','Word Counter','Word/character counts, reading time, and a readability score for essays.'],
 ['simultaneous-equation-solver','🔢','Simultaneous Equations','Solves two linear equations in x and y — as exact fractions or decimals.'],
 ['trigonometry-solver','📏','Trigonometry Solver','Enter any 2 sides/angles of a right-angled triangle and the rest are solved for.'],
 ['chemistry-calculator','⚗️','Chemistry Calculator','pH, pOH, [H⁺] and [OH⁻] conversions, plus a quick molarity calculator.'],
 ['significant-figures-calculator','🔬','Significant Figures','Round any number to a chosen number of sig figs, with scientific notation.'],
 ['leaving-cert-grade-explorer','📈','Grade Explorer','Compare Leaving Certificate grade distributions by subject.']
] as const;
// Original study-prep tool directory, ported as data rather than importing a legacy script.
const originalNativeTools=[
 ['exam-countdown','Exam countdown','Organisation','Count the days until your next exam using a date from your timetable.'],
 ['grade-boundaries','Grade boundaries','Organisation','Convert a percentage into a Leaving Certificate or Junior Cycle grade.'],
 ['exam-time-allocation','Exam time allocation','Organisation','Divide exam time across questions in proportion to the marks available.'],
 ['printable-study-timetable','Printable study timetable','Organisation','Lay out a week of study blocks and print your timetable.'],
 ['study-catch-up-planner','Study catch-up planner','Organisation','Distribute topics across the study days available before an exam.'],
 ['essay-planner','Essay planner','Organisation','Outline a thesis, supporting arguments, evidence and conclusion before writing.'],
 ['pomodoro-timer','Pomodoro focus timer','Organisation','Set a focus interval and take a timed break.'],
 ['bibliography-generator','Bibliography generator','Organisation','Format a book or website reference in a common Harvard author–date style.'],
 ['coursework-deadlines','Coursework deadline calendar','Organisation','Browse selected provisional 2027 Leaving Certificate completion dates.','lc'],
 ['subject-choice-adviser','Subject choice adviser','Organisation','Compare subject preferences, school availability and entry requirements.','lc'],
 ['cao-eligibility-checker','CAO eligibility checker','Organisation','Compare your grades with published requirements you enter for a course.','lc'],
 ['irish-verb-conjugator','Irish irregular verb practice','Languages','Review forms of the eleven irregular Irish verbs in the past, present and future tenses.'],
 ['spanish-verb-conjugator','Spanish verb conjugator','Languages','Practise regular verb endings and common irregular present-tense forms.'],
 ['sraith-pictiur-randomiser','Sraith Pictiúr randomiser','Languages','Choose a picture sequence number from your exam-year prescribed material.','lc'],
 ['graph-plotter','Graph plotter','Maths','Plot a function of x and inspect sampled values on the graph.'],
 ['differentiation-calculator','Differentiation calculator','Maths','Differentiate a polynomial term by term using the power rule.'],
 ['integration-calculator','Integration calculator','Maths','Integrate a polynomial and optionally evaluate a definite integral.'],
 ['matrix-calculator','Matrix calculator','Maths','Add, subtract, multiply, transpose and invert matrices or find their determinant.'],
 ['probability-distribution','Probability distribution calculator','Maths','Calculate exact and cumulative binomial and Poisson probabilities.'],
 ['chemical-equation-balancer','Chemical equation balancer','Science','Find the smallest whole-number coefficients for a neutral chemical equation.'],
 ['circuit-simulator','Circuit simulator','Science','Compare current and voltage in series and parallel resistor circuits.'],
 ['ray-diagram-simulator','Ray diagram simulator','Science','Explore image formation in a thin converging or diverging lens.'],
 ['economics-graph-generator','Economics graph generator','Other subjects','Plot linear supply and demand and calculate their equilibrium.'],
 ['accounting-worksheet','Accounting worksheet generator','Other subjects','Generate debit and credit practice transactions with a printable answer key.'],
 ['music-interval-trainer','Music interval trainer','Other subjects','Listen to pairs of notes and practise identifying the interval.'],
 ['economics-simulator','Economics simulator','Other subjects','Explore taxes, subsidies, elasticity and shifts in a competitive market.'],
 ['physics-virtual-lab','Physics virtual laboratory','Science','Investigate motion and Ohm’s law, then explore circuits and ray diagrams.'],
 ['biology-diagram-trainer','Biology diagram trainer','Science','Label cell structures, follow a DNA diagram, identify an osmosis setup and complete a genetic cross.'],
 ['applied-maths-simulator','Applied Maths simulator','Maths','Explore projectiles, collisions, connected particles and Euler’s method.','lc'],
 ['music-theory-trainer','Music theory and listening trainer','Other subjects','Practise melodies, rhythms and cadences, or use your own set-work audio.'],
 ['music-chord-trainer','Music chord trainer','Other subjects','Listen to triads and practise identifying their quality.'],
 ['marks-needed-calculator','Marks-needed calculator','Organisation','Calculate the written mark you need after other assessments.','lc'],
 ['oral-practice','Oral practice','Languages','Practise answering Irish and modern language oral questions.'],
 ['listening-practice','Listening practice','Languages','Replay clips, check your answers and save vocabulary.']
] as const;
export function ToolDirectory(){
 const parity=!!useContext(ParityContext);
 const [query,setQuery]=useState('');
 const q=query.trim().toLowerCase();
 if(parity){const native=originalNativeTools.filter(([slug])=>toolAvailable(slug,variant));const groups=[...new Set(native.map(row=>row[2]))];return <section className="parity-landing parity-tools" aria-label="Study tool directory"><p className="muted">Extra study tools that don't fit neatly anywhere else.</p><div className="class-grid">{originalTools.filter(([slug])=>slug==='formula-book'?variant==='lc':slug==='maths-helper'||toolAvailable(slug,variant)).map(([slug,icon,label,desc])=><a key={slug} className="class-tile" href={slug==='formula-book'||slug==='maths-helper'?'/'+slug:previewToolPath(slug)}><strong>{icon} {label}</strong><span className="small">{desc}</span></a>)}</div>{groups.map(group=><section className="prep-tool-group" key={group}><div className="section-title"><h2>{group}</h2></div><div className="class-grid">{native.filter(row=>row[2]===group).map(([slug,title,,description])=><a className="class-tile" key={slug} href={previewToolPath(slug)}><strong>{title}</strong><span className="small">{description}</span></a>)}</div></section>)}</section>;}
 return <section className="study-panel sl-stack" aria-label="Study tool directory">
  <TextInput label="Search tool directory" value={query} onChange={event=>setQuery(event.target.value)} type="search"/>
  {toolGroups.map(group=>{
   const matches=group.slugs.filter(slug=>toolAvailable(slug,variant)&&previewTools[slug].toLowerCase().includes(q));
   return matches.length>0?<section className="sl-stack" key={group.label}><h2>{group.label}</h2><div className="app-tool-grid">{matches.map(slug=><a className="app-tool-tile" key={slug} href={previewToolPath(slug)}><strong>{previewTools[slug]}</strong><span>Open tool →</span></a>)}</div></section>:null;
  })}
  {(!q||'maths helper'.includes(q))&&<section className="sl-stack"><h2>AI study assistant</h2><div className="app-tool-grid"><a className="app-tool-tile" href="/maths-helper"><strong>Maths Helper</strong><span>Open tutor →</span></a></div></section>}
  {q&&!'maths helper'.includes(q)&&!Object.entries(previewTools).some(([slug,label])=>toolAvailable(slug as PreviewTool,variant)&&label.toLowerCase().includes(q))&&<p role="status">No matching tools.</p>}
  {q&&<Button variant="outline" onClick={()=>setQuery('')}>Clear directory search</Button>}
 </section>;
}
