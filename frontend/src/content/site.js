import { COUNTS } from '../generated/counts.js';
export const DEFAULT_SITE_URL = 'https://india-monuments-api.vercel.app';

export const SITE_NAME = 'India Protected Monuments API';
export const SITE_SHORT = 'ASI Monuments';
export const SITE_TAGLINE = `${COUNTS.items} Wikidata ASI Monument ID (P1371) Records`;
export const DISPLAY_UPDATED = '6 December 2026';

export const ATTRIBUTION = 'Data: Wikidata (CC0), ASI Monument ID P1371. Not the official ASI list.';

export const NAV_LINKS = [
  { to: '/', label: 'Monuments' },
  { to: '/docs', label: 'API Docs' },
  { to: '/playground', label: 'Playground' },
  { to: '/guides', label: 'Guides' },
  { to: '/status', label: 'Status' },
  { to: '/about', label: 'About' },
];
