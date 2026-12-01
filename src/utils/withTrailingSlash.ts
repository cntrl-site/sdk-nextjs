export function withTrailingSlash(url: string): string {
  if (!url.startsWith('/') || url.startsWith('//') || url.startsWith('/\\')) return url;
  const queryOrHash = url.search(/[?#]/);
  const path = queryOrHash === -1 ? url : url.slice(0, queryOrHash);
  if (path.endsWith('/')) return url;
  const lastSegment = path.slice(path.lastIndexOf('/') + 1);
  if (lastSegment.includes('.')) return url;
  return `${path}/${url.slice(path.length)}`;
}
