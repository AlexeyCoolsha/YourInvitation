import { legalRoutes } from '../../../shared/config/legalRoutes.js';
import { currentLegalVersion } from '../../../entities/legal-document/model/documents.js';
import { toPayload, validateForm } from './validation.js';

const uuid = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;
function isTimestamp(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
}

// This records a browser interaction, NOT receipt or storage by the operator.
export function createConsentGrant(now = new Date()) {
  return {
    documentId: legalRoutes.consent.id,
    documentVersion: currentLegalVersion,
    grantedAtClient: now.toISOString(),
    method: 'checkbox',
  };
}

export function buildOrderRequest(values, { consentGrant, clientRequestId } = {}) {
  if (Object.keys(validateForm(values)).length) throw new TypeError('Invalid order fields');
  if (!consentGrant || consentGrant.documentId !== legalRoutes.consent.id
    || consentGrant.documentVersion !== currentLegalVersion || consentGrant.method !== 'checkbox'
    || !isTimestamp(consentGrant.grantedAtClient) || !uuid.test(clientRequestId ?? '')) {
    throw new TypeError('Invalid consent evidence');
  }
  return {
    ...toPayload(values),
    clientRequestId,
    consentEvidence: {
      documentId: consentGrant.documentId,
      documentVersion: consentGrant.documentVersion,
      grantedAtClient: consentGrant.grantedAtClient,
      method: consentGrant.method,
    },
  };
}

export function isOrderReceipt(result, clientRequestId) {
  return result?.accepted === true
    && result.clientRequestId === clientRequestId
    && typeof result.applicationId === 'string' && /^[a-z\d_-]{1,100}$/i.test(result.applicationId)
    && result.consentReceipt?.documentId === legalRoutes.consent.id
    && result.consentReceipt.documentVersion === currentLegalVersion
    && isTimestamp(result.consentReceipt.recordedAt);
}
