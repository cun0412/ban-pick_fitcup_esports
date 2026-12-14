import { createRng, generateRoundRobin, groupLetter, parseGroupsText } from './football';

export type EsportsDrawFormat = 'round-robin-1' | 'round-robin-2' | 'groups-rr' | 'knockout';

export interface EsportsGroupPreview {
  name: string;
  teams: string[];
}

export interface EsportsMatchPreview {
  id: string;
  matchLabel: string;
  team1: string;
  team2: string;
  groupName?: string;
  roundLabel: string;
  boLabel: string;
}

export function generateEsportsDraw(params: {
  teamNames: string[];
  format: EsportsDrawFormat;
  groupCount?: number;
  shuffle?: boolean;
  seed?: number;
  boLabel?: string;
}): { groups: EsportsGroupPreview[]; matches: EsportsMatchPreview[] } {
  const clean = Array.from(
    new Set(params.teamNames.map((t) => t.trim()).filter(Boolean))
  );
  if (clean.length < 2) {
    return { groups: [], matches: [] };
  }

  const ordered: string[] = [...clean];
  if (params.shuffle) {
    const rng = createRng(params.seed ?? Date.now());
    for (let i = ordered.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
    }
  }
  const boLabel = (params.boLabel || 'BO3').trim();

  if (params.format === 'round-robin-1' || params.format === 'round-robin-2') {
    const legs = params.format === 'round-robin-2' ? 2 : 1;
    const rounds = generateRoundRobin(ordered, legs);
    const matches: EsportsMatchPreview[] = [];
    let idx = 1;
    for (const r of rounds) {
      for (const pair of r.pairings) {
        matches.push({
          id: `es-${idx}`,
          matchLabel: `Trận ${idx}`,
          team1: pair.home,
          team2: pair.away,
          roundLabel: `Vòng ${r.round}`,
          boLabel,
        });
        idx += 1;
      }
    }
    return {
      groups: [{ name: 'Vòng tròn', teams: ordered }],
      matches,
    };
  }

  if (params.format === 'groups-rr') {
    const gCount = Math.max(2, Math.min(params.groupCount || 2, Math.floor(ordered.length / 2) || 2));
    const buckets: string[][] = Array.from({ length: gCount }, () => []);
    ordered.forEach((team: string, i: number) => {
      buckets[i % gCount].push(team);
    });
    const groups: EsportsGroupPreview[] = buckets.map((teams, i) => ({
      name: `Bảng ${groupLetter(i)}`,
      teams,
    }));
    const matches: EsportsMatchPreview[] = [];
    let idx = 1;
    for (const grp of groups) {
      if (grp.teams.length < 2) continue;
      const rounds = generateRoundRobin(grp.teams, 1);
      for (const r of rounds) {
        for (const pair of r.pairings) {
          matches.push({
            id: `es-${idx}`,
            matchLabel: `Trận ${idx}`,
            team1: pair.home,
            team2: pair.away,
            groupName: grp.name,
            roundLabel: `${grp.name} · Vòng ${r.round}`,
            boLabel,
          });
          idx += 1;
        }
      }
    }
    return { groups, matches };
  }

  // knockout
  let size = 2;
  while (size < ordered.length) size *= 2;
  const roundLabel =
    size === 2 ? 'Chung kết' : size === 4 ? 'Bán kết' : size === 8 ? 'Tứ kết' : `Vòng ${size}`;
  const matches: EsportsMatchPreview[] = [];
  let idx = 1;
  for (let i = 0; i < size / 2; i++) {
    const t1 = ordered[i] || 'BYE';
    const t2 = ordered[size - 1 - i] || 'BYE';
    if (t1 === 'BYE' && t2 === 'BYE') continue;
    matches.push({
      id: `es-${idx}`,
      matchLabel: `Trận ${idx}`,
      team1: t1,
      team2: t2,
      roundLabel,
      boLabel,
    });
    idx += 1;
  }
  return {
    groups: [{ name: roundLabel, teams: ordered }],
    matches,
  };
}

