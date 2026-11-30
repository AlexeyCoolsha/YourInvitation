import test from 'node:test';
import assert from 'node:assert/strict';
import { initialValues } from './validation.js';
import { createConsentGrant, buildOrderRequest, isOrderReceipt } from './submission.js';
import { currentLegalVersion, getLegalDocument, legalDocumentHref, legalDocumentsReady, missingPublicationParameters } from '../../../entities/legal-document/model/documents.js';
import { legalRoutes } from '../../../shared/config/legalRoutes.js';

const values = { ...initialValues, name: 'Анна', phone: '+7 (999) 123-45-67', contact: '@anna_neil', eventType: 'Свадьба', consent: true };
const clientRequestId = '8b7f6ba5-7912-47c3-9a32-d4c1f694c501';
const consentGrant = createConsentGrant(new Date('2026-11-30T10:00:00.000Z'));

test('legal documents have separate public routes, pinned versions and content', () => {
  assert.notEqual(legalRoutes.consent.path, legalRoutes.privacy.path);
  for (const kind of ['consent', 'privacy']) {
    const document = getLegalDocument(kind);
    assert(document.sections.length >= 7);
    assert.equal(document.version, currentLegalVersion);
    assert.equal(document.navigation, false);
    assert.equal(legalDocumentHref(kind), `${legalRoutes[kind].path}?version=${currentLegalVersion}`);
    assert.equal(getLegalDocument(kind, 'unpublished-version'), null);
    assert.equal(getLegalDocument(kind, '__proto__'), null);
  }
  assert.equal(getLegalDocument('unknown'), null);
});

test('missing operator and infrastructure parameters block publication', () => {
  assert.equal(legalDocumentsReady, false);
  assert(missingPublicationParameters().length >= 10);
  assert.equal(getLegalDocument('consent').approved, false);
  const content = JSON.stringify(getLegalDocument('privacy'));
  assert(content.includes('[Перед публикацией:'));
  assert(content.includes('localStorage'));
});

test('consent interaction has an exact document version and UTC client timestamp', () => {
  assert.deepEqual(consentGrant, { documentId: legalRoutes.consent.id, documentVersion: currentLegalVersion, grantedAtClient: '2026-11-30T10:00:00.000Z', method: 'checkbox' });
  const next = createConsentGrant(new Date('2026-11-30T10:05:00.000Z'));
  assert.notEqual(next.grantedAtClient, consentGrant.grantedAtClient);
});

test('request contains consent evidence and client request ID, but no invented server record', () => {
  const request = buildOrderRequest(values, { consentGrant, clientRequestId });
  assert.equal(request.consent, true);
  assert.equal(request.clientRequestId, clientRequestId);
  assert.deepEqual(request.consentEvidence, consentGrant);
  assert.equal(request.phone, '+79991234567');
  assert.equal(request.applicationId, undefined);
  assert.equal(request.consentEvidence.recordedAt, undefined);
  const withExtra = buildOrderRequest(values, { consentGrant: { ...consentGrant, secret: 'do-not-forward' }, clientRequestId });
  assert.equal(withExtra.consentEvidence.secret, undefined);
});

test('no request without consent, version, timestamp, identifier or valid fields', () => {
  assert.throws(() => buildOrderRequest({ ...values, consent: false }, { consentGrant, clientRequestId }));
  assert.throws(() => buildOrderRequest({ ...values, consent: 'true' }, { consentGrant, clientRequestId }));
  assert.throws(() => buildOrderRequest({ ...values, name: '' }, { consentGrant, clientRequestId }));
  assert.throws(() => buildOrderRequest(values));
  for (const patch of [{ documentVersion: 'old' }, { documentId: 'privacyPolicy' }, { grantedAtClient: '2026-02-31T00:00:00.000Z' }, { grantedAtClient: '' }, { method: 'page-view' }]) {
    assert.throws(() => buildOrderRequest(values, { consentGrant: { ...consentGrant, ...patch }, clientRequestId }));
  }
  for (const id of ['', undefined, 'http://invalid', '0'.repeat(500)]) assert.throws(() => buildOrderRequest(values, { consentGrant, clientRequestId: id }));
});

test('only a matching server receipt acknowledges an application and consent', () => {
  const result = { accepted: true, clientRequestId, applicationId: 'order_123', consentReceipt: { documentId: legalRoutes.consent.id, documentVersion: currentLegalVersion, recordedAt: '2026-11-30T10:00:01.000Z' } };
  assert.equal(isOrderReceipt(result, clientRequestId), true);
  for (const invalid of [null, { accepted: true }, { ...result, accepted: false }, { ...result, clientRequestId: 'other' }, { ...result, applicationId: '<script>' }, { ...result, consentReceipt: { ...result.consentReceipt, documentVersion: 'old' } }, { ...result, consentReceipt: { ...result.consentReceipt, recordedAt: 'invalid' } }]) {
    assert.equal(isOrderReceipt(invalid, clientRequestId), false);
  }
});
