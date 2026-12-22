import { useEffect } from 'react';

const SITE_NAME = 'MasterDocs';
const SITE_URL = 'https://docs.cheptoyek.com';

function upsertMeta(selector, attributes) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement('meta');
    document.head.appendChild(element);
  }
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
}

function upsertLink(rel, href) {
  let element = document.head.querySelector(`link[rel="${rel}"]`);
  if (!element) {
    element = document.createElement('link');
    element.setAttribute('rel', rel);
    document.head.appendChild(element);
  }
  element.setAttribute('href', href);
}

/**
 * Per-route title, description, canonical URL and Open Graph tags.
 *
 * A single-page app serves one index.html for every route, so without this
 * every page shares the title "MASTER-DOCS" and has no description at all —
 * which is fatal for a tool site whose entire acquisition channel is search.
 */
export default function useSeo({ title, description, path } = {}) {
  useEffect(() => {
    if (!title) return undefined;

    const previousTitle = document.title;
    const fullTitle = `${title} | ${SITE_NAME}`;
    document.title = fullTitle;

    if (description) {
      upsertMeta('meta[name="description"]', { name: 'description', content: description });
      upsertMeta('meta[property="og:description"]', {
        property: 'og:description',
        content: description,
      });
    }
    upsertMeta('meta[property="og:title"]', { property: 'og:title', content: fullTitle });
    upsertMeta('meta[property="og:type"]', { property: 'og:type', content: 'website' });
    upsertMeta('meta[property="og:site_name"]', {
      property: 'og:site_name',
      content: SITE_NAME,
    });
    upsertMeta('meta[name="twitter:card"]', {
      name: 'twitter:card',
      content: 'summary_large_image',
    });

    if (path) {
      const canonical = `${SITE_URL}${path}`;
      upsertLink('canonical', canonical);
      upsertMeta('meta[property="og:url"]', { property: 'og:url', content: canonical });
    }

    return () => {
      document.title = previousTitle;
    };
  }, [title, description, path]);
}
