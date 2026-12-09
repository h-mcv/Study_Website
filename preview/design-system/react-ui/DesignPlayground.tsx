import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Button, ButtonGroup, Checkbox, ColorPicker, DateRange, DateTimeField, RadioGroup, RangeSlider, MultiSelectField, Segmented, SelectField, Slider, Switch, Tabs, TextArea, TextInput, ThemeScope } from '../../src/ui/controls';
import { Accordion, Breadcrumbs, Card, EmptyState, ErrorState, Gallery, Grid, LoadingState, LocalSearch, Metric, Navigation, Notice, Progress, Row, Stack } from './layout';
import { Dialog, InfoDisclosure } from './overlays';
import { LineChart, BarChart, ProportionChart } from './charts';
import { MoreDemo } from './MoreDemo';
import { EducationDemo } from './EducationDemo';
import '../../src/ui/tokens.css';

const SUBJECTS=[{id:'maths',label:'Mathematics'},{id:'physics',label:'Physics'},{id:'music',label:'Music'}];
type Family = {id:string;name:string;category:string;description:string;usage:string;limitations:string};
const family=(id:string,name:string,category:string,description:string,usage:string,limitations:string):Family=>({id,name,category,description,usage,limitations});
export const CATALOG: readonly Family[]=[
family('01','Buttons and action controls','Controls','Actions with size, loading and variant options.','<Button variant="primary">Save</Button>','Split buttons and async submission ownership still need integration.'),
family('02','Text inputs and text areas','Controls','Labelled fields, errors, counts and optional adornments.','<TextInput label="Deck name" value={name} onChange={handleChange} />','Check autofill, long text and editor sizing in actual browsers.'),
family('03','Search fields and searchable selectors','Controls','Local filtering and keyboard selection.','<LocalSearch label="Find a subject" items={subjects} onSelect={select} />','Async providers, recent search and rich matching still outstanding.'),
family('04','Dropdown menus and select controls','Controls','Grouped native single selection and searchable inline multiple selection.','<SelectField label="Subject" options={subjects} value={value} onChange={setValue} />','Floating positioned menus and icon-rich options outstanding.'),
family('05','Segmented controls and tabs','Controls','Compact and standard segments; horizontal and vertical keyboard-operable tabs.','<Tabs label="Study mode" options={modes} value={mode} onChange={setMode}>{content}</Tabs>','Additional browser and RTL combinations pending.'),
family('06','Sliders and range controls','Controls','Native single-value sliders and paired range endpoints with units.','<Slider label="Minutes" min={5} max={60} value={minutes} onChange={setMinutes} />','Single-track dual-thumb, nonlinear scales and configurable ticks outstanding.'),
family('07','Checkboxes, radio buttons and switches','Controls','Labelled controlled boolean and exclusive choices.','<Switch label="Show explanation" checked={show} onChange={setShow} />','Checklist appearance and mixed-state tests pending.'),
family('08','Date and time pickers','Controls','Native local date/time and two-field date ranges.','<DateTimeField label="Deadline" mode="date" />','Disabled dates, custom calendar and timezone integration outstanding.'),
family('09','Colour pickers','Controls','Custom colour and selectable swatches.','<ColorPicker label="Subject colour" value={color} onChange={setColor} />','Opacity, RGB/HSL and recents outstanding.'),
family('10','Popovers, tooltips and contextual menus','Controls','Accessible inline informational disclosure.','<InfoDisclosure label="More information">Explanation</InfoDisclosure>','Floating overlays, collision detection and contextual menus outstanding.'),
family('11','Cards and containers','Layout','Bordered and flat containers with header, footer and actions.','<Card title="Physics">Content</Card>','Selectable/media variants and formal integration pending.'),
family('12','Responsive grids and flexible layouts','Layout','Wrapping rows, stacks and container-sensitive grids.','<Grid minWidth={180}><Card /><Card /></Grid>','Bento spans and unequal column recipes outstanding.'),
family('13','Accordions and expandable panels','Layout','Single or multiple expanded sections.','<Accordion items={items} multiple />','Animation and nested focus browser tests pending.'),
family('14','Carousels and media galleries','Layout','Scroll-snap galleries and explicit position controls.','<Gallery label="Study cards" items={items} />','Image enlargement, RTL, resize and touch verification outstanding.'),
family('15','Dialogs, modals and drawers','Layout','Native modal/dialog, drawer and sheet with discard guard.','<Dialog open={open} dirty={dirty} title="Edit" onRequestClose={close}>{editor}</Dialog>','Draft persistence, overlay stacking, scroll lock and full browser verification outstanding.'),
family('16','Navigation and breadcrumbs','Layout','Navigation and active-page indicators.','<Navigation label="Subjects" items={subjects} active={subject} onSelect={select} />','Router, nested groups, responsive app sidebar and PWA integration outstanding.'),
family('17','Notifications, banners and status messages','Layout','Inline notices and explicit dismiss/action callbacks.','<Notice tone="info" title="Offline">Edits remain local.</Notice>','Toast queue, undo and deduplication outstanding.'),
family('18','Loading, empty and error states','Layout','Skeletons, recoverable errors and empty states.','<ErrorState description="Try again" onRetry={retry} />','Real data-loading and offline integration pending.'),
family('19','Line and area charts','Data visualisation','Multi-series numerical line and area plots with gaps for missing observations.','<LineChart title="Results" series={series} />','Reference lines and keyboard observation inspection available. Time/categorical axes and zoom remain open.'),
family('20','Bar and column charts','Data visualisation','Signed absolute and percentage stacked bars.','<BarChart title="Study time" categories={categories} />','Grouped, horizontal and interactive legend variants available. Sorting and further value-label variants remain open.'),
family('21','Pie and doughnut charts','Data visualisation','Proportion charts with selectable numerical legend.','<ProportionChart title="Study time" items={items} />','Additional visual variants and browser checks outstanding.'),
family("22","Scatter plots and bubble charts","Data visualisation","Grouped points, relative bubble area, selectable point details and correlation.","<ScatterChart title=\"Experiment\" points={points} showCorrelation />","Trend lines, zoom, panning and hover tooltips outstanding."),
family("23","Heatmaps and activity calendars","Data visualisation","Matrix heatmaps with configurable scale and explicit missing values.","<Heatmap title=\"Activity\" rows={rows} columns={columns} values={values} />","Calendar-shaped weekly and monthly activity variants outstanding."),
family("24","Radar charts","Data visualisation","Compare multiple series on a common scale with a numerical table.","<RadarChart title=\"Skills\" axes={axes} series={series} />","Tooltip and axis-scale variations outstanding."),
family("25","Treemaps","Data visualisation","Proportional rectangles with validated hierarchy and drill-down.","<Treemap title=\"Study time\" items={items} />","Advanced tiling and colour-scale variants outstanding."),
family("26","Sankey and flow visualisations","Data visualisation","Width-scaled adjacent-stage flows and node selection.","<Sankey title=\"Learning paths\" nodes={nodes} links={links} />","General graph layout, link labels and collision avoidance outstanding."),
family('27','Progress indicators and numerical metrics','Data visualisation','Native progress and numerical metric cards.','<Progress label="Review progress" value={65} />','Rings, sparklines and multi-stage variants outstanding.'),
family("28","Interactive data tables","Data visualisation","Search, sorting, paging, row selection, controlled editing and CSV copying.","<DataTable title=\"Results\" columns={columns} rows={rows} />","Virtualisation, calculated columns, validation and spreadsheet navigation outstanding."),
family("29","Statistical and distribution charts","Data visualisation","Histogram, box plot and normal density with numerical interval probability.","<DistributionChart title=\"Marks\" values={values} />","Selected-interval shading and extra statistical overlays outstanding."),
family("30","Flowcharts and decision trees","Diagrams and planning","Acyclic layered graphs with direction, labels and node selection.","<Flowchart title=\"Revision\" nodes={nodes} edges={edges} />","Cycle handling, edge routing and advanced layout outstanding."),
family("31","Mind maps and concept maps","Diagrams and planning","Collapsible hierarchical concepts with explanations.","<MindMap title=\"Topic map\" root={root} />","Radial layout, cross-connections, zoom and pan outstanding."),
family("32","Timelines and sequences","Diagrams and planning","Ordered events with horizontal and vertical views and details.","<Timeline title=\"Revision\" events={events} />","Scaled dates, period spans and media outstanding."),
family("33","Node editors and networks","Diagrams and planning","Editable network using controlled movement and connection callbacks.","<NetworkEditor title=\"Concepts\" nodes={nodes} edges={edges} onMove={move} />","Pointer dragging, automatic layout and connection editing outstanding."),
family("34","Gantt charts and project roadmaps","Diagrams and planning","Calendar-day bars with progress, dependency labels and current-day marker.","<Gantt title=\"Coursework\" tasks={tasks} />","Dependency lines, milestone symbols and date zoom/editing outstanding."),
family("35","Calendars and timetables","Diagrams and planning","Monday-first month calendar and selected-date agenda.","<Calendar title=\"Planner\" month={month} events={events} onMonthChange={setMonth} onSelect={setDate} />","Week/day views, recurrence and planner-owned time blocks outstanding."),
family("36","Kanban boards and task organisers","Diagrams and planning","Filterable task columns, native drag and keyboard-accessible move selector.","<Kanban title=\"Tasks\" columns={columns} tasks={tasks} onMove={move} />","Touch drag, priority sorting and persistence integration outstanding."),
family("37","Decision matrices and comparison tools","Diagrams and planning","Weighted ranking with adjustable criterion weights.","<DecisionMatrix title=\"Compare\" criteria={criteria} options={options} onWeightChange={change} />","Score editing and multi-scenario analysis outstanding."),
family("38","Mathematical graph plotter","Educational graphics","Quadratic graph, adjustable coefficients, roots and turning point.","<QuadraticExplorer value={value} onChange={setValue} />","Arbitrary functions, safe expression parser, tangents, derivatives and pan/zoom need integration with the existing graph plotter."),
family("39","Geometry and trigonometry","Educational graphics","Live right-triangle dimensions, angle, area, perimeter and trigonometric ratios.","<TriangleExplorer value={value} onChange={setValue} />","Draggable vertices, general polygons, circles and transformations outstanding."),
family("40","Physics simulation engine","Educational graphics","Projectile trajectory, animation and numerical results with adjustable gravity and launch conditions.","<ProjectileExplorer value={value} onChange={setValue} />","Other physics models, vectors, linked time-series and browser animation checks outstanding."),
family("41","Electrical circuits and digital logic","Educational graphics","Ideal two-resistor circuit and logic gate truth tables with live controls.","<CircuitExplorer value={value} onChange={setValue} />","Arbitrary circuit networks, animated current, conventional gate symbols and further instrumentation outstanding."),
family("42","Interactive economic models","Educational graphics","Linear equilibrium, demand shifts, tax/subsidy, surplus and deadweight loss.","<MarketExplorer value={value} onChange={setValue} />","Price controls, other micro/macro models and elasticity-specific views outstanding."),
family("43","Probability and statistical experiments","Educational graphics","Seeded Bernoulli trials and binomial distribution with observed vs expected counts.","<ProbabilityExplorer />","Dice, sampling distributions, Monte Carlo estimators and animated individual trials outstanding."),
family("44","Interactive 3D models","Educational graphics","Rotatable and zoomable SVG projection of 3D wireframes.","<WireframeViewer labels />","Full 3D library, lighting, surfaces, depth, object selection and molecule/orbital models outstanding."),
family("45","Whiteboards and diagram annotation","Educational graphics","Controlled sketch data, pointer strokes, lines, highlighting, grid, undo/redo.","<SketchBoard marks={marks} onChange={setMarks} />","Eraser, shapes, text, image backgrounds, export and existing whiteboard format integration outstanding."),
family("46","Animation and algorithm visualisation","Educational graphics","Step playback, navigation, speed, progress and bubble-sort explanation.","<SortingDemo values={[64,25,82,12,43]} />","Pathfinding, binary search, cellular automata and additional animation templates outstanding."),
family("47","Interactive flashcards","Interactive learning","Controlled front/back viewer, navigation and explicit grading callbacks.","<FlashcardViewer card={card} index={index} total={total} revealed={revealed} onReveal={reveal} onPrevious={previous} onNext={next} />","Existing card-type adapters, keyboard bindings, review scheduler and persistence integration outstanding."),
family("48","Interactive quizzes and answer checking","Interactive learning","Single/multiple choice, exact text, numeric tolerance and ordering with explanations.","<QuestionView question={question} onResult={record} />","Matching, fill-in, diagrams, graph drawing, partial credit and Smart Test integration outstanding."),
family("49","Mathematical notation and rich content","Interactive learning","Shared visual mathematics editor, KaTeX formula rendering, and typed educational content.","<EducationalContent blocks={blocks} />","KaTeX/MathLive package integration and browser verification, sanitised Markdown, media and approved embedded components outstanding."),
family("50","Interactive learning experience composer","Interactive learning","Versioned allowlisted model configs, isolated interactive state, reset and copying configuration.","<LearningExperience config={config} />","General schema-driven composition of all component families, AI registry, save/restore and shared bindings outstanding."),

];

