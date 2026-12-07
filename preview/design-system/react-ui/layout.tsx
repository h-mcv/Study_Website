import { useId, useRef, useState, useEffect } from 'react';
import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { Button, IconButton, TextInput } from '../../src/ui/controls';

export function Card({ title, description, actions, footer, variant = 'bordered', children, ...props }: Omit<HTMLAttributes<HTMLElement>, 'title'> & { title?: ReactNode; description?: string; actions?: ReactNode; footer?: ReactNode; variant?: 'bordered'|'flat' }) {
  return <section {...props} className={['sl-card','sl-stack',props.className].filter(Boolean).join(' ')} data-variant={variant}>
    {(title || description || actions) && <header className="sl-card-header"><div className="sl-grow">{title && <h3 className="sl-card-heading">{title}</h3>}{description && <p className="sl-help">{description}</p>}</div>{actions}</header>}
    {children}{footer && <footer className="sl-card-footer">{footer}</footer>}
  </section>;
}
type LayoutProps = {children: ReactNode;gap?: 4|8|12|16|20|24|32; className?: string};
export function Stack({children,gap=12,className}:LayoutProps) {
  return <div className={['sl-stack',className].filter(Boolean).join(' ')} style={{gap}}>{children}</div>;
}
export function Row({children,gap=8,className}:LayoutProps) {
  return <div className={['sl-row',className].filter(Boolean).join(' ')} style={{gap}}>{children}</div>;
}
export function Grid({children,gap=12,minWidth=220,className}:LayoutProps & {minWidth?:number}) {
  const size=Number.isFinite(minWidth)?Math.max(100,Math.min(800,minWidth)):220;
  return <div className={['sl-grid',className].filter(Boolean).join(' ')} style={{gap,'--sl-grid-min':size+'px'} as CSSProperties}>{children}</div>;
}
export function Disclosure({title,children,defaultOpen=false}: {title:ReactNode;children:ReactNode;defaultOpen?:boolean}) {
  return <details className="sl-disclosure" open={defaultOpen||undefined}><summary>{title}</summary><div className="sl-disclosure-body">{children}</div></details>;
}
export function Accordion({items,multiple=false,defaultOpen=[]}: {items:readonly {id:string;title:ReactNode;content:ReactNode}[];multiple?:boolean;defaultOpen?:readonly string[]}) {
  const id=useId();const [opened,setOpened]=useState<readonly string[]>(()=>multiple?defaultOpen:defaultOpen.slice(0,1));
  return <Stack>{items.map((item,i)=>{
    const active=opened.includes(item.id);
    return <section className="sl-disclosure" key={item.id}><h3><button type="button" className="sl-accordion-trigger" aria-expanded={active} aria-controls={id+'-panel-'+i} id={id+'-trigger-'+i} onClick={()=>setOpened(previous=>previous.includes(item.id)?previous.filter(x=>x!==item.id):multiple?[...previous,item.id]:[item.id])}><span>{item.title}</span><span aria-hidden="true">{active?'−':'+'}</span></button></h3><div id={id+'-panel-'+i} role="region" aria-labelledby={id+'-trigger-'+i} hidden={!active} className="sl-disclosure-body">{item.content}</div></section>;
  })}</Stack>;
}
export function Gallery({label,items,itemWidth=280}: {label:string;items:readonly {id:string;content:ReactNode}[];itemWidth?:number}) {
  const id=useId();const ref=useRef<HTMLDivElement>(null);
  const [active,setActive]=useState(0);
  const width=Number.isFinite(itemWidth)?Math.min(700,Math.max(120,itemWidth)):280;
  function go(index:number){
    const clamped=Math.max(0,Math.min(items.length-1,index));const node=ref.current;const child=node?.children.item(clamped);
    if(!node||!(child instanceof HTMLElement))return;
    const distance=child.getBoundingClientRect().left-node.getBoundingClientRect().left;
    node.scrollTo({left:node.scrollLeft+distance-4,behavior:'auto'});setActive(clamped);
  }
  useEffect(()=>{
    const node=ref.current;if(!node)return;
    const update=()=>{
      const left=node.getBoundingClientRect().left;
      let nearest=0,best=Infinity;
      Array.from(node.children).forEach((child,i)=>{const d=Math.abs(child.getBoundingClientRect().left-left-4);if(d<best){nearest=i;best=d;}});
      setActive(nearest);
    };
    node.addEventListener('scroll',update,{passive:true});update();
    return ()=>node.removeEventListener('scroll',update);
  },[items]);
  if(!items.length)return <EmptyState title="No items" description="There is nothing in this gallery yet."/>;
  return <section aria-label={label} className="sl-stack"><div className="sl-row"><strong>{label}</strong><span className="sl-grow"/><IconButton label="Previous item" variant="outline" aria-controls={id} disabled={active<=0} onClick={()=>go(active-1)}>‹</IconButton><IconButton label="Next item" variant="outline" aria-controls={id} disabled={active>=items.length-1} onClick={()=>go(active+1)}>›</IconButton></div>
    <div id={id} ref={ref} className="sl-gallery" style={{'--sl-gallery-width':width+'px'} as CSSProperties} tabIndex={0} aria-label="Scrollable items">{items.map(item=><div className="sl-gallery-item" key={item.id}>{item.content}</div>)}</div>
    <div className="sl-row" role="group" aria-label="Choose gallery position">{items.map((item,i)=><IconButton key={item.id} label={'Item '+(i+1)} variant={i===active?'secondary':'ghost'} aria-current={i===active?'true':undefined} onClick={()=>go(i)}>{i+1}</IconButton>)}</div>
  </section>;
}
export function Breadcrumbs({items,label='Breadcrumb'}:{items:readonly {id:string;label:string;href?:string}[];label?:string}) {
  return <nav aria-label={label}><ol className="sl-breadcrumbs">{items.map((item,index)=><li key={item.id} className="sl-row">{index>0&&<span aria-hidden="true">/</span>}{index===items.length-1?<span aria-current="page">{item.label}</span>:item.href?<a href={item.href}>{item.label}</a>:<span>{item.label}</span>}</li>)}</ol></nav>;
}
export function Navigation({label,items,active,onSelect}:{label:string;items:readonly {id:string;label:string;disabled?:boolean;icon?:ReactNode}[];active:string;onSelect:(id:string)=>void}) {
  return <nav aria-label={label} className="sl-stack">{items.map(item=><Button key={item.id} variant={active===item.id?'secondary':'ghost'} full disabled={item.disabled} aria-current={active===item.id?'page':undefined} leading={item.icon} onClick={()=>onSelect(item.id)}>{item.label}</Button>)}</nav>;
}
export function Notice({tone='info',title,children,action,onDismiss}:{tone?:'info'|'success'|'warning'|'error';title:string;children?:ReactNode;action?:ReactNode;onDismiss?:()=>void}) {
  return <div className="sl-notice" data-tone={tone}><div className="sl-grow" role={tone==='error'?'alert':'status'}><strong>{title}</strong>{children&&<div>{children}</div>}</div>{action}{onDismiss&&<IconButton label="Dismiss message" variant="ghost" onClick={onDismiss}>×</IconButton>}</div>;
}
export function EmptyState({title,description,icon,action}:{title:string;description?:string;icon?:ReactNode;action?:ReactNode}) {
  return <div className="sl-stack sl-state">{icon&&<span aria-hidden="true">{icon}</span>}<strong>{title}</strong>{description&&<p className="sl-help">{description}</p>}{action}</div>;
}
export function ErrorState({title='Unable to load',description,onRetry}:{title?:string;description:string;onRetry?:()=>void}) {
  return <Notice tone="error" title={title} action={onRetry&&<Button variant="outline" onClick={onRetry}>Retry</Button>}>{description}</Notice>;
}
export function LoadingState({label='Loading',lines=3}:{label?:string;lines?:number}) {
  const count=Number.isFinite(lines)?Math.min(12,Math.max(1,Math.floor(lines))):3;
  return <div className="sl-stack" role="status" aria-busy="true"><span className="sl-help">{label}</span>{Array.from({length:count},(_,i)=><span key={i} className="sl-skeleton" style={{width:i===count-1?'65%':'100%',height:16}} aria-hidden="true"/>)}</div>;
}
export function Progress({label,value,max=100,showValue=true}:{label:string;value:number;max?:number;showValue?:boolean}) {
  const id=useId();const valid=Number.isFinite(value)&&Number.isFinite(max)&&max>0&&value>=0&&value<=max;
  if(!valid)return <p className="sl-help">{label}: unavailable</p>;
  return <div className="sl-field"><div className="sl-row"><label htmlFor={id}>{label}</label><span className="sl-grow"/>{showValue&&<span className="sl-num">{Math.round(value/max*100)}%</span>}</div><progress id={id} className="sl-progress" value={value} max={max}/></div>;
}
export function Metric({label,value,description}:{label:string;value:ReactNode;description?:string}) {
  return <Card variant="flat"><span className="sl-help">{label}</span><div className="sl-metric">{value}</div>{description&&<span className="sl-help">{description}</span>}</Card>;
}
export type SearchItem={id:string;label:string;description?:string;group?:string;disabled?:boolean};
export function LocalSearch({label,items,onSelect,emptyMessage='No matching results',limit=30}:{label:string;items:readonly SearchItem[];onSelect:(id:string)=>void;emptyMessage?:string;limit?:number}) {
  const [query,setQuery]=useState('');const [active,setActive]=useState(-1);
  const id=useId();const term=query.trim().toLocaleLowerCase();
  const cap=Number.isFinite(limit)?Math.min(100,Math.max(1,Math.floor(limit))):30;
  const matches=items.filter(item=>[item.label,item.description,item.group].some(v=>v?.toLocaleLowerCase().includes(term))).slice(0,cap);
  const enabled=matches.filter(item=>!item.disabled);
  return <div className="sl-stack"><TextInput id={id} label={label} type="search" value={query} onClear={()=>{setQuery('');setActive(-1);}} onChange={event=>{setQuery(event.target.value);setActive(-1);}} onKeyDown={event=>{
      if(!enabled.length)return;
      if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();setActive(i=>i<0?(event.key==='ArrowDown'?0:enabled.length-1):(i+(event.key==='ArrowDown'?1:-1)+enabled.length)%enabled.length);}
      if(event.key==='Enter'&&active>=0&&enabled[active]){event.preventDefault();onSelect(enabled[active].id);}
      if(event.key==='Escape')setActive(-1);
    }} aria-describedby={id+'-results'}/>
    <div id={id+'-results'} className="sl-help" role="status">{matches.length?matches.length+' displayed results'+(enabled[active]?' · Selected: '+enabled[active].label:''):emptyMessage}</div>
    <ul className="sl-search-results">{matches.map(item=><li key={item.id}><button type="button" disabled={item.disabled} className="sl-search-result" data-active={enabled[active]?.id===item.id} onClick={()=>onSelect(item.id)}><strong>{item.label}</strong>{item.description&&<span className="sl-help">{item.description}</span>}</button></li>)}</ul>
  </div>;
}
