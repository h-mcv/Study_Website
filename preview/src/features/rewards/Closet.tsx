import {browserLegacyPreviewLink} from '../../ui/legacy-preview-link';
import {useContext,useState} from 'react';
import {CoinBalance} from '../../motion/react';
import {ParityContext} from '../../parity/presentation';
import {NativeButton} from '../../ui/native-controls';
import {Button} from '../../ui/controls';
import {type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import {closetExpressions,closetColors} from './closet-catalog';
import {closetArt} from './closet-art';
import {readCloset,type ClosetCommand} from './closet-model';
export function ClosetGuest({originalUrl}:{originalUrl:string}){
 const fallback=browserLegacyPreviewLink(originalUrl+'/sparky-closet');
 return <section className="study-panel sl-stack"><h2>Sparky’s Closet</h2><p>{fallback?'Sign in to a verified staging account to view and spend its saved study coins. This preview does not spend production coins.':'Sign in to your study account to view and spend your saved study coins. Earn coins by logging study time.'}</p><img src={closetArt.idle} alt="Sparky" width={140}/>{fallback&&<a href={fallback}>Open original closet</a>}</section>;
}
export function Closet({snapshot,save}:{snapshot:LegacyStudySnapshot;save:(command:ClosetCommand)=>Promise<boolean>}){
 const parity=!!useContext(ParityContext);
 const state=readCloset(snapshot),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 async function apply(command:ClosetCommand,label:string,cost?:number){
  if(busy||cost!==undefined&&!window.confirm('Spend '+cost+' study coins to unlock '+label+'?'))return;
  setBusy(true);setMessage('');
  try{const ok=await save(command);setMessage(ok?label+' saved.':'Reward change was not confirmed. Refresh account data before trying again.');}
  catch{setMessage('Reward change was not confirmed. Refresh account data before trying again.');}
  finally{setBusy(false);}
 }
 if(!state)return <p role="status">Saved rewards need recovery before editing.</p>;
 if(parity)return <section className="parity-landing parity-closet" aria-label="Sparky’s Closet">
  <div className="page-header"><p className="muted">Earn coins by logging study time, then spend them on new looks for Sparky.</p><span className="pill good parity-coin-balance">🪙 <CoinBalance value={state.coins}/> coins</span></div>
  <div className="parity-closet-preview"><img src={closetArt[state.pose]} alt="Current Sparky preview" width={140} style={{filter:state.color.filter+' drop-shadow(0 10px 18px rgba(20,40,95,.25))'}}/></div>
  {message&&<p role="status">{message}</p>}
  {(['Expressions','Subject expressions'] as const).map(group=><section className="parity-closet-section" key={group}><h2>{group==='Subject expressions'?'Subject Expressions':group}</h2>{group==='Subject expressions'&&<p className="small">Buy your favourite subject's own Sparky.</p>}<div className="closet-grid">{closetExpressions.filter(e=>e.group===group).map(e=>{
   const owned=state.expressions.includes(e.id);
   return owned?<NativeButton type="button" className={'closet-tile'+(state.pose===e.pose?' selected':'')} key={e.id} aria-label={'Preview '+e.label} aria-pressed={state.pose===e.pose} disabled={busy} onClick={()=>void apply({kind:'preview-expression',id:e.id},e.label)}><img loading="lazy" src={closetArt[e.pose]} alt="" style={{filter:state.color.filter}}/><span>{e.label}</span></NativeButton>:<div className="closet-tile" key={e.id}><img loading="lazy" src={closetArt[e.pose]} alt="" style={{filter:'grayscale(1) opacity(.45)'}}/><span>{e.label}</span><NativeButton type="button" className={'button '+(state.coins>=e.cost?'primary':'ghost')} aria-label={'Unlock '+e.label+' · '+e.cost+' coins'} disabled={busy||state.coins<e.cost} onClick={()=>void apply({kind:'buy-expression',id:e.id},e.label,e.cost)}>🪙 {e.cost}</NativeButton></div>;
  })}</div></section>)}
  <section className="parity-closet-section"><h2>Colours</h2><div className="closet-grid">{closetColors.map(color=>{
   const owned=color.id==='classic'||state.colors.includes(color.id);
   return owned?<NativeButton type="button" className={'closet-tile'+(state.color.id===color.id?' selected':'')} key={color.id} aria-label={'Equip '+color.label} aria-pressed={state.color.id===color.id} disabled={busy} onClick={()=>void apply({kind:'equip-color',id:color.id},color.label)}><img loading="lazy" src={closetArt.idle} alt="" style={{filter:color.filter}}/><span>{color.label}{state.color.id===color.id?' ✓':''}</span></NativeButton>:<div className="closet-tile" key={color.id}><img loading="lazy" src={closetArt.idle} alt="" style={{filter:color.filter+' grayscale(.6) opacity(.5)'}}/><span>{color.label}</span><NativeButton type="button" className={'button '+(state.coins>=color.cost?'primary':'ghost')} aria-label={'Unlock '+color.label+' · '+color.cost+' coins'} disabled={busy||state.coins<color.cost} onClick={()=>void apply({kind:'buy-color',id:color.id},color.label,color.cost)}>🪙 {color.cost}</NativeButton></div>;
  })}</div></section>
  <p className="sl-help">Expression previews do not change the poses used in assistant tours. Purchases use only saved coins, never money.</p>
 </section>;
 return <section className="study-panel sl-stack" aria-label="Sparky’s Closet"><h2>Your rewards</h2><p><strong>{state.coins} coins</strong> · Use saved study coins for new looks.</p>
  <div style={{textAlign:'center'}}><img src={closetArt[state.pose]} alt="Current Sparky preview" width={140} style={{filter:state.color.filter}}/><p>{state.color.label}</p></div>
  {message&&<p role="status">{message}</p>}
  {(['Expressions','Subject expressions'] as const).map(group=><section className="sl-stack" key={group}><h3>{group}</h3><div className="app-tool-grid">{closetExpressions.filter(e=>e.group===group).map(e=>{
   const owned=state.expressions.includes(e.id);
   return <article className="app-tool-tile" key={e.id}><img loading="lazy" src={closetArt[e.pose]} alt={e.label} width={90} style={{filter:owned?state.color.filter:'grayscale(1) opacity(.45)'}}/><strong>{e.label}</strong><Button variant="outline" aria-pressed={owned&&state.pose===e.pose} disabled={busy||!owned&&state.coins<e.cost} onClick={()=>void apply({kind:owned?'preview-expression':'buy-expression',id:e.id},e.label,owned?undefined:e.cost)}>{owned?'Preview '+e.label:'Unlock '+e.label+' · '+e.cost+' coins'}</Button></article>;
  })}</div></section>)}
  <section className="sl-stack"><h3>Colours</h3><div className="app-tool-grid">{closetColors.map(color=>{
   const owned=color.id==='classic'||state.colors.includes(color.id);
   return <article className="app-tool-tile" key={color.id}><img loading="lazy" src={closetArt.idle} alt={color.label} width={90} style={{filter:color.filter+(owned?'':' opacity(.5)')}}/><strong>{color.label}</strong><Button variant="outline" aria-pressed={owned&&state.color.id===color.id} disabled={busy||!owned&&state.coins<color.cost} onClick={()=>void apply({kind:owned?'equip-color':'buy-color',id:color.id},color.label,owned?undefined:color.cost)}>{owned?'Equip '+color.label:'Unlock '+color.label+' · '+color.cost+' coins'}</Button></article>;
  })}</div></section>
  <p className="sl-help">Expression previews do not change the poses used in assistant tours. Purchases use only saved coins, never money.</p>
 </section>;
}