type Settings={theme:'light'|'dark';accent:string;background:string;border:string;fontScale:number;spacing:number;radius:number;speed:number;width:'desktop'|'tablet'|'mobile'};
const defaults=(theme:'light'|'dark'='light'):Settings=>({theme,accent:theme==='dark'?'#60a5fa':'#2563eb',background:theme==='dark'?'#212121':'#ffffff',border:theme==='dark'?'#3f3f46':'#e4e4e7',fontScale:100,spacing:100,radius:8,speed:150,width:'desktop'});
function validHex(v:unknown):v is string{return typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v);}
function bounded(v:unknown,min:number,max:number):v is number{return typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;}
export function readSettings(input:string):Settings{
  if(input.length>5000)throw new Error('Configuration too large');
  const data:unknown=JSON.parse(input);
  if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('Invalid settings object');
  const s=data as Record<string,unknown>;
  if(Object.keys(s).some(k=>!Object.prototype.hasOwnProperty.call(defaults(),k)))throw new Error('Unsupported settings field');
  if((s.theme!=='light'&&s.theme!=='dark')||!validHex(s.accent)||!validHex(s.background)||!validHex(s.border)||!bounded(s.fontScale,85,125)||!bounded(s.spacing,75,150)||!bounded(s.radius,0,20)||!bounded(s.speed,0,300)||(s.width!=='desktop'&&s.width!=='tablet'&&s.width!=='mobile'))throw new Error('Invalid setting value');
  return {theme:s.theme,accent:s.accent,background:s.background,border:s.border,fontScale:s.fontScale,spacing:s.spacing,radius:s.radius,speed:s.speed,width:s.width};
}
function luminance(hex:string){
  const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
}
function variables(s:Settings):Record<string,string>{
  const l=luminance(s.accent);
  const vars:Record<string,string>={'--sl-accent':s.accent,'--sl-on-accent':(l+.05)/.05>=4.5?'#000000':'#ffffff','--sl-bg':s.background,'--sl-border':s.border,'--sl-radius':s.radius+'px','--sl-transition':s.speed+'ms'};
  for(const [name,size] of Object.entries({caption:12,small:13,body:14,reading:16,heading:18,section:22,page:28,metric:32}))vars['--sl-'+name]=size*s.fontScale/100+'px';
  for(const n of [1,2,3,4,5,6,8,10,12,16])vars['--sl-space-'+n]=n*4*s.spacing/100+'px';
  return vars;
}

