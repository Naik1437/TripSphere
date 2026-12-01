import React from 'react';
import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {BookingCard} from '../app/ui/BookingApp';
import {api} from '../lib/client';
import type {Booking} from '../lib/contracts';
vi.mock('../lib/client',()=>({api:vi.fn(),json:()=>({})}));
afterEach(()=>{cleanup();vi.mocked(api).mockReset();});
const booking={id:'own-booking',reference:'own-reference',state:'PENDING',snapshot:{check_in:'2027-02-01',check_out:'2027-02-02',guests:2,total_minor:'650000',currency:'INR'}} as Booking;
function view(){render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><BookingCard booking={booking}/></QueryClientProvider>);fireEvent.click(screen.getByRole('button',{name:'View refunds'}));}
it('shows loading until the owned refund request resolves, then genuine empty response',async()=>{
 let resolve!:(value:unknown)=>void;vi.mocked(api).mockImplementation(()=>new Promise(r=>{resolve=r;}));view();
 expect(await screen.findByText('Loading refunds…')).toBeTruthy();expect(screen.queryByText('No refund recorded.')).toBeNull();
 resolve([]);expect(await screen.findByText('No refund recorded.')).toBeTruthy();expect(api).toHaveBeenCalledWith('/reservations/own-booking/refunds');
});
it('shows backend failures without presenting them as an empty refund list',async()=>{
 vi.mocked(api).mockRejectedValue(new Error('Refund backend unavailable'));view();expect(await screen.findByText('Refund backend unavailable')).toBeTruthy();expect(screen.queryByText('No refund recorded.')).toBeNull();
});
it('renders actual recorded refunds without claiming that none exist',async()=>{
 vi.mocked(api).mockResolvedValue([{id:'refund',amount_minor:'650000',state:'SUCCEEDED'}]);view();expect(await screen.findByText(/SUCCEEDED/)).toBeTruthy();expect(screen.queryByText('No refund recorded.')).toBeNull();
});
