import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { parseTournamentExcelFile } from '../exportImport';

describe('parseTournamentExcelFile', () => {
  it('đọc đúng sheet Đội và sheet Cầu thủ theo mẫu (Họ và tên, Mã sinh viên, Lớp, Khoa/Viện, Số áo, Vai trò)', async () => {
    const wb = XLSX.utils.book_new();
    const teamsSheet = XLSX.utils.json_to_sheet([
      { STT: 1, 'Tên đội': 'KHMT66 FC', 'Viết tắt': 'KHMT', 'Đại diện': 'Nguyễn Tuấn Anh', SĐT: '0901234567' },
    ]);
    XLSX.utils.book_append_sheet(wb, teamsSheet, 'Danh sach doi');

    const playersSheet = XLSX.utils.aoa_to_sheet([
      ['DANH SÁCH CẦU THỦ ĐỘI KHMT66 FC'],
      ['STT', 'Họ và tên', 'Mã sinh viên', 'Lớp', 'Khoa/Viện', 'Số áo', 'Vai trò', 'Ghi chú'],
      [1, 'Nguyễn Tuấn Anh', '11243753', 'KHMT66', 'CNTT', 10, 'Đội trưởng', ''],
      [2, 'Đỗ Tuấn Dương', '11243762', 'KHMT66', 'CNTT', 7, 'Cầu thủ', ''],
    ]);
    XLSX.utils.book_append_sheet(wb, playersSheet, 'KHMT66 FC');

    const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    const fakeFile = { arrayBuffer: async () => bytes } as unknown as File;

    const res = await parseTournamentExcelFile(fakeFile);
    expect(res.teams).toHaveLength(1);
    expect(res.teams[0].avoidTag).toBe('CNTT');
    expect(res.players).toHaveLength(2);
    expect(res.players[0].fullName).toBe('Nguyễn Tuấn Anh');
    expect(res.players[0].studentId).toBe('11243753');
    expect(res.players[0].className).toBe('KHMT66');
    expect(res.players[0].shirtNumber).toBe(10);
    expect(res.players[0].isCaptain).toBe(true);
    expect(res.players[1].isCaptain).toBe(false);
  });
});

import { parsePlayerBulkText } from '../exportImport';

describe('parsePlayerBulkText (8-column sheet format)', () => {
  it('đọc đúng mẫu chuẩn STT | Họ và tên | Mã sinh viên | Lớp | Khoa/Viện | Số áo | Vai trò | Ghi chú', () => {
    const tsv = [
      'STT\tHọ và tên\tMã sinh viên\tLớp\tKhoa/Viện\tSố áo\tVai trò\tGhi chú',
      '0\tPhạm Ngọc Trâm Anh\t11260963\tATTT68\tCông nghệ thông tin\t\tManager\t',
      '1\tĐỗ Minh Hiếu\t11263070\tCNTT68A\tCông nghệ thông tin\t12\t\t',
      '4\tPhan Hoàng Hưng\t11263398\tCNTT68B\tCông nghệ thông tin\t19\tGiữa\t',
      '15\tLê Thành Long\t11265111\tATTT68\tCông nghệ thông tin\t22\tGK\t',
    ].join('\n');

    const rows = parsePlayerBulkText(tsv);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ fullName: 'Đỗ Minh Hiếu', shirtNumber: 12, studentId: '11263070', className: 'CNTT68A', position: '' });
    expect(rows[1]).toMatchObject({ fullName: 'Phan Hoàng Hưng', shirtNumber: 19, position: 'MF' });
    expect(rows[2]).toMatchObject({ fullName: 'Lê Thành Long', shirtNumber: 22, position: 'GK' });
  });

  it('đọc đúng cả khi có thêm cột Tên áo và tự bỏ qua cột thừa + Manager', () => {
    const tsv = [
      'STT\tHọ và tên\tTên áo\tMã SV\tLớp\tKhoa/Viện\tSố áo\tVai trò',
      '0\tPhạm Ngọc Trâm Anh\t\t11260963\tATTT68\tCông nghệ thông tin\t\tManager',
      '1\tĐỗ Minh Hiếu\tMinh Hiếu\t11263070\tCNTT68A\tCông nghệ thông tin\t12\t',
      '8\tVương Hoàng Nam\tvklinh\t11265986\tCNTT68B\tCông nghệ thông tin\t52\tCắm',
      '9\tĐào Hưng Vượng\tHưng Vượng\t11269029\tCNTT68B\tCông nghệ thông tin\t9\tHậu vệ',
    ].join('\n');

    const rows = parsePlayerBulkText(tsv);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ fullName: 'Đỗ Minh Hiếu', shirtNumber: 12, studentId: '11263070', className: 'CNTT68A', position: '' });
    expect(rows[1]).toMatchObject({ fullName: 'Vương Hoàng Nam', shirtNumber: 52, position: 'FW' });
    expect(rows[2]).toMatchObject({ fullName: 'Đào Hưng Vượng', shirtNumber: 9, position: 'DF' });
  });
});
