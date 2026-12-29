import {designChoices,setDesignChoice,useDesign} from './preference';

/** The design picker in Settings. Applies at once, to this device only. */
export function DesignSetting(){
 const current=useDesign();
 return <section className="card section parity-settings-section design-setting" aria-label="Design settings">
  <div className="settings-title"><strong>Design</strong></div>
  <p className="small muted">Changes the whole look and layout. Applies straight away, on this device only.</p>
  <fieldset className="design-options"><legend className="design-sr">Design</legend>
   {designChoices.map(item=><label key={item.id} className="design-option" data-option={item.id}>
    <input type="radio" name="study-design" value={item.id} checked={current===item.id} onChange={()=>setDesignChoice(item.id)}/>
    <span className="design-thumb" aria-hidden="true"><i/><i/><i/><i/></span>
    <span className="design-option-name">{item.name}</span>
    <span className="design-option-summary">{item.summary}</span>
   </label>)}
  </fieldset>
 </section>;
}
