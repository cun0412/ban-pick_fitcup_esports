import * as XLSX from 'xlsx';
import { buildShortName } from '../teamUtils';
import { formatTeamSource } from './knockout';
import { makeId } from './rng';
import { calculateStandings } from './standings';
import type { Player, PlayerPosition, Team, Tournament } from './types';

function slugify(str: string): string {
  return (str || 'FITCUP')
    .replace(/[^\p{L}\p{N}_-]+/gu, '_')
    .slice(0, 50);
}

/** Xuất toàn bộ giải ra file Excel (.xlsx) nhiều sheet sẵn sàng in */
export function exportTournamentXlsx(tournament: Tournament): void {
  const wb = XLSX.utils.book_new();
  const teamById = new Map(tournament.teams.map((t) => [t.id, t]));
  const venueById = new Map(tournament.venues.map((v) => [v.id, v]));

  // 1. Sheet Danh sách đội
  const teamRows = tournament.teams.map((t, idx) => ({
    STT: idx + 1,
    'Tên đội': t.name,
    'Viết tắt': t.shortName,
    Bảng: t.groupId || '',
    Pot: t.pot ?? '',
    'Trạng thái': t.status === 'approved' ? 'Đã duyệt' : t.status === 'pending' ? 'Chờ duyệt' : 'Bỏ cuộc',
    'Đại diện': t.contactName || '',
    SĐT: t.contactPhone || '',
  }));
  const wsTeams = XLSX.utils.json_to_sheet(teamRows);
  XLSX.utils.book_append_sheet(wb, wsTeams, 'Danh sach doi');

  // 2. Sheet Danh sách cầu thủ
  const playerRows = tournament.players.map((p, idx) => ({
    STT: idx + 1,
    Đội: teamById.get(p.teamId)?.name || '',
    'Số áo': p.shirtNumber,
    'Họ tên': p.fullName,
    'Vị trí': p.position || '',
    'Đội trưởng': p.isCaptain ? 'X' : '',
    'Mã SV': p.studentId || '',
    Lớp: p.className || '',
    SĐT: p.phone || '',
  }));
  const wsPlayers = XLSX.utils.json_to_sheet(playerRows);
  XLSX.utils.book_append_sheet(wb, wsPlayers, 'Danh sach cau thu');

  // 3. Sheet Lịch đấu & Kết quả
  const matchRows = tournament.matches.map((m) => ({
    Mã: m.code,
    Bảng: m.groupId ? `Bảng ${m.groupId}` : '',
    Vòng: m.round,
    Ngày: m.date || '',
    Giờ: m.time || '',
    Sân: m.venueId ? venueById.get(m.venueId)?.name || '' : '',
    'Đội nhà': teamById.get(m.homeTeamId || '')?.name ?? formatTeamSource(m.homeSource, tournament.matches),
    'Tỉ số nhà': m.score.home ?? '',
    'Tỉ số khách': m.score.away ?? '',
    'Đội khách': teamById.get(m.awayTeamId || '')?.name ?? formatTeamSource(m.awaySource, tournament.matches),
    'Trạng thái': m.status,
  }));
  const wsMatches = XLSX.utils.json_to_sheet(matchRows);
  XLSX.utils.book_append_sheet(wb, wsMatches, 'Lich dau & Ket qua');

  // 4. Mỗi bảng một sheet Bảng xếp hạng
  const groupStage = tournament.stages.find((s) => s.type === 'group' || s.type === 'league');
  if (groupStage?.type === 'group') {
    for (const g of groupStage.groups) {
      const rows = calculateStandings({
        teamIds: g.teamIds,
        teams: tournament.teams,
        matches: tournament.matches,
        rules: tournament.rules,
        stageId: groupStage.id,
        groupId: g.id,
      }).map((r) => ({
        Hạng: r.rank,
        Đội: r.team.name,
        Trận: r.played,
        Thắng: r.won,
        Hoà: r.drawn,
        Thua: r.lost,
        BT: r.goalsFor,
        BB: r.goalsAgainst,
        HS: r.goalDiff,
        Điểm: r.points,
      }));
      const wsGroup = XLSX.utils.json_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, wsGroup, `BXH Bang ${g.id}`.slice(0, 31));
    }
  }

  XLSX.writeFile(wb, `${slugify(tournament.name)}_${tournament.season}.xlsx`);
}

export interface ParsedExcelResult {
  teams: Team[];
  players: Player[];
  sheetNames: string[];
  warnings: string[];
}

