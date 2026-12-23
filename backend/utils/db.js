import dns from 'dns';
import mongoose from 'mongoose';

const FALLBACK_DNS_SERVERS = ['8.8.8.8', '1.1.1.1'];
const LOOPBACK_HOSTS = new Set(['127.0.0.1', '::1', 'localhost']);

const isLoopbackOnlyDns = (servers) =>
  servers.length === 0 || servers.every((server) => LOOPBACK_HOSTS.has(server) || server.startsWith('127.'));

/**
 * Connects to MongoDB using Mongoose and switches Node's c-ares DNS servers
 * to public resolvers when SRV lookups (`mongodb+srv://`) hit an unreachable
 * loopback DNS server (e.g. `127.0.0.1` on Windows).
 */
export const connectMongo = async (uri, options = {}) => {
  if (!uri) {
    throw new Error('CRITICAL: MONGODB_URI is not defined in .env');
  }

  const isSrvUri = uri.startsWith('mongodb+srv://');
  let appliedFallbackDns = false;

  if (isSrvUri && isLoopbackOnlyDns(dns.getServers())) {
    dns.setServers(FALLBACK_DNS_SERVERS);
    appliedFallbackDns = true;
  }

  try {
    return await mongoose.connect(uri, options);
  } catch (err) {
    if (isSrvUri && !appliedFallbackDns && err?.syscall === 'querySrv') {
      dns.setServers(FALLBACK_DNS_SERVERS);
      return mongoose.connect(uri, options);
    }
    throw err;
  }
};
