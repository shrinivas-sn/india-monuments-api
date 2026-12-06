import { COUNTS } from '../generated/counts.js';
export const GUIDES = [
  {
    id: 'querying-monuments-by-state-and-radius',
    shortTitle: 'State & Nearby Queries',
    title: 'Querying Indian Protected Monuments by State, Type, and Coordinates',
    date: '2026-12-06',
    readTime: '3 min read',
    summary:
      `Filter ${COUNTS.items} Wikidata ASI Monument ID (P1371) records by state, district, national/state protection, or Haversine radius.`,
    sections: [
      {
        heading: 'Filter by state and protection level',
        paragraphs: [
          'Every record carries an ASI Monument ID (P1371) prefixed N- (national) or S- (state), mapped to protection_type ("national" or "state"), resolved Indian state/UT, and a direct Wikidata link.',
          'Combine state, district, type, and has_coordinates=true on GET /v1/monuments, or look up an exact ID via GET /v1/monuments/:asiId.',
        ],
        code: 'curl -s "https://india-monuments-api.vercel.app/v1/monuments/S-BR-2"',
        responseSnippet: {
          success: true,
          data: {
            asi_id: 'S-BR-2',
            qid: 'Q97119158',
            name: 'Fort of Daud Khan',
            protection_type: 'state',
            located_in: 'Aurangabad district',
            state: 'Bihar',
            coordinates: { lon: 84.393647222, lat: 25.036447222 },
          },
        },
      },
      {
        heading: 'Find geocoded monuments nearby',
        paragraphs: [
          `${COUNTS.with_coordinates} of ${COUNTS.items} P1371 entries on Wikidata carry geographic coordinates. Pass lat, lon, and km (up to 50 km) to GET /v1/monuments/nearby to receive nearest monuments sorted by Haversine distance.`,
        ],
        code: 'curl -s "https://india-monuments-api.vercel.app/v1/monuments/nearby?lat=25.036447222&lon=84.393647222&km=5"',
      },
    ],
  },
  {
    id: 'mapping-monuments-when-coordinates-are-missing',
    shortTitle: 'Missing Coordinates',
    title: 'Mapping Indian Monuments When Some Have No Coordinates',
    date: '2026-12-06',
    readTime: '3 min read',
    summary: 'Use has_coordinates and the per-state counts on /v1/states to map monuments without hiding the ones that lack a location.',
    sections: [
      {
        heading: 'Check coverage first',
        paragraphs: [
          'GET /v1/states gives total and with_coordinates for each state. Coverage varies a lot: most records in Madhya Pradesh have a location, while most in Karnataka do not. Show both numbers beside a map so that readers know what is missing.',
        ],
        code: 'curl -s "https://india-monuments-api.vercel.app/v1/states"',
      },
      {
        heading: 'Split the list',
        paragraphs: [
          'has_coordinates=true returns the records you can plot. has_coordinates=false returns the rest, which you can show as a list by located_in. The nearby search only covers records with coordinates.',
        ],
        code: 'curl -s "https://india-monuments-api.vercel.app/v1/monuments?state=Karnataka&type=national&has_coordinates=false&limit=10"',
      },
    ],
  },
  {
    id: 'linking-asi-monument-ids-to-wikidata-and-wikipedia',
    shortTitle: 'Wikidata & Wikipedia Links',
    title: 'Linking ASI Monument IDs to Wikidata, Wikipedia and Images',
    date: '2026-12-06',
    readTime: '3 min read',
    summary: 'Each record carries its Wikidata id, and where they exist a Wikipedia link and a Wikimedia Commons image, ready to join with other data.',
    sections: [
      {
        heading: 'From an ASI id to Wikidata',
        paragraphs: [
          'asi_id is the ASI Monument ID and qid is the Wikidata item. Use qid to join with any other dataset that stores Wikidata ids. wikipedia_url is null when there is no linked English article.',
        ],
        code: 'curl -s "https://india-monuments-api.vercel.app/v1/monuments/N-UP-A28"',
        responseSnippet: {
          success: true,
          data: {
            asi_id: 'N-UP-A28',
            qid: 'Q9141',
            name: 'Taj Mahal',
            state: 'Uttar Pradesh',
            wikipedia_url: 'https://en.wikipedia.org/wiki/Taj_Mahal',
          },
        },
      },
      {
        heading: 'Using the images',
        paragraphs: [
          'image_url points to a file on Wikimedia Commons, and is null when the item has no image. The records are CC0, but each photo has its own licence. Open the file page on Commons and credit the author as it asks.',
        ],
        code: 'curl -s "https://india-monuments-api.vercel.app/v1/monuments?q=taj%20mahal&limit=5"',
      },
    ],
  },
];
