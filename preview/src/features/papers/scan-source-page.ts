import {detectPageFields} from './paper-field-geometry.ts';
import {scanImage} from './paper-raster-fields.ts';

// Both the archive editor and the offline bank builder scan original pages.
export async function scanSourcePage(page:Parameters<typeof scanImage>[0],operators:Parameters<typeof detectPageFields>[1]|null,number:number,signal:AbortSignal){
 const policy={allowRaster:true};
 const vector=operators?await detectPageFields(page,operators,number,policy).catch(()=>[]):[];
 return vector.length||!policy.allowRaster?vector:scanImage(page,number,signal);
}
