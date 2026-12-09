export const authModes=['signup','oauth','recovery'] as const;
export type AuthReturnMode=typeof authModes[number];
export type AuthReturn={status:'code';mode:AuthReturnMode;code:string}|{status:'invalid'};

export function authReturnUrl(origin:string,mobile:boolean,mode:AuthReturnMode){
 const url=new URL(mobile?'/mobile/':'/account-preview',origin);
 if(url.protocol!=='https:'||url.origin!==origin||!authModes.includes(mode))throw new Error('Invalid account return origin.');
 url.searchParams.set('auth',mode);
 return url.href;
}

export function readAuthReturn(href:string):AuthReturn|null{
 const url=new URL(href);
 if(!['/account-preview','/account-preview.html','/mobile/','/mobile/index.html'].includes(url.pathname))return null;
 const mode=url.searchParams.get('auth');
 const codes=url.searchParams.getAll('code');
 if(!mode&&!codes.length&&!url.searchParams.has('error'))return null;
 if(url.protocol!=='https:'||url.searchParams.getAll('auth').length!==1||!authModes.includes(mode as AuthReturnMode)
   ||codes.length!==1||!codes[0]||codes[0].length>2048||!/^[A-Za-z0-9._~-]+$/.test(codes[0])||url.hash||url.searchParams.has('error'))
   return {status:'invalid'};
 return {status:'code',mode:mode as AuthReturnMode,code:codes[0]};
}

/** Bind the password update to the exact verified JWT, even if the SDK session
 * changes in another tab while the user is submitting the recovery form.
 */
export function createRecoveryFetch(origin:string,transport:typeof fetch){
 let expected:string|null=null;
 return {
  fetch:((input:RequestInfo|URL,init?:RequestInit)=>{
   const url=new URL(input instanceof Request?input.url:String(input),origin);
   const method=(init?.method??(input instanceof Request?input.method:'GET')).toUpperCase();
   if(url.origin===origin&&url.pathname==='/auth/v1/user'&&method==='PUT'){
    const headers=new Headers(init?.headers??(input instanceof Request?input.headers:undefined));
    if(!expected||headers.get('authorization')!=='Bearer '+expected)return Promise.reject(new Error('Password update identity changed.'));
   }
   return transport(input,init);
  }) as typeof fetch,
  async bound<T>(token:string,action:()=>Promise<T>){
   if(expected||!token)throw new Error('A recovery update is already active.');
   expected=token;
   try{return await action();}finally{expected=null;}
  }
 };
}
export function validNewPassword(password:string,confirmation:string){
 return password.length>=8&&password.length<=500&&password===confirmation;
}