function normKey(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/** Đọc sheet thông minh: tự tìm dòng tiêu đề trong 10 dòng đầu (phòng trường hợp có tiêu đề giải phía trên) */
function sheetToObjectsSmart(ws: XLSX.WorkSheet): Record<string, any>[] {
  const matrix = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: '' });
  if (matrix.length === 0) return [];
  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(10, matrix.length); i++) {
    const rowKeys = (matrix[i] || []).map((c) => normKey(String(c ?? '')));
    if (
      rowKeys.some((k) =>
        ['hovaten', 'hoten', 'tencauthu', 'tendoi', 'teamname', 'masinhvien', 'soao'].includes(k)
      )
    ) {
      headerRowIdx = i;
      break;
    }
  }
  const headers = (matrix[headerRowIdx] || []).map((c, idx) => String(c ?? '').trim() || `col_${idx}`);
  const out: Record<string, any>[] = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const cells = matrix[r] || [];
    if (cells.every((c) => String(c ?? '').trim() === '')) continue;
    const obj: Record<string, any> = {};
    headers.forEach((h, idx) => {
      obj[h] = cells[idx] ?? '';
    });
    out.push(obj);
  }
  return out;
}

function pickCol(row: Record<string, any>, aliases: string[]): string {
  const entries = Object.entries(row);
  for (const [k, v] of entries) {
    const nk = normKey(k);
    if (aliases.some((a) => nk === a || nk.includes(a))) {
      return String(v ?? '').trim();
    }
  }
  return '';
}

export function normalizePlayerPosition(raw: string): PlayerPosition {
  const u = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .trim()
    .toUpperCase();
  if (!u) return '';
  if (u === 'GK' || u.includes('THU MON')) return 'GK';
  if (u === 'DF' || u.includes('HAU VE') || u.includes('THONG')) return 'DF';
  if (u === 'MF' || u.includes('TIEN VE') || u.includes('GIUA') || u.includes('CANH')) return 'MF';
  if (u === 'FW' || u.includes('TIEN DAO') || u.includes('CAM')) return 'FW';
  return '';
}

export interface ParsedBulkPlayerRow {
  fullName: string;
  shirtNumber: number;
  position: PlayerPosition;
  studentId: string;
  className: string;
  isCaptain: boolean;
}

/**
 * Hỗ trợ dán danh sách cầu thủ từ Excel / Google Sheets:
 * - Tự động đọc dòng tiêu đề nếu BTC dán kèm (hỗ trợ cả mẫu
 *   "STT | Họ và tên | Mã sinh viên | Lớp | Khoa/Viện | Số áo | Vai trò | Ghi chú"
 *   lẫn mẫu có cột "Tên áo", tự bỏ qua các cột không cần thiết như STT, Tên áo, Khoa/Viện, Ghi chú).
 * - Nếu không có dòng tiêu đề: tự nhận diện 8 cột theo vị trí Mã SV hoặc 5 cột cũ (Số áo | Họ tên | Vị trí | MSSV | Lớp).
 * - Tự bỏ qua hàng Manager / HLV / Quản lý.
 */
