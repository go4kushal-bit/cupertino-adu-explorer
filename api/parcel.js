export default async function handler(req, res) {
  const raw = String(req.query.address || '').trim();
  if (!raw) return res.status(400).json({ found: false, error: 'Missing address' });

  const beforeComma = raw.split(',')[0].replace(/[.,#]/g, ' ').replace(/\s+/g, ' ').trim();
  const match = beforeComma.match(/^(\d+)\s+(.+)$/);
  if (!match) return res.status(200).json({ found: false, error: 'Enter street number and name' });

  const houseNum = match[1];
  let streetParts = match[2].toUpperCase().split(' ');
  const dirs = new Set(['N', 'S', 'E', 'W', 'NORTH', 'SOUTH', 'EAST', 'WEST']);
  const suffixes = new Set(['AVE', 'AVENUE', 'ST', 'STREET', 'DR', 'DRIVE', 'RD', 'ROAD', 'LN', 'LANE', 'CT', 'COURT', 'WAY', 'BLVD', 'BOULEVARD', 'CIR', 'CIRCLE', 'PL', 'PLACE', 'TER', 'TERRACE', 'PKWY', 'PARKWAY']);
  if (streetParts.length > 1 && dirs.has(streetParts[0])) streetParts.shift();
  if (streetParts.length > 1 && suffixes.has(streetParts[streetParts.length - 1])) streetParts.pop();
  const streetCore = streetParts.join(' ');

  const shoelaceArea = (rings) => {
    if (!Array.isArray(rings) || !rings.length) return 0;
    let total = 0;
    for (const ring of rings) {
      let area = 0;
      for (let i = 0; i < ring.length; i++) {
        const [x1, y1] = ring[i];
        const [x2, y2] = ring[(i + 1) % ring.length];
        area += x1 * y2 - x2 * y1;
      }
      total += Math.abs(area) / 2;
    }
    return total;
  };

  try {
    const cupUrl = `https://cupertino.org{encodeURIComponent(houseNum + ' ' + streetCore)}&contains=true&layers=11&returnGeometry=true&outSR=2227&f=json`;
    const cupResp = await fetch(cupUrl);
    if (cupResp.ok) {
      const cupData = await cupResp.json();
      const hit = (cupData.results || []).find(r => r.geometry && r.geometry.rings);
      if (hit) {
        const areaSqFt = Math.round(shoelaceArea(hit.geometry.rings));
        const attrs = hit.attributes || {};
        const apn = attrs.APN || attrs.apn || attrs.PARCEL_ID || 'Cupertino GIS';
        if (areaSqFt > 1000) {
          return res.status(200).json({ found: true, source: 'City of Cupertino GIS', apn, areaSqFt });
        }
      }
    }
  } catch (e) {}

  try {
    const where = `situs_hous='${houseNum}' AND UPPER(situs_stre) LIKE '${streetCore}%' AND UPPER(situs_city)='CUPERTINO'`;
    const sccUrl = `https://arcgis.com{encodeURIComponent(where)}&outFields=apn,situs_hous,situs_stre,situs_city,Shape__Area&returnGeometry=true&outSR=2227&f=json`;
    const sccResp = await fetch(sccUrl);
    if (sccResp.ok) {
      const sccData = await sccResp.json();
      const feat = (sccData.features || [])[0];
      if (feat) {
        const areaSqFt = Math.round(
          (feat.geometry && feat.geometry.rings ? shoelaceArea(feat.geometry.rings) : 0) ||
          Number(feat.attributes?.Shape__Area || 0)
        );
        const apn = feat.attributes?.apn || 'Santa Clara County GIS';
        if (areaSqFt > 1000) {
          return res.status(200).json({ found: true, source: 'Santa Clara County GIS', apn, areaSqFt });
        }
      }
    }
  } catch (e) {}

  return res.status(200).json({ found: false });
}
