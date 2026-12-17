import { Offer } from '@/models';

export const catalogueOffers: Offer[] = [
  {
    "id": "off-zest50",
    "code": "DEMO50",
    "title": "50% OFF up to ₹100",
    "subtitle": "Demo offer on orders above ₹199",
    "discountType": "percentage",
    "discountValue": 50,
    "maxDiscount": 100,
    "minOrderAmount": 199,
    "badgeText": "50% OFF UPTO ₹100",
    "isDemoData": true
  },
  {
    "id": "off-pool25",
    "code": "POOL25",
    "title": "FLAT ₹60 OFF",
    "subtitle": "Demo campus pool discount above ₹249",
    "discountType": "flat",
    "discountValue": 60,
    "minOrderAmount": 249,
    "badgeText": "FLAT ₹60 OFF",
    "isDemoData": true
  },
  {
    "id": "off-freedel",
    "code": "FREEDEL",
    "title": "FREE DELIVERY",
    "subtitle": "Demo zero delivery fee for hostel drop",
    "discountType": "free_delivery",
    "discountValue": 0,
    "minOrderAmount": 149,
    "badgeText": "FREE DELIVERY",
    "isDemoData": true
  },
  {
    "id": "off-student40",
    "code": "CAMPUS40",
    "title": "FLAT ₹40 OFF",
    "subtitle": "Demo student meal offer above ₹149",
    "discountType": "flat",
    "discountValue": 40,
    "minOrderAmount": 149,
    "badgeText": "FLAT ₹40 OFF",
    "isDemoData": true
  }
];
