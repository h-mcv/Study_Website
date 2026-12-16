// Account names are display text only. Never use them for authorization,
// and never expose an email address as a fallback name.
function part(value:unknown){
 return typeof value==='string'?value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim():'';
}
export function pokerDisplayName(first:unknown,last:unknown,fallback?:unknown):string|undefined{
 const name=[part(first),part(last)].filter(Boolean).join(' ')||part(fallback);
 if(!name||name.includes('@'))return undefined;
 return Array.from(name).slice(0,80).join('').trim()||undefined;
}
