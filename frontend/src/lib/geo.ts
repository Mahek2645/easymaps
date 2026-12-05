export interface GeoCoordinate {
  lat: number;
  lng: number;
  accuracy?: number;
  heading?: number | null;
  speed?: number | null;
  timestamp?: number;
}

const EARTH_RADIUS_M = 6_371_000;

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dPhi = toRad(lat2 - lat1);
  const dLambda = toRad(lng2 - lng1);
  const a =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Computes minimum distance in meters from a point [lng, lat] to a GeoJSON polyline [[lng, lat], ...].
 * Used for real off-route detection during live GPS navigation.
 */
export function distanceToPolylineMeters(
  point: { lat: number; lng: number },
  polyline: [number, number][]
): number {
  if (polyline.length === 0) return Infinity;
  if (polyline.length === 1) {
    return haversineDistanceMeters(point.lat, point.lng, polyline[0][1], polyline[0][0]);
  }

  let minDistance = Infinity;
  const refLatRad = (point.lat * Math.PI) / 180;
  const metersPerDegLat = 111_132.92;
  const metersPerDegLng = 111_412.84 * Math.cos(refLatRad);

  const px = point.lng * metersPerDegLng;
  const py = point.lat * metersPerDegLat;

  for (let i = 0; i < polyline.length - 1; i += 1) {
    const ax = polyline[i][0] * metersPerDegLng;
    const ay = polyline[i][1] * metersPerDegLat;
    const bx = polyline[i + 1][0] * metersPerDegLng;
    const by = polyline[i + 1][1] * metersPerDegLat;

    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;

    let t = 0;
    if (lenSq > 0) {
      t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
    }
    const projX = ax + t * dx;
    const projY = ay + t * dy;
    const dist = Math.hypot(px - projX, py - projY);
    if (dist < minDistance) {
      minDistance = dist;
    }
  }

  return minDistance;
}

export function getCurrentBrowserPosition(): Promise<GeoCoordinate> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      reject({ code: 0, message: "Geolocation is not supported by this browser." });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          heading: pos.coords.heading,
          speed: pos.coords.speed,
          timestamp: pos.timestamp,
        }),
      (err) => reject(err),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 10000 }
    );
  });
}
