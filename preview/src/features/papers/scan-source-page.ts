import {reviewedFields} from './reviewed-fields.ts';
import {detectPageFields} from './paper-field-geometry.ts';
import {scanImage} from './paper-raster-fields.ts';

// Both the archive editor and the offline bank builder scan original pages.
export async function scanSourcePage(page:Parameters<typeof scanImage>[0],operators:Parameters<typeof detectPageFields>[1]|null,number:number,signal:AbortSignal,id:string){
 const policy={allowRaster:true};
 const vector=operators?await detectPageFields(page,operators,number,policy).catch(()=>[]):[];
 const detected=vector.length||!policy.allowRaster?vector:await scanImage(page,number,signal);
 const reviewed=reviewedFields(id,number);
 return [...reviewed,...detected.filter(f=>!reviewed.some(r=>
  f.x<r.x+r.w&&r.x<f.x+f.w&&f.y<r.y+r.h&&r.y<f.y+f.h))];
}
