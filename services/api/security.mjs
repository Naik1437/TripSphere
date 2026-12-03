import {randomBytes,scryptSync,timingSafeEqual,createHash} from 'node:crypto';
export const roles=['traveler','property_manager','booking_support','administrator'];
export function hashPassword(password){const salt=randomBytes(16).toString('hex');return `${salt}:${scryptSync(password,salt,64).toString('hex')}`;}
export function verifyPassword(password,hash){try{const [salt,key]=hash.split(':');return timingSafeEqual(scryptSync(password,salt,64),Buffer.from(key,'hex'));}catch{return false;}}
export const digest=value=>createHash('sha256').update(value).digest('hex');
export function validateEnvironment(env){for(const key of ['DATABASE_URL',...(env.CLOUD_EXECUTION==='vercel'?[]:['REDIS_URL']),'JWT_SECRET','WEB_ORIGIN'])if(!env[key]||/CHANGE_ME|REPLACE_WITH/.test(env[key]))throw new Error(`Configure ${key}`);if(env.JWT_SECRET.length<64)throw new Error('JWT_SECRET must have at least 64 characters');return env;}
export function canAccessReservation(user,row,membership=false){return user.role==='administrator'||row.traveler_id===user.id||((user.role==='property_manager'||user.role==='booking_support')&&membership);}
