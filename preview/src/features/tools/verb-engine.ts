const irish:Record<string,string[]> = {
    abair:['dúirt','deir','déarfaidh'], beir:['rug','beireann','béarfaidh'], bí:['bhí','tá','beidh'],
    clois:['chuala','cloiseann','cloisfidh'], déan:['rinne','déanann','déanfaidh'], faigh:['fuair','faigheann','gheobhaidh'],
    feic:['chonaic','feiceann','feicfidh'], ith:['d’ith','itheann','íosfaidh'], tabhair:['thug','tugann','tabharfaidh'],
    tar:['tháinig','tagann','tiocfaidh'], téigh:['chuaigh','téann','rachaidh']
};
export const irishVerbs = Object.keys(irish);
export const irishForms = (verb:string) => Object.hasOwn(irish,verb) ? irish[verb]! : null;
const spanish:Record<string,string[]> = {
    ser:['soy','eres','es','somos','sois','son'], estar:['estoy','estás','está','estamos','estáis','están'],
    tener:['tengo','tienes','tiene','tenemos','tenéis','tienen'], ir:['voy','vas','va','vamos','vais','van'],
    hacer:['hago','haces','hace','hacemos','hacéis','hacen'], decir:['digo','dices','dice','decimos','decís','dicen'],
    poder:['puedo','puedes','puede','podemos','podéis','pueden'], querer:['quiero','quieres','quiere','queremos','queréis','quieren'],
    venir:['vengo','vienes','viene','venimos','venís','vienen'], poner:['pongo','pones','pone','ponemos','ponéis','ponen'],
    salir:['salgo','sales','sale','salimos','salís','salen'], ver:['veo','ves','ve','vemos','veis','ven'],
    dar:['doy','das','da','damos','dais','dan'], saber:['sé','sabes','sabe','sabemos','sabéis','saben']
};
const endings = {
    present:{ar:['o','as','a','amos','áis','an'],er:['o','es','e','emos','éis','en'],ir:['o','es','e','imos','ís','en']},
    preterite:{ar:['é','aste','ó','amos','asteis','aron'],er:['í','iste','ió','imos','isteis','ieron'],ir:['í','iste','ió','imos','isteis','ieron']},
    imperfect:{ar:['aba','abas','aba','ábamos','abais','aban'],er:['ía','ías','ía','íamos','íais','ían'],ir:['ía','ías','ía','íamos','íais','ían']},
    future:{ar:['é','ás','á','emos','éis','án'],er:['é','ás','á','emos','éis','án'],ir:['é','ás','á','emos','éis','án']}
};

export function spanishForms(raw:string, tense:keyof typeof endings, regular:boolean) {
    const verb = raw.trim().toLowerCase();
    if (!/^[a-záéíóúüñ]*(ar|er|ir)$/.test(verb)) throw new Error('Enter a Spanish infinitive ending in -ar, -er or -ir.');
    if (tense === 'present' && Object.hasOwn(spanish,verb)) return spanish[verb]!;
    const exceptions:Record<string,Partial<Record<keyof typeof endings,string[]>>> = {
        ser:{preterite:['fui','fuiste','fue','fuimos','fuisteis','fueron'],imperfect:['era','eras','era','éramos','erais','eran']},
        ir:{preterite:['fui','fuiste','fue','fuimos','fuisteis','fueron'],imperfect:['iba','ibas','iba','íbamos','ibais','iban']},
        ver:{preterite:['vi','viste','vio','vimos','visteis','vieron'],imperfect:['veía','veías','veía','veíamos','veíais','veían']}
    };
    if (Object.hasOwn(exceptions,verb) && Object.hasOwn(exceptions[verb]!,tense)) return exceptions[verb]![tense]!;
    const futures:Record<string,string> = {hacer:'har',decir:'dir',tener:'tendr',salir:'saldr',poner:'pondr',venir:'vendr',poder:'podr',querer:'querr',saber:'sabr',haber:'habr',caber:'cabr',valer:'valdr'};
    if (tense === 'future') return endings.future.ar.map(ending => (Object.hasOwn(futures,verb) ? futures[verb]! : verb) + ending);
    if (!regular || (Object.hasOwn(spanish,verb) && tense !== 'imperfect')) throw new Error('This form requires a supported verb or a verb you know follows the regular pattern.');
    const stem = verb.slice(0,-2);
    return endings[tense][verb.slice(-2) as 'ar'|'er'|'ir'].map(ending => stem + ending);
}
