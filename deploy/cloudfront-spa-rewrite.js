// CloudFront Function (viewer-request) on the default (S3) behavior.
// Sends client-side routes to index.html; leaves files and /api/* alone.
function handler(event) {
  var req = event.request;
  var uri = req.uri;
  if (uri.startsWith('/api/')) return req;
  if (uri.indexOf('.') === -1) req.uri = '/index.html';
  return req;
}
