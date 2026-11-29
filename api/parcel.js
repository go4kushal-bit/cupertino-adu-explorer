// This Vercel function looks up an address with Cupertino's own public GIS.
// The City address point finds the location; City parcel layers supply parcel size and zoning context.
export default async function handler(request, response) {
  // Only accept the read-only lookup request used by the single-page app.
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).json({ found: false, error: 'Method not allowed' });
  }

  // Split the address into a house number and normalized street name for an exact city-address search.
  const rawAddress = String(request.query?.address || '').split(',')[0].trim();
  const addressMatch = rawAddress.match(/^\s*(\d+[A-Za-z]?)\s+(.+?)\s*$/);
  if (!addressMatch) {
    return response.status(400).json({ found: false, error: 'Enter a house number and street name.' });
  }

  const houseNumber = addressMatch[1].replace(/'/g, "''");
  const streetCore = addressMatch[2]
    .toUpperCase()
    .replace(/[.,#]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(NORTH|SOUTH|EAST|WEST|N|S|E|W)\s+/, '')
    .replace(/\s+(AVENUE|AVE|STREET|ST|DRIVE|DR|ROAD|RD|LANE|LN|COURT|CT|WAY|BOULEVARD|BLVD|CIRCLE|CIR|PLACE|PL|TERRACE|TER|PARKWAY|PKWY)$/i, '')
    .trim();
  if (!streetCore) {
    return response.status(400).json({ found: false, error: 'Enter a house number and street name.' });
  }

  // One shared timeout prevents slow GIS services from holding the serverless function open.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);

  // Build a REST query URL without external libraries or API keys.
  const makeQueryUrl = (base, parameters) => {
    const url = new URL(base);
    url.search = new URLSearchParams(parameters).toString();
    return url;
  };

  // Fetch JSON and turn ArcGIS error payloads into a single handled failure path.
  const fetchArcGisJson = async (url) => {
    const gisResponse = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!gisResponse.ok) throw new Error(`GIS returned HTTP ${gisResponse.status}`);
    const data = await gisResponse.json();
    if (data.error) throw new Error(data.error.message || 'GIS query returned an error');
    return data;
  };

  try {
    // Cupertino's dedicated address layer stores number, street, and jurisdiction separately.
    const addressWhere = `ADDRNUM='${houseNumber}' AND UPPER(STREETNAME) LIKE '%${streetCore.replace(/'/g, "''")}%' AND UPPER(JURISDICTION)='CUPERTINO'`;
    const addressUrl = makeQueryUrl('https://services2.arcgis.com/WsCmJmL1F5wsSOiu/ArcGIS/rest/services/CupertinoAddresses/FeatureServer/0/query', {
      where: addressWhere,
      outFields: 'ADDRNUM,STREETNAME,STREETTYPE,STRDIRPREF,FULLADDR,JURISDICTION',
      returnGeometry: 'true',
      outSR: '2227',
      resultRecordCount: '10',
      f: 'json'
    });
    const addressData = await fetchArcGisJson(addressUrl);
    const addressFeatures = Array.isArray(addressData.features) ? addressData.features : [];
    const addressFeature = addressFeatures.find((feature) => {
      const fields = feature.attributes || {};
      return String(fields.ADDRNUM || '').trim().toUpperCase() === houseNumber.toUpperCase()
        && String(fields.JURISDICTION || '').trim().toUpperCase() === 'CUPERTINO'
        && String(fields.STREETNAME || '').trim().toUpperCase() === streetCore;
    });
    const point = addressFeature?.geometry;
    if (!point || !Number.isFinite(Number(point.x)) || !Number.isFinite(Number(point.y))) {
      return response.status(200).json({ found: false });
    }

    // Use the matched City address point to find its actual City parcel polygon.
    const pointGeometry = JSON.stringify({ x: Number(point.x), y: Number(point.y), spatialReference: { wkid: 2227 } });
    const parcelUrl = makeQueryUrl('https://gis.cupertino.org/cupgis/rest/services/Public/Parcel/MapServer/11/query', {
      geometry: pointGeometry,
      geometryType: 'esriGeometryPoint',
      inSR: '2227',
      spatialRel: 'esriSpatialRelIntersects',
      outSR: '2227',
      outFields: 'OBJECTID,APN_SPACE,Shape.STArea()',
      returnGeometry: 'true',
      resultRecordCount: '2',
      f: 'json'
    });

    // In parallel, read City zoning and school-district attributes for the same parcel point.
    const contextUrl = makeQueryUrl('https://gis.cupertino.org/cupgis/rest/services/Public/Parcels/MapServer/0/query', {
      geometry: pointGeometry,
      geometryType: 'esriGeometryPoint',
      inSR: '2227',
      spatialRel: 'esriSpatialRelIntersects',
      outSR: '2227',
      outFields: 'APN,PARCEL_IN_ACRES,zoning,neighborhood,residentialHillside,isEichler,isHOA,ELSCHOOL_,HISCHOOL_',
      returnGeometry: 'false',
      resultRecordCount: '2',
      f: 'json'
    });
    const [parcelData, contextData] = await Promise.all([
      fetchArcGisJson(parcelUrl),
      fetchArcGisJson(contextUrl).catch((error) => {
        // A parcel match remains useful if optional zoning/school attributes are temporarily unavailable.
        console.error('Optional Cupertino parcel details unavailable:', error.message);
        return { features: [] };
      })
    ]);

    const parcelFeature = Array.isArray(parcelData.features) ? parcelData.features[0] : null;
    if (!parcelFeature) return response.status(200).json({ found: false });

    // Calculate square feet from the City's square-foot geometry field, falling back to its polygon rings.
    const parcelAttributes = parcelFeature.attributes || {};
    let areaSqFt = Number(parcelAttributes['Shape.STArea()']);
    if (!Number.isFinite(areaSqFt) || areaSqFt <= 0) {
      let signedArea = 0;
      for (const ring of parcelFeature.geometry?.rings || []) {
        let ringTwiceArea = 0;
        for (let index = 0; index < ring.length; index += 1) {
          const [x1, y1] = ring[index];
          const [x2, y2] = ring[(index + 1) % ring.length];
          ringTwiceArea += x1 * y2 - x2 * y1;
        }
        signedArea += ringTwiceArea / 2;
      }
      areaSqFt = Math.abs(signedArea);
    }
    if (!Number.isFinite(areaSqFt) || areaSqFt <= 0) return response.status(200).json({ found: false });

    // Map City parcel attributes to the page's available zoning and rent-area choices only when recognizable.
    const context = (Array.isArray(contextData.features) ? contextData.features[0]?.attributes : null) || {};
    const zoningText = String(context.zoning || '').trim();
    const neighborhood = String(context.neighborhood || '').trim();
    const flagIsTrue = (value) => /^(Y|YES|TRUE|1)$/i.test(String(value || '').trim());
    const zoneText = `${zoningText} ${neighborhood}`.toUpperCase();
    let propertyZone = null;
    if (flagIsTrue(context.isEichler) || /FAIRGROVE|EICHLER/.test(zoneText)) propertyZone = 'fairgrove';
    else if (flagIsTrue(context.residentialHillside) || /\bRHS\b|HILLSIDE/.test(zoneText)) propertyZone = 'hillside';
    else if (/MONTA\s+VISTA/.test(zoneText)) propertyZone = 'montavista';
    else if (/\bR1\b|\bR-1\b/.test(zoningText.toUpperCase())) propertyZone = 'standard';

    let areaZone = null;
    if (/RANCHO\s+RINCONADA/.test(zoneText)) areaZone = 'east';
    else if (/FAIRGROVE|APPLE\s+PARK/.test(zoneText)) areaZone = 'north';
    else if (/LYNBROOK|SEVEN\s+SPRINGS/.test(zoneText)) areaZone = 'southwest';
    else if (/MONTA\s+VISTA|FOOTHILL/.test(zoneText)) areaZone = 'west';
    else if (/CENTRAL|GARDEN\s+GATE/.test(zoneText)) areaZone = 'central';

    const apn = String(parcelAttributes.APN_SPACE || context.APN || 'not listed').trim();
    return response.status(200).json({
      found: true,
      source: 'City of Cupertino GIS',
      apn,
      areaSqFt,
      propertyZone,
      areaZone,
      zoning: zoningText,
      elementaryDistrict: String(context.ELSCHOOL_ || '').trim(),
      highSchoolDistrict: String(context.HISCHOOL_ || '').trim(),
      neighborhood
    });
  } catch (error) {
    console.error('Cupertino parcel lookup failed:', error.message);
    return response.status(502).json({ found: false, error: 'Cupertino GIS parcel service unavailable' });
  } finally {
    clearTimeout(timeout);
  }
}
