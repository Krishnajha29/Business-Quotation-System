import fs from 'fs';

/**
 * Resolves the SQL host path, handling Cloud Run unix socket discrepancies self-healings.
 */
export function resolveSqlHost(host: string | undefined): string | undefined {
  if (!host) return host;

  console.log(`[HostResolver] Initial SQL_HOST: "${host}"`);

  if (host.startsWith('/')) {
    // 1. Check if the original path exists exactly
    if (fs.existsSync(host)) {
      console.log(`[HostResolver] Verified: "${host}" exists.`);
      return host;
    }

    // 2. Try swapping /app/cloudsql to /cloudsql (standard Cloud Run path)
    if (host.startsWith('/app/cloudsql')) {
      const alternativePath = host.replace(/^\/app\/cloudsql/, '/cloudsql');
      if (fs.existsSync(alternativePath)) {
        console.log(`[HostResolver] Swapping to alternative: "${alternativePath}"`);
        return alternativePath;
      }
    }

    // 3. Try fallback to /cloudsql subdirectory scanning
    if (fs.existsSync('/cloudsql')) {
      try {
        const dirs = fs.readdirSync('/cloudsql');
        console.log(`[HostResolver] Scanned /cloudsql directory:`, dirs);
        if (dirs.length > 0) {
          const matched = `/cloudsql/${dirs[0]}`;
          console.log(`[HostResolver] Auto-selected from /cloudsql: "${matched}"`);
          return matched;
        }
      } catch (err) {
        console.error(`[HostResolver] Error reading /cloudsql:`, err);
      }
    }

    // 4. Try fallback to /app/cloudsql subdirectory scanning
    if (fs.existsSync('/app/cloudsql')) {
      try {
        const dirs = fs.readdirSync('/app/cloudsql');
        console.log(`[HostResolver] Scanned /app/cloudsql directory:`, dirs);
        if (dirs.length > 0) {
          const matched = `/app/cloudsql/${dirs[0]}`;
          console.log(`[HostResolver] Auto-selected from /app/cloudsql: "${matched}"`);
          return matched;
        }
      } catch (err) {
        console.error(`[HostResolver] Error reading /app/applet/cloudsql:`, err);
      }
    }
  }

  return host;
}
