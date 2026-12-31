// Deterministic isolated test environment defaults (never contains real secrets).
process.env['NODE_ENV'] = 'test';
process.env['LOG_LEVEL'] = 'error';
process.env['LOG_PRETTY'] = 'false';
