import type {GuideEntry} from './website-guide.ts';
/** Audited formulas and workflows; prototype equations are labelled separately. */
export const technicalGuide:readonly GuideEntry[]=[
  {
    "id": "calendar-logic",
    "title": "Calendar recurrence, school dates and clash logic",
    "location": "/timetable",
    "keywords": "calendar timetable recurring event holiday weekends overnight skip school window clash logic",
    "body": "Source: planner-calendar.ts, planner-model.ts and planner-availability.ts. Dates are validated YYYY-MM-DD and weekday Monday=0. One-off events match their exact date; recurring slots match weekday and school window. Exam-linked events must lie within the relevant exam period. Recurring study may continue past term end when exams extend later. Holidays hide ordinary events but not sleep, meals or exam-linked events; days off/weekends hide classes and in-school events, except opted-in Saturday supervised study. Overnight slots split at midnight and use the starting date's recurrence/skip rules. Skips are occurrence-specific. Free intervals subtract all visible occupied segments and timed exam sittings from wake-to-bed (defaults 07:00–23:00 if no valid sleep boundaries). Timetable display styles only alter presentation."
  },
  {
    "id": "cushion-logic",
    "title": "Task deadline cushion and free time calculation",
    "location": "/tasks",
    "keywords": "cushion available time overdue homework task deadline due online class formula negative",
    "body": "Source: planner-availability.ts taskCushions. Consider unfinished dated non-test tasks through today+365 days, sort by due date then due minute. Online, unlinked or no matching class: due minute 1439 (23:59). Otherwise use earliest matching scheduled class on due date. Available time is sum of free intervals from today through deadline, truncated at due minute; overdue tasks have 0 available. Cumulative committed time = sum of estimated task minutes in sorted order (missing estimate counts 0). Cushion = available free minutes − cumulative committed minutes. Positive means nominal spare capacity; negative means estimated workload exceeds available time. This is not a prediction of completion and can overestimate real usable time because unlisted commitments are unknown."
  },
  {
    "id": "weekly-target",
    "title": "Automatic scheduling weekly target formula",
    "location": "/study-planner",
    "keywords": "weekly automatic self study schedule target core stretch intensity points exam sleep ratio formula hours",
    "body": "Source: self-study-automation.ts target. Base weekly self-study minutes B=240 light, 480 moderate/default, 750 intense. For 5th/6th year with usable latest LC/mock result and target band midpoint G, CAO factor c=clamp((G−current points)/500,−0.2,0.4). Target band midpoint: under 300→250, 600+→620, otherwise midpoint. Exam factor e=0.15(1−weeksOut/3) if exam within 3 rounded weeks and completion ratio unknown or ≥0.9, else 0. M=B×(1+clamp(c+e,−0.2,0.4+(temporary boost?0.15:0))). If prior completion ratio r<0.9, M×=max(0.5,r); ratio uses logged/planned self-study minutes from two prior weeks, only if ≥60 tracked minutes. If scheduled sleep averages <7h, M×=0.75. First term week M×=0.5. Stretch=max(120,15×round(M/15)); core=max(90,15×round(0.7×stretch/15)). Example moderate, no modifiers: 480 stretch and 330 core (336 rounds to 330). These are heuristic targets, not a medical or academic guarantee."
  },
  {
    "id": "weekly-allocation",
    "title": "Automatic scheduling subject need and time placement",
    "location": "/study-planner",
    "keywords": "subject weight scheduling auto allocate priority need shares free slots gap supervised exam need formula",
    "body": "Source: self-study-automation.ts needShares/previewSelfStudy. Subject need N=1.4×min(1,examUrgency/ramp)+2×weakResultFlag+2.5×strugglingTopicFraction+0.6×clamp((weeklySubjectTarget−scheduledSubjectMinutes)/180,0,1)+1.2×clamp((recent LC band−1)/7,0,1). Shares N/sum(N), equal if zero. Weekly gap=stretch−current self-study minutes; stop if core met and gap<30. Excess ≥30 can trim only eligible untouched future auto-generated self-study, never protected, supervised, manual, linked, pinned, logged or reminder-bearing events. For a gap, propose 15-minute-rounded shares (min 15), max 90 minutes per normal block or 180 for long preference. Long mode attempts up to two blocks prioritising highest need. Try extending eligible blocks then free windows, preferring time-of-day/weekend choice and earlier dates, one selected window per day. Search this week then bounded 14-day fallback with separate future-week budgets. Exclude full holidays and birthday. Review proposed add/extend/remove before save."
  },
  {
    "id": "pressure-logic",
    "title": "Study pressure and workload safety check",
    "location": "/study-planner",
    "keywords": "pressure burnout overload sleep tough completion safety automatic scheduling check",
    "body": "Source: self-study-automation.ts studyPressureSignals. Flag only when at least two independent signals agree: scheduled sleep average below 6.5h, over half of ≥3 guided sessions in last 14 days rated bad/tough, or logged/planned recent self-study completion below 40% (with ≥60 tracked minutes). Missing data does not count as a signal. This is a reviewable scheduling indicator, not diagnosis, and does not itself write changes. Separate target reduction uses 7h scheduled sleep threshold and prior completion ratio."
  },
  {
    "id": "exam-urgency",
    "title": "Exam urgency, weak results and topic review intervals",
    "location": "/study",
    "keywords": "exam urgency score weak results review due intervals revision class topics formula target grades",
    "body": "Source: study-plan-generation.ts examUrgency, weakResult, due. For each future sitting of a subject, ramp R=9 weeks for mock/JC/LC, 2 for test, 5 otherwise; w=round(daysUntil/7). Ignore w>R. Score=0.6R if w≤0, else max(0,R−w); choose highest. Weak-result threshold from target midpoint: ≥580→80%, ≥480→70%, ≥380→60%, otherwise 50%; absent target 60%. Recent result within 180 days can also be weak for LC band≥6, JC achieved/partially achieved/not graded, or letter D/E/F if percent unavailable. Topic revisit base days= max(1,(bad 2/good 9/other 5)−min(4,round(urgency/3))). Apply deterministic ID jitter ±10%, round, min 1. Never-studied topics are due; invalid nonempty last-study dates are not interpreted as evidence."
  },
  {
    "id": "daily-plan",
    "title": "Daily study plan generation and legacy candidate priorities",
    "location": "/study",
    "keywords": "study plan daily generation algorithm regenerate score homework task topic weekly target formula mode priority",
    "body": "Source: study-plan-generation.ts generateSavedStudyPlan. Accept today through 365 days; require readable sources, active eligible study slots and stable event/slot IDs. Preserve logged items when regenerating; changed slot times with logged items require review. In legacy (non-adaptive) mode unfinished tasks due within 5 days: priority=(test?6:4)+2×max(0,5−daysToDue)+(important?2:0), min 15 minutes. Due review topics 27 min, priority 5+min(6,days overdue). Learning class topic 45 min priority 6+1.2×exam urgency; completed due topic base bad 8/good 2/other 4.5 plus min(4,0.25×days since last) or 3 if unknown, plus exam boost. Subject balancing priority=max(0,target−weekly scheduled minutes)/30+0.5×review age+1.5×exam urgency+2 if weak. Prefer less-used subjects not already in block, then score; fill ≥15-minute remaining time, cap number of items by duration/30 (35 long), at least two. Custom mode follows the saved subject/time template, none disables planning. Adaptive mode uses actual studyActivityCandidates/chooseStudyActivity instead of these legacy priorities."
  },
  {
    "id": "adaptive-plan",
    "title": "Adaptive study plan and selection workflow",
    "location": "/study",
    "keywords": "learning engine adaptive session algorithm choose study activities priority plan remaining minutes breaks",
    "body": "Source: study-plan-generation.ts and study-activities.ts. Adaptive topic planning activates with tracked chapters, saved practice, reviewed materials, existing review decks or unreadable coverage (fail closed for affected items). Gather eligible activities from tasks, covered topics, flashcard reviews, reviewed source questions and upcoming exams. Only use active subjects in saved plan; deduplicate existing task/topic/activity identities. Each active study block reserves 5×floor(block duration/50) minutes as breaks. Repeatedly call chooseStudyActivity with remaining time; stop when nothing fits or <5 minutes remain, no fabricated progress. In a live selection, exclude previously opened activity IDs for that session and recalculate after each activity. Essential tasks sorted first by due date then priority. Other candidates use adjusted score = priority −12 if consecutive flashcard-related blocks −6 if changing subject; tie-break by supported repair follow-up, meaningful contrasting practice, synthesis readiness, difficulty preference, same subject, stable ID. Fit minimum duration, truncate to remaining time. No automatic task completion merely from a timer."
  },
  {
    "id": "activity-scores",
    "title": "Learning activity priorities, durations and urgency",
    "location": "/study",
    "keywords": "learning engine candidate priority scores homework coursework flashcards smart test audit chapter exam study activity duration formula",
    "body": "Source: study-activities.ts studyActivityCandidates. Homework/coursework estimate default 25 min, clamp 5–480; minimum 5. Due/overdue/tomorrow essential: 100+2×clamp(1−daysDue,0,14)+(important?1:0). Other work: 60+max(0,20−3×max(0,daysDue)) if dated, plus 5 if important. Tests within 14 days: 25 min/min10, score 50+max(0,14−days)+(important?4:0); upcoming exam same without flag, one per subject. Deck review due: effort=ceil(dueMinutes or due×2), min 1; duration clamp 5–20, score 55+min(20,0.5×effort)+15×evidenceNeed+10 if backlog. New playable deck questions priority 51, duration clamp(2×count,5,15); preparation/math variant 50, 10 min. Deck audit 43, stale scope audit 52, both 10 min. Covered section practice 55/20 min; existing topic 40/25 min; saved question reattempt 66+min(10,priorCount)/15 min. Flashcard creation: application subjects 35/10 min, languages 52/15, others 44/15, +4 in progress. Topic practice recently done gets −15 same day, −8 next, −4 two days; maintenance in past 7 days −15. Actual timer history may scale duration from minimum to 1.5× original. These are selection scores, not learning percentages."
  },
  {
    "id": "coverage-logic",
    "title": "Learning engine curriculum coverage and question eligibility",
    "location": "/classes",
    "keywords": "coverage chapter book section taught unseen in progress covered learning engine deck scope linking curriculum question eligibility",
    "body": "Source: class-coverage.ts, study-materials.ts, study-activities.ts. Chapters contain sections with unseen/in-progress/covered status. Do not select unseen sections for independent practice; covered sections may yield practice; in-progress may yield targeted card creation without claiming mastery. Tracked subjects require a reviewed deck link with matching current content stamp; an edited deck with stale stamp prompts scope audit rather than automatic testing. Material questions require current reviewed source, matching subject/archive, exact section IDs and eligibility. Review-source identity and scope are checked again at activity opening. A question with multiple concepts is not suitable if any required scope is not covered. Preserve manually chosen study for untracked topics; don't assume all material is taught. Importing textbook metadata does not grant copyrighted textbook content."
  },
  {
    "id": "material-spacing",
    "title": "Reviewed question spacing and repeated exam practice",
    "location": "/study",
    "keywords": "learning engine repeat question wrong marking score spacing material attempt interval teacher estimated feedback formula",
    "body": "Source: material-practice-policy.ts. Consider attempts at/after source review date; use valid, independent, first-in-session, spaced exposures with same reviewed scope. Written question initial priority 62+18×(1−teacher score) if known, or 35 for school exam with full teacher marks; after an accepted attempt base 62+24×(1−score). Latest disputed/assisted/invalid or unaccepted attempt → 1 day. Accepted score <50% →1 day; <85% →2 days; ≥85% →7/14/28 days for one/two/three+ consecutive eligible strong results. Add up to 10 points for overdue days. Objective key tasks use 1 day for weak/unaccepted, otherwise 3/5/7 days. Reviewed rubric teacher-reported uses written-like 1/2/7/14/28; self-check full score 3 days, otherwise 1. Reference-only original paper comparison self-check: retry after 1 day (+12), compared after 3 days (+up to 8 overdue). No independent mastery credit for self-reported comparison, repeated or coached work."
  },
  {
    "id": "repair-transfer",
    "title": "Learning repair, difficulty progression and transfer",
    "location": "/study",
    "keywords": "learning engine errors mistakes reattempt repair transfer difficulty progression harder question worked example prerequisite interleaving",
    "body": "Source: reviewed-difficulty.ts, material-practice-policy.ts, section-dependencies.ts, study-activities.ts. Difficulty groups require same subject, exact covered scope, modality and reviewed family. Use recent ≤30-day spaced first independent attempts. Start lowest reviewed tier; maintain latest valid tier; if latest valid score <65%, step down to lower available tier; move up exactly one tier after two distinct questions/prompts scored ≥85%, with no intervening unsupported exposure. This is preference, not gate or grade. A different unattempted reviewed question in same scope earns +12 selection bonus after recent independent ≥85% repair of a prior weakness; avoid duplicate source/reference and prompt. Covered prerequisite with two recent independent exact-section scores <65% gets min(18,8+4×number of reachable covered dependents). Worked example uses reviewed solution to familiar authorised question (not AI-generated or student's workings), defers exact-scope independent testing until support offered; next distinct independent question is preferred if comparable. Meaningful contrasting methods require reviewed positive evidence, not arbitrary subject switching."
  },
  {
    "id": "fsrs",
    "title": "FSRS flashcard memory equations",
    "location": "/flashcards",
    "keywords": "fsrs spaced repetition smart test memory stability difficulty retrievability retention forgetting interval formula flashcards algorithm",
    "body": "Source: fsrs-memory.ts pinned FSRS-6 default July 2025 parameters. Let S=stability in days, t=elapsed days, d=−w20=−0.1542, f=0.9^(1/d)−1. Retrievability R=(1+f×t/S)^d. Interval at desired retention r (default .9): I=S/f×(r^(1/d)−1); at r=.9 I=S. Initial S for ratings Again/Hard/Good/Easy = .212/1.2931/2.3065/8.2956 days. Initial difficulty = clamp(6.4133−exp(.8334×(rating−1))+1,1,10). Later stability uses FSRS short-term, lapse or successful-recall equations and difficulty update; see detailed source. Score adapter: <.85 Again, .85–<.97 Hard, ≥.97 Good; no fabricated Easy rating. Proposed due: Again 10 minutes; otherwise round interval to 1–365 days. This is local memory-policy math, not a claim that every legacy card/mode uses FSRS; existing scheduling and rollout gates may differ."
  },
  {
    "id": "learning-math",
    "title": "Learning mathematics library: evidence and mastery formulas",
    "location": "/study",
    "keywords": "learning engine mathematical formula mastery probability evidence weight confidence bayesian uncertainty retention experimental model",
    "body": "Source: learning/engine.ts (V1 provisional defaults; not all functions drive live sessions). Academic score=clamp((Σ maxMarks×fraction−penalty)/ΣmaxMarks,0,1). Evidence weight=reliability×assistance×novelty×elapsedExposure×directness. Reliability deterministic/teacher 1, audited AI .85, unvalidated AI .5, self .6, unknown/disputed 0. Assistance none 1, conceptual .65, structural .45, worked step .25, revealed/unknown 0. Novelty unseen 1, new context .9, new values .75, paraphrase .65, identical/unknown .45. Exposure <5m .05, <30m .15, <1d .4, <3d .75, otherwise 1; unknown .4. Prototype half-life recall R=2^(−days/H); interval −H log2(target); not FSRS or replacement for old scheduler. Mastery log-odds update: logit(p')=logit(p)+w[y ln((1−s)/g)+(1−y)ln(s/(1−g))], clamp p' .02–.98; g=guess, s=slip by format. Uncertainty=1/sqrt(1+effectiveN). Transfer Beta prior (1,1); α+=w×score, β+=w×(1−score); estimate α/(α+β). Aggregate mastery=.6×min skill+.4×weighted mean. These are model estimates, not official grades."
  },
  {
    "id": "learning-priority-math",
    "title": "Learning mathematics library: difficulty, priority and workload formulas",
    "location": "/study",
    "keywords": "learning engine priority formula benefit difficulty fit exam proximity allocation grade gap question quality prediction mathematical model",
    "body": "Source: learning/engine.ts prototype/provisional mathematical utilities, distinct from live activity ranking. Success probability g+(1−g−s)×logistic(a×(logit(mastery)−difficulty)); ideal difficulty logit(mastery)−ln((target−g)/(1−s−target))/a. Difficulty fit exp(−(predicted−target)^2/(2σ²)), σ=.2. Candidate priority = weighted benefit ×(.25+.75×importance)×difficultyFit×novelty/(.5+minutes)^.35; benefits urgency, mastery gap, transfer gap, misconception, prerequisite, uncertainty; weights interpolate across exam horizons 3/18/75/180 days: [.20,.15,.40,.15,.08,.02], [.20,.15,.35,.15,.10,.05], [.25,.20,.25,.15,.10,.05], [.30,.25,.15,.10,.15,.05]. Subject priority=.35 grade gap+.25 urgency+.25 exam proximity+.15 weakness; grade gap=clamp((target−current)/.4); proximity=exp(−days/45). Allocate hours H×(.3/n+.7×priority/totalPriority), equal if total 0. New content fits if existing+new ≤.85×14-day budget; sustainable time=.85 old+.15 observed. These equations are available in the library but do not assert all are wired to production."
  },
  {
    "id": "cao-math",
    "title": "CAO points and target calculation rules",
    "location": "/university-tools",
    "keywords": "cao points formula best six grades higher maths bonus target H1 H2 ordinary calculator",
    "body": "H1–H8 points 100,88,77,66,56,46,37,0; O1–O8 56,46,37,28,20,12,0,0. Eligible Higher Level Maths H1–H6 gains 25 points; calculate top six eligible subject totals without counting a subject twice; maximum 625. Target calculator searches grade combinations, not a prediction. Self-study latestCao (self-study-automation.ts) uses most recent LC/mock complete unique-subject sitting set with LC grade values; excludes incomplete/duplicate results, bonus only identified maths taxonomy. Requirements, restricted tests and admission scores are separate from points. A historical cutoff is not a future guarantee.",
    "lcOnly": true
  },
  {
    "id": "calculator-math",
    "title": "Calculator mathematical methods and assumptions",
    "location": "/tools",
    "keywords": "calculator formula quadratic simultaneous suvat statistics significant figures trigonometry chemistry unit converter scientific",
    "body": "Quadratic ax²+bx+c=0: discriminant Δ=b²−4ac, roots (−b±sqrt Δ)/(2a), handle degenerate/complex cases only if tool supports them. Simultaneous linear equations: solve the coefficient system; determinant zero means no unique solution. SUVAT assumes constant acceleration: v=u+at, s=ut+½at², v²=u²+2as, s=(u+v)t/2. Trig requires consistent angular units and correct triangle case. Significant figures round according to leading significant digits, not decimal places. Unit conversion uses compatible dimensions and scale/offset (temperature may need offset). Statistics: distinguish sample/population denominators where shown; mean sum/n, median middle sorted values. Chemistry use molar relationships (n=m/M, concentration=n/V) with consistent units where supported. These explain subject maths; exact implementation options and rounding must be checked in individual tools."
  }
];