export function parsePlayerBulkText(rawText: string): ParsedBulkPlayerRow[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  const splitCols = (line: string) =>
    (line.includes('\t') ? line.split('\t') : line.split(/;|,/)).map((c) => c.trim());

  const firstCols = splitCols(lines[0]);
  const headerKeys = firstCols.map((c) => normKey(c));
  const hasHeader =
    headerKeys[0] === 'stt' ||
    headerKeys.some((k) => k.includes('hovaten') || k.includes('hoten') || k.includes('masinhvien') || k === 'masv');

  const colIdx = {
    name: -1,
    studentId: -1,
    className: -1,
    shirtNumber: -1,
    role: -1,
  };

  if (hasHeader) {
    headerKeys.forEach((k, i) => {
      if (colIdx.name < 0 && (k.includes('hovaten') || k.includes('hoten') || k === 'ten')) colIdx.name = i;
      else if (colIdx.studentId < 0 && (k.includes('masinhvien') || k === 'masv' || k === 'mssv')) colIdx.studentId = i;
      else if (colIdx.className < 0 && (k === 'lop' || k.includes('class'))) colIdx.className = i;
      else if (colIdx.shirtNumber < 0 && (k.includes('soao') || k === 'so')) colIdx.shirtNumber = i;
      else if (colIdx.role < 0 && (k.includes('vaitro') || k.includes('vitri'))) colIdx.role = i;
    });
  }

  const rows: ParsedBulkPlayerRow[] = [];

  lines.forEach((line, idx) => {
    if (idx === 0 && hasHeader) return;
    const cols = splitCols(line);

    if (hasHeader && colIdx.name >= 0) {
      const fullName = cols[colIdx.name] || '';
      if (!fullName) return;
      const roleRaw = colIdx.role >= 0 ? cols[colIdx.role] || '' : '';
      if (/manager|hlv|quản lý|quan ly/i.test(roleRaw)) return;
      const shirtStr = colIdx.shirtNumber >= 0 ? cols[colIdx.shirtNumber] || '' : '';
      const shirtNum = Number(shirtStr);
      rows.push({
        fullName,
        shirtNumber: Number.isFinite(shirtNum) && shirtStr !== '' ? shirtNum : 0,
        position: normalizePlayerPosition(roleRaw),
        studentId: colIdx.studentId >= 0 ? cols[colIdx.studentId] || '' : '',
        className: colIdx.className >= 0 ? cols[colIdx.className] || '' : '',
        isCaptain: /đội trưởng|doi truong|captain/i.test(roleRaw),
      });
      return;
    }

    // Không có dòng tiêu đề:
    // Mẫu chuẩn: STT | Họ và tên | Mã sinh viên | Lớp | Khoa/Viện | Số áo | Vai trò | Ghi chú
    const isStandardNoShirtName = cols.length >= 6 && /^\d{5,}$/.test(cols[2] || '');
    // Mẫu có Tên áo: STT | Họ và tên | Tên áo | Mã SV | Lớp | Khoa/Viện | Số áo | Vai trò
    const isWithShirtName = cols.length >= 6 && /^\d{5,}$/.test(cols[3] || '');

    if (isStandardNoShirtName || isWithShirtName || (cols.length >= 6 && /^\d+$/.test(cols[0] || ''))) {
      const fullName = cols[1] || '';
      if (!fullName) return;
      const offset = isWithShirtName ? 1 : 0;
      const roleRaw = cols[6 + offset] || '';
      if (/manager|hlv|quản lý|quan ly/i.test(roleRaw)) return;
      const shirtStr = cols[5 + offset] || '';
      const shirtNum = Number(shirtStr);
      rows.push({
        fullName,
        shirtNumber: Number.isFinite(shirtNum) && shirtStr !== '' ? shirtNum : 0,
        position: normalizePlayerPosition(roleRaw),
        studentId: cols[2 + offset] || '',
        className: cols[3 + offset] || '',
        isCaptain: /đội trưởng|doi truong|captain/i.test(roleRaw),
      });
      return;
    }

    // Định dạng 5 cột cũ: Số áo | Họ tên | Vị trí | MSSV | Lớp
    if (!cols[1] && !cols[0]) return;
    const num = Number(cols[0]);
    rows.push({
      fullName: cols[1] || cols[0],
      shirtNumber: Number.isFinite(num) ? num : 0,
      position: normalizePlayerPosition(cols[2] || ''),
      studentId: cols[3] || '',
      className: cols[4] || '',
      isCaptain: false,
    });
  });

  return rows;
}

/**
 * Đọc file Excel (.xlsx) có sẵn:
 * - 1 sheet danh sách các đội (tên sheet chứa "doi" / "team" hoặc sheet đầu tiên)
 * - Các sheet cầu thủ từng đội (tên sheet trùng tên đội / viết tắt, hoặc sheet có cột họ tên + số áo)
 */
