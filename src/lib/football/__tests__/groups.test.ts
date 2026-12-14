import { describe, expect, it } from 'vitest';
import { drawGroups, groupSizes, parseGroupsText, suggestGroupCount } from '../groups';

describe('drawGroups & group utilities', () => {
  it('gợi ý số bảng ưu tiên bảng 4 đội và xử lý số đội lẻ', () => {
    expect(suggestGroupCount(8).groupCount).toBe(2);
    expect(suggestGroupCount(12).groupCount).toBe(3);
    expect(suggestGroupCount(16).groupCount).toBe(4);

    const odd = suggestGroupCount(10);
    expect(odd.sizes).toEqual([4, 3, 3]);
    expect(odd.warning).not.toBeNull();
    expect(groupSizes(11, 3)).toEqual([4, 4, 3]);
  });

  it('tái lập kết quả giống hệt nhau khi dùng cùng seed', () => {
    const teams = Array.from({ length: 12 }, (_, i) => ({ id: `T${i + 1}` }));
    const r1 = drawGroups({ teams, groupCount: 3, mode: 'random', seed: 20261129 });
    const r2 = drawGroups({ teams, groupCount: 3, mode: 'random', seed: 20261129 });
    const r3 = drawGroups({ teams, groupCount: 3, mode: 'random', seed: 99999999 });

    expect(r1.groups).toEqual(r2.groups);
    expect(r1.steps).toEqual(r2.steps);
    expect(r1.groups).not.toEqual(r3.groups);
    expect(r1.groups.map((g) => g.length)).toEqual([4, 4, 4]);
  });

  it('bốc thăm theo pot đảm bảo mỗi bảng nhận đúng 1 đội mỗi pot', () => {
    const teams = Array.from({ length: 12 }, (_, i) => ({
      id: `T${i + 1}`,
      pot: Math.floor(i / 3) + 1,
    }));
    const res = drawGroups({ teams, groupCount: 3, mode: 'pots', seed: 123456 });
    expect(res.warnings).toHaveLength(0);

    const potOf = new Map(teams.map((t) => [t.id, t.pot]));
    for (const grp of res.groups) {
      expect(grp).toHaveLength(4);
      const pots = grp.map((id) => potOf.get(id));
      expect(new Set(pots).size).toBe(4);
    }
  });

  it('tuân thủ ràng buộc avoidTag (cùng đơn vị không chung bảng)', () => {
    const teams = [
      { id: 'A1', pot: 1, avoidTag: 'K65' },
      { id: 'A2', pot: 2, avoidTag: 'K65' },
      { id: 'A3', pot: 3, avoidTag: 'K65' },
      { id: 'B1', pot: 1, avoidTag: 'K66' },
      { id: 'B2', pot: 2, avoidTag: 'K66' },
      { id: 'B3', pot: 3, avoidTag: 'K66' },
      { id: 'C1', pot: 1, avoidTag: 'AI' },
      { id: 'C2', pot: 2, avoidTag: 'AI' },
      { id: 'C3', pot: 3, avoidTag: 'AI' },
    ];
    const res = drawGroups({ teams, groupCount: 3, mode: 'pots', seed: 777777 });
    const tagOf = new Map(teams.map((t) => [t.id, t.avoidTag]));
    for (const grp of res.groups) {
      const tags = grp.map((id) => tagOf.get(id));
      expect(new Set(tags).size).toBe(grp.length);
    }
  });

  it('parseGroupsText đọc đúng định dạng dán văn bản và Excel/CSV', () => {
    const parsed = parseGroupsText(`
      Bảng A: Đội 1, Đội 2, Đội 3
      Bảng B: Đội 4, Đội 5, Đội 6
    `);
    expect(parsed).toEqual([
      { groupId: 'A', teamNames: ['Đội 1', 'Đội 2', 'Đội 3'] },
      { groupId: 'B', teamNames: ['Đội 4', 'Đội 5', 'Đội 6'] },
    ]);
  });
});
