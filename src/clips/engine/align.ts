/* A piece cut out of a remote video starts on whatever key frame came before
   the asked time, and nothing in the file says which. Its sound does: the same
   seconds are looked up in the preview's sound track. */

export const ALIGN_RATE = 2000;

/** Where `needle` sits inside `hay`, in samples, with how sure that is (0..1). */
export function findOffset(hay: Int16Array, needle: Int16Array): { at: number; score: number } {
  const n = needle.length;
  let energy = 0;
  for (let i = 0; i < n; i += 1) energy += needle[i]! * needle[i]!;
  if (n === 0 || hay.length < n || energy === 0) return { at: 0, score: 0 };
  let window = 0;
  for (let i = 0; i < n; i += 1) window += hay[i]! * hay[i]!;
  let at = 0;
  let score = 0;
  for (let lag = 0; lag + n <= hay.length; lag += 1) {
    let dot = 0;
    for (let i = 0; i < n; i += 1) dot += hay[lag + i]! * needle[i]!;
    const value = window > 0 ? dot / Math.sqrt(window * energy) : 0;
    if (value > score) {
      score = value;
      at = lag;
    }
    if (lag + n < hay.length) window += hay[lag + n]! ** 2 - hay[lag]! ** 2;
  }
  return { at, score };
}