function Demo({id,brand}:{id:string;brand:string}){
  const [text,setText]=useState('Revision notes');const [value,setValue]=useState('maths');const [count,setCount]=useState(25);const [checked,setChecked]=useState(false);const [color,setColor]=useState('#2563eb');const [date,setDate]=useState('');const [range,setRange]=useState({start:'',end:''});const [open,setOpen]=useState(false);const [dirty,setDirty]=useState(false);const [variant,setVariant]=useState<'dialog'|'drawer'|'sheet'>('dialog');const [notice,setNotice]=useState(true);const [message,setMessage]=useState('No action yet');const [mode,setMode]=useState('ready');
  const [selectedSubjects,setSelectedSubjects]=useState<string[]>(['maths']);const [durationRange,setDurationRange]=useState({lower:15,upper:45});
  let body:ReactNode;
  switch(id){
    case '01': body=<Stack><ButtonGroup label="Variants">{(['primary','secondary','outline','ghost','danger'] as const).map(v=><Button key={v} variant={v} onClick={()=>setMessage(v+' action selected')}>{v}</Button>)}</ButtonGroup><Row><Button disabled>Disabled</Button><Button loading>Loading</Button><Button size="lg" onClick={()=>setMessage('Large action selected')}>Large</Button></Row><Button full onClick={()=>setMessage('Full-width action selected')}>Full width</Button><Notice title={message}/></Stack>;break;
    case '02': body=<Stack><TextInput label="Deck name" value={text} onChange={e=>setText(e.target.value)} onClear={()=>setText('')} error={!text?'Enter a name':undefined}/><TextArea label="Notes" value={text} onChange={e=>setText(e.target.value)} autoResize showCount maxLength={200}/><TextInput label="Marks" type="number" suffix="%" defaultValue={75} min={0} max={100}/></Stack>;break;
    case '03': body=<Stack><LocalSearch label="Search subjects" items={SUBJECTS} onSelect={setValue}/><Notice title={'Selected: '+value}/></Stack>;break;
    case '04': body=<Stack><SelectField label="Subject" options={SUBJECTS.map(o=>({...o,group:o.id==='music'?'Arts':'STEM'}))} value={value} onChange={setValue}/><MultiSelectField label="Subjects for practice" options={SUBJECTS.map(o=>({...o,group:o.id==='music'?'Arts':'STEM'}))} value={selectedSubjects} onChange={setSelectedSubjects} maxSelected={2}/><Notice title={'Selected: '+value}/></Stack>;break;
    case '05': body=<Stack><Segmented label="Subject" options={SUBJECTS} value={value} onChange={setValue} full size="sm"/><Tabs label="Subject tabs" options={SUBJECTS} value={value} onChange={setValue}><Card title={SUBJECTS.find(o=>o.id===value)?.label}>Selected tab content</Card></Tabs><Tabs label="Vertical subject tabs" orientation="vertical" options={SUBJECTS.map(s=>({...s,disabled:s.id==='physics'}))} value={value==='physics'?'maths':value} onChange={setValue}><Card title="Vertical selection">Use up and down arrow keys.</Card></Tabs></Stack>;break;
    case '06': body=<Stack><Slider label="Study duration" min={5} max={60} step={5} unit="min" value={count} onChange={setCount}/><Metric label="Duration" value={count+' min'}/><RangeSlider label="Duration range" min={5} max={60} step={5} unit="min" value={durationRange} onChange={setDurationRange}/></Stack>;break;
    case '07': body=<Stack><Checkbox label="Completed" checked={checked} onChange={setChecked}/><Checkbox label="Mixed state" checked={checked} indeterminate={!checked} onChange={setChecked}/><Switch label="Show answers" checked={checked} onChange={setChecked}/><RadioGroup label="Subject" options={SUBJECTS} value={value} onChange={setValue}/></Stack>;break;
    case '08': body=<Stack><DateTimeField label="Deadline" value={date} onChange={e=>setDate(e.target.value)} onClear={()=>setDate('')}/><DateTimeField label="Time" mode="time" defaultValue="16:15"/><DateRange label="Study period" {...range} onChange={setRange}/></Stack>;break;
    case '09': body=<ColorPicker label="Subject colour" value={color} onChange={setColor}/>;break;
    case '10': body=<InfoDisclosure label="What does this mean?">An informational disclosure opens without navigating or changing student data.</InfoDisclosure>;break;
    case '11': body=<Grid><Card title="Physics" description="Revision" footer={<Button variant="outline" onClick={()=>setMessage('Practice selected')}>Practise</Button>}>Topic overview</Card><Card title="Economics" variant="flat">{message}</Card></Grid>;break;
    case '12': body=<Grid minWidth={150}>{SUBJECTS.map(s=><Card key={s.id} title={s.label}><Stack><Progress label="Illustrative progress" value={count}/><Button onClick={()=>setCount(c=>Math.min(100,c+5))}>Add 5%</Button></Stack></Card>)}</Grid>;break;
    case '13': body=<Accordion multiple items={SUBJECTS.map(s=>({id:s.id,title:s.label,content:<p>Example learning outcome for {s.label}.</p>}))}/>;break;
    case '14': body=<Gallery label="Example cards" items={SUBJECTS.map(s=>({id:s.id,content:<Card title={s.label}>Example flashcard deck</Card>}))}/>;break;
    case '15': body=<Stack><Row>{(['dialog','drawer','sheet'] as const).map(v=><Button key={v} variant="outline" onClick={()=>{setVariant(v);setDirty(false);setOpen(true);}}>{v}</Button>)}</Row><Dialog open={open} title="Preview editor" variant={variant} dirty={dirty} onRequestClose={()=>{setOpen(false);setDirty(false);}} footer={<Button onClick={()=>{setOpen(false);setDirty(false);setMessage('Demo saved locally');}}>Save demo</Button>}><TextInput label="Draft" value={text} onChange={e=>{setText(e.target.value);setDirty(true);}}/></Dialog><p>{message}</p></Stack>;break;
    case '16': body=<Stack><Breadcrumbs items={[{id:'home',label:brand},{id:'subject',label:value}]}/><Navigation label="Subjects" items={SUBJECTS} active={value} onSelect={setValue}/></Stack>;break;
    case '17': body=<Stack>{notice&&<Notice tone="info" title="Preview message" onDismiss={()=>setNotice(false)}>This is a dismissible notice.</Notice>}<Notice tone="warning" title="Offline">Example state only.</Notice><Notice tone="error" title="Save unavailable">Example error.</Notice><Notice tone="success" title="Illustrative success">Not a real save.</Notice><Button variant="outline" onClick={()=>setNotice(true)}>Restore notice</Button></Stack>;break;
    case '18': body=<Stack><Segmented label="State" options={[{id:'ready',label:'Empty'},{id:'loading',label:'Loading'},{id:'error',label:'Error'}]} value={mode} onChange={setMode}/>{mode==='loading'?<LoadingState/>:mode==='error'?<ErrorState description="Example error" onRetry={()=>setMode('ready')}/>:<EmptyState title="No flashcards yet" description="Example empty state" action={<Button onClick={()=>setMode('loading')}>Preview loading</Button>}/>}</Stack>;break;
    case '19': body=<Stack><Switch label="Show area" checked={checked} onChange={setChecked}/><LineChart title="Illustrative results" area={checked} inspectable references={[{id:'target',label:'Example target',value:70}]} series={[{id:'a',label:'Maths',points:[{x:1,y:45},{x:2,y:60},{x:3,y:null},{x:4,y:75},{x:5,y:80}]},{id:'b',label:'Physics',points:[{x:1,y:55},{x:2,y:58},{x:3,y:63},{x:4,y:68},{x:5,y:72}]}]}/></Stack>;break;
    case '20': body=<Stack><SelectField label="Bar arrangement" options={[{id:'absolute',label:'Stacked'},{id:'grouped',label:'Grouped'},{id:'percent',label:'Percentage stacked'}]} value={mode==='ready'?'absolute':mode} onChange={setMode}/><Switch label="Horizontal bars" checked={checked} onChange={setChecked}/><BarChart title="Example signed values" mode={mode==='percent'?'percent':'absolute'} layout={mode==='grouped'?'grouped':'stacked'} orientation={checked?'horizontal':'vertical'} interactiveLegend categories={[{id:'Monday',values:[{id:'Maths',value:45},{id:'Music',value:20},{id:'Change',value:-10}]},{id:'Tuesday',values:[{id:'Maths',value:25},{id:'Music',value:30},{id:'Change',value:-5}]}]}/></Stack>;break;
    case '21': body=<Stack><Switch label="Pie mode" checked={checked} onChange={setChecked}/><Slider label="Maths minutes" min={0} max={60} value={count} onChange={setCount}/><ProportionChart title="Example time allocation" doughnut={!checked} items={[{id:'maths',label:'Maths',value:count},{id:'music',label:'Music',value:30},{id:'physics',label:'Physics',value:45}]}/></Stack>;break;
    case '27': body=<Stack><Grid><Metric label="Example minutes" value={count}/><Metric label="Example progress" value={count+'%'}/></Grid><Progress label="Completion" value={count}/><Slider label="Adjust progress" min={0} max={100} value={count} onChange={setCount}/></Stack>;break;
    default: body=Number(id)>=38?<EducationDemo id={id}/>:<MoreDemo id={id}/>;
  }
  return <>{body}</>;
}

