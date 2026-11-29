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

  // Search the street name anywhere in the GIS value, then compare normalized
  // names locally. This handles "N STELLING RD" when input normalized to "STELLING".
  const where = `situs_hous='${houseNumber}' AND UPPER(situs_stre) LIKE '%${streetName}%' AND UPPER(situs_city)='CUPERTINO'`;
  // The live layer stores many street names in situs_st_1 and suffixes in
  // situs_st_2; situs_stre can be blank. Search both street-name fields.
  const where = `situs_hous='${houseNumber}' AND (UPPER(situs_stre) LIKE '%${streetName}%' OR UPPER(situs_st_1) LIKE '%${streetName}%') AND UPPER(situs_city)='CUPERTINO'`;
  const url = new URL('https://services8.arcgis.com/fpjs8A5Vtkshblnd/arcgis/rest/services/Santa_Clara_County_Parcels/FeatureServer/0/query');
  url.search = new URLSearchParams({
    where,
    outFields: 'apn,situs_hous,situs_stre,situs_city,situs_zip_,Shape__Area',
    outFields: 'apn,situs_hous,situs_stre,situs_st_1,situs_st_2,situs_city,situs_zip_,Shape__Area',
    returnGeometry: 'true',
    outSR: '2227',
    resultRecordCount: '200',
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

    // Normalize the returned street the same way as the user's input for an exact street match.
    const normalizeStreet = (value) => String(value || '')
      .toUpperCase()
      .replace(/[.,#]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^(NORTH|SOUTH|EAST|WEST|N|S|E|W)\s+/, '')
      .replace(/\s+(AVENUE|AVE|STREET|ST|DRIVE|DR|ROAD|RD|LANE|LN|COURT|CT|WAY|BOULEVARD|BLVD|CIRCLE|CIR|PLACE|PL|TERRACE|TER|PARKWAY|PKWY)$/i, '')
      .trim();

    // Sum signed ring areas so interior rings subtract correctly; outSR 2227 uses feet.
    const features = Array.isArray(data.features) ? data.features : [];
    for (const feature of features) {
      const attributes = feature.attributes || {};
      const returnedStreet = [attributes.situs_stre, attributes.situs_st_1, attributes.situs_st_2].filter(Boolean).join(' ');
      if (normalizeStreet(attributes.situs_stre) !== streetName) continue;
      if (normalizeStreet(returnedStreet) !== streetName) continue;
      const rings = feature.geometry?.rings;
      let signedAreaSqFt = 0;
      if (Array.isArray(rings) && rings.length) {
        for (const ring of rings) {
          let twiceArea = 0;
          for (let index = 0; index < ring.length; index += 1) {
            const [x1, y1] = ring[index];
            const [x2, y2] = ring[(index + 1) % ring.length];
            twiceArea += x1 * y2 - x2 * y1;
          }
          signedAreaSqFt += twiceArea / 2;
        }
      }
      let areaSqFt = Math.abs(signedAreaSqFt);
      // The layer's Shape__Area is stored in square meters, so convert if geometry is absent.
      if (!Number.isFinite(areaSqFt) || areaSqFt <= 0) areaSqFt = Number(attributes.Shape__Area) * 10.7639104167;
      const apn = attributes.apn == null ? '' : String(attributes.apn).trim();
      if (Number.isFinite(areaSqFt) && areaSqFt > 0) {
        return response.status(200).json({ found: true, source: 'Santa Clara County GIS', apn: apn || 'not listed', areaSqFt });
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