export function parseEsportsPresetText(
  text: string,
  boLabel = 'BO3'
): { groups: EsportsGroupPreview[]; matches: EsportsMatchPreview[] } {
  const trimmed = text.trim();
  if (!trimmed) return { groups: [], matches: [] };

  // 1. Thử parse dạng chia bảng sẵn: "Bảng A: Đội 1, Đội 2..."
  const parsedGroups = /bảng\s+[a-z0-9]+:|group\s+[a-z0-9]+:|^[a-z0-9]+\s*:/im.test(trimmed)
    ? parseGroupsText(trimmed)
    : [];
  if (parsedGroups.length > 0 && parsedGroups.some((g) => g.teamNames.length >= 2)) {
    const groups: EsportsGroupPreview[] = parsedGroups.map((g) => ({
      name: `Bảng ${g.groupId}`,
      teams: g.teamNames,
    }));
    const matches: EsportsMatchPreview[] = [];
    let idx = 1;
    for (const grp of groups) {
      const rounds = generateRoundRobin(grp.teams, 1);
      for (const r of rounds) {
        for (const pair of r.pairings) {
          matches.push({
            id: `es-${idx}`,
            matchLabel: `Trận ${idx}`,
            team1: pair.home,
            team2: pair.away,
            groupName: grp.name,
            roundLabel: `${grp.name} · Vòng ${r.round}`,
            boLabel,
          });
          idx += 1;
        }
      }
    }
    return { groups, matches };
  }

  // 2. Parse danh sách cặp đấu sẵn từ Excel / text:
  // Hỗ trợ: "Đội 1 vs Đội 2", "Trận 1\tĐội 1\tĐội 2\tBO3", "Đội 1, Đội 2"
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const matches: EsportsMatchPreview[] = [];
  let idx = 1;

  for (const line of lines) {
    if (idx === 1 && /đội\s*1|team\s*1/i.test(line)) continue;

    if (/\bvs\b/i.test(line) && !line.includes('\t')) {
      const [left, right] = line.split(/\s+vs\s+/i).map((s) => s.trim());
      if (left && right) {
        matches.push({
          id: `es-${idx}`,
          matchLabel: `Trận ${idx}`,
          team1: left,
          team2: right,
          roundLabel: 'Cặp đấu nhập sẵn',
          boLabel,
        });
        idx += 1;
      }
      continue;
    }

    const cols = line.split(/\t|;|,|\|/).map((c) => c.trim()).filter(Boolean);
    if (cols.length >= 3 && /^tr[aậ]n\b|^m\d+/i.test(cols[0])) {
      matches.push({
        id: `es-${idx}`,
        matchLabel: cols[0],
        team1: cols[1],
        team2: cols[2],
        roundLabel: cols[3] || 'Cặp đấu nhập sẵn',
        boLabel: cols[4] || boLabel,
      });
      idx += 1;
    } else if (cols.length >= 2) {
      matches.push({
        id: `es-${idx}`,
        matchLabel: `Trận ${idx}`,
        team1: cols[0],
        team2: cols[1],
        roundLabel: cols[2] || 'Cặp đấu nhập sẵn',
        boLabel: cols[3] || boLabel,
      });
      idx += 1;
    }
  }

  return { groups: [], matches };
}

export interface EsportsStandingRow {
  teamName: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  scoreFor: number;
  scoreAgainst: number;
  diff: number;
  points: number;
}

export interface EsportsStandingGroup {
  groupName: string;
  rows: EsportsStandingRow[];
}

/**
 * Tính bảng xếp hạng cho Valorant / Liên Quân từ danh sách đội và các trận đấu sheetMatches.
 */
export function computeEsportsStandings(params: {
  teamNames: string[];
  matches: Array<{
    groupName?: string;
    team1: string;
    team2: string;
    score1?: number | null;
    score2?: number | null;
    status?: string;
  }>;
  scoring?: {
    win?: number;
    draw?: number;
    loss?: number;
  };
}): EsportsStandingGroup[] {
  const winPts = params.scoring?.win ?? 3;
  const drawPts = params.scoring?.draw ?? 1;
  const lossPts = params.scoring?.loss ?? 0;
  const byGroup = new Map<string, Map<string, EsportsStandingRow>>();

  const ensureRow = (group: string, name: string): EsportsStandingRow => {
    const clean = name.trim();
    if (!byGroup.has(group)) byGroup.set(group, new Map());
    const tbl = byGroup.get(group)!;
    const key = clean.toLowerCase();
    if (!tbl.has(key)) {
      tbl.set(key, {
        teamName: clean,
        played: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        scoreFor: 0,
        scoreAgainst: 0,
        diff: 0,
        points: 0,
      });
    }
    return tbl.get(key)!;
  };

  for (const m of params.matches) {
    const grp = m.groupName?.trim() || 'Vòng tròn chung';
    if (m.team1.trim()) ensureRow(grp, m.team1);
    if (m.team2.trim()) ensureRow(grp, m.team2);

    const hasScores =
      m.score1 != null &&
      m.score2 != null &&
      Number.isFinite(m.score1) &&
      Number.isFinite(m.score2) &&
      (m.status === 'Kết thúc' || m.score1 > 0 || m.score2 > 0);

    if (!hasScores || !m.team1.trim() || !m.team2.trim()) continue;

    const r1 = ensureRow(grp, m.team1);
    const r2 = ensureRow(grp, m.team2);
    const s1 = Number(m.score1);
    const s2 = Number(m.score2);

    r1.played += 1;
    r2.played += 1;
    r1.scoreFor += s1;
    r1.scoreAgainst += s2;
    r2.scoreFor += s2;
    r2.scoreAgainst += s1;
    r1.diff = r1.scoreFor - r1.scoreAgainst;
    r2.diff = r2.scoreFor - r2.scoreAgainst;

    if (s1 > s2) {
      r1.wins += 1;
      r1.points += winPts;
      r2.losses += 1;
      r2.points += lossPts;
    } else if (s2 > s1) {
      r2.wins += 1;
      r2.points += winPts;
      r1.losses += 1;
      r1.points += lossPts;
    } else {
      r1.draws += 1;
      r2.draws += 1;
      r1.points += drawPts;
      r2.points += drawPts;
    }
  }

  // Nếu chưa có trận nào nhưng đã có danh sách đội, đưa các đội vào "Bảng xếp hạng chung"
  if (byGroup.size === 0 && params.teamNames.length > 0) {
    for (const name of params.teamNames) {
      if (name.trim()) ensureRow('Bảng xếp hạng chung', name);
    }
  }

  return Array.from(byGroup.entries()).map(([groupName, tbl]) => ({
    groupName,
    rows: Array.from(tbl.values()).sort(
      (a, b) =>
        b.points - a.points ||
        b.diff - a.diff ||
        b.scoreFor - a.scoreFor ||
        a.teamName.localeCompare(b.teamName, 'vi')
    ),
  }));
}
