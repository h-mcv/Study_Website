export type HelloState = {authStatus:'loading'|'signed_in'|'signed_out'|'unavailable'; unreadCount:number|null; theme:'light'|'dark'|null};
export const HELLO_ORIGIN: string, STUDYLC_ORIGIN: string, HELLO_URL: string, SANDBOX: string;
export const UNKNOWN: Readonly<HelloState>;
export function parseMessage(event: MessageEvent, frameWindow: Window|null): {type:'ready'}|{type:'state';state:HelloState}|null;
export function attachHello(iframe: HTMLIFrameElement, onState:(state:HelloState)=>void, options?:{onConnection?:(connected:boolean)=>void;host?:Window}):{reconnect():void;dispose():void};
