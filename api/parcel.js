// This Vercel serverless function looks up one exact Cupertino parcel.
// Keeping the county GIS request on the server avoids browser CORS restrictions.
export default async function handler(request, response) {
  // Accept only the address lookup request used by index.html.
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).json({ found: false, error: 'Method not allowed' });
  }

  // Parse a house number and street name so the query can be limited to an exact address.
  const address = String(request.query?.address || '').split(',')[0].trim();
  const match = address.match(/^\s*(\d+[A-Za-z]?)\s+(.+?)\s*$/);
  if (!match) {
    return response.status(400).json({ found: false, error: 'Enter a house number and street name.' });
  }

  const houseNumber = match[1].replace(/'/g, "''");
  let streetName = match[2].trim().toUpperCase();
  streetName = streetName.replace(/[.,#]/g, ' ').replace(/\s+/g, ' ').trim();
  streetName = streetName
    .replace(/^(NORTH|SOUTH|EAST|WEST|N|S|E|W)\s+/, '')
    .replace(/\s+(AVENUE|AVE|STREET|ST|DRIVE|DR|ROAD|RD|LANE|LN|COURT|CT|WAY|BOULEVARD|BLVD|CIRCLE|CIR|PLACE|PL|TERRACE|TER|PARKWAY|PKWY)$/i, '')
    .trim()
    .replace(/'/g, "''");
  if (!streetName) {
    return response.status(400).json({ found: false, error: 'Enter a house number and street name.' });
  }

  // Query the county's public parcel layer for Cupertino and request State Plane feet.
  const where = `situs_hous='${houseNumber}' AND UPPER(situs_stre) LIKE '${streetName}%' AND UPPER(situs_city)='CUPERTINO'`;
  const url = new URL('https://services8.arcgis.com/fpjs8A5Vtkshblnd/arcgis/rest/services/Santa_Clara_County_Parcels/FeatureServer/0/query');
  url.search = new URLSearchParams({
    where,
    outFields: 'apn,situs_hous,situs_stre,situs_city,situs_zip_,Shape__Area',
    returnGeometry: 'true',
    outSR: '2227',
    f: 'json'
  }).toString();

  // Stop waiting after a few seconds so a slow GIS service cannot hang the page.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const gisResponse = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!gisResponse.ok) throw new Error(`GIS returned HTTP ${gisResponse.status}`);
    const data = await gisResponse.json();
    if (data.error) throw new Error('GIS query returned an error');

    // Estimate polygon area with the shoelace formula; rings use the requested feet-based projection.
    const features = Array.isArray(data.features) ? data.features : [];
    for (const feature of features) {
      const attributes = feature.attributes || {};
      const rings = feature.geometry?.rings;
      let areaSqFt = 0;
      if (Array.isArray(rings) && rings.length) {
        for (const ring of rings) {
          let twiceArea = 0;
          for (let index = 0; index < ring.length; index += 1) {
            const [x1, y1] = ring[index];
            const [x2, y2] = ring[(index + 1) % ring.length];
            twiceArea += x1 * y2 - x2 * y1;
          }
          areaSqFt += Math.abs(twiceArea) / 2;
        }
      }
      if (!Number.isFinite(areaSqFt) || areaSqFt <= 0) areaSqFt = Number(attributes.Shape__Area);
      const apn = attributes.apn == null ? '' : String(attributes.apn).trim();
      if (Number.isFinite(areaSqFt) && areaSqFt > 0 && apn) {
        return response.status(200).json({ found: true, source: 'Santa Clara County GIS', apn, areaSqFt });
      }
    }

    // No exact feature is a normal result; the browser keeps the user's dimensions unchanged.
    return response.status(200).json({ found: false });
  } catch (error) {
    console.error('Cupertino parcel lookup failed:', error.message);
    return response.status(502).json({ found: false, error: 'Parcel service unavailable' });
  } finally {
    clearTimeout(timeout);
  }
}
