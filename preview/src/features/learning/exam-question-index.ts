import {archiveSelection} from './exam-evidence.ts';
import type {ArchiveImportDraft} from './archive-material.ts';
import {type PaperDocument,schemeMatches} from '../papers/paper-catalogue.ts';
export type IndexedExamQuestion={id:string;paperId:string;schemeId:string;reference:string;paperPage:number;paperEndPage?:number;schemePage:number;marks:number;minutes:number;topics:readonly string[];requiresOriginalPage:boolean;sourcePaper:string;sourceScheme:string};
const paperId='lc/physics/2025/paper-higher-level-ev.pdf';
const schemeId='lc/physics/2025/sec-marking-schemes/LC021ALP000EV.pdf';
const sourcePaper='https://archive.maths.nuim.ie/staff/dmalone/StateExamPapers/Physics-LC-H-2025.pdf';
const sourceScheme='https://blob-static.studyclix.ie/cms/media/c3360249-544e-46c9-80b2-691be6ffac24.pdf';
const paperId2024='lc/physics/2024/paper-higher-level-ev.pdf';
const schemeId2024='lc/physics/2024/sec-marking-schemes/LC021ALP000EV.pdf';
const sourcePaper2024='https://archive.maths.nuim.ie/staff/dmalone/StateExamPapers/Physics-LC-H-2024.pdf';
const sourceScheme2024='https://educateplus.ie/sites/default/files/storage/Physics%20HL_0.pdf';
/** Index of independently inspected SEC paper and marking-scheme
 * pages (physical PDF page numbers, not printed footer numbers). Topic tags
 * are editorial, not official learning outcomes or proof of coverage.
 * Q6 choices are separate (including the 2024 alternative for part l),
 * Q12 and Q14 optional parts are separate, and some long questions are
 * split at independent subpart or marking-scheme boundaries. Time is an editorial
 * estimate (five-minute minimum), not an official time allocation.
 * Archive files must still be checked in the viewer on import. */
