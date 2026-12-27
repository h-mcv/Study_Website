/** Exam structure comes from the official syllabuses; the questions are
 * ordinary practice questions written for this site, not past exam material.
 * Irish topics follow the syllabus topic list. */
export type OralPrompt=readonly [text:string,english:string];
export type OralTopic={id:string;label:string;prompts:readonly OralPrompt[]};
export type OralPart={id:string;label:string;detail:string;topics:readonly OralTopic[];
 /** Parts that use the student's own material let them name it. */
 own?:string};
export type OralLanguage={id:string;label:string;speech:string;facts:readonly string[];parts:readonly OralPart[]};

const topic=(id:string,label:string,prompts:readonly OralPrompt[]):OralTopic=>({id,label,prompts});
const single=(prompts:readonly OralPrompt[])=>[topic('all','All questions',prompts)];

const irish:OralLanguage={id:'irish',label:'Irish',speech:'ga-IE',
 facts:['240 of 600 marks (40%).','The same oral test at Higher and Ordinary level.','Fáiltiú 5 · Filíocht 35 · Sraith Pictiúr 80 · Comhrá 120.'],
 parts:[
  {id:'comhra',label:'Comhrá',detail:'The conversation. Answer in full sentences and give a reason or an example.',topics:[
   topic('teaghlach','Mé féin agus mo theaghlach',[['Inis dom fút féin.','Tell me about yourself.'],['Cén aois thú agus cathain a rugadh thú?','How old are you and when were you born?'],['Inis dom faoi do theaghlach.','Tell me about your family.'],['An réitíonn tú go maith le do thuismitheoirí?','Do you get on well with your parents?']]),
   topic('ceantar','Áit chónaithe',[['Cá bhfuil tú i do chónaí?','Where do you live?'],['Cén sórt áite í?','What sort of place is it?'],['Cad iad na háiseanna atá sa cheantar?','What facilities are in the area?'],['An bhfuil aon fhadhbanna sa cheantar?','Are there any problems in the area?']]),
   topic('caitheamh','Cairde agus caitheamh aimsire',[['Inis dom faoi do chara is fearr.','Tell me about your best friend.'],['Cad a dhéanann tú i do chuid ama saor?','What do you do in your free time?'],['An imríonn tú aon spórt?','Do you play any sport?'],['Cad a dhéanann tú ag an deireadh seachtaine?','What do you do at the weekend?']]),
   topic('scoil','An scoil',[['Déan cur síos ar do scoil.','Describe your school.'],['Cad iad na hábhair atá ar siúl agat?','What subjects are you doing?'],['Cén t-ábhar is fearr leat agus cén fáth?','Which subject do you like best, and why?'],['Cad a cheapann tú faoi rialacha na scoile?','What do you think of the school rules?']]),
   topic('todhchai','An todhchaí agus cúrsaí oibre',[['Cad ba mhaith leat a dhéanamh tar éis na hArdteistiméireachta?','What would you like to do after the Leaving Cert?'],['Ar mhaith leat freastal ar an ollscoil?','Would you like to go to university?'],['An bhfuil post páirtaimseartha agat?','Do you have a part-time job?'],['Cén post ba mhaith leat amach anseo?','What job would you like in the future?']]),
   topic('saoire','Laethanta saoire',[['Cad a rinne tú an samhradh seo caite?','What did you do last summer?'],['Cá ndeachaigh tú ar do laethanta saoire deireanacha?','Where did you go on your last holidays?'],['Cad a dhéanfaidh tú an samhradh seo chugainn?','What will you do next summer?'],['Dá mbuafá an Crannchur Náisiúnta, cad a dhéanfá?','If you won the National Lottery, what would you do?']]),
   topic('gaeilge','An Ghaeilge agus an Ghaeltacht',[['An raibh tú riamh sa Ghaeltacht?','Have you ever been to the Gaeltacht?'],['Cad a cheapann tú faoin nGaeilge?','What do you think of Irish?'],['Cad is féidir a dhéanamh chun an Ghaeilge a chur chun cinn?','What can be done to promote Irish?']]),
   topic('reatha','Saol na ndaoine óga agus cúrsaí reatha',[['Cad iad na fadhbanna is mó atá ag daoine óga, dar leat?','What do you think are young people’s biggest problems?'],['Cad a cheapann tú faoi na meáin shóisialta?','What do you think of social media?'],['Cad a cheapann tú faoin athrú aeráide?','What do you think about climate change?'],['An bhfuil aon scéal mór sa nuacht faoi láthair?','Is there a big news story at the moment?']])
  ]},
  {id:'sraith',label:'Sraith Pictiúr',detail:'Tell the story from your own picture series. The series are not reproduced here.',own:'Which sraith are you practising?',topics:single([['Inis an scéal atá sa tsraith phictiúr.','Tell the story in the picture series.'],['Cad atá ag tarlú sa chéad phictiúr?','What is happening in the first picture?'],['Cad a tharlaíonn ina dhiaidh sin, agus cén fáth?','What happens after that, and why?'],['Conas a chríochnaíonn an scéal?','How does the story end?'],['Cad a dhéanfá féin sa chás sin?','What would you do in that situation?']])},
  {id:'filiocht',label:'Filíocht',detail:'Read one of your prescribed poems aloud from your book, then listen back.',own:'Which poem are you reading?',topics:single([['Léigh an dán os ard.','Read the poem aloud.']])},
  {id:'failtiu',label:'Fáiltiú',detail:'The greeting and your details at the start.',topics:single([['Dia duit. Conas atá tú inniu?','Hello. How are you today?'],['Cad is ainm duit?','What is your name?'],['Cathain a rugadh thú?','When were you born?'],['Cá bhfuil tú i do chónaí?','Where do you live?']])}
 ]};

