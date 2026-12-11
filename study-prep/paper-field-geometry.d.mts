export type DetectedPaperField=Readonly<{type:'text'|'checkbox';page:string;x:number;y:number;w:number;h:number;ind?:number;lh?:number}>;
export function detectPageFields(page:unknown,operators:Readonly<Record<string,number>>,pageNumber:number):Promise<DetectedPaperField[]>;
