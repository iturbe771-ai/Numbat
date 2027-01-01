/** Ten steps by score in 120 seconds, the same every day in both games. In Numbat each has an animal.
 *  Set on 1 January 2027 from the first 13 rounds, middle score 19. Close together where most people score. */
export const LEVELS = [0, 14, 18, 22, 26, 31, 37, 45, 60, 80] as const;
/** 0 to 9. */
export const levelOf = (score: number): number => LEVELS.findLastIndex((from) => score >= from);
