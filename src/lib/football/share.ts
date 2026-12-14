import html2canvas from 'html2canvas';
import QRCode from 'qrcode';
import type { Match, Team, Tournament, Venue } from './types';

export type FanpageRatio = '1080x1080' | '1080x1350';

/** Tạo và tải file .ics để khán giả thêm trận đấu vào Google/Apple Calendar */
export function downloadMatchIcs(params: {
  match: Match;
  homeTeam?: Team | null;
  awayTeam?: Team | null;
  venue?: Venue | null;
  tournament: Tournament;
}) {
  const { match, homeTeam, awayTeam, venue, tournament } = params;
  if (!match.date) return;

  const [y, m, d] = match.date.split('-');
  const [hh, mm] = (match.time || '14:00').split(':');
  const start = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d), Number(hh) - 7, Number(mm)));
  const dur = tournament.rules.matchDurationMin || 50;
  const end = new Date(start.getTime() + dur * 60000);

  const fmtIcs = (dt: Date) =>
    dt.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  const title = `${tournament.name}: ${homeTeam?.name ?? 'TBD'} vs ${awayTeam?.name ?? 'TBD'} (${match.code})`;
  const location = venue?.name || 'Sân bóng FIT CUP';
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//FIT CUP//Football League//VI',
    'BEGIN:VEVENT',
    `UID:${match.id}@fitcup`,
    `DTSTAMP:${fmtIcs(new Date())}`,
    `DTSTART:${fmtIcs(start)}`,
    `DTEND:${fmtIcs(end)}`,
    `SUMMARY:${title}`,
    `LOCATION:${location}`,
    `DESCRIPTION:${tournament.name} - Mùa ${tournament.season}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${match.code}_${match.date}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function generateQrDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, {
    width: 280,
    margin: 2,
    color: { dark: '#08060A', light: '#FFFFFF' },
  });
}

/**
 * Xuất ảnh PNG kích thước đăng fanpage (1080x1080 hoặc 1080x1350) từ DOM node ẩn/offscreen.
 */
export async function exportElementAsFanpagePng(
  element: HTMLElement,
  ratio: FanpageRatio,
  filename: string
): Promise<void> {
  const width = 1080;
  const height = ratio === '1080x1080' ? 1080 : 1350;
  const canvas = await html2canvas(element, {
    width,
    height,
    scale: 1,
    backgroundColor: '#08060A',
    useCORS: true,
    logging: false,
  });
  const link = document.createElement('a');
  link.download = `${filename}_${ratio}.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
