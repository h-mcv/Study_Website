import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isStagingSmokeRequest, readStagingAuthConfig } from './browser/staging-auth-config.mjs';

const prod = 'p'.repeat(20);
const staging = 's'.repeat(20);
const refs = new Set([prod]);
const environment = {
  STUDY_STAGING_PROJECT_REF: staging,
  STUDY_STAGING_URL: 'https://' + staging + '.supabase.co',
  STUDY_STAGING_PUBLIC_KEY: 'sb_publishable_fixture',
  STUDY_STAGING_SDK_BUNDLE: '/tmp/fixture-sdk.js',
  STUDY_STAGING_EMAIL_A: 'account-a@example.test',
  STUDY_STAGING_EMAIL_B: 'account-b@example.test',
  STUDY_STAGING_PASSWORD_A: 'password-a',
  STUDY_STAGING_PASSWORD_B: 'password-b'
};
const jwt = claims => 'fixture.' + Buffer.from(JSON.stringify(claims)).toString('base64url') + '.fixture';

test('staging auth configuration admits only an exact isolated target and public key', () => {
  const config = readStagingAuthConfig(environment, refs);
  assert.equal(config.origin, environment.STUDY_STAGING_URL);
  assert.equal(config.first.email, environment.STUDY_STAGING_EMAIL_A);
  assert.doesNotThrow(() => readStagingAuthConfig({
    ...environment, STUDY_STAGING_PUBLIC_KEY: jwt({ role: 'anon', ref: staging })
  }, refs));

  for (const invalid of [
    { STUDY_STAGING_URL: environment.STUDY_STAGING_URL + '/rest/v1' },
    { STUDY_STAGING_URL: 'http://' + staging + '.supabase.co' },
    { STUDY_STAGING_PROJECT_REF: prod, STUDY_STAGING_URL: 'https://' + prod + '.supabase.co' },
    { STUDY_STAGING_PUBLIC_KEY: 'sb_secret_do_not_use' },
    { STUDY_STAGING_PUBLIC_KEY: jwt({ role: 'service_role', ref: staging }) },
    { STUDY_STAGING_PUBLIC_KEY: jwt({ role: 'anon', ref: prod }) },
    { STUDY_STAGING_EMAIL_B: environment.STUDY_STAGING_EMAIL_A.toUpperCase() }
  ]) {
    assert.throws(() => readStagingAuthConfig({ ...environment, ...invalid }, refs));
  }
  assert.throws(() => readStagingAuthConfig(environment, new Set()), /isolated hosted/);
});

test('missing staging variables are reported by name before credentials are read', () => {
  assert.throws(() => readStagingAuthConfig({}, refs), /STUDY_STAGING_URL/);
});

test('verification allows staging auth and study reads while blocking data mutations and other origins', () => {
  const origin = environment.STUDY_STAGING_URL;
  const allowed = (method, path) => isStagingSmokeRequest(origin, new URL(path, origin), method);
  assert.equal(allowed('POST', '/auth/v1/token?grant_type=password'), true);
  assert.equal(allowed('POST', '/auth/v1/logout?scope=local'), true);
  assert.equal(allowed('GET', '/auth/v1/user'), true);
  assert.equal(allowed('GET', '/rest/v1/study_state?select=user_id'), true);
  assert.equal(allowed('PATCH', '/rest/v1/study_state'), false);
  assert.equal(allowed('POST', '/rest/v1/rpc/save_study_state'), false);
  assert.equal(allowed('POST', '/functions/v1/ai-chat'), false);
  assert.equal(allowed('GET', 'https://' + prod + '.supabase.co/rest/v1/study_state'), false);
});
