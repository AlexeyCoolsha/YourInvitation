export function getPresentation(sections, opened) {
  const enabled = sections.filter(({ enabled }) => enabled);
  const cover = enabled.find(({ type }) => type === 'cover');
  const opening = Boolean(cover && !opened);
  return { hasCover: Boolean(cover), opening, visible: opening ? [cover] : enabled };
}

export function getThemeStyle(theme) {
  return {
    '--invite-accent': theme?.accent,
    '--invite-paper': theme?.background,
    '--invite-text': theme?.text,
    '--invite-font': theme?.font === 'system' ? 'Arial, sans-serif' : undefined,
  };
}
