const paperPath=/^(lc|jc)\/[a-z0-9-]+\/\d{4}\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+\.pdf$/i;

export function localArchiveFiles(files:FileList){
 const found=new Map<string,File>(),ambiguous=new Set<string>();
 for(const file of files){
  const [, ...parts]=file.webkitRelativePath.split('/');
  const path=parts.join('/');
  if(path!=='manifest.json'&&(!paperPath.test(path)||parts.some(part=>part==='.'||part==='..')))continue;
  if(found.has(path)){found.delete(path);ambiguous.add(path);}
  else if(!ambiguous.has(path))found.set(path,file);
 }
 return found;
}

export async function readLocalArchivePdf(file:File,maxBytes:number){
 if(file.size<6||file.size>maxBytes)throw Error('The local PDF is empty or too large.');
 const data=new Uint8Array(await file.arrayBuffer());
 if(!new TextDecoder().decode(data.slice(0,1024)).includes('%PDF-'))throw Error('The selected archive copy is not a PDF.');
 return data;
}
