import { useEffect, useMemo, useState } from 'react';
import { BackButton } from '../components/ui';
import { useBroadcast } from '../hooks/useBroadcast';
import { saveAppConfig, uploadAssetFile } from '../lib/api';
import { generateRoundRobin } from '../lib/football/roundRobin';
import { extractDrawPayload, useDrawStore, type DrawTeam } from '../stores/drawStore';
import { useScheduleStore, type ScheduleMatch } from '../stores/scheduleStore';

export default function DrawControl() {
  const d = useDrawStore();
  const { send, subscribe } = useBroadcast('draw-channel');
  const [newTeamName, setNewTeamName] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [groupCount, setGroupCount] = useState(2);
  const [slotsPerGroup, setSlotsPerGroup] = useState(4);
  const [rrLegs, setRrLegs] = useState<1 | 2>(1);
  const [rrSource, setRrSource] = useState<'groups' | 'all'>('groups');
  const [rrNotice, setRrNotice] = useState<string | null>(null);

  useEffect(() => {
    d.hydrate();
  }, []);

  useEffect(() => {
    if (!d.hydrated) return;
    send('draw-sync', extractDrawPayload(d));
  }, [
    d.hydrated,
    d.title,
    d.mode,
    d.poolTeams,
    d.groups,
    d.activeDrawTeam,
    d.activeTargetLabel,
    d.isDrawing,
    d.history,
    send,
  ]);

  useEffect(() => {
    return subscribe((msg) => {
      if (msg.type === 'request-sync') {
        send('draw-sync', extractDrawPayload(useDrawStore.getState()));
      }
    });
  }, [subscribe, send]);

  const handleDrawOne = () => {
    const state = useDrawStore.getState();
    if (state.isDrawing || state.poolTeams.length === 0) return;

    const picked =
      state.poolTeams[Math.floor(Math.random() * state.poolTeams.length)];

    let ticks = 0;
    const interval = window.setInterval(() => {
      const curPool = useDrawStore.getState().poolTeams;
      if (curPool.length === 0) {
        clearInterval(interval);
        return;
      }
      const randTeam = curPool[Math.floor(Math.random() * curPool.length)];
      useDrawStore.getState().setDrawing(true, randTeam, 'ĐANG BỐC THĂM...');
      ticks++;
      if (ticks >= 12) {
        clearInterval(interval);
        useDrawStore.getState().commitDraw(picked.id);
      }
    }, 110);
  };

  const handleDrawAll = () => {
    const cur = useDrawStore.getState();
    const pool = [...cur.poolTeams];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    pool.forEach((t) => {
      useDrawStore.getState().commitDraw(t.id);
    });
  };

  const roundRobinSchedule = useMemo(() => {
    const teamMap = new Map<string, DrawTeam>();
    d.poolTeams.forEach((t) => teamMap.set(t.id, t));
    d.groups.forEach((g) => g.slots.forEach((s) => s && teamMap.set(s.id, s)));

    if (rrSource === 'all') {
      const allTeams = Array.from(teamMap.values());
      if (allTeams.length < 2) return [];
      const rounds = generateRoundRobin(allTeams.map((t) => t.id), rrLegs);
      return [{ groupName: `Vòng tròn chung (${allTeams.length} đội)`, rounds, teamMap }];
    }

    return d.groups
      .map((g) => {
        const filled = g.slots.filter((s): s is DrawTeam => Boolean(s));
        if (filled.length < 2) return null;
        return {
          groupName: g.name,
          rounds: generateRoundRobin(filled.map((t) => t.id), rrLegs),
          teamMap,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [d.groups, d.poolTeams, rrLegs, rrSource]);

  const handlePushToSchedule = async () => {
    const matches: ScheduleMatch[] = [];
    roundRobinSchedule.forEach((grp) => {
      grp.rounds.forEach((rd) => {
        rd.pairings.forEach((p, idx) => {
          const tA = grp.teamMap.get(p.home);
          const tB = grp.teamMap.get(p.away);
          if (!tA || !tB) return;
          matches.push({
            id: `${rd.round}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
            teamAName: tA.name,
            teamALogo: tA.logo || '',
            teamBName: tB.name,
            teamBLogo: tB.logo || '',
            scoreA: 0,
            scoreB: 0,
            status: matches.length === 0 ? 'next' : 'vs',
            boLabel: 'BO1',
          });
        });
      });
    });
    if (matches.length === 0) return;
    await useScheduleStore.getState().hydrate();
    const cur = useScheduleStore.getState();
    const snapshot = {
      tournamentName: cur.tournamentName,
      tournamentSub: cur.tournamentSub,
      roundName: rrSource === 'all' ? 'VÒNG TRÒN' : 'VÒNG BẢNG',
      bgColor: cur.bgColor,
      accentColor: cur.accentColor,
      heroLeft: cur.heroLeft,
      heroRight: cur.heroRight,
      matches,
      timerTotalSeconds: cur.timerTotalSeconds,
      timerRunning: cur.timerRunning,
      timerDeadline: cur.timerDeadline,
      timerPausedRemaining: cur.timerPausedRemaining,
      bgStyle: cur.bgStyle,
      customBg: cur.customBg,
      showHeroes: cur.showHeroes,
    };
    useScheduleStore.setState({ matches, roundName: snapshot.roundName });
    await saveAppConfig('schedule-state-v1', snapshot);
    setRrNotice(`Đã đẩy ${matches.length} trận sang Lịch thi đấu (/lq/schedule).`);
    setTimeout(() => setRrNotice(null), 3500);
  };

  const handleCopyRoundRobin = () => {
    const lines: string[] = [];
    roundRobinSchedule.forEach((grp) => {
      lines.push(`=== ${grp.groupName} ===`);
      grp.rounds.forEach((rd) => {
        lines.push(`Lượt ${rd.round}${rd.bye ? ` (Nghỉ: ${grp.teamMap.get(rd.bye)?.name})` : ''}:`);
        rd.pairings.forEach((p) => {
          lines.push(`  - ${grp.teamMap.get(p.home)?.name} vs ${grp.teamMap.get(p.away)?.name}`);
        });
      });
    });
    navigator.clipboard?.writeText(lines.join('\n'));
    setRrNotice('Đã sao chép lịch vòng tròn.');
    setTimeout(() => setRrNotice(null), 2500);
  };

  return (
    <div className="hub-modern min-h-screen bg-[#1A242E] text-[#F9F9F9] flex flex-col">
      <header className="border-b border-[#343434] bg-[#0F1923] px-4 md:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BackButton
            fallbackTo="/quan-tri"
            className="px-3 py-1.5 rounded bg-white/5 hover:bg-white/10 text-xs font-medium text-fc-muted-fg hover:text-fc-fg whitespace-nowrap inline-flex items-center gap-1.5 transition cursor-pointer"
          />
          <div>
            <h1 className="font-heading text-lg text-fc-fg tracking-wide uppercase">
              Điều khiển Bốc thăm Giải Đấu
            </h1>
            <p className="text-xs text-fc-muted-fg">
              Bốc thăm chia bảng hoặc ghép cặp đối đầu trực tiếp lên Overlay (/overlay/draw)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={d.undoDraw}
            disabled={d.history.length === 0 || d.isDrawing}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold disabled:opacity-40"
          >
            Hoàn tác
          </button>
          <button
            type="button"
            onClick={d.resetDraw}
            disabled={d.isDrawing}
            className="px-3 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/30 border border-red-500/35 text-xs font-semibold text-red-300"
          >
            Reset bốc thăm
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Cột trái: Cấu hình & Nút bốc */}
        <div className="lg:col-span-5 space-y-5">
          <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-amber-400">
              Thao tác Bốc thăm
            </h2>
            <div>
              <label className="text-xs text-gray-400 block mb-1">Tiêu đề trên Overlay</label>
              <input
                type="text"
                value={d.title}
                onChange={(e) => d.setTitle(e.target.value)}
                className="w-full bg-black/40 border border-white/12 rounded-lg px-3 py-2 text-sm font-bold"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={d.isDrawing || d.poolTeams.length === 0}
                onClick={handleDrawOne}
                className="flex-1 min-w-[200px] px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-display font-bold text-sm tracking-wide disabled:opacity-40"
              >
                {d.isDrawing
                  ? 'Đang bốc...'
                  : `Bốc ngẫu nhiên 1 đội (${d.poolTeams.length} còn lại)`}
              </button>
              <button
                type="button"
                disabled={d.isDrawing || d.poolTeams.length === 0}
                onClick={handleDrawAll}
                className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold disabled:opacity-40 whitespace-nowrap"
              >
                Bốc hết
              </button>
            </div>
          </section>

          <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-amber-400">
              Cấu trúc Bảng / Cặp đấu
            </h2>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <label className="text-gray-400 block mb-1">Chế độ</label>
                <select
                  value={d.mode}
                  onChange={(e) =>
                    d.configureLayout(
                      e.target.value as 'groups' | 'matchups',
                      groupCount,
                      slotsPerGroup
                    )
                  }
                  className="w-full bg-black/40 border border-white/12 rounded px-2 py-1.5"
                >
                  <option value="groups">Chia bảng</option>
                  <option value="matchups">Ghép cặp</option>
                </select>
              </div>
              <div>
                <label className="text-gray-400 block mb-1">Số bảng/cặp</label>
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={groupCount}
                  onChange={(e) => setGroupCount(Number(e.target.value) || 2)}
                  className="w-full bg-black/40 border border-white/12 rounded px-2 py-1.5 text-center"
                />
              </div>
              <div>
                <label className="text-gray-400 block mb-1">Đội mỗi bảng</label>
                <input
                  type="number"
                  min={2}
                  max={8}
                  value={slotsPerGroup}
                  onChange={(e) => setSlotsPerGroup(Number(e.target.value) || 4)}
                  className="w-full bg-black/40 border border-white/12 rounded px-2 py-1.5 text-center"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => d.configureLayout(d.mode, groupCount, slotsPerGroup)}
              className="w-full px-3 py-2 rounded-lg bg-blue-600/25 hover:bg-blue-600/40 border border-blue-500/40 text-xs font-semibold text-blue-200"
            >
              Áp dụng cấu trúc mới (trả đội về rổ)
            </button>
          </section>

          <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-amber-400">
              Danh sách đội trong rổ ({d.poolTeams.length})
            </h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                placeholder="Tên đội mới..."
                className="flex-1 bg-black/40 border border-white/12 rounded-lg px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  d.addTeam(newTeamName);
                  setNewTeamName('');
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-500 text-black text-xs font-bold"
              >
                + Thêm
              </button>
            </div>

            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {d.poolTeams.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center gap-2 bg-black/30 border border-white/10 rounded p-2 text-xs"
                >
                  <input
                    type="text"
                    value={t.name}
                    onChange={(e) => d.updatePoolTeam(t.id, { name: e.target.value })}
                    className="flex-1 bg-transparent border-b border-white/10 px-1 py-0.5 font-semibold"
                  />
                  <label className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 cursor-pointer text-[11px]">
                    Logo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const r = await uploadAssetFile(f);
                        if (r.ok && r.url) d.updatePoolTeam(t.id, { logo: r.url });
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => d.removePoolTeam(t.id)}
                    className="px-2 py-1 rounded bg-red-500/15 text-red-300"
                  >
                    Xóa
                  </button>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-white/10 space-y-2">
              <textarea
                rows={3}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder="Hoặc dán danh sách tên đội (mỗi dòng 1 đội) để thay thế..."
                className="w-full bg-black/40 border border-white/12 rounded-lg px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  d.importTeamsText(bulkText);
                  setBulkText('');
                }}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium"
              >
                Nhập danh sách hàng loạt
              </button>
            </div>
          </section>
        </div>

        {/* Cột phải: Xem trước kết quả các bảng */}
        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {d.groups.map((grp) => (
              <div
                key={grp.id}
                className="rounded-xl bg-[#11141c] border border-white/10 p-4 space-y-2.5"
              >
                <div className="font-display font-bold text-base text-amber-400">
                  {grp.name}
                </div>
                <div className="space-y-2">
                  {grp.slots.map((sl, idx) => (
                    <div
                      key={idx}
                      className="h-11 px-3 rounded-lg bg-black/35 border border-white/10 flex items-center justify-between text-xs"
                    >
                      <span className="text-gray-500 font-bold w-5">{idx + 1}.</span>
                      <span className="flex-1 font-semibold text-white truncate">
                        {sl ? sl.name : '— Trống —'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Lịch thi đấu vòng tròn tự động */}
          <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-widest text-amber-400">
                  Lịch thi đấu Vòng tròn (Esports)
                </h2>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Tự động xếp cặp vòng tròn (hỗ trợ số đội chẵn &amp; lẻ) để đấu tính điểm.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={rrSource}
                  onChange={(e) => setRrSource(e.target.value as 'groups' | 'all')}
                  className="h-8 px-2 bg-black/40 border border-white/15 rounded text-white"
                >
                  <option value="groups">Theo từng bảng đã bốc</option>
                  <option value="all">Gộp tất cả đội (1 bảng chung)</option>
                </select>
                <select
                  value={rrLegs}
                  onChange={(e) => setRrLegs(Number(e.target.value) === 2 ? 2 : 1)}
                  className="h-8 px-2 bg-black/40 border border-white/15 rounded text-white"
                >
                  <option value={1}>1 lượt</option>
                  <option value={2}>2 lượt (đi/về)</option>
                </select>
              </div>
            </div>

            {roundRobinSchedule.length === 0 ? (
              <div className="text-xs text-gray-400">
                Cần ít nhất 2 đội trong bảng (hoặc chọn &quot;Gộp tất cả đội&quot;) để tạo lịch vòng tròn.
              </div>
            ) : (
              <>
                <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
                  {roundRobinSchedule.map((grp) => (
                    <div key={grp.groupName} className="space-y-2">
                      <div className="text-xs font-bold text-white uppercase border-b border-white/10 pb-1">
                        {grp.groupName}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {grp.rounds.map((rd) => (
                          <div
                            key={rd.round}
                            className="p-2.5 rounded-lg bg-black/35 border border-white/10 space-y-1 text-xs"
                          >
                            <div className="flex items-center justify-between text-[11px] text-amber-300 font-semibold">
                              <span>Lượt {rd.round}</span>
                              {rd.bye && (
                                <span className="text-gray-400">
                                  Nghỉ: {grp.teamMap.get(rd.bye)?.name}
                                </span>
                              )}
                            </div>
                            {rd.pairings.map((p, idx) => (
                              <div key={idx} className="text-white truncate">
                                {grp.teamMap.get(p.home)?.name} <span className="text-gray-500">vs</span>{' '}
                                {grp.teamMap.get(p.away)?.name}
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handlePushToSchedule}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold cursor-pointer"
                    >
                      Đẩy sang Lịch thi đấu (/lq/schedule)
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyRoundRobin}
                      className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
                    >
                      Sao chép lịch
                    </button>
                  </div>
                  {rrNotice && <span className="text-xs text-emerald-400">{rrNotice}</span>}
                </div>
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