export const EXAM_QUESTION_INDEX:readonly IndexedExamQuestion[]=[
 {id:'lc-physics-2025-h-q1',paperId,schemeId,reference:'Question 1',paperPage:2,schemePage:6,marks:40,minutes:17,topics:['Static equilibrium','Moments','Force diagrams','Experimental measurement'],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q2',paperId,schemeId,reference:'Question 2',paperPage:3,schemePage:7,marks:40,minutes:17,topics:['Conservation of momentum','Velocity','External forces','Experimental uncertainty'],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q3',paperId,schemeId,reference:'Question 3',paperPage:4,schemePage:8,marks:40,minutes:17,topics:['Resonance','Speed of sound','Graph interpretation','End correction'],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q4',paperId,schemeId,reference:'Question 4',paperPage:5,schemePage:9,marks:40,minutes:17,topics:['Refraction','Snell’s law','Graph analysis','Experimental uncertainty'],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q5',paperId,schemeId,reference:'Question 5',paperPage:6,schemePage:10,marks:40,minutes:17,topics:['Electrical resistance','Current and potential difference','Circuit diagrams','Non-ohmic conductors','Graph analysis'],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q6a',paperId,schemeId,reference:"Question 6(a)",paperPage:7,schemePage:11,marks:7,minutes:5,topics:["Density","Hydrometers"],requiresOriginalPage:false,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q6b',paperId,schemeId,reference:"Question 6(b)",paperPage:7,schemePage:11,marks:7,minutes:5,topics:["Forces","Friction","Free-body diagrams"],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q6c',paperId,schemeId,reference:"Question 6(c)",paperPage:7,schemePage:11,marks:7,minutes:5,topics:["Linear motion","Acceleration due to gravity","Equations of motion"],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q6d',paperId,schemeId,reference:"Question 6(d)",paperPage:7,schemePage:11,marks:7,minutes:5,topics:["Colour","Light"],requiresOriginalPage:false,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q6e',paperId,schemeId,reference:"Question 6(e)",paperPage:7,schemePage:11,marks:7,minutes:5,topics:["Reflection","Concave mirrors","Ray diagrams"],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q6f',paperId,schemeId,reference:"Question 6(f)",paperPage:7,schemePage:11,marks:7,minutes:5,topics:["Fluid pressure","Density","Atmospheric pressure"],requiresOriginalPage:false,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q6g',paperId,schemeId,reference:"Question 6(g)",paperPage:8,schemePage:12,marks:7,minutes:5,topics:["Capacitance","Electric charge","Energy storage"],requiresOriginalPage:false,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q6h',paperId,schemeId,reference:"Question 6(h)",paperPage:8,schemePage:12,marks:7,minutes:5,topics:["Standing waves","Harmonics","Vibrating strings"],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q6i',paperId,schemeId,reference:"Question 6(i)",paperPage:8,schemePage:12,marks:7,minutes:5,topics:["Doppler effect","Redshift","Electromagnetic waves"],requiresOriginalPage:false,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q6j',paperId,schemeId,reference:"Question 6(j)",paperPage:8,schemePage:12,marks:7,minutes:5,topics:["Semiconductors","P–n junctions","Depletion layer"],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q6k',paperId,schemeId,reference:"Question 6(k)",paperPage:8,schemePage:12,marks:7,minutes:5,topics:["Nuclear fusion","Stellar energy"],requiresOriginalPage:false,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q6l',paperId,schemeId,reference:"Question 6(l)",paperPage:8,schemePage:12,marks:7,minutes:5,topics:["Atomic structure","Alpha scattering","Nuclear model"],requiresOriginalPage:false,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q7',paperId,schemeId,reference:"Question 7",paperPage:9,schemePage:13,marks:56,minutes:24,topics:["Circular motion","Gravitation","Angular velocity","Forces"],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q8',paperId,schemeId,reference:"Question 8",paperPage:10,schemePage:14,marks:56,minutes:24,topics:["Transverse waves","Polarisation","Interference","Diffraction gratings","Electromagnetic spectrum"],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q9',paperId,schemeId,reference:"Question 9",paperPage:11,schemePage:15,marks:56,minutes:24,topics:["Photoelectric effect","Photons","Photocells","Thermionic emission","X-rays"],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q10',paperId,schemeId,reference:"Question 10",paperPage:12,schemePage:16,marks:56,minutes:24,topics:["Thermal physics","Specific heat capacity","Latent heat","Calorimetry","Temperature"],requiresOriginalPage:false,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q11',paperId,schemeId,reference:"Question 11",paperPage:13,schemePage:17,marks:56,minutes:24,topics:["Resistance","Potential difference","Parallel circuits","Potential dividers","Thermistors"],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q12a',paperId,schemeId,reference:"Question 12(a)",paperPage:14,schemePage:18,marks:56,minutes:24,topics:["Particle physics","Nuclear reactions","Mass-energy equivalence","Antimatter","Radioactive decay"],requiresOriginalPage:false,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q12b',paperId,schemeId,reference:"Question 12(b)",paperPage:15,schemePage:19,marks:56,minutes:24,topics:["Electromagnetic induction","Generators","Rectification","Induction motors","Galvanometers"],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q13i-v',paperId,schemeId,reference:"Question 13(i–v)",paperPage:16,schemePage:20,marks:42,minutes:18,topics:["Magnetic fields","Scalars and vectors","Resistivity","Magnetic force","Electromagnetic induction","Self-induction"],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q13vi-vii',paperId,schemeId,reference:"Question 13(vi–vii)",paperPage:16,schemePage:21,marks:14,minutes:6,topics:["Transformers","Alternating current","RMS current"],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q14a',paperId,schemeId,reference:"Question 14(a)",paperPage:17,schemePage:22,marks:28,minutes:12,topics:["Hooke’s law","Simple harmonic motion","Period","Amplitude"],requiresOriginalPage:false,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q14b',paperId,schemeId,reference:"Question 14(b)",paperPage:17,schemePage:23,marks:28,minutes:12,topics:["Optical fibres","Refraction","Critical angle","Total internal reflection"],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q14c',paperId,schemeId,reference:"Question 14(c)",paperPage:18,schemePage:24,marks:28,minutes:12,topics:["Radioactive decay","Half-life","Decay constant","Activity","Nuclear equations"],requiresOriginalPage:false,sourcePaper,sourceScheme},
 {id:'lc-physics-2025-h-q14d',paperId,schemeId,reference:"Question 14(d)",paperPage:18,schemePage:25,marks:28,minutes:12,topics:["Electrostatics","Coulomb’s law","Electric fields","Electric charge"],requiresOriginalPage:true,sourcePaper,sourceScheme},
 {id:'lc-physics-2024-h-q1',paperId:paperId2024,schemeId:schemeId2024,reference:'Question 1',paperPage:2,schemePage:6,marks:40,minutes:17,topics:["Newton’s second law","Force and acceleration","Friction","Graph analysis","Experimental measurement"],requiresOriginalPage:true,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q2',paperId:paperId2024,schemeId:schemeId2024,reference:'Question 2',paperPage:3,schemePage:7,marks:40,minutes:17,topics:["Converging lenses","Focal length","Image and object distance","Concave mirrors","Experimental measurement"],requiresOriginalPage:true,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q3',paperId:paperId2024,schemeId:schemeId2024,reference:'Question 3',paperPage:3,schemePage:8,marks:40,minutes:17,topics:["Specific latent heat of fusion","Calorimetry","Specific heat capacity","Thermometry","Experimental uncertainty"],requiresOriginalPage:true,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q4',paperId:paperId2024,schemeId:schemeId2024,reference:'Question 4',paperPage:4,schemePage:9,marks:40,minutes:17,topics:["Vibrating strings","Resonance","Frequency and tension","Mass per unit length","Graph analysis"],requiresOriginalPage:true,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q5',paperId:paperId2024,schemeId:schemeId2024,reference:'Question 5',paperPage:4,schemePage:10,marks:40,minutes:17,topics:["Current and potential difference","Resistance","Resistivity","Circuit diagrams","Graph analysis"],requiresOriginalPage:true,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q6a',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 6(a)",paperPage:5,schemePage:11,marks:7,minutes:5,topics:["Moments","Static equilibrium","Weight"],requiresOriginalPage:true,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q6b',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 6(b)",paperPage:5,schemePage:11,marks:7,minutes:5,topics:["Geostationary orbits","Satellites"],requiresOriginalPage:false,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q6c',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 6(c)",paperPage:5,schemePage:11,marks:7,minutes:5,topics:["Simple pendulum","Period"],requiresOriginalPage:false,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q6d',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 6(d)",paperPage:5,schemePage:11,marks:7,minutes:5,topics:["Conduction","Convection","Heat transfer"],requiresOriginalPage:false,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q6e',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 6(e)",paperPage:5,schemePage:11,marks:7,minutes:5,topics:["Sound","Wave interference","Experiments"],requiresOriginalPage:false,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q6f',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 6(f)",paperPage:5,schemePage:11,marks:7,minutes:5,topics:["Stationary waves","Superposition"],requiresOriginalPage:false,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q6g',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 6(g)",paperPage:5,schemePage:11,marks:7,minutes:5,topics:["Critical angle","Refraction"],requiresOriginalPage:false,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q6h',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 6(h)",paperPage:5,schemePage:11,marks:7,minutes:5,topics:["Electrostatics","Point discharge","Earthing"],requiresOriginalPage:true,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q6i',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 6(i)",paperPage:5,schemePage:12,marks:7,minutes:5,topics:["Electric current","Charge","Electrons"],requiresOriginalPage:false,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q6j',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 6(j)",paperPage:5,schemePage:12,marks:7,minutes:5,topics:["Coulomb’s law","Electrostatic force"],requiresOriginalPage:false,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q6k',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 6(k)",paperPage:5,schemePage:12,marks:7,minutes:5,topics:["Photoelectric effect","Photon energy","Work function"],requiresOriginalPage:false,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q6l-particle',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 6(l) — particle physics",paperPage:5,schemePage:12,marks:7,minutes:5,topics:["Particle accelerators","Nuclear transmutation","Mass-energy equivalence"],requiresOriginalPage:false,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q6l-applied',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 6(l) — applied electricity",paperPage:5,schemePage:12,marks:7,minutes:5,topics:["Galvanometer","Voltmeter","Series resistance"],requiresOriginalPage:false,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q7',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 7",paperPage:6,schemePage:13,marks:56,minutes:24,topics:["Circular motion","Centripetal force","Projectile motion","Velocity components","Air resistance"],requiresOriginalPage:true,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q8',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 8",paperPage:7,schemePage:14,marks:56,minutes:24,topics:["Magnetic force","Magnetic flux density","Sound waves","Sound intensity","Decibels"],requiresOriginalPage:true,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q9a',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 9(a)",paperPage:8,schemePage:15,marks:22,minutes:9,topics:["Semiconductors","Thermistors","Intrinsic conduction","Extrinsic conduction"],requiresOriginalPage:false,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q9b',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 9(b)",paperPage:8,schemePage:15,marks:24,minutes:10,topics:["Joule’s law","Electrical power","Energy","Efficiency"],requiresOriginalPage:false,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q9c',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 9(c)",paperPage:8,schemePage:15,marks:10,minutes:5,topics:["Electrical transmission","Transformers","Energy loss"],requiresOriginalPage:false,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q10a',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 10(a)",paperPage:9,schemePage:16,marks:39,minutes:17,topics:["Ionisation","X-rays","Gamma rays","Photon energy"],requiresOriginalPage:false,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q10b',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 10(b)",paperPage:9,schemePage:16,marks:17,minutes:7,topics:["Isotopes","Nuclear fission","Nuclear reactors"],requiresOriginalPage:false,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q11',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 11",paperPage:10,schemePage:17,marks:56,minutes:24,topics:["Capacitance","Permittivity","Energy storage","Series circuits","Electric fields"],requiresOriginalPage:true,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q12a',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 12(a)",paperPage:11,schemePage:18,marks:56,minutes:24,topics:["Fundamental forces","Beta decay","Neutrinos","Baryons","Leptons","Quarks","Annihilation"],requiresOriginalPage:false,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q12b',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 12(b)",paperPage:12,schemePage:19,marks:56,minutes:24,topics:["Alternating current","Direct current","Rectification","Transistors","Logic gates","Induction coils"],requiresOriginalPage:false,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q13',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 13",paperPage:13,schemePage:20,marks:56,minutes:24,topics:["Colour","Dispersion","Refractive index","Spectroscopy","Energy levels","Electromagnetic spectrum"],requiresOriginalPage:true,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q14a',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 14(a)",paperPage:14,schemePage:21,marks:28,minutes:12,topics:["Conservation of energy","Kinematics","Force diagrams","Buoyancy"],requiresOriginalPage:true,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q14b',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 14(b)",paperPage:14,schemePage:21,marks:28,minutes:12,topics:["Alpha decay","Beta decay","Half-life","Activity"],requiresOriginalPage:false,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q14c',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 14(c)",paperPage:15,schemePage:22,marks:28,minutes:12,topics:["Thermionic emission","Cathode ray tube","Electron acceleration","Photoelectric effect"],requiresOriginalPage:false,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024},
 {id:'lc-physics-2024-h-q14d',paperId:paperId2024,schemeId:schemeId2024,reference:"Question 14(d)",paperPage:15,schemePage:22,marks:28,minutes:12,topics:["Spectrometer","Diffraction gratings","Wavelength"],requiresOriginalPage:true,sourcePaper:sourcePaper2024,sourceScheme:sourceScheme2024}
];
export function resolveIndexedQuestion(entry:IndexedExamQuestion,documents:readonly PaperDocument[]){
 const paper=documents.find(d=>d.id===entry.paperId&&d.kind==='paper'),scheme=documents.find(d=>d.id===entry.schemeId&&d.kind==='scheme');
 if(!paper||!scheme||!schemeMatches(paper,documents).some(m=>m.document.id===scheme.id))return null;
 return {entry,paper,scheme};
}
export function indexedQuestionDraft(entry:IndexedExamQuestion,documents:readonly PaperDocument[]):ArchiveImportDraft|null{
 const match=resolveIndexedQuestion(entry,documents);
 if(!match)return null;
 const archive=archiveSelection(match.paper,match.scheme,entry.schemePage,entry.paperPage,entry.paperEndPage);
 if(!archive)return null;
 return {archive,minutes:entry.minutes,row:{reference:entry.reference,prompt:'',workings:'',solution:'',maxMarks:entry.marks,teacherMarks:null,uncertain:true,notes:'Copy only the selected question or subparts and corresponding marking guidance. Verify against original PDF pages.'}};
}
export function findIndexedQuestions(documents:readonly PaperDocument[],subject:string,search:string){
 const query=search.trim().toLowerCase().split(/\s+/).filter(Boolean);
 return EXAM_QUESTION_INDEX.flatMap(entry=>{
  const resolved=resolveIndexedQuestion(entry,documents);
  if(!resolved||subject&&resolved.paper.subjectId!==subject||!query.every(term=>[entry.reference,...entry.topics,resolved.paper.subjectName,String(resolved.paper.year)].join(' ').toLowerCase().includes(term)))return [];
  return [resolved];
 });
}
