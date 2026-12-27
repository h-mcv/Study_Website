/** Which contributed lesson models belong on which subject page. Keys are saved
 * in study history, so keep them stable. */
export const lessons={
 quadratics:{title:'Quadratic graphs',summary:'Change a, b and c and watch the graph and its roots.'},
 triangles:{title:'Right-angled triangles',summary:'Change the sides and see the hypotenuse and angles.'},
 probability:{title:'Probability trials',summary:'Run repeated trials and compare them with the binomial distribution.'},
 projectile:{title:'Projectile motion',summary:'Change speed, angle and gravity and follow the path.'},
 mechanics:{title:'Applied Maths models',summary:'Choose projectiles, collisions, pulleys or decay and use your own values.'},
 circuits:{title:'Resistors in series and parallel',summary:'Change voltage and resistance and read the meters.'},
 lens:{title:'Thin lens ray diagrams',summary:'Move an object, predict the image, then reveal the rays.'},
 lab:{title:'Spring and pendulum lab',summary:'Take simulated readings and fit a graph.'},
 market:{title:'Supply, demand and tax',summary:'Shift demand, add a tax and compare the surplus.'},
 logic:{title:'Logic gates',summary:'Switch the inputs and see each gate’s output.'},
 sorting:{title:'Bubble sort',summary:'Step through a sort one comparison at a time.'},
 intervals:{title:'Interval training',summary:'Listen to two notes and name the interval.'},
 chords:{title:'Chord training',summary:'Listen to a chord and name it.'},
 theory:{title:'Music theory',summary:'Short theory questions.'},
 diagrams:{title:'Biology diagrams',summary:'Label a diagram and check your labels.'},
 worksheet:{title:'Debit and credit worksheet',summary:'Generate transactions and check your entries.'}
} as const;
export type LessonId=keyof typeof lessons;

const bySubject:Readonly<Record<string,readonly LessonId[]>>={
 maths:['quadratics','triangles','probability'],
 'applied-maths':['projectile','mechanics'],
 physics:['projectile','circuits','lens','lab'],
 'physics-chemistry':['projectile','circuits','lab'],
 science:['circuits','lab'],
 economics:['market'],
 'computer-science':['logic','sorting'],
 music:['intervals','chords','theory'],
 biology:['diagrams'],
 accounting:['worksheet']
};
export const lessonsFor=(taxonomyId:string):readonly LessonId[]=>Object.hasOwn(bySubject,taxonomyId)?bySubject[taxonomyId]!:[];
export function describeLessonKey(key:string){
 const id=key.split('/').at(-1)??'';
 return Object.hasOwn(lessons,id)?lessons[id as LessonId].title:key;
}
