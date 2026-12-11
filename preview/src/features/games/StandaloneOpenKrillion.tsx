import { OpenKrillion } from './OpenKrillion';
import { krillionGuide } from './krillion-guide';
import { site } from '../../site';

import {PublicAnnouncements} from '../account/PublicAnnouncements';
import type {StudyAccountConfig} from '../../data/account-config';

export function StandaloneOpenKrillion({noticeConfig=null}:{noticeConfig?:StudyAccountConfig|null}={}){
 return <div className="preview-shell sl-ui app-shell" data-theme="system">
  <header className="preview-header"><a className="brand" href="/"> {site.brand}</a><nav className="sl-row" aria-label="Game navigation"><a href="/games">All games</a><a href="/tools">Study tools</a></nav></header>
  <main className="preview-content sl-stack" id="content">
   {noticeConfig&&<PublicAnnouncements config={noticeConfig} canPopup={false}/> }
   <h1>OpenKrillion</h1><p>Seven prompts · 25 seconds each · rarer answers sink deeper.</p>
   <section className="sl-card sl-stack" aria-label="OpenKrillion game"><OpenKrillion initialMode="daily"/></section>
   <details className="sl-card" id="guide"><summary>How to play and original guide</summary>
    <p>StudyLC and StudyJC use the local, independent implementation. Scores, settings and dives remain on this browser; no population data, subscriptions or remote account service is provided. Some sections of the original guide describe the upstream service rather than this local edition.</p>
    <nav aria-label="Guide contents"><ol>{krillionGuide.map(section=><li key={section.id}><a href={'#guide-'+section.id}>{section.title}</a></li>)}</ol></nav>
    {krillionGuide.map(section=><section key={section.id} id={'guide-'+section.id}><h2>{section.title}</h2>{section.paragraphs.map((paragraph,i)=><p key={i}>{paragraph}</p>)}</section>)}
    <h2>Quick questions</h2><p>OpenKrillion is an independent open-source implementation, not the official Krillion game. It is free to play and scores do not sync across devices.</p>
    <a href="https://krillion.io" target="_blank" rel="noopener noreferrer">Original Krillion</a>
   </details>
   <footer className="sl-stack"><p>Independent Krillion-inspired game. Not affiliated with krillion.io.</p><div className="sl-row"><a href="https://github.com/VulcanEon/openkrillion.com-service" target="_blank" rel="noopener noreferrer">Upstream open-source code</a><a href="https://github.com/VulcanEon/openkrillion.com-service/issues" target="_blank" rel="noopener noreferrer">Upstream issue tracker</a></div></footer>
  </main>
 </div>;
}
