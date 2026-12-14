/**
 * Tạo tên viết tắt thông minh cho đội:
 * - Nếu người dùng đã nhập viết tắt riêng -> giữ nguyên (tối đa 8 ký tự, in hoa).
 * - Nếu tên đội vốn đã là mã lớp/đội ngắn (vd: ATTT66, ATTT67, IT65A, KTPM66, CS66, SE68, MFE, bún)
 *   -> giữ nguyên toàn bộ (không cắt cụt thành ATT hay IT).
 * - Nếu tên có dấu cách như "SITDE FC", "MIS FC", "FS 66-67", "IT IS 68", "EP17 67"
 *   -> bỏ hậu tố FC nếu có nhiều từ, ghép gọn nếu <= 8 ký tự, ngược lại lấy chữ cái đầu các từ.
 */
export function buildShortName(name: string, explicitShort?: string): string {
  const custom = (explicitShort ?? '').trim();
  if (custom) return custom.toUpperCase().slice(0, 8);

  const cleaned = name.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'TEAM';

  if (!cleaned.includes(' ') && cleaned.length <= 8) {
    return cleaned.toUpperCase();
  }

  let words = cleaned.split(' ').filter(Boolean);
  if (words.length > 1 && /^fc$/i.test(words[words.length - 1])) {
    words = words.slice(0, -1);
  }

  const joined = words.join('');
  if (joined.length <= 8) {
    return joined.toUpperCase();
  }

  const last = words[words.length - 1];
  if (words.length >= 2 && /\d/.test(last) && last.length <= 5) {
    const prefix = words
      .slice(0, -1)
      .map((w) => w[0])
      .join('');
    const combined = `${prefix}${last}`.toUpperCase();
    if (combined.length <= 8) return combined;
  }

  if (words.length >= 2) {
    const initials = words.map((w) => w[0]).join('').toUpperCase();
    if (initials.length >= 2) return initials.slice(0, 6);
  }

  return joined.slice(0, 6).toUpperCase();
}
