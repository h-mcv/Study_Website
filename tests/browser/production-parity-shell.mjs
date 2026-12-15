// Exercise the complete original-style shell with production release flags.
// parity-shell intercepts every canonical-origin and backend request.
process.env.STUDY_TEST_PRODUCTION_PARITY='1';
await import('./parity-shell.mjs');
