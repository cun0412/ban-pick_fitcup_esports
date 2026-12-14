import { useState } from 'react';
import { CheckCircle2, Download, FileSpreadsheet, FileUp, Printer, Upload } from 'lucide-react';
import { Badge, Button, Card } from '../ui';
import { useFootballLeagueStore } from '../../stores/footballLeagueStore';
import {
  downloadTournamentJson,
  exportTournamentXlsx,
  parseTournamentExcelFile,
  printTournamentPdf,
  type ParsedExcelResult,
} from '../../lib/football/exportImport';
import type { Tournament } from '../../lib/football/types';

export default function ImportExportTab() {
  const { tournament, upsertTeam, upsertPlayer, importTournamentJson } =
    useFootballLeagueStore();

  const [excelPreview, setExcelPreview] = useState<ParsedExcelResult | null>(null);
  const [jsonPreview, setJsonPreview] = useState<Tournament | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!tournament) return null;

  const handleExcelUpload = async (file: File | undefined) => {
    if (!file) return;
    const parsed = await parseTournamentExcelFile(file);
    setExcelPreview(parsed);
    setNotice(null);
  };

  const handleConfirmExcelImport = () => {
    if (!excelPreview) return;
    excelPreview.teams.forEach((t) => upsertTeam(t));
    excelPreview.players.forEach((p) => upsertPlayer(p));
    setNotice(
      `Đã nhập ${excelPreview.teams.length} đội và ${excelPreview.players.length} cầu thủ từ file Excel.`
    );
    setExcelPreview(null);
  };

  const handleJsonUpload = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    try {
      const parsed = JSON.parse(text) as Tournament;
      if (!parsed.id || !Array.isArray(parsed.teams) || !Array.isArray(parsed.stages)) {
        setNotice('File JSON không đúng định dạng giải đấu.');
        return;
      }
      setJsonPreview(parsed);
    } catch {
      setNotice('Không đọc được file JSON.');
    }
  };

  const handleConfirmJsonImport = async () => {
    if (!jsonPreview) return;
    await importTournamentJson(jsonPreview);
    setNotice(`Đã khôi phục giải "${jsonPreview.name}" từ JSON.`);
    setJsonPreview(null);
  };

  return (
    <div className="space-y-5">
      {notice && (
        <div className="p-3 rounded bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* 1. Nhập trực tiếp từ file Excel có sẵn */}
      <Card chamfer accentTop="primary" className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-heading text-base uppercase text-white flex items-center gap-2">
              <FileUp className="w-4 h-4 text-fc-primary" />
              Nhập đội &amp; cầu thủ từ file Excel (.xlsx) có sẵn
            </h2>
            <p className="text-xs text-fc-muted-fg mt-0.5">
              Hỗ trợ file Excel gồm 1 sheet danh sách các đội và các sheet cầu thủ theo từng đội.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded bg-fc-primary text-black text-xs font-semibold cursor-pointer hover:bg-fc-primary-light">
            <Upload className="w-3.5 h-3.5" />
            Chọn file .xlsx
            <input
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={(e) => handleExcelUpload(e.target.files?.[0])}
            />
          </label>
        </div>

        {excelPreview && (
          <div className="p-4 rounded bg-fc-muted/60 border border-fc-primary/40 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-white">
                Xem trước: <strong>{excelPreview.teams.length} đội</strong> ·{' '}
                <strong>{excelPreview.players.length} cầu thủ</strong> từ{' '}
                {excelPreview.sheetNames.length} sheet
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => setExcelPreview(null)}>
                  Huỷ
                </Button>
                <Button size="sm" variant="primary" onClick={handleConfirmExcelImport}>
                  Xác nhận nhập vào giải
                </Button>
              </div>
            </div>
            {excelPreview.warnings.length > 0 && (
              <div className="text-[11px] text-amber-300 space-y-0.5">
                {excelPreview.warnings.map((w, i) => (
                  <div key={i}>• {w}</div>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-1.5">
              {excelPreview.teams.map((t) => (
                <Badge key={t.id} variant="neutral">
                  {t.name} ({excelPreview.players.filter((p) => p.teamId === t.id).length} CT)
                </Badge>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* 2. Xuất Excel & PDF */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card className="p-5 space-y-3">
          <h3 className="font-heading text-base uppercase text-white flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" /> Xuất Excel (.xlsx)
          </h3>
          <p className="text-xs text-fc-muted-fg">
            Xuất toàn bộ danh sách đội, danh sách cầu thủ, lịch đấu/kết quả và bảng xếp hạng (mỗi bảng 1 sheet).
          </p>
          <Button
            size="sm"
            variant="primary"
            onClick={() => exportTournamentXlsx(tournament)}
            icon={<Download className="w-3.5 h-3.5" />}
          >
            Tải file Excel (.xlsx)
          </Button>
        </Card>

        <Card className="p-5 space-y-3">
          <h3 className="font-heading text-base uppercase text-white flex items-center gap-2">
            <Printer className="w-4 h-4 text-fc-blue" /> Xuất PDF in khổ A4
          </h3>
          <p className="text-xs text-fc-muted-fg">
            Mở bản in A4 rõ nét cho Ban tổ chức và trọng tài.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => printTournamentPdf(tournament, 'schedule')}>
              PDF Lịch đấu
            </Button>
            <Button size="sm" variant="secondary" onClick={() => printTournamentPdf(tournament, 'standings')}>
              PDF Bảng xếp hạng
            </Button>
            <Button size="sm" variant="secondary" onClick={() => printTournamentPdf(tournament, 'bracket')}>
              PDF Nhánh đấu
            </Button>
          </div>
        </Card>
      </div>

      {/* 3. Sao lưu & Khôi phục JSON */}
      <Card className="p-5 space-y-4">
        <h3 className="font-heading text-base uppercase text-white">
          Sao lưu &amp; Khôi phục toàn bộ giải (JSON)
        </h3>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => downloadTournamentJson(tournament)}
            icon={<Download className="w-3.5 h-3.5" />}
          >
            Tải bản sao lưu JSON
          </Button>
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded bg-fc-muted hover:bg-fc-elevated border border-white/15 text-xs font-medium cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-fc-primary" />
            Nhập file JSON (có xem trước)
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => handleJsonUpload(e.target.files?.[0])}
            />
          </label>
        </div>

        {jsonPreview && (
          <div className="p-4 rounded bg-fc-muted/60 border border-amber-500/40 space-y-2 text-xs">
            <div className="text-white">
              Giải: <strong>{jsonPreview.name}</strong> (Mùa {jsonPreview.season}) ·{' '}
              {jsonPreview.teams.length} đội · {jsonPreview.matches.length} trận
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => setJsonPreview(null)}>
                Huỷ
              </Button>
              <Button size="sm" variant="primary" onClick={handleConfirmJsonImport}>
                Xác nhận khôi phục
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
