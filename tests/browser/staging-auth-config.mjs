const browserEnvKeys = [
  'STUDY_STAGING_URL', 'STUDY_STAGING_PROJECT_REF', 'STUDY_STAGING_PUBLIC_KEY', 'STUDY_STAGING_SDK_BUNDLE',
  'STUDY_STAGING_EMAIL_A', 'STUDY_STAGING_PASSWORD_A', 'STUDY_STAGING_EMAIL_B', 'STUDY_STAGING_PASSWORD_B'
];

export function readStagingAuthConfig(env, productionRefs) {
  const missing = browserEnvKeys.filter(key => !env[key]?.trim());
  if (missing.length) throw new Error('Missing isolated staging configuration (' + missing.join(', ') + ').');

  const reference = env.STUDY_STAGING_PROJECT_REF.trim();
  const origin = 'https://' + reference + '.supabase.co';
  if (!/^[a-z0-9]{20}$/.test(reference) || productionRefs.size === 0 || productionRefs.has(reference)
    || ![origin, origin + '/'].includes(env.STUDY_STAGING_URL.trim())) {
    throw new Error('Use an isolated hosted Supabase project confirmed by its exact project reference.');
  }

  const key = env.STUDY_STAGING_PUBLIC_KEY.trim();
  if (!key.startsWith('sb_publishable_')) {
    let payload;
    try { payload = JSON.parse(Buffer.from(key.split('.')[1] ?? '', 'base64url').toString('utf8')); } catch {}
    if (payload?.role !== 'anon' || payload.ref !== reference) throw new Error('Use the staging publishable or legacy anon key.');
  }

  const firstEmail = env.STUDY_STAGING_EMAIL_A.trim();
  const secondEmail = env.STUDY_STAGING_EMAIL_B.trim();
  if (firstEmail.toLowerCase() === secondEmail.toLowerCase()) {
    throw new Error('Use two distinct disposable staging accounts.');
  }
  return {
    origin, key, bundle: env.STUDY_STAGING_SDK_BUNDLE,
    first: { email: firstEmail, password: env.STUDY_STAGING_PASSWORD_A },
    second: { email: secondEmail, password: env.STUDY_STAGING_PASSWORD_B }
  };
}

export function isStagingSmokeRequest(origin, url, method) {
  if (url.origin !== origin) return false;
  const readable = ['/auth/v1/user', '/rest/v1/study_state'].includes(url.pathname);
  const authAction = ['/auth/v1/token', '/auth/v1/logout'].includes(url.pathname);
  return (readable && method === 'GET') || (authAction && method === 'POST')
    || ((readable || authAction) && method === 'OPTIONS');
}