const modernFacts=(extra:string)=>['Speaking is 25% at Higher level and 20% at Ordinary level.','About 15 minutes for each candidate.',extra];
const conversation=(topics:readonly OralTopic[]):OralPart=>({id:'conversation',label:'Conversation',detail:'General conversation on the syllabus. Answer in full sentences and add a reason or an example.',topics});
const rolePlay=(prompt:OralPrompt):OralPart=>({id:'roleplay',label:'Role-play',detail:'Use your school’s role-play cards. They are not reproduced here.',own:'Which role-play are you practising?',topics:single([prompt])});
const titles=['Myself and my family','Where I live','School','Free time','Holidays','The future and work','Young people and society'] as const;
const ids=['family','area','school','free','holidays','future','society'] as const;
const modern=(groups:readonly (readonly OralPrompt[])[])=>groups.map((prompts,index)=>topic(ids[index]!,titles[index]!,prompts));

const french:OralLanguage={id:'french',label:'French',speech:'fr-FR',
 facts:modernFacts('General conversation, with an optional document (a literary work or project) and an optional role-play.'),
 parts:[conversation(modern([
  [['Comment vous appelez-vous ?','What is your name?'],['Parlez-moi de votre famille.','Tell me about your family.'],['Vous vous entendez bien avec vos parents ?','Do you get on well with your parents?'],['Décrivez votre caractère.','Describe your personality.']],
  [['Où habitez-vous ?','Where do you live?'],['Décrivez votre quartier ou votre village.','Describe your neighbourhood or village.'],['Qu’est-ce qu’il y a à faire pour les jeunes dans votre région ?','What is there for young people to do in your area?'],['Voudriez-vous habiter ailleurs ?','Would you like to live somewhere else?']],
  [['Parlez-moi de votre école.','Tell me about your school.'],['Quelle est votre matière préférée et pourquoi ?','What is your favourite subject and why?'],['Que pensez-vous de l’uniforme scolaire ?','What do you think of school uniform?'],['Qu’est-ce que vous changeriez dans votre école ?','What would you change in your school?']],
  [['Que faites-vous pendant votre temps libre ?','What do you do in your free time?'],['Faites-vous du sport ?','Do you play sport?'],['Qu’est-ce que vous avez fait le week-end dernier ?','What did you do last weekend?']],
  [['Où êtes-vous allé en vacances l’année dernière ?','Where did you go on holiday last year?'],['Que ferez-vous cet été ?','What will you do this summer?'],['Si vous aviez beaucoup d’argent, où iriez-vous ?','If you had lots of money, where would you go?']],
  [['Que voulez-vous faire après le Leaving Cert ?','What do you want to do after the Leaving Cert?'],['Avez-vous un petit boulot ?','Do you have a part-time job?'],['Quel métier aimeriez-vous faire ?','What career would you like?']],
  [['Quels sont les problèmes des jeunes aujourd’hui ?','What problems do young people face today?'],['Que pensez-vous des réseaux sociaux ?','What do you think of social media?'],['Que peut-on faire pour protéger l’environnement ?','What can be done to protect the environment?']]
 ])),
  {id:'document',label:'Document',detail:'Optional. Present the document you have prepared and answer questions on it.',own:'What is your document?',topics:single([['Présentez-moi votre document.','Tell me about your document.'],['Pourquoi avez-vous choisi ce document ?','Why did you choose this document?'],['Qu’est-ce qui vous a le plus intéressé ?','What interested you most?']])},
  rolePlay(['Commencez le jeu de rôle.','Begin the role-play.'])
 ]};