export function DesignPlayground({brand}:{brand:string}){
  const [settings,setSettings]=useState<Settings>(()=>defaults());const [query,setQuery]=useState('');const [category,setCategory]=useState('all');const [selected,setSelected]=useState('01');const [configText,setConfigText]=useState('');const [feedback,setFeedback]=useState('');
  const current=CATALOG.find(x=>x.id===selected)??CATALOG[0];
  const visible=CATALOG.filter(x=>(category==='all'||category===x.category)&&[x.name,x.id,x.description].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const change=<K extends keyof Settings>(key:K,value:Settings[K])=>setSettings(s=>({...s,[key]:value}));
  const vars=variables(settings);const width=settings.width==='mobile'?390:settings.width==='tablet'?768:1200;
  const cssText=Object.entries(vars).map(([k,v])=>k+': '+v+';').join('\n');
  async function copy(value:string){
    try{await navigator.clipboard.writeText(value);setFeedback('Copied.');}
    catch{setFeedback('Clipboard unavailable; select and copy the text manually.');}
  }
  return <ThemeScope theme={settings.theme}><main className="sl-playground sl-stack">
    <header className="sl-stack"><a className="sl-back" href="/">← {brand} preview</a><h1>{brand} UI</h1><p className="sl-help">Explore {CATALOG.length} component families and adjust the example styling.</p></header>
    <Accordion items={[{id:'tokens',title:'Design token editor',content:<Stack>
      <Segmented label="Theme" options={[{id:'light',label:'Light'},{id:'dark',label:'Dark'}]} value={settings.theme} onChange={v=>{const theme=v==='dark'?'dark':'light';setSettings(s=>({...s,...defaults(theme),width:s.width}));}}/>
      <Grid minWidth={170}><ColorPicker label="Accent" value={settings.accent} onChange={v=>change('accent',v)}/><ColorPicker label="Background" value={settings.background} onChange={v=>change('background',v)}/><ColorPicker label="Borders" value={settings.border} onChange={v=>change('border',v)}/></Grid>
      <Grid minWidth={160}><Slider label="Font scale" min={85} max={125} value={settings.fontScale} onChange={v=>change('fontScale',v)} unit="%"/><Slider label="Spacing" min={75} max={150} value={settings.spacing} onChange={v=>change('spacing',v)} unit="%"/><Slider label="Radius" min={0} max={20} value={settings.radius} onChange={v=>change('radius',v)} unit="px"/><Slider label="Transition" min={0} max={300} step={10} value={settings.speed} onChange={v=>change('speed',v)} unit="ms"/></Grid>
      <Row><Button variant="outline" onClick={()=>setSettings(defaults(settings.theme))}>Reset</Button><Button variant="outline" onClick={()=>{setConfigText(JSON.stringify(settings,null,2));setFeedback('Configuration ready to copy.');}}>Export JSON</Button><Button variant="outline" onClick={()=>void copy(cssText)}>Copy CSS</Button></Row>
      <TextArea label="Import or export token JSON" value={configText} onChange={e=>setConfigText(e.target.value)} maxLength={5000}/><Row><Button onClick={()=>{try{setSettings(readSettings(configText));setFeedback('Preview configuration imported.');}catch(e){setFeedback(e instanceof Error?e.message:'Invalid configuration');}}}>Import preview</Button><Button variant="outline" onClick={()=>void copy(configText)}>Copy JSON</Button></Row>{feedback&&<Notice title={feedback}/>}
    </Stack>}]} />
    <Segmented label="Preview width" options={[{id:'desktop',label:'Desktop'},{id:'tablet',label:'Tablet'},{id:'mobile',label:'Mobile'}]} value={settings.width} onChange={v=>change('width',v==='mobile'?'mobile':v==='tablet'?'tablet':'desktop')}/>
    <div className="sl-playground-layout">
      <aside className="sl-stack">
        <TextInput label="Search components" value={query} onChange={e=>setQuery(e.target.value)} {...(query ? {onClear:()=>setQuery('')} : {})}/>
        <SelectField label="Category" value={category} onChange={setCategory} options={['all','Controls','Layout','Data visualisation','Diagrams and planning','Educational graphics','Interactive learning'].map(id=>({id,label:id==='all'?'All categories':id}))}/>
        {visible.length ? <>
          <div className="sl-catalog-nav"><Navigation label="Component catalogue" items={visible.map(x=>({id:x.id,label:x.id+' · '+x.name}))} active={selected} onSelect={setSelected}/></div>
          <div className="sl-catalog-select"><SelectField label="Component family"
            options={visible.map(x=>({id:x.id,label:x.id+' · '+x.name}))}
            value={visible.some(x=>x.id===selected)?selected:''} placeholder="Choose a component" onChange={setSelected}/></div>
        </> : <EmptyState title="No matches"/>}
      </aside>
      <div className="sl-stack"><Card title={current.id+' · '+current.name} description={current.description} />
        <section className="sl-preview" aria-label="Component example" style={{width}}><ThemeScope theme={settings.theme} style={vars as CSSProperties}><div className="sl-stack" style={{padding:12}}><Demo key={current.id} id={current.id} brand={brand}/></div></ThemeScope></section>
        <Card title="Example usage"><pre className="sl-code">{current.usage}</pre><Button variant="outline" onClick={()=>void copy(current.usage)}>Copy example</Button><p className="sl-help">{current.limitations}</p><p className="sl-help" role="status">{feedback}</p></Card>
      </div>
    </div>
  </main></ThemeScope>;
}
