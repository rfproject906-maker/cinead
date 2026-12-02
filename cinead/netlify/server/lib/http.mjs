export function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers });
}
