// Spherical geometry and time zones, without DOM or libraries.
export const RAD = Math.PI / 180;
export const HOUR = 3600e3;
export const EARTH_KM = 6371;

/** Angle between two [longitude, latitude] points, in radians. */
export const distance = ([lon1, lat1], [lon2, lat2]) => {
  const a = Math.sin(((lat2 - lat1) * RAD) / 2) ** 2;
  const b = Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(((lon2 - lon1) * RAD) / 2) ** 2;
  return 2 * Math.asin(Math.min(1, Math.sqrt(a + b)));
};
export const kilometres = (a, b) => distance(a, b) * EARTH_KM;
export const wrapLon = (lon) => ((((lon + 180) % 360) + 360) % 360) - 180;

const ZONES = Object.fromEntries(
  `DE Europe/Berlin,AT Europe/Vienna,CH Europe/Zurich,FR Europe/Paris,IT Europe/Rome,ES Europe/Madrid,PT Europe/Lisbon,NL Europe/Amsterdam,BE Europe/Brussels,LU Europe/Luxembourg,GB Europe/London,IE Europe/Dublin,DK Europe/Copenhagen,NO Europe/Oslo,SE Europe/Stockholm,FI Europe/Helsinki,IS Atlantic/Reykjavik,PL Europe/Warsaw,CZ Europe/Prague,SK Europe/Bratislava,HU Europe/Budapest,SI Europe/Ljubljana,HR Europe/Zagreb,BA Europe/Sarajevo,RS Europe/Belgrade,ME Europe/Podgorica,AL Europe/Tirane,MK Europe/Skopje,GR Europe/Athens,BG Europe/Sofia,RO Europe/Bucharest,TR Europe/Istanbul,CY Asia/Nicosia,MT Europe/Malta,EE Europe/Tallinn,LV Europe/Riga,LT Europe/Vilnius,UA Europe/Kyiv,GE Asia/Tbilisi,MA Africa/Casablanca,TN Africa/Tunis,EG Africa/Cairo,ZA Africa/Johannesburg,KE Africa/Nairobi,TZ Africa/Dar_es_Salaam,NA Africa/Windhoek,IL Asia/Jerusalem,JO Asia/Amman,AE Asia/Dubai,OM Asia/Muscat,IN Asia/Kolkata,NP Asia/Kathmandu,LK Asia/Colombo,MV Indian/Maldives,TH Asia/Bangkok,VN Asia/Ho_Chi_Minh,KH Asia/Phnom_Penh,LA Asia/Vientiane,MM Asia/Yangon,MY Asia/Kuala_Lumpur,SG Asia/Singapore,PH Asia/Manila,CN Asia/Shanghai,TW Asia/Taipei,HK Asia/Hong_Kong,KR Asia/Seoul,JP Asia/Tokyo,NZ Pacific/Auckland,CR America/Costa_Rica,PA America/Panama,CU America/Havana,DO America/Santo_Domingo,CO America/Bogota,PE America/Lima,BO America/La_Paz,AR America/Argentina/Buenos_Aires,UY America/Montevideo,CL America/Santiago,EC America/Guayaquil`
    .split(',')
    .map((entry) => entry.split(' ')),
);

export const zoneOf = (country, lat, lon) => {
  if (country === 'US' || country === 'CA')
    return lon < -114.5
      ? 'America/Los_Angeles'
      : lon < -101
        ? 'America/Denver'
        : lon < -87
          ? 'America/Chicago'
          : 'America/New_York';
  if (country === 'AU') {
    if (lon < 129) return 'Australia/Perth';
    if (lon < 141) return lat > -26 ? 'Australia/Darwin' : 'Australia/Adelaide';
    return lat > -28 ? 'Australia/Brisbane' : 'Australia/Sydney';
  }
  if (country === 'ID') return lon < 114 ? 'Asia/Jakarta' : lon < 125 ? 'Asia/Makassar' : 'Asia/Jayapura';
  if (country === 'BR') return 'America/Sao_Paulo';
  if (country === 'MX') return 'America/Mexico_City';
  return ZONES[country];
};

/** Hours from UTC for a local time such as "2025-05-01T10:00" in a time zone, otherwise by longitude. */
export const offsetFor = (zone, wallTime, lon) => {
  if (zone)
    try {
      const wall = Date.parse(wallTime.slice(0, 16) + ':00Z');
      const format = new Intl.DateTimeFormat('en-GB', {
        timeZone: zone,
        hourCycle: 'h23',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
      });
      const offsetAt = (utc) => {
        const p = Object.fromEntries(format.formatToParts(utc).map((x) => [x.type, +x.value]));
        return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - utc) / HOUR;
      };
      return offsetAt(wall - offsetAt(wall) * HOUR);
    } catch {}
  return Math.round(lon / 15);
};

/** One soft line down through all heights. `swing[i]`: how far it goes to the side between stop i and the next. Pure. */
export const threadPath = (x, heights, swing) => {
  const points = heights.flatMap((y, i) =>
    i < heights.length - 1
      ? [
          { x, y },
          { x: x + swing[i], y: (y + heights[i + 1]) / 2, side: true },
        ]
      : [{ x, y }],
  );
  const slope = (i) => {
    const [a, b] = [points[i - 1], points[i + 1]];
    return points[i].side || !a || !b ? 0 : (b.x - a.x) / Math.max(1, b.y - a.y);
  };
  const n = (v) => +v.toFixed(1);
  const legs = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b] = [points[i], points[i + 1]];
    const h = (b.y - a.y) / 3;
    const c = `C${n(a.x + slope(i) * h)} ${n(a.y + h)} ${n(b.x - slope(i + 1) * h)} ${n(b.y - h)} ${n(b.x)} ${n(b.y)}`;
    if (i % 2) legs[legs.length - 1] += c;
    else legs.push(`M${n(a.x)} ${n(a.y)}${c}`);
  }
  return legs;
};
