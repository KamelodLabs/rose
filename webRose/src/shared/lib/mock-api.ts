/**
 * Demo data source. Feature `api/` modules call this instead of apiRose until the endpoint exists.
 * It resolves asynchronously and returns an independent copy, like a network response would, so
 * callers can never mutate the fixtures. Replace the call with the shared HTTP client per endpoint.
 */
export async function fromFixture<T>(data: T): Promise<T> {
  return structuredClone(data);
}
