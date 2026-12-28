import { lazy, Suspense } from 'react';
import { Routes, Route, useLocation, useMatch } from 'react-router';
import { getTemplateBySlug } from '@/entities/template';
import TemplatePreviewPage from '@/pages/template-preview';
import { siteRoutes } from '@s/config/siteRoutes';

import PageTitle from './router/PageTitle';
import SiteLayout from './layouts/SiteLayout/SiteLayout';
import RouteViewport from './router/RouteViewport/RouteViewport';

import HomePage from '@/pages/home';
import TemplatesPage from '@/pages/templates';
import AboutPage from '@/pages/about';
import ContactsPage from '@/pages/contacts';

import LegalPage from '@/pages/legal';

const AdminPage = lazy(() => import('@/pages/admin'));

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
      <Route path="/admin/*" element={
        import.meta.env.VITE_STATIC_ONLY === 'true' ? (
          <main><p>Панель доступна на сервере приложения.</p><a href="/">На главную</a></main>
        ) : <Suspense fallback={<p role="status">Загрузка…</p>}><AdminPage /></Suspense>
      } />
      <Route path="/templates/:slug" element={
        <TemplatePreviewPage key={location.key} template={template} />
      } />
      <Route path="*" element={
        <SiteLayout renderPage={renderPage}>
          <PageTitle />
          <RouteViewport renderPage={renderPage} />
        </SiteLayout>
      } />
    </Routes>
  );
}

export default App;
