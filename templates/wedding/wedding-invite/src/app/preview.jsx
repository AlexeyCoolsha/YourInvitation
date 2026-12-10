import { createInvitationValidator } from '@your-invitation/template-sdk';
import { PreviewTemplateProvider } from '@your-invitation/template-sdk/preview';
import defaults from '../../defaults.json';
import manifest from '../../manifest.json';
import schema from '../../schema.json';

export function createTemplateApp(children) {
  const validate = createInvitationValidator(schema);
  return (
    <PreviewTemplateProvider manifest={manifest} defaults={defaults} validate={validate}
      editorOrigin={__TEMPLATE_EDITOR_ORIGIN__}>
      {children}
    </PreviewTemplateProvider>
  );
}
