export function expandMongoSrvUri(uri) {
  try {
    const parsed = new URL(uri);

    if (parsed.protocol !== 'mongodb+srv:') {
      return null;
    }

    const hostnameParts = parsed.hostname.split('.');
    if (hostnameParts.length < 3 || hostnameParts[hostnameParts.length - 2] !== 'mongodb' || hostnameParts[hostnameParts.length - 1] !== 'net') {
      return null;
    }

    const clusterName = hostnameParts[0];
    const domain = hostnameParts.slice(1).join('.');
    const seeds = [
      `${clusterName}-shard-00-00.${domain}`,
      `${clusterName}-shard-00-01.${domain}`,
      `${clusterName}-shard-00-02.${domain}`,
    ].join(',');

    const directUri = new URL(`mongodb://${seeds}${parsed.pathname}`);
    directUri.username = parsed.username;
    directUri.password = parsed.password;

    const searchParams = new URLSearchParams(parsed.searchParams);
    if (!searchParams.has('tls') && !searchParams.has('ssl')) {
      searchParams.set('tls', 'true');
    }
    if (!searchParams.has('authSource')) {
      searchParams.set('authSource', 'admin');
    }
    if (!searchParams.has('retryWrites')) {
      searchParams.set('retryWrites', 'true');
    }
    if (!searchParams.has('w')) {
      searchParams.set('w', 'majority');
    }

    directUri.search = searchParams.toString();
    return directUri.toString();
  } catch {
    return null;
  }
}

export function getMongoConnectionUris(uri) {
  const uris = [uri];
  const fallback = expandMongoSrvUri(uri);

  if (fallback && fallback !== uri) {
    uris.push(fallback);
  }

  return uris;
}