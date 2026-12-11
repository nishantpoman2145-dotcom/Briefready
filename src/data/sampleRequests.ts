import type { SampleRequest } from '../types/brief.ts';

export const SAMPLE_REQUESTS: SampleRequest[] = [
  {
    id: 'ecommerce-store',
    label: 'Online Store',
    clientType: 'Retail Brand',
    text: 'We need a fast website for our store with some cool animations, user accounts, and payment integration ASAP. It should look modern and be easy for our team to update.',
  },
  {
    id: 'saas-portal',
    label: 'Client Portal',
    clientType: 'B2B Operations',
    text: 'Looking to build a sleek client dashboard where our customers can log in, view analytics reports, upload documents, and get notifications. Needs to be scalable and ready soon.',
  },
  {
    id: 'booking-app',
    label: 'Booking App',
    clientType: 'Fitness Studio',
    text: 'Can you make a simple mobile-friendly booking app for our classes? People should sign up, pay online, and maybe sync with our calendar and CRM etc.',
  },
];
