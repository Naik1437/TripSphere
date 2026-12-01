import {z} from 'zod';
export const searchSchema=z.object({destination:z.string().trim().max(100),check_in:z.iso.date(),check_out:z.iso.date(),guests:z.coerce.number().int().min(1).max(20)}).refine(v=>v.check_out>v.check_in,{message:'Check-out must follow check-in',path:['check_out']});
export const loginSchema=z.object({email:z.email(),password:z.string().min(12).max(128)});
export type Stay=z.infer<typeof searchSchema>;
export type User={id:string;role:'traveler'|'property_manager'|'booking_support'|'administrator'};
export type Property={id:string;name:string;destination:string;available:number;price:string;currency:string};
export type Rate={id:string;room_type_id:string;currency:string;base_minor:string;version:number;name?:string;max_guests?:number};
export type Booking={id:string;reference:string;state:string;property_id:string;snapshot:{check_in:string;check_out:string;guests:number;currency:string;total_minor:string;pricing?:{subtotal:string;tax:string;total:string};policy?:Record<string,unknown>}};
export type Refund={id:string;state:string;amount_minor:string};
export type Details={id:string;name:string;destination:string;description:string;latitude:string|null;longitude:string|null;rooms:{id:string;code:string;room_type_id:string;name:string;max_guests:number}[];rates:Rate[];inventory_source:string};
export type Portal={properties:Details[];bookings:Booking[];jobs:{id:string;kind:string;state:string;attempts:number}[];integrations:Record<string,string>};
export function amount(minor:string,currency='INR'){return new Intl.NumberFormat('en-IN',{style:'currency',currency}).format(Number(minor)/100);}
