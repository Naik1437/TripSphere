export function trustedMutation(origin:string|null,host:string|null,configured:string|undefined){
 if(!configured)return false;
 try{const trusted=new URL(configured);return ['http:','https:'].includes(trusted.protocol)&&!trusted.username&&!trusted.password&&trusted.pathname==='/'&&!trusted.search&&!trusted.hash&&origin===trusted.origin&&host===trusted.host;}catch{return false;}
}
