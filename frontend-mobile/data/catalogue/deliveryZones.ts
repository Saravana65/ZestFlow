import { DeliveryZone } from '@/models';

export const catalogueDeliveryZones: DeliveryZone[] = [
  {
    "id": "zone-west-tech",
    "name": "West Tech Corridor (Demo)",
    "city": "Hyderabad",
    "localities": [
      "Gachibowli",
      "Kondapur",
      "Madhapur",
      "HITEC City"
    ],
    "estimatedServiceable": true,
    "isDemoData": true
  },
  {
    "id": "zone-north-campus",
    "name": "North Campus Belt (Demo)",
    "city": "Hyderabad",
    "localities": [
      "Kukatpally",
      "KPHB",
      "Miyapur",
      "Nizampet",
      "Bachupally",
      "Kompally"
    ],
    "estimatedServiceable": true,
    "isDemoData": true
  },
  {
    "id": "zone-central-city",
    "name": "Central Hyderabad (Demo)",
    "city": "Hyderabad",
    "localities": [
      "Ameerpet",
      "Begumpet",
      "Jubilee Hills",
      "Banjara Hills"
    ],
    "estimatedServiceable": true,
    "isDemoData": true
  },
  {
    "id": "zone-east-corridor",
    "name": "East Corridor (Demo)",
    "city": "Hyderabad",
    "localities": [
      "Secunderabad",
      "Uppal"
    ],
    "estimatedServiceable": false,
    "isDemoData": true
  },
  {
    "id": "zone-south-heritage",
    "name": "South & Heritage Zone (Demo)",
    "city": "Hyderabad",
    "localities": [
      "Dilsukhnagar",
      "LB Nagar",
      "Mehdipatnam",
      "Charminar"
    ],
    "estimatedServiceable": false,
    "isDemoData": true
  }
];
