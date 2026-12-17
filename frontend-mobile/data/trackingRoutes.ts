import { DemonstrationRoute, RouteSegment, SchematicPoint } from '@/models';

const SCHEMATIC_PATH_TEMPLATES: SchematicPoint[][] = [
  [
    { x: 0.14, y: 0.82, label: 'Restaurant Kitchen' },
    { x: 0.24, y: 0.64, label: 'Campus Approach Rd' },
    { x: 0.48, y: 0.56, label: 'Central Junction' },
    { x: 0.68, y: 0.36, label: 'Hostel Avenue' },
    { x: 0.86, y: 0.18, label: 'Campus Drop Point' },
  ],
  [
    { x: 0.16, y: 0.22, label: 'Restaurant Kitchen' },
    { x: 0.35, y: 0.34, label: 'Tech Corridor' },
    { x: 0.52, y: 0.52, label: 'Main Gate Circle' },
    { x: 0.72, y: 0.68, label: 'Academic Lane' },
    { x: 0.85, y: 0.80, label: 'Campus Drop Point' },
  ],
  [
    { x: 0.12, y: 0.52, label: 'Restaurant Kitchen' },
    { x: 0.32, y: 0.42, label: 'Outer Ring' },
    { x: 0.56, y: 0.30, label: 'Library Crossing' },
    { x: 0.74, y: 0.42, label: 'Quad Gate' },
    { x: 0.88, y: 0.55, label: 'Campus Drop Point' },
  ],
];

function hashSeed(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i += 1) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function getDemonstrationRoute(
  restaurantId: string,
  campusLocationId: string,
  trafficMultiplier = 1,
): DemonstrationRoute {
  const seed = hashSeed(`${restaurantId}::${campusLocationId}`);
  const template = SCHEMATIC_PATH_TEMPLATES[seed % SCHEMATIC_PATH_TEMPLATES.length];

  const segments: RouteSegment[] = [];
  let totalDistanceMeters = 0;
  let baseTotalDurationSeconds = 0;

  for (let i = 0; i < template.length - 1; i += 1) {
    const from = template[i];
    const to = template[i + 1];
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.max(250, Math.round(Math.hypot(dx, dy) * 2600));
    const baseSec = Math.max(60, Math.round(dist / 6.5)); // ~23 km/h schematic avg

    segments.push({
      id: `seg-${i + 1}`,
      from,
      to,
      distanceMeters: dist,
      baseDurationSeconds: baseSec,
      trafficMultiplier,
    });
    totalDistanceMeters += dist;
    baseTotalDurationSeconds += baseSec;
  }

  return {
    routeId: `ROUTE-SCHEMATIC-${(seed % 10000).toString().padStart(4, '0')}`,
    restaurantId,
    campusLocationId,
    points: template,
    segments,
    totalDistanceMeters,
    baseTotalDurationSeconds,
    routeType: 'schematic_campus',
    provenance: 'fictional_schematic_demo',
    isDemoData: true,
  };
}
