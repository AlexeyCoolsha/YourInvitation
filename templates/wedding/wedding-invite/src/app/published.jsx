import { createInvitationValidator, loadPublishedInvitation, TemplateProvider } from '@your-invitation/template-sdk';
import manifest from '../../manifest.json';
import schema from '../../schema.json';

export async function createTemplateApp(children) {
  const validate = createInvitationValidator(schema);
  const data = await loadPublishedInvitation({ manifest, validate });
  return <TemplateProvider mode="published" data={data}>{children}</TemplateProvider>;
}
