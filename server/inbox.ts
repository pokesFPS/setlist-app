/** A link from the Shortcut, or a playlist that the owner sent. */
export interface Waiting { id: string; at: number; link?: string; share?: string; name?: string; count?: number }
/** So many may wait for one person. */
export const MOST = 100;