export async function parseTournamentExcelFile(file: File): Promise<ParsedExcelResult> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const warnings: string[] = [];
  const teams: Team[] = [];
  const players: Player[] = [];

  const teamsSheetName =
    wb.SheetNames.find((n) => {
      const k = normKey(n);
      return k.includes('doi') || k.includes('team');
    }) ?? wb.SheetNames[0];

  if (teamsSheetName) {
    const rows = sheetToObjectsSmart(wb.Sheets[teamsSheetName]);
    rows.forEach((row, idx) => {
      const name = pickCol(row, ['tendoi', 'teamname', 'name', 'doi', 'ten']);
      if (!name) return;
      const short = pickCol(row, ['viettat', 'short', 'shortname', 'ma']);
      const color = pickCol(row, ['mau', 'color']);
      const contactName = pickCol(row, ['daidien', 'contact', 'doitruong', 'lienhe']);
      const contactPhone = pickCol(row, ['sdt', 'phone', 'dienthoai']);
      const avoidTag = pickCol(row, ['khoavien', 'khoa', 'donvi', 'avoid']);
      const potRaw = Number(pickCol(row, ['pot', 'hatgiong']));
      teams.push({
        id: makeId('tm_'),
        name,
        shortName: buildShortName(name, short),
        logo: '',
        color: color.startsWith('#') ? color : '#2B82FF',
        seed: idx + 1,
        pot: Number.isFinite(potRaw) && potRaw > 0 ? potRaw : null,
        avoidTag: avoidTag || undefined,
        contactName,
        contactPhone,
        status: 'approved',
      });
    });
  }

  const findTeamBySheetOrCol = (sheetName: string, rowTeamName: string): Team | undefined => {
    if (rowTeamName) {
      const nk = normKey(rowTeamName);
      const byRow = teams.find(
        (t) => normKey(t.name) === nk || normKey(t.shortName) === nk
      );
      if (byRow) return byRow;
    }
    const ns = normKey(sheetName);
    return teams.find(
      (t) => ns.includes(normKey(t.name)) || normKey(t.name).includes(ns) || ns === normKey(t.shortName)
    );
  };

  for (const sName of wb.SheetNames) {
    if (sName === teamsSheetName) continue;
    const rows = sheetToObjectsSmart(wb.Sheets[sName]);
    if (rows.length === 0) continue;

    let addedFromSheet = 0;
    for (const row of rows) {
      const fullName = pickCol(row, ['hovaten', 'hoten', 'tencauthu', 'fullname', 'name', 'cauthu']);
      if (!fullName) continue;
      const rowTeam = pickCol(row, ['tendoi', 'doi', 'team']);
      const faculty = pickCol(row, ['khoavien', 'khoa', 'donvi']);
      let team = findTeamBySheetOrCol(sName, rowTeam);
      if (!team) {
        // Nếu chưa có đội trong sheet tổng, tự tạo đội theo tên sheet hoặc cột đội
        const fallbackName = rowTeam || sName;
        team = {
          id: makeId('tm_'),
          name: fallbackName,
          shortName: buildShortName(fallbackName),
          logo: '',
          color: '#2B82FF',
          avoidTag: faculty || undefined,
          status: 'approved',
        };
        teams.push(team);
        warnings.push(`Đã tự tạo đội "${fallbackName}" từ sheet "${sName}".`);
      } else if (faculty && !team.avoidTag) {
        team.avoidTag = faculty;
      }
      const shirtRaw = Number(pickCol(row, ['soao', 'shirt', 'number', 'so']));
      const roleCol = pickCol(row, ['vaitro', 'doitruong', 'captain', 'dt']);
      const posRaw = pickCol(row, ['vitri', 'pos', 'position']) || roleCol;
      const pos = normalizePlayerPosition(posRaw);
      const studentId = pickCol(row, ['masv', 'mssv', 'studentid', 'masinhvien']);
      const className = pickCol(row, ['lop', 'class', 'classname']);
      const phone = pickCol(row, ['sdt', 'phone', 'dienthoai']);
      const isCaptain =
        normKey(roleCol).includes('doitruong') ||
        ['x', '1', 'true', 'yes', 'co'].includes(normKey(roleCol));

      players.push({
        id: makeId('pl_'),
        teamId: team.id,
        fullName,
        shirtNumber: Number.isFinite(shirtRaw) ? shirtRaw : 0,
        position: pos,
        photo: '',
        isCaptain,
        studentId,
        className,
        phone,
      });
      addedFromSheet += 1;
    }

    if (addedFromSheet === 0) {
      warnings.push(`Sheet "${sName}" không tìm thấy cột họ tên cầu thủ.`);
    }
  }

  return { teams, players, sheetNames: wb.SheetNames, warnings };
}

