// Tasodifiy sonlar: bir xil "urug'" berilsa, bir xil yo'l chiqadi (sinash uchun qulay).
export function makeRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + (hi - lo) * next(),
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    chance: (p) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    /** [[qiymat, vazn], ...] ro'yxatidan vazniga qarab tanlaydi */
    weighted(list) {
      let sum = 0;
      for (const it of list) sum += it[1];
      let r = next() * sum;
      for (const it of list) { r -= it[1]; if (r <= 0) return it[0]; }
      return list[list.length - 1][0];
    },
  };
}
