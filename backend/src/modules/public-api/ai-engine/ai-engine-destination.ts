import { isIP } from 'node:net';

const LOOPBACK = new Set(['localhost', '127.0.0.1', '::1']);
const LOCAL_SUFFIXES = ['.localhost', '.local', '.test'];

export interface AIEngineDestinationOptions {
  baseUrl: string;
  allowedHosts: string[];
  allowedPorts: number[];
  production: boolean;
  allowLocalhost: boolean;
}

export function validateAIEngineDestination(options: AIEngineDestinationOptions): URL {
  let url: URL;
  try {
    url = new URL(options.baseUrl);
  } catch {
    throw new Error('AI_ENGINE_BASE_URL must be a valid absolute URL');
  }
  const hostname = url.hostname.toLowerCase().replace(/\.$/, '');
  if (url.username || url.password || url.search || url.hash) {
    throw new Error('AI_ENGINE_BASE_URL must not contain credentials, query parameters or a fragment');
  }
  if (options.production && url.protocol !== 'https:') {
    throw new Error('AI Engine must use HTTPS in production');
  }
  if (!options.production && !['https:', 'http:'].includes(url.protocol)) {
    throw new Error('AI_ENGINE_BASE_URL must use HTTP or HTTPS');
  }

  const loopback = LOOPBACK.has(hostname);
  const ipAddress = isIP(hostname) !== 0;
  if (ipAddress && !loopback) throw new Error('AI Engine IP address destinations are not allowed');
  if (!loopback && LOCAL_SUFFIXES.some((suffix) => hostname.endsWith(suffix))) {
    throw new Error('AI Engine local or private hostnames are not allowed');
  }
  if (loopback && (options.production || !options.allowLocalhost)) {
    throw new Error('AI Engine loopback destinations require explicit non-production opt-in');
  }
  if (!loopback && !options.allowedHosts.map((host) => host.toLowerCase().replace(/\.$/, '')).includes(hostname)) {
    throw new Error('AI_ENGINE_BASE_URL host is not in AI_ENGINE_ALLOWED_HOSTS');
  }

  const port = url.port ? Number(url.port) : url.protocol === 'https:' ? 443 : 80;
  if (!options.allowedPorts.includes(port)) throw new Error('AI Engine port is not in AI_ENGINE_ALLOWED_PORTS');
  return url;
}
