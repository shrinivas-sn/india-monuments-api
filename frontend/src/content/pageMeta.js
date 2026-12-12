import { COUNTS } from '../generated/counts.js';
import { GUIDES } from './guidesData.js';

export const PAGE_META = {
  home: {
    title: 'ASI Protected Monuments List API — India, Free',
    description:
      'Free, keyless API for ASI protected monuments in India: search by state and district, national or state protection, with coordinates and photos.',
  },
  docs: {
    title: 'API Docs | India Protected Monuments API',
    description:
      'Endpoint reference for filtering monuments, Haversine nearby radius search, state summaries, and OpenAPI 3.1 specification.',
  },
  asiMonumentsList: {
    title: 'ASI Protected Monuments List — State Wise, India',
    description:
      'State-wise list of ASI protected monuments in India from Wikidata ASI Monument ID records, national and state protected, with photos.',
  },
  playground: {
    title: 'API Playground | India Protected Monuments API',
    description:
      'Interactive browser explorer for filtering Wikidata ASI P1371 monuments by state, protection type, and Haversine radius.',
  },
  guides: {
    title: 'Guides | India Protected Monuments API',
    description:
      'Developer guides for querying Indian national and state-protected monuments and running nearby coordinate lookups.',
  },
  status: {
    title: 'Dataset Status | India Protected Monuments API',
    description:
      'Inspect P1371 monument totals, national/state split, coordinate coverage, and live /health endpoint status.',
  },
  about: {
    title: 'About | India Protected Monuments API',
    description:
      'Why the India Protected Monuments API exists: Wikidata P1371 (CC0) heritage data as JSON, who built it, and how to report issues.',
  },
  notFound: {
    title: 'Page Not Found | India Protected Monuments API',
    description:
      'The requested route was not found on the India Protected Monuments API portal. Browse monuments or API documentation.',
  },
};

export function metaForPath(pathname) {
  if (pathname === '/') return PAGE_META.home;
  if (pathname === '/docs') return PAGE_META.docs;
  if (pathname === '/asi-monuments-list') return PAGE_META.asiMonumentsList;
  if (pathname === '/playground') return PAGE_META.playground;
  if (pathname === '/guides') return PAGE_META.guides;
  if (pathname === '/status') return PAGE_META.status;
  if (pathname === '/about') return PAGE_META.about;
  if (pathname.startsWith('/guides/')) {
    const slug = pathname.slice('/guides/'.length);
    const guide = GUIDES.find((g) => g.id === slug);
    if (guide) {
      return {
        title: `${guide.shortTitle} | India Protected Monuments API`,
        description: guide.summary,
        guide,
      };
    }
  }
  return PAGE_META.notFound;
}
