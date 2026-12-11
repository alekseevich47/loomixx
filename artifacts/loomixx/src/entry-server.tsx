import { renderToString } from 'react-dom/server';

import App, { projects } from './App';
import { STATIC_ROUTES, landingRoutes, projectRoutes, type RouteMeta } from './seo';

export { FAQ_JSON_LD } from './faq';
export { NOT_FOUND_META, ORGANIZATION_JSON_LD, OG_IMAGE, SITE_NAME, SITE_URL, canonicalUrl } from './seo';

export const routes: RouteMeta[] = [...STATIC_ROUTES, ...landingRoutes(), ...projectRoutes(projects)];

export function render(path: string) {
  return renderToString(<App ssrPath={path} />);
}
