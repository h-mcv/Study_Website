// Native JSX port of renderMarketingPage/renderPrivacyPage in legacy index.html (d7be576).
// The illustrative screenshots below are original sample content, not account data.
// Aggregate statistics are deliberately absent until the real authorised reader is wired.
import type {CSSProperties} from 'react';
import {site,variant} from '../site';
import {pagesDemo,pagesHref} from '../pages-path';
export type LandingAuthMode='signin'|'signup';
export function LegacyLanding({onAuth,onPrivacy}:{onAuth:(mode:LandingAuthMode)=>void;onPrivacy:()=>void}){
 return <div className="parity-landing">
                    <nav className="landing-nav">
                        <div className="brand"><span className="brand-mark">✦</span> {site.brand}</div>
                        <button type="button" className="button" onClick={()=>onAuth("signin")}>{pagesDemo?"Sign in on main site ↗":"Sign in"}</button>
                    </nav>
                    <div className="landing-wrap">
                        <section className="landing-hero">
                            <h1>Study smarter, not just harder.</h1>
                            <p>A timetable, a study planner, and an AI study assistant built for Irish secondary school — {site.brand} works out what to study and when, so you don't have to.</p>
                            {pagesDemo?<a className="button primary" style={{padding:'14px 28px',fontSize:'16px'} as CSSProperties} href={pagesHref('/study-planner/')}>Open StudyLC</a>:<button type="button" className="button primary" style={{"padding":"14px 28px","fontSize":"16px"} as CSSProperties} onClick={()=>onAuth("signup")}>Get started — it's free</button>}
                            {pagesDemo&&<div className="sl-stack" style={{marginTop:16}}><p className="small">GitHub Pages backup · use StudyLC without signing in. Your study work is stored in this browser. Cloud sync and account-based AI are available on the main website.</p></div>}
                            <div className="landing-mock" style={{"marginTop":"32px","maxWidth":"560px","marginLeft":"auto","marginRight":"auto","textAlign":"left"} as CSSProperties}>
                                <div className="landing-mock-label">Dashboard</div>
                                <h1 style={{"fontSize":"21px"} as CSSProperties} aria-hidden="true">Good morning, Aoife</h1>
                                <p className="muted" style={{"fontSize":"13px"} as CSSProperties} aria-hidden="true">Here's how your week is shaping up.</p>
                                <div className="stats" style={{"marginTop":"14px","marginBottom":"0"} as CSSProperties}>
                                    <div className="card stat"><span className="label">Study streak 🔥</span><span className="value">6 days</span><span className="detail">Best: 14 days</span></div>
                                    <div className="card stat cushion-good"><span className="label">Workload check</span><span className="value">On track</span><span className="detail">Comfortably covering everything due</span></div>
                                    <div className="card stat pie-tile"><span className="label">Week breakdown</span><div className="pie-legend"><span><i style={{"background":"#335CFF"} as CSSProperties}></i>Classes 32%</span><span><i style={{"background":"#2D9B6C"} as CSSProperties}></i>Study 18%</span><span><i style={{"background":"var(--surface-2)"} as CSSProperties}></i>Free 50%</span></div></div>
                                </div>
                            </div>
                        </section>
                        <section className="landing-feature">
                            <div className="landing-mock">
                                <div className="landing-mock-label">This week</div>
                                <div className="mw-overview" style={{"maxHeight":"none","borderTop":"none"} as CSSProperties}>
                                    <div className="mw-day-row"><div className="mw-day-date"><strong>Mon</strong><span className="small">Oct 6</span></div><div className="mw-day-summary"><span className="small">6 classes</span><span className="small">45m study</span></div></div>
                                    <div className="mw-day-row"><div className="mw-day-date"><strong>Tue</strong><span className="small">Oct 7</span></div><div className="mw-day-summary"><span className="pill attention">Physics test</span><span className="small">6 classes</span></div></div>
                                    <div className="mw-day-row today"><div className="mw-day-date"><strong>Wed</strong><span className="small">Oct 8</span></div><div className="mw-day-summary"><span className="small">5 classes</span><span className="small">1h 15m study</span></div></div>
                                    <div className="mw-day-row"><div className="mw-day-date"><strong>Thu</strong><span className="small">Oct 9</span></div><div className="mw-day-summary"><span className="small">5 classes</span><span className="small">30m study</span></div></div>
                                    <div className="mw-day-row off"><div className="mw-day-date"><strong>Sat</strong><span className="small">Oct 11</span></div><div className="mw-day-summary"><span className="small">Nothing scheduled</span></div></div>
                                </div>
                            </div>
                            <div><h2>Your whole week, in one place</h2><p>Classes, activities, sleep, and study blocks — see exactly how your week is shaping up, and what's coming next.</p></div>
                        </section>
                        <section className="landing-feature">
                            <div className="landing-mock">
                                <div className="landing-mock-label">Study Mode</div>
                                <div className="card study-block" style={{"border":"none","boxShadow":"none","padding":"0"} as CSSProperties}>
                                    <div className="study-block-head"><h3>Study Block 1</h3><span className="pill neutral">16:00 – 17:15 · 1h 15m</span></div>
                                    <div className="study-items">
                                        <div className="study-item logged"><div className="study-item-main"><span className="subject-dot" style={{"background":"#335CFF"} as CSSProperties}></span><div className="study-item-text"><strong>Review: Quadratic equations</strong><span className="small">Maths · 45m</span></div></div><span className="pill good">Logged ✓</span></div>
                                        <div className="study-item"><div className="study-item-main"><span className="subject-dot" style={{"background":"#1E83C7"} as CSSProperties}></span><div className="study-item-text"><strong>Mechanics — forces</strong><span className="small">Physics · 30m · ahead of Physics Test</span></div></div><span className="button ghost">Log this</span></div>
                                    </div>
                                </div>
                                <p className="small" style={{"marginTop":"12px"} as CSSProperties}>Built automatically from your timetable, topics, and exams.</p>
                            </div>
                            <div><h2>A study plan that adapts to you</h2><p>{site.brand} works out how much self-study you should be doing — and what to actually study in each session — based on what's due, what needs review, and how exams are approaching.</p></div>
                        </section>
                        <section className="landing-feature">
                            <div className="landing-mock">
                                <div className="landing-mock-label">✦ Sparky</div>
                                <div className="landing-mock-chat">
                                    <div className="ai-message system" style={{"marginLeft":"0"} as CSSProperties}>Hi! You've got a Physics test Thursday — want me to add some extra review sessions this week?</div>
                                    <div className="ai-message user">Yes please, and move Friday's session to the evening</div>
                                    <div className="ai-message system" style={{"marginLeft":"0"} as CSSProperties}>Done — added two 30-minute Physics reviews and moved Friday to 18:00 👍</div>
                                </div>
                            </div>
                            <div><h2>Sparky, your AI study assistant</h2><p>Ask Sparky to add a class, skip a session you can't make, or explain a topic — right from chat.</p></div>
                        </section>
                        <section className="landing-feature">
                            <div className="landing-mock">
                                <div className="landing-mock-label">CAO Points Calculator</div>
                                <div className="cao-calc-total"><strong>463</strong><span className="small">points (incl. HL Maths bonus) · target 500</span></div>
                                <div className="cao-subjects-row">
                                    <div className="cao-subject-chip counted"><strong>Maths</strong><span className="small">100pts</span><span className="cao-bonus-badge">+25</span></div>
                                    <div className="cao-subject-chip counted"><strong>English</strong><span className="small">90pts</span></div>
                                    <div className="cao-subject-chip counted"><strong>Physics</strong><span className="small">77pts</span></div>
                                </div>
                            </div>
                            <div><h2>Track your CAO points</h2><p>See where you stand against your target, and how each exam and test moves the needle.</p></div>
                        </section>
                        <section className="landing-feature">
                            <div className="landing-mock">
                                <div className="landing-mock-label">💬 6th Years</div>
                                <div className="chat-thread" style={{"maxHeight":"none","marginBottom":"0"} as CSSProperties}>
                                    <div className="chat-message"><div className="chat-message-meta">Ciara</div>Anyone else stuck on Q7 of the maths mock? 😅</div>
                                    <div className="chat-message mine"><div className="chat-message-meta">You</div>Try factoring first — it clicks after that</div>
                                    <div className="chat-message"><div className="chat-message-meta">Ciara</div>omg thank you 🙏</div>
                                </div>
                            </div>
                            <div><h2>Chat with your year group</h2><p>Join your school's chat room, or start one with friends — share photos, ask questions, and keep each other on track.</p></div>
                        </section>
                        <section className="landing-feature">
                            <div className="landing-mock">
                                <div className="landing-mock-label">🛠 Tools</div>
                                <div className="class-grid" style={{"gridTemplateColumns":"repeat(2,1fr)","gap":"10px"} as CSSProperties}>
                                    <div className="class-tile" style={{"padding":"14px","minHeight":"auto","--subject":"#5E45CE"} as CSSProperties}><strong style={{"fontSize":"14px"} as CSSProperties}>🧪 Periodic Table</strong><span className="small">All 118 elements, searchable.</span></div>
                                    <div className="class-tile" style={{"padding":"14px","minHeight":"auto","--subject":"#1E83C7"} as CSSProperties}><strong style={{"fontSize":"14px"} as CSSProperties}>📐 Unit Converter</strong><span className="small">Length, mass, volume & more.</span></div>
                                    <div className="class-tile" style={{"padding":"14px","minHeight":"auto","--subject":"#2D9B6C"} as CSSProperties}><strong style={{"fontSize":"14px"} as CSSProperties}>📊 Statistics</strong><span className="small">Mean, median, mode & more.</span></div>
                                    <div className="class-tile" style={{"padding":"14px","minHeight":"auto","--subject":"#E38A27"} as CSSProperties}><strong style={{"fontSize":"14px"} as CSSProperties}>🚀 Motion Solver</strong><span className="small">SUVAT equations, solved.</span></div>
                                </div>
                            </div>
                            <div><h2>A full toolbox, built in</h2><p>Formula book, quadratic and motion solvers, statistics, unit conversion, a periodic table, translate and more — no extra apps, no subscriptions.</p></div>
                        </section>
                        <section className="landing-tool-directory" aria-labelledby="landing-tools-title">
                            <h2 id="landing-tools-title">Explore the free study tools</h2>
                            <p>Open an individual tool directly — no account is needed to try the public tools. Create a free account to sync your work and use personalised study features.</p>
                            <div className="landing-tool-directory-grid">
                                <a className="landing-tool-link" href="/study-planner"><strong>Study planner</strong><span>Plan your week and organise study time.</span></a>
                                <a className="landing-tool-link" href="/timetable"><strong>School timetable</strong><span>Build and view your weekly timetable.</span></a>
                                <a className="landing-tool-link" href="/flashcards"><strong>Flashcard maker</strong><span>Create decks and practise active recall.</span></a>
                                <a className="landing-tool-link" href="/past-papers"><strong>Leaving Cert and Junior Cycle past papers</strong><span>Browse and practise State exam papers.</span></a>
                                <a className="landing-tool-link" href="/tests-and-exams"><strong>Test and exam planner</strong><span>Keep track of assessments and deadlines.</span></a>
                                {variant==="lc"&&<a className="landing-tool-link" href="/formula-book"><strong>Formula book</strong><span>Search and browse exam formulae and tables.</span></a>}
                                <a className="landing-tool-link" href="/maths-helper"><strong>AI maths helper</strong><span>Ask questions and work through solutions.</span></a>
                                <a className="landing-tool-link" href="/scientific-calculator"><strong>Scientific calculator</strong><span>Use a full-featured online calculator.</span></a>
                                {variant==="lc"&&<a className="landing-tool-link" href="/university-tools"><strong>University Tools</strong><span>Explore courses, colleges, CAO points and target grades.</span></a>}
                                <a className="landing-tool-link" href="/quadratic-solver"><strong>Quadratic solver</strong><span>Find exact or decimal roots.</span></a>
                                <a className="landing-tool-link" href="/translate"><strong>Translator</strong><span>Translate text between languages.</span></a>
                                <a className="landing-tool-link" href="/suvat-calculator"><strong>SUVAT calculator</strong><span>Solve constant-acceleration physics questions.</span></a>
                                <a className="landing-tool-link" href="/statistics-calculator"><strong>Statistics calculator</strong><span>Calculate mean, median, mode and more.</span></a>
                                <a className="landing-tool-link" href="/periodic-table"><strong>Periodic table</strong><span>Search all 118 chemical elements.</span></a>
                                <a className="landing-tool-link" href="/unit-converter"><strong>Unit converter</strong><span>Convert length, mass, volume, speed and more.</span></a>
                                <a className="landing-tool-link" href="/word-counter"><strong>Word counter</strong><span>Check word count, reading time and readability.</span></a>
                                <a className="landing-tool-link" href="/simultaneous-equation-solver"><strong>Simultaneous equations solver</strong><span>Solve two linear equations together.</span></a>
                                <a className="landing-tool-link" href="/trigonometry-solver"><strong>Trigonometry solver</strong><span>Solve right-angled triangle questions.</span></a>
                                <a className="landing-tool-link" href="/chemistry-calculator"><strong>Chemistry calculator</strong><span>Convert pH and pOH or calculate molarity.</span></a>
                                <a className="landing-tool-link" href="/significant-figures-calculator"><strong>Significant figures calculator</strong><span>Round numbers to a chosen precision.</span></a>
                                {variant==="lc"&&<a className="landing-tool-link" href="/leaving-cert-grade-explorer"><strong>Leaving Cert grade explorer</strong><span>Explore subject grade distributions.</span></a>}
                            </div>
                        </section>
                        
                        <section className="landing-cta-band">
                            <h2 style={{"marginBottom":"14px"} as CSSProperties}>Ready to get started?</h2>
                            {pagesDemo?<a className="button primary" style={{padding:'14px 28px',fontSize:'16px'} as CSSProperties} href={pagesHref('/study-planner/')}>Open StudyLC</a>:<button type="button" className="button primary" style={{"padding":"14px 28px","fontSize":"16px"} as CSSProperties} onClick={()=>onAuth("signup")}>Get started — it's free</button>}
                        </section>
                    </div>
                    <footer className="landing-footer">{site.brand} · <button type="button" onClick={onPrivacy}>Privacy</button></footer></div>;
}
export function LegacyPrivacy({onBack,embedded=false}:{onBack:()=>void;embedded?:boolean}){
 return <div className="parity-landing">
                    <div className="privacy-page">
                        <div className="row" style={{"justifyContent":"space-between","alignItems":"center"}}>
                            {!embedded&&<div className="brand"><span className="brand-mark">✦</span> {site.brand}</div>}
                            <button type="button" className="button" onClick={onBack}>← Back</button>
                        </div>
                        {embedded?<h3>Privacy</h3>:<h1 style={{"marginTop":"24px"}}>Privacy</h1>}
                        <p className="small">This explains what {site.brand} collects, why, and how you can control it.</p>

                        <h2>What we collect</h2>
                        <ul>
                            <li><strong>Account info:</strong> your email address, and — if you sign in with Google — the name and profile picture Google shares with us.</li>
                            <li><strong>App data:</strong> everything you put into the app to make it work for you — your name, year group, and date of birth if you give it; your timetable, tasks, study preferences, exams and results; and anything you tell Sparky, the AI study assistant.</li>
                            <li><strong>Spotify connection:</strong> only if you choose to connect Spotify in Settings — a token that lets the app control playback on your behalf, so it can carry over to your other devices without you signing in to Spotify again each time. We never see your Spotify password, and this is entirely optional.</li>
                            <li><strong>Garmin watch pairing:</strong> only if you choose to pair a Garmin watch in Settings — we generate a short-lived pairing code, and once the watch uses it, an opaque access token so the watch app can fetch your schedule directly (we never see anything about your Garmin account itself, and Garmin never sees your {site.brand} data). The watch only ever receives that day's schedule — event names, times, colours, and types — nothing else from your account. Entirely optional, and you can disconnect it from Settings at any time.</li>
                            <li><strong>Basic usage analytics:</strong> basic feature-use information and technical error reports. Signed-in activity reporting can be associated with an account; it is intended to record generic feature usage, not study content or messages.</li>
                        </ul>

                        <h2>Where it's stored</h2>
                        <p>Private study data is stored in Supabase for signed-in accounts, with account-scoped access controls. Some work and drafts may also be retained in your browser. Publicly shared decks, chat messages and leaderboard entries have their own sharing rules. Guest planner and paper work stays in your browser; explicitly using an external service such as translation sends the submitted input to that service.</p>

                        <h2>Who else sees it, and why</h2>
                        <ul>
                            <li><strong>Google sign-in</strong> — if you choose to sign in with Google, to verify who you are.</li><li><strong>Google Translate and MyMemory</strong> — receive text you explicitly submit in the translation tool.</li>
                            <li><strong>Spotify</strong> — only if you choose to connect it, to play music during Study Mode.</li>
                            <li><strong>Garmin</strong> — only if you choose to pair a watch, since requests from the watch app pass over Bluetooth through Garmin Connect Mobile on your phone to reach us. Garmin doesn't store your schedule data on its own servers as part of this.</li>
                            <li><strong>Our AI providers</strong> (Google Gemini, and occasionally Groq or OpenRouter as a backup if Gemini is unavailable) — process your messages to Sparky and the relevant parts of your app data needed to answer you, only when you use the AI assistant.</li>
                            <li><strong>Resend</strong> — sends account emails (like confirming your email address or resetting your password).</li>
                            <li><strong>Analytics and error monitoring</strong> — generic feature-use information and technical diagnostics, when enabled.</li>
                        </ul>
                        <p>We never sell your data, and we don't use it for advertising.</p>

                        <h2>Your data, your control</h2>
                        <p>You can export a backup of your saved study workspace from Settings. Separate services such as chat, published decks and PDF answers may not be included. Resetting the planner does not delete your account or those separate records.</p>

                        <h2>If you're under 16</h2>
                        <p>{site.brand} is built for secondary school students, many of whom are under 16. Under Irish and EU data protection law, if you're under 16 you should have a parent or guardian's permission before creating an account.</p>

                        <h2>Questions</h2>
                        <p>A privacy contact address has not yet been configured on this page. Contact the site operator directly for account deletion or other privacy requests.</p>
                    </div></div>;
}
