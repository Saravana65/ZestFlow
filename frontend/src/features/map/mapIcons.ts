import L from 'leaflet';

export function createRiderScooterIcon(
  riderId: string,
  bearing: number,
  selected: boolean,
  pooledCount = 1,
): L.DivIcon {
  const ring = selected ? '#171717' : '#FFFFFF';
  const fill = selected ? '#EA580C' : '#FC8019';
  const poolBadge =
    pooledCount > 1
      ? `<span style="margin-left:2px;padding:0 3px;border-radius:4px;background:#FC8019;color:#FFFFFF;font-size:9px;font-weight:700;">x${String(pooledCount)}</span>`
      : '';

  return L.divIcon({
    className: 'zestflow-rider-marker',
    iconSize: [44, 40],
    iconAnchor: [22, 20],
    popupAnchor: [0, -18],
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;pointer-events:auto;">
        <div style="width:30px;height:30px;border-radius:9999px;background:${fill};border:2px solid ${ring};box-shadow:0 2px 6px rgba(0,0,0,0.25);display:flex;align-items:center;justify-content:center;transform:rotate(${String(bearing)}deg);">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 2L19 21L12 17L5 21L12 2Z" />
          </svg>
        </div>
        <div style="margin-top:2px;display:flex;align-items:center;">
          <span style="padding:0 4px;border-radius:4px;background:#171717;color:#FFFFFF;font-size:10px;font-weight:700;line-height:14px;font-family:monospace;">${riderId}</span>
          ${poolBadge}
        </div>
      </div>
    `,
  });
}

export function createRestaurantIcon(): L.DivIcon {
  return L.divIcon({
    className: 'zestflow-restaurant-marker',
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -26],
    html: `
      <div style="width:28px;height:28px;border-radius:9999px;background:#FFFFFF;border:2px solid #FC8019;box-shadow:0 2px 6px rgba(0,0,0,0.2);display:flex;align-items:center;justify-content:center;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#FC8019" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 9l1-4h16l1 4" />
          <path d="M4 9v10a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9" />
          <path d="M9 20v-6h6v6" />
        </svg>
      </div>
    `,
  });
}

export function createDestinationIcon(): L.DivIcon {
  return L.divIcon({
    className: 'zestflow-destination-marker',
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -26],
    html: `
      <div style="width:28px;height:28px;border-radius:9999px;background:#171717;border:2px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.2);display:flex;align-items:center;justify-content:center;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
          <circle cx="12" cy="10" r="3" />
        </svg>
      </div>
    `,
  });
}