const german:OralLanguage={id:'german',label:'German',speech:'de-DE',
 facts:modernFacts('General conversation, then a project or a picture sequence, and a role-play.'),
 parts:[conversation(modern([
  [['Wie heißt du?','What is your name?'],['Erzähl mir von deiner Familie.','Tell me about your family.'],['Verstehst du dich gut mit deinen Eltern?','Do you get on well with your parents?'],['Wie würdest du dich beschreiben?','How would you describe yourself?']],
  [['Wo wohnst du?','Where do you live?'],['Beschreib dein Haus und dein Zimmer.','Describe your house and your room.'],['Was kann man in deiner Gegend machen?','What can you do in your area?'],['Möchtest du woanders wohnen?','Would you like to live somewhere else?']],
  [['Wie ist deine Schule?','What is your school like?'],['Was ist dein Lieblingsfach und warum?','What is your favourite subject and why?'],['Was hältst du von der Schuluniform?','What do you think of school uniform?'],['Was würdest du an deiner Schule ändern?','What would you change at your school?']],
  [['Was machst du in deiner Freizeit?','What do you do in your free time?'],['Treibst du Sport?','Do you play sport?'],['Was hast du letztes Wochenende gemacht?','What did you do last weekend?']],
  [['Wohin bist du letzten Sommer in Urlaub gefahren?','Where did you go on holiday last summer?'],['Was wirst du diesen Sommer machen?','What will you do this summer?'],['Wenn du viel Geld hättest, wohin würdest du reisen?','If you had lots of money, where would you travel?']],
  [['Was möchtest du nach dem Leaving Cert machen?','What would you like to do after the Leaving Cert?'],['Hast du einen Nebenjob?','Do you have a part-time job?'],['Was für einen Beruf hättest du gern?','What kind of job would you like?']],
  [['Welche Probleme haben Jugendliche heute?','What problems do young people have today?'],['Was hältst du von sozialen Medien?','What do you think of social media?'],['Was kann man für die Umwelt tun?','What can be done for the environment?']]
 ])),
  {id:'project',label:'Project',detail:'One option for the second part: discuss a project you have worked on.',own:'What is your project?',topics:single([['Worum geht es in deinem Projekt?','What is your project about?'],['Warum hast du dieses Thema gewählt?','Why did you choose this topic?'],['Was hast du dabei gelernt?','What did you learn from it?']])},
  {id:'pictures',label:'Picture sequence',detail:'The other option for the second part: tell the story and discuss it. Use your own picture sheets.',own:'Which picture sequence?',topics:single([['Erzähl die Geschichte.','Tell the story.'],['Was passiert zuerst, und was passiert dann?','What happens first, and then?'],['Wie endet die Geschichte?','How does the story end?'],['Was hättest du an ihrer Stelle gemacht?','What would you have done in their place?']])},
  rolePlay(['Beginne das Rollenspiel.','Begin the role-play.'])
 ]};

