import { Routes, Route, useLocation, useMatch } from 'react-router';
import { getTemplateBySlug } from '@/entities/template';
import TemplatePreviewPage from '@/pages/template-preview';
import { siteRoutes } from '@s/config/siteRoutes';

import PageTitle from '../shared/lib/page-title/PageTitle';
import SiteLayout from './layouts/SiteLayout/SiteLayout';
import RouteViewport from './router/RouteViewport/RouteViewport';

import HomePage from '../pages/home/ui/HomePage';
import TemplatesPage from '../pages/templates/ui/TemplatesPage';
import AboutPage from '../pages/about/ui/AboutPage';
import ContactsPage from '../pages/contacts/ui/ContactsPage';

import LegalPage from '../pages/legal/ui/LegalPage';

const pages = { home: HomePage, templates: TemplatesPage, about: AboutPage, contacts: ContactsPage, personalDataConsent: LegalPage, privacyPolicy: LegalPage };

function renderPage(location) {
  return (
    <Routes location={location}>
      {siteRoutes.map(({ id, path }) => {
        const Page = pages[id];
        return <Route key={id} path={path} element={<Page />} />;
      })}
    </Routes>
  );
}

function App() {
  const location = useLocation();
  const slug = useMatch('/templates/:slug')?.params.slug;
  const template = getTemplateBySlug(slug);
  return (
    <Routes>
      <Route path="/templates/:slug" element={
        <TemplatePreviewPage key={location.key} template={template} />
      } />
      <Route path="*" element={
        <SiteLayout>
          <PageTitle />
          <RouteViewport renderPage={renderPage} />
        </SiteLayout>
      } />
    </Routes>
  );
}

export default App;
