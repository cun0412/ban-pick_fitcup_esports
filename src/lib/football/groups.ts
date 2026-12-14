import { createRng, shuffle } from './rng';
import type { DrawMode } from './types';

export interface DrawTeamInput {
  id: string;
  pot?: number | null;
  avoidTag?: string;
}

export interface DrawOptions {
  teams: DrawTeamInput[];
  groupCount: number;
  mode: DrawMode;
  seed: number;
}

export interface DrawResult {
  seed: number;
  /** groups[i] = danh sách teamId của bảng thứ i (A, B, C...) */
  groups: string[][];
  /** Thứ tự bốc: đội nào vào bảng nào, dùng cho lễ bốc thăm */
  steps: Array<{ teamId: string; groupIndex: number }>;
  warnings: string[];
}

export interface GroupSuggestion {
  groupCount: number;
  sizes: number[];
  warning: string | null;
}

const GROUP_LETTERS = 'ABCDEFGHIJKLMNOP';

export function groupLetter(index: number): string {
  return GROUP_LETTERS[index] ?? `G${index + 1}`;
}

/** Chia N đội vào G bảng, các bảng chênh nhau tối đa 1 đội (bảng đầu nhận đội dư) */
export function groupSizes(teamCount: number, groupCount: number): number[] {
  const g = Math.max(1, Math.floor(groupCount));
  const base = Math.floor(teamCount / g);
  const extra = teamCount % g;
  return Array.from({ length: g }, (_, i) => base + (i < extra ? 1 : 0));
}

/**
 * Gợi ý số bảng: ưu tiên bảng 4 đội (8 → 2×4, 12 → 3×4, 16 → 4×4).
 * Mỗi bảng tối thiểu 3 đội.
 */
export function suggestGroupCount(teamCount: number): GroupSuggestion {
  if (teamCount < 6) {
    return { groupCount: 1, sizes: [teamCount], warning: null };
  }
  let best = 1;
  let bestDiff = Infinity;
  for (let g = 1; g <= Math.floor(teamCount / 3); g++) {
    const diff = Math.abs(teamCount / g - 4);
    if (diff < bestDiff - 1e-9) {
      best = g;
      bestDiff = diff;
    }
  }
  const sizes = groupSizes(teamCount, best);
  const uneven = new Set(sizes).size > 1;
  return {
    groupCount: best,
    sizes,
    warning: uneven
      ? `Số đội không chia hết: các bảng có ${sizes.join(' - ')} đội (chênh nhau 1 đội, số trận giữa các bảng sẽ khác nhau).`
      : null,
  };
}

/**
 * Bốc thăm chia bảng có thể tái lập theo seed.
 * - random: xáo toàn bộ, rải đều vào các bảng.
 * - pots: bốc lần lượt từng pot, mỗi bảng nhận tối đa ceil(|pot| / G) đội của một pot
 *   (pot đủ G đội → mỗi bảng đúng 1 đội).
 * - avoidTag: hai đội cùng nhãn không vào cùng bảng; nếu không thể thì nới lỏng và cảnh báo.
 */