const spanish:OralLanguage={id:'spanish',label:'Spanish',speech:'es-ES',
 facts:modernFacts('General conversation (a literary work is optional) and a role-play.'),
 parts:[conversation(modern([
  [['¿Cómo te llamas?','What is your name?'],['Háblame de tu familia.','Tell me about your family.'],['¿Te llevas bien con tus padres?','Do you get on well with your parents?'],['¿Cómo eres?','What are you like?']],
  [['¿Dónde vives?','Where do you live?'],['Describe tu casa y tu barrio.','Describe your house and neighbourhood.'],['¿Qué se puede hacer en tu zona?','What can you do in your area?'],['¿Te gustaría vivir en otro sitio?','Would you like to live somewhere else?']],
  [['¿Cómo es tu instituto?','What is your school like?'],['¿Cuál es tu asignatura favorita y por qué?','What is your favourite subject and why?'],['¿Qué piensas del uniforme?','What do you think of the uniform?'],['¿Qué cambiarías de tu instituto?','What would you change about your school?']],
  [['¿Qué haces en tu tiempo libre?','What do you do in your free time?'],['¿Practicas algún deporte?','Do you play any sport?'],['¿Qué hiciste el fin de semana pasado?','What did you do last weekend?']],
  [['¿Adónde fuiste de vacaciones el año pasado?','Where did you go on holiday last year?'],['¿Qué vas a hacer este verano?','What are you going to do this summer?'],['Si tuvieras mucho dinero, ¿adónde viajarías?','If you had lots of money, where would you travel?']],
  [['¿Qué quieres hacer después del Leaving Cert?','What do you want to do after the Leaving Cert?'],['¿Tienes un trabajo a tiempo parcial?','Do you have a part-time job?'],['¿Qué profesión te gustaría tener?','What career would you like?']],
  [['¿Cuáles son los problemas de los jóvenes hoy en día?','What problems do young people have nowadays?'],['¿Qué opinas de las redes sociales?','What do you think of social media?'],['¿Qué se puede hacer para proteger el medio ambiente?','What can be done to protect the environment?']]
 ])),
  rolePlay(['Empieza el juego de rol.','Begin the role-play.'])
 ]};

const italian:OralLanguage={id:'italian',label:'Italian',speech:'it-IT',
 facts:modernFacts('General conversation (a literary work is optional), a role-play and a picture sequence.'),
 parts:[conversation(modern([
  [['Come ti chiami?','What is your name?'],['Parlami della tua famiglia.','Tell me about your family.'],['Vai d’accordo con i tuoi genitori?','Do you get on well with your parents?'],['Com’è il tuo carattere?','What is your personality like?']],
  [['Dove abiti?','Where do you live?'],['Descrivi la tua casa e il tuo quartiere.','Describe your house and neighbourhood.'],['Che cosa si può fare nella tua zona?','What can you do in your area?'],['Ti piacerebbe abitare altrove?','Would you like to live somewhere else?']],
  [['Com’è la tua scuola?','What is your school like?'],['Qual è la tua materia preferita e perché?','What is your favourite subject and why?'],['Che cosa pensi dell’uniforme?','What do you think of the uniform?'],['Che cosa cambieresti nella tua scuola?','What would you change at your school?']],
  [['Che cosa fai nel tempo libero?','What do you do in your free time?'],['Fai sport?','Do you play sport?'],['Che cosa hai fatto lo scorso fine settimana?','What did you do last weekend?']],
  [['Dove sei andato in vacanza l’anno scorso?','Where did you go on holiday last year?'],['Che cosa farai quest’estate?','What will you do this summer?'],['Se avessi molti soldi, dove andresti?','If you had lots of money, where would you go?']],
  [['Che cosa vuoi fare dopo il Leaving Cert?','What do you want to do after the Leaving Cert?'],['Hai un lavoro part-time?','Do you have a part-time job?'],['Che lavoro ti piacerebbe fare?','What job would you like?']],
  [['Quali sono i problemi dei giovani oggi?','What problems do young people have today?'],['Che cosa pensi dei social media?','What do you think of social media?'],['Che cosa si può fare per proteggere l’ambiente?','What can be done to protect the environment?']]
 ])),
  rolePlay(['Comincia il gioco di ruolo.','Begin the role-play.']),
  {id:'pictures',label:'Picture sequence',detail:'Tell the story from your own picture sheets.',own:'Which picture sequence?',topics:single([['Racconta la storia.','Tell the story.'],['Che cosa succede all’inizio, e dopo?','What happens at the start, and then?'],['Come finisce la storia?','How does the story end?'],['Che cosa avresti fatto tu?','What would you have done?']])}
 ]};

export const oralLanguages:readonly OralLanguage[]=[irish,french,german,spanish,italian];
export const findOralLanguage=(id:string)=>oralLanguages.find(language=>language.id===id);

/** Mixed questions walk across topics rather than finishing one at a time. */
export function mixedPrompts(part:OralPart):readonly OralPrompt[]{
 const longest=Math.max(...part.topics.map(t=>t.prompts.length));
 return Array.from({length:longest},(_,index)=>part.topics.flatMap(t=>t.prompts[index]?[t.prompts[index]!]:[])).flat();
}
