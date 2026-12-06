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
];
