import type { SongStatus } from '../types';

// Display-only relabeling — the stored value stays 'wishlist' (DB enum,
// sort order) so this is just a friendlier word for the same status.
export const STATUS_LABELS: Record<SongStatus, string> = {
  wishlist: 'want to learn',
  learning: 'learning',
  rusty: 'rusty',
  solid: 'solid',
};
