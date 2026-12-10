import { createContext, createElement, useContext } from 'react'

export { createInvitationValidator, loadPublishedInvitation, PROTOCOL_VERSION } from './configuration.js'

const InvitationContext = createContext(null)

export function TemplateProvider({ mode, data, children }) {
  return createElement(InvitationContext.Provider, { value: { mode, data } }, children)
}

export function useInvitation() {
  const value = useContext(InvitationContext)
  if (!value) throw new Error('useInvitation requires TemplateProvider')
  return value
}
