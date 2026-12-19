// OSRM also receives snapped road positions and rider waypoints inside campus.
function campusPoint(point) {
  if (!/^78\.\d{1,15},17\.\d{1,15}$/.test(point)) return false;
  const [lon, lat] = point.split(",").map(Number);
  return lon >= 78.60 && lon <= 78.65 && lat >= 17.49 && lat <= 17.54;
}

module.exports = async function campus(req, res) {
  const { pair, kind, sources, destinations } = req.query;
  if (req.method !== "GET" || typeof pair !== "string" ||
      !["route", "table"].includes(kind)) return res.status(400).end();
  const points = pair.split(";");
  const table = kind === "table";
  if (points.length < 2 || points.length > (table ? 32 : 2) || !points.every(campusPoint))
    return res.status(404).end();

  const params = new URLSearchParams(table ? { annotations: "duration,distance" } :
    { geometries: "geojson", overview: "full", steps: "true", annotations: "true" });
  if (table) {
    for (const [key, value] of Object.entries({ sources, destinations })) {
      if (typeof value !== "string" || value.length > 96 ||
          !value.split(";").every(i => /^\d{1,2}$/.test(i) && Number(i) < points.length))
        return res.status(400).end();
      params.set(key, value);
    }
  }
  try {
    const route = await fetch(
      "https://routing.openstreetmap.de/routed-car/" + kind + "/v1/driving/" + pair + "?" + params,
      { headers: { "User-Agent": "ZestFlow-Campus/1.0 (https://github.com/Saravana65/ZestFlow)" },
        signal: AbortSignal.timeout(10000), redirect: "error" }
    );
    if (!route.ok) return res.status(route.status).end();
    const data = await route.json();
    if (data.code !== "Ok" || !(table ? data.durations : data.routes)?.length)
      return res.status(502).end();
    res.setHeader("Cache-Control", "public, s-maxage=86400");
    return res.json(data);
  } catch {
    return res.status(502).end();
  }
};
