export type TourChapter={id:string;title:string;description:string;example:string;action:string;result:string};
const chapter=(id:string,title:string,description:string,example:string,action:string,result:string):TourChapter=>({id,title,description,example,action,result});
const chapters=[
 chapter('welcome','Welcome','Explore a practice workspace without touching your saved data.','Example student workspace','Start example','You are exploring demonstration data only.'),
 chapter('dashboard','Dashboard','Review deadlines and decide what to study next.','Maths homework due tomorrow','Review recommendation','Recommended: work on Maths homework before revising another subject.'),
 chapter('timetable','Timetable','Classes and supervised study appear in your calendar.','Monday · 09:00 Maths · 16:15 Study','Show study block','The selected study block is 75 minutes.'),
 chapter('add-event','Add an event','Set a day, start and end time and choose a subject.','Tuesday 16:00–17:00 · Physics','Preview event','Example Physics study block added to the demonstration only.'),
 chapter('classes','Classes and subjects','Open a subject to find topics, notes and results.','Mathematics · Algebra','Open subject','Algebra: practice equations and review errors.'),
 chapter('subject-detail','Subject details','Use topic progress and notes to track what you have learned.','Linear equations · Learning','Mark example topic done','Example topic is now marked done.'),
 chapter('add-task','Add a task','Record homework or a project with an estimated duration and deadline.','Physics worksheet · 30 minutes · Tomorrow','Preview task','The example task is ready to be scheduled.'),
 chapter('tests','Tests and exams','Keep a list of upcoming assessments and recorded results.','Spanish vocabulary test','Open assessment','Example test details: Friday, vocabulary chapter.'),
 chapter('add-exam','Add an assessment','Choose dates and record the subjects being examined.','Winter exams · Maths and Physics','Preview exam','Two example sittings added to the demonstration.'),
 chapter('log-result','Log a result','Record an explicit grade or percentage after the assessment.','Example result: 80%','Preview result','The example result is visible in the demonstration history.'),
 chapter('study','Study plan','Choose your study blocks and review recommended tasks.','Monday · 30 minutes Maths','Review plan','The example plan includes focused practice and a break.'),
 chapter('topic-review','Topic review','Use review sessions and flashcards to practise recall.','What is 2 + 2?','Reveal example answer','Four. Try recalling before revealing an answer.'),
 chapter('study-mode','Study mode','Use a focus timer, then record the work you completed.','Example 25-minute focus session','Preview completion','A real session is saved only when you confirm your completed work.'),
 chapter('tasks','Tasks','Track deadlines and complete finished work.','Example homework · Incomplete','Complete example task','Example homework marked complete.'),
 chapter('insights','Insights','Review recorded study progress and results rather than guessing marks.','Example: 2 study sessions, 60 minutes','Review example insight','Progress is based on the work that has actually been recorded.'),
 chapter('closet','Sparky’s Closet','Earn coins by logging study and equip earned rewards.','Example balance: 20 coins','Preview reward','Your real coins and unlocked items are unchanged.'),
 chapter('cao','CAO planner','Shortlist courses and compare historical points carefully.','Example course · 500 previous-year points','Review example course','Previous-year points do not guarantee eligibility or an offer.'),
 chapter('settings','Settings','Manage appearance, account preferences and recovery copies.','Example theme: Light','Preview preference','Example settings changed only within this walkthrough.'),
 chapter('chat','Chat rooms','Use respectful messages and avoid sharing personal information.','Example room: Study questions','Preview example message','No message has been sent to another person.'),
 chapter('finish','Finish','Return to your own workspace whenever you are ready.','Demonstration complete','Review finish','No sample records were saved.')
] as const;
export function tourChapters(lc:boolean,yearGroup:unknown){return chapters.filter(c=>c.id!=='cao'||lc&&yearGroup==='6th');}
export function tourDelay(slow:boolean){return slow?16000:8000;}
