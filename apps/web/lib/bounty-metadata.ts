export type BountyMetadata = {
  title?: string;
  description?: string;
  category?: string;
  tags?: string[];
  contact?: string;
};

const INLINE_PREFIX = "data:application/json,";

/**
 * Bounties created through this app store metadata inline as a
 * `data:application/json,<uri-encoded JSON>` URI, so it can be read
 * synchronously without a gateway round trip.
 */
export function readInlineMetadata(uri: string | undefined): BountyMetadata | null {
  if (!uri?.startsWith(INLINE_PREFIX)) return null;
  try {
    return JSON.parse(decodeURIComponent(uri.slice(uri.indexOf(",") + 1))) as BountyMetadata;
  } catch {
    return null;
  }
}

/** Inline metadata title, falling back to a stable `Task #id` label. */
export function readTitle(uri: string | undefined, id: number) {
  return readInlineMetadata(uri)?.title?.trim() || `Task #${id}`;
}