export function drawGroups(options: DrawOptions): DrawResult {
  const { teams, mode, seed } = options;
  const groupCount = Math.max(1, Math.min(options.groupCount, teams.length || 1));
  const rng = createRng(seed);
  const warnings: string[] = [];

  let order: DrawTeamInput[];
  if (mode === 'pots') {
    const maxPot = teams.reduce((m, t) => Math.max(m, t.pot ?? 0), 0);
    const potOf = (t: DrawTeamInput) => (t.pot && t.pot > 0 ? t.pot : maxPot + 1);
    const potIds = Array.from(new Set(teams.map(potOf))).sort((a, b) => a - b);
    order = potIds.flatMap((p) => shuffle(teams.filter((t) => potOf(t) === p), rng));
    if (teams.some((t) => !t.pot)) {
      warnings.push('Có đội chưa được xếp pot, hệ thống đưa các đội này vào pot cuối.');
    }
  } else {
    order = shuffle(teams, rng);
  }

  const sizes = groupSizes(order.length, groupCount);
  const potKey = (t: DrawTeamInput) => (mode === 'pots' ? t.pot ?? 0 : null);
  const potLimit = new Map<number, number>();
  if (mode === 'pots') {
    const counts = new Map<number, number>();
    order.forEach((t) => counts.set(potKey(t)!, (counts.get(potKey(t)!) ?? 0) + 1));
    counts.forEach((c, p) => potLimit.set(p, Math.ceil(c / groupCount)));
  }

  const solve = (strictAvoid: boolean): number[] | null => {
    const assign: number[] = new Array(order.length).fill(-1);
    const members: DrawTeamInput[][] = Array.from({ length: groupCount }, () => []);
    let budget = 200000;

    const place = (k: number): boolean => {
      if (k === order.length) return true;
      if (--budget < 0) return false;
      const team = order[k];
      const candidates = members
        .map((m, gi) => ({ gi, size: m.length }))
        .filter(({ gi, size }) => {
          if (size >= sizes[gi]) return false;
          const groupMembers = members[gi];
          if (mode === 'pots') {
            const p = potKey(team)!;
            const samePot = groupMembers.filter((x) => potKey(x) === p).length;
            if (samePot >= (potLimit.get(p) ?? 1)) return false;
          }
          if (strictAvoid && team.avoidTag) {
            if (groupMembers.some((x) => x.avoidTag && x.avoidTag === team.avoidTag)) return false;
          }
          return true;
        })
        .sort((a, b) => a.size - b.size || a.gi - b.gi);

      for (const { gi } of candidates) {
        assign[k] = gi;
        members[gi].push(team);
        if (place(k + 1)) return true;
        members[gi].pop();
        assign[k] = -1;
      }
      return false;
    };

    return place(0) ? assign : null;
  };

  let assign = solve(true);
  if (!assign) {
    warnings.push(
      'Không thể thoả mãn toàn bộ ràng buộc "tránh gặp nhau" với số bảng hiện tại, hệ thống đã nới lỏng ràng buộc này.'
    );
    assign = solve(false);
  }
  if (!assign) {
    // Không xảy ra với dữ liệu hợp lệ; dự phòng rải tuần tự
    assign = order.map((_, i) => i % groupCount);
    warnings.push('Không tìm được phương án hợp lệ theo pot, đã chia tuần tự.');
  }

  const groups: string[][] = Array.from({ length: groupCount }, () => []);
  const steps = order.map((t, i) => {
    groups[assign![i]].push(t.id);
    return { teamId: t.id, groupIndex: assign![i] };
  });

  return { seed, groups, steps, warnings };
}

/**
 * Đọc văn bản dán vào dạng:
 *   "Bảng A: Đội 1, Đội 2, Đội 3"
 * hoặc từ Excel/CSV mỗi dòng "A<TAB>Đội 1" / "A,Đội 1".
 * Trả về danh sách bảng theo tên đội (chưa đối chiếu id).
 */
export function parseGroupsText(text: string): Array<{ groupId: string; teamNames: string[] }> {
  const map = new Map<string, string[]>();
  const ensure = (gid: string) => {
    if (!map.has(gid)) map.set(gid, []);
    return map.get(gid)!;
  };
  const normGroup = (raw: string) =>
    raw
      .replace(/^\s*(bảng|bang|group)\s*/i, '')
      .trim()
      .toUpperCase();

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const colon = line.match(/^([^:]+):(.*)$/);
    if (colon) {
      const gid = normGroup(colon[1]);
      const names = colon[2]
        .split(/[,;\t]/)
        .map((s) => s.trim())
        .filter(Boolean);
      ensure(gid).push(...names);
      continue;
    }
    const cells = line.split(/\t|;|,/).map((s) => s.trim()).filter(Boolean);
    if (cells.length >= 2) {
      const gid = normGroup(cells[0]);
      ensure(gid).push(...cells.slice(1));
    }
  }
  return Array.from(map.entries())
    .filter(([gid]) => gid.length > 0)
    .map(([groupId, teamNames]) => ({ groupId, teamNames }));
}