/** In PDF chuẩn A4 cho Lịch đấu / Bảng xếp hạng / Nhánh đấu */
export function printTournamentPdf(
  tournament: Tournament,
  kind: 'schedule' | 'standings' | 'bracket'
): void {
  const teamById = new Map(tournament.teams.map((t) => [t.id, t]));
  const venueById = new Map(tournament.venues.map((v) => [v.id, v]));

  let bodyHtml = '';
  const titleMap = {
    schedule: 'LỊCH THI ĐẤU',
    standings: 'BẢNG XẾP HẠNG',
    bracket: 'NHÁNH ĐẤU LOẠI TRỰC TIẾP',
  };

  if (kind === 'schedule') {
    const rows = [...tournament.matches]
      .sort((a, b) => `${a.date ?? '9999'} ${a.time ?? '99'}`.localeCompare(`${b.date ?? '9999'} ${b.time ?? '99'}`))
      .map(
        (m) => `<tr>
          <td>${m.code}</td>
          <td>${m.date || '-'}</td>
          <td>${m.time || '-'}</td>
          <td>${m.venueId ? venueById.get(m.venueId)?.name || '' : '-'}</td>
          <td>${teamById.get(m.homeTeamId || '')?.name ?? formatTeamSource(m.homeSource, tournament.matches)}</td>
          <td style="text-align:center;font-weight:bold">${m.score.home ?? '-'} : ${m.score.away ?? '-'}</td>
          <td>${teamById.get(m.awayTeamId || '')?.name ?? formatTeamSource(m.awaySource, tournament.matches)}</td>
        </tr>`
      )
      .join('');
    bodyHtml = `<table><thead><tr><th>Mã</th><th>Ngày</th><th>Giờ</th><th>Sân</th><th>Đội nhà</th><th>Tỉ số</th><th>Đội khách</th></tr></thead><tbody>${rows}</tbody></table>`;
  } else if (kind === 'standings') {
    const st = tournament.stages.find((s) => s.type === 'group');
    bodyHtml = (st?.groups ?? [])
      .map((g) => {
        const rows = calculateStandings({
          teamIds: g.teamIds,
          teams: tournament.teams,
          matches: tournament.matches,
          rules: tournament.rules,
          stageId: st!.id,
          groupId: g.id,
        })
          .map(
            (r) => `<tr>
              <td>${r.rank}</td><td>${r.team.name}</td><td>${r.played}</td>
              <td>${r.won}</td><td>${r.drawn}</td><td>${r.lost}</td>
              <td>${r.goalsFor}</td><td>${r.goalsAgainst}</td><td>${r.goalDiff}</td>
              <td style="font-weight:bold">${r.points}</td>
            </tr>`
          )
          .join('');
        return `<h3>${g.name}</h3><table><thead><tr><th>#</th><th>Đội</th><th>Tr</th><th>T</th><th>H</th><th>B</th><th>BT</th><th>BB</th><th>HS</th><th>Điểm</th></tr></thead><tbody>${rows}</tbody></table>`;
      })
      .join('');
  } else {
    const ko = tournament.stages.find((s) => s.type === 'knockout');
    const rows = tournament.matches
      .filter((m) => m.stageId === ko?.id)
      .map(
        (m) => `<tr>
          <td>${m.code}</td><td>Vòng ${m.round}</td>
          <td>${teamById.get(m.homeTeamId || '')?.name ?? formatTeamSource(m.homeSource, tournament.matches)}</td>
          <td style="text-align:center;font-weight:bold">${m.score.home ?? '-'} : ${m.score.away ?? '-'}</td>
          <td>${teamById.get(m.awayTeamId || '')?.name ?? formatTeamSource(m.awaySource, tournament.matches)}</td>
        </tr>`
      )
      .join('');
    bodyHtml = `<table><thead><tr><th>Mã</th><th>Vòng</th><th>Đội 1</th><th>Tỉ số</th><th>Đội 2</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  const win = window.open('', '_blank', 'width=960,height=720');
  if (!win) return;
  win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${titleMap[kind]} - ${tournament.name}</title>
    <style>
      @page { size: A4; margin: 14mm; }
      body { font-family: "Times New Roman", serif; color: #111; font-size: 12pt; }
      h1 { font-size: 16pt; margin: 0 0 4px; text-transform: uppercase; }
      h2 { font-size: 12pt; margin: 0 0 14px; color: #444; }
      h3 { font-size: 12pt; margin: 14px 0 6px; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 12px; page-break-inside: avoid; }
      th, td { border: 1px solid #333; padding: 5px 7px; font-size: 10.5pt; text-align: left; }
      th { background: #f2f2f2; }
    </style></head><body>
    <h1>${tournament.name} (Mùa ${tournament.season})</h1>
    <h2>${titleMap[kind]}</h2>
    ${bodyHtml}
    <script>window.onload = function() { window.print(); };</script>
  </body></html>`);
  win.document.close();
}

export function downloadTournamentJson(tournament: Tournament): void {
  const blob = new Blob([JSON.stringify(tournament, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugify(tournament.name)}_backup.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
