import { describe, expect, it } from 'vitest';
import { buildShortName } from '../../teamUtils';

describe('buildShortName', () => {
  it('giữ nguyên mã lớp/tên ngắn như ATTT66, ATTT67, IT65A, KTPM66, CS66, bún', () => {
    expect(buildShortName('ATTT66')).toBe('ATTT66');
    expect(buildShortName('ATTT67')).toBe('ATTT67');
    expect(buildShortName('IT65A')).toBe('IT65A');
    expect(buildShortName('IT67B')).toBe('IT67B');
    expect(buildShortName('KTPM66')).toBe('KTPM66');
    expect(buildShortName('CS66')).toBe('CS66');
    expect(buildShortName('TK65')).toBe('TK65');
    expect(buildShortName('SE68')).toBe('SE68');
    expect(buildShortName('MFE')).toBe('MFE');
    expect(buildShortName('bún')).toBe('BÚN');
  });

  it('rút gọn hợp lý cho tên có khoảng trắng hoặc tên dài', () => {
    expect(buildShortName('SITDE FC')).toBe('SITDE');
    expect(buildShortName('MIS FC')).toBe('MIS');
    expect(buildShortName('FS 66-67')).toBe('FS66-67');
    expect(buildShortName('IT IS 68')).toBe('ITIS68');
    expect(buildShortName('EP17 67')).toBe('EP1767');
    expect(buildShortName('Comeback Soon')).toBe('CS');
  });

  it('ưu tiên tên viết tắt do người dùng nhập trực tiếp', () => {
    expect(buildShortName('ATTT66', 'at66')).toBe('AT66');
  });
});
