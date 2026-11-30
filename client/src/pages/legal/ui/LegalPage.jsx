import { useLocation } from 'react-router';
import { normalizePathname } from '@s/config/siteRoutes';
import { legalRoutes } from '@s/config/legalRoutes';
import { currentLegalVersion, getLegalDocument } from '@/entities/legal-document/model/documents';
import LegalDocument from '@/widgets/LegalDocument/LegalDocument';

function LegalPage() {
  const { pathname, search } = useLocation();
  const kind = Object.keys(legalRoutes).find(key => legalRoutes[key].path === normalizePathname(pathname));
  const version = new URLSearchParams(search).get('version') ?? currentLegalVersion;
  return <main><LegalDocument kind={kind} document={getLegalDocument(kind, version)} /></main>;
}
export default LegalPage;
