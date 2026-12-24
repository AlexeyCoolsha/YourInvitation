import PreviewRoot from './PreviewRoot.jsx';

export function createTemplateApp(children) {
  return <PreviewRoot editorOrigin={__TEMPLATE_EDITOR_ORIGIN__}>{children}</PreviewRoot>;
}
