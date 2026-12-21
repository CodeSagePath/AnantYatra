const PLACEHOLDER_SECRETS = new Set(['', 'your_super_secret_key_change_this', 'changeme', 'secret']);

const requireJwtSecret = (): string => {
  const secret = process.env.JWT_SECRET ?? '';
  if (PLACEHOLDER_SECRETS.has(secret) || secret.length < 32) {
    throw new Error('JWT_SECRET must be set to a random value of at least 32 characters (openssl rand -hex 32).');
  }
  return secret;
};

const requireRoutingHost = (): string => {
  const host = process.env.ROUTING_HOST ?? '';
  if (!/^https?:\/\//.test(host)) throw new Error('ROUTING_HOST must be a URL like http://localhost:5005');
  return host.replace(/\/+$/, '');
};

/** Call once at startup. Throws with a clear message instead of failing on the first request. */
export const validateEnv = (): void => {
  requireJwtSecret();
  requireRoutingHost();
};

