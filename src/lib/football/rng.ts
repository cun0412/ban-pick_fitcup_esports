/**
 * Bộ sinh số ngẫu nhiên có thể tái lập (mulberry32).
 * Cùng một seed luôn cho cùng một dãy số → kết quả bốc thăm kiểm chứng được.
 */
export type Rng = () => number;

export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seed mới cho một lần bốc thăm (số nguyên dương 9 chữ số, dễ đọc lại) */
export function newSeed(): number {
  return 100000000 + Math.floor(Math.random() * 900000000);
}

/** Xáo trộn Fisher–Yates, trả về mảng mới */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

let idCounter = 0;

/** Sinh id ngắn, ổn định trong một phiên; không phụ thuộc thư viện ngoài */
export function makeId(prefix = ''): string {
  idCounter = (idCounter + 1) % 1679616;
  const rand = Math.random().toString(36).slice(2, 8);
  const tick = Date.now().toString(36).slice(-4);
  return `${prefix}${tick}${rand}${idCounter.toString(36)}`;
}
