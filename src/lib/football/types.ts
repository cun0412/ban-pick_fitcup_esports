/**
 * Mô hình dữ liệu module Quản lý giải bóng đá (FIT CUP S3).
 * Toàn bộ giải được lưu thành một tài liệu JSON qua /api/football-league.
 * Bảng xếp hạng KHÔNG được lưu, luôn tính lại từ danh sách Match.
 */

export type TournamentStatus = 'draft' | 'ongoing' | 'finished';
export type StageType = 'group' | 'league' | 'knockout';
export type TeamStatus = 'pending' | 'approved' | 'withdrawn';
export type MatchStatus = 'scheduled' | 'live' | 'finished' | 'postponed' | 'forfeit';
export type PlayerPosition = 'GK' | 'DF' | 'MF' | 'FW' | '';
export type MatchSide = 'home' | 'away';

/** Tiêu chí phân hạng sau Điểm (Điểm luôn đứng đầu). */
export type TiebreakCriterion = 'h2h' | 'goalDiff' | 'goalsFor' | 'fairPlay' | 'drawLot';

export interface SuspensionRules {
  /** Số thẻ vàng tích luỹ để bị treo giò */
  yellowThreshold: number;
  yellowBanMatches: number;
  redBanMatches: number;
  /** Xoá thẻ vàng tích luỹ khi kết thúc vòng bảng */
  resetYellowsAfterGroup: boolean;
}

export interface LeagueRules {
  pointsWin: number;
  pointsDraw: number;
  pointsLoss: number;
  /** Tỉ số áp dụng khi xử thua (đội thắng - đội thua) */
  forfeitScore: { winner: number; loser: number };
  /** Điểm bị trừ thêm cho đội bị xử thua (0 = không trừ) */
  forfeitPointsPenalty: number;
  tiebreakers: TiebreakCriterion[];
  /** Điểm phạt fair play cho mỗi thẻ */
  fairPlay: { yellow: number; red: number };
  minPlayers: number;
  maxPlayers: number;
  suspension: SuspensionRules;
  /** Thời lượng 1 trận (phút) dùng cho xếp lịch */
  matchDurationMin: number;
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  logo: string;
  color: string;
  seed?: number | null;
  /** Nhóm hạt giống khi bốc thăm theo pot (1 = pot cao nhất) */
  pot?: number | null;
  /** Nhãn "tránh gặp nhau" (cùng khoa / khoá / đơn vị) */
  avoidTag?: string;
  groupId?: string | null;
  status: TeamStatus;
  /** Chỉ BTC thấy */
  contactName?: string;
  contactPhone?: string;
  /** Ngày bận riêng của đội (YYYY-MM-DD) */
  busyDates?: string[];
  /** Khung giờ rảnh chung của đội (rỗng = rảnh mọi khung giờ). Hỗ trợ theo ngày cụ thể hoặc thứ (0=CN..6=T7) */
  availableSlots?: TeamAvailabilitySlot[];
}

export interface TeamAvailabilitySlot {
  /** Ngày cụ thể YYYY-MM-DD (ưu tiên nếu có) */
  date?: string;
  /** Giới hạn theo khoảng ngày / tuần (YYYY-MM-DD) */
  fromDate?: string;
  toDate?: string;
  /** Thứ trong tuần 0=CN..6=T7 (dùng khi lặp hàng tuần hoặc trong khoảng tuần) */
  weekday?: number;
  start: string; // HH:mm
  end: string; // HH:mm
}

export interface ExternalBlockedSlot {
  id: string;
  venueId: string;
  date: string; // YYYY-MM-DD
  start: string; // HH:mm
  end: string; // HH:mm
  note?: string;
}

export interface Player {
  id: string;
  teamId: string;
  fullName: string;
  shirtNumber: number;
  position: PlayerPosition;
  photo: string;
  isCaptain: boolean;
  /** Chỉ BTC thấy */
  studentId?: string;
  className?: string;
  phone?: string;
}

export interface DateRange {
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
}

export interface TimeWindow {
  start: string; // HH:mm
  end: string; // HH:mm
}

export interface Venue {
  id: string;
  name: string;
  note: string;
  /** Các khoảng thời gian được dùng sân. Rỗng = không giới hạn */
  availability: DateRange[];
  /** Khung giờ được dùng mỗi ngày. Rỗng = dùng khung giờ chung của lịch */
  dailyWindows: TimeWindow[];
}

export interface Group {
  id: string; // 'A', 'B', ...
  name: string; // 'Bảng A'
  teamIds: string[];
}

export interface GroupStageConfig {
  groupCount: number;
  legs: 1 | 2;
  advancePerGroup: number;
  /** Lấy thêm các đội xếp hạng `rank` xuất sắc nhất giữa các bảng */
  bestExtra: { rank: number; count: number } | null;
}

export interface KnockoutStageConfig {
  thirdPlace: boolean;
  /** Tránh hai đội cùng bảng gặp nhau ở vòng đầu */
  avoidSameGroup: boolean;
}

export interface LeagueStageConfig {
  legs: 1 | 2;
}

export interface Stage {
  id: string;
  type: StageType;
  name: string;
  order: number;
  nextStageId?: string | null;
  groupConfig?: GroupStageConfig;
  knockoutConfig?: KnockoutStageConfig;
  leagueConfig?: LeagueStageConfig;
  groups: Group[];
  drawLocked: boolean;
  /** BTC đã xác nhận danh sách đội đi tiếp */
  qualifiersConfirmed?: boolean;
  dateRange?: DateRange | null;
}

/** Nguồn đội cho trận chưa biết đội cụ thể */
export type TeamSource =
  | { type: 'team'; teamId: string }
  | { type: 'groupRank'; stageId: string; groupId: string; rank: number }
  | { type: 'bestRanked'; stageId: string; rank: number; index: number }
  | { type: 'matchWinner'; matchId: string }
  | { type: 'matchLoser'; matchId: string };

export type MatchEventType = 'goal' | 'penaltyGoal' | 'ownGoal' | 'yellow' | 'red' | 'sub';

export interface MatchEvent {
  id: string;
  type: MatchEventType;
  /** Đội được hưởng lợi (với ownGoal: đội được cộng bàn) */
  teamId: string;
  playerId?: string | null;
  /** Cầu thủ vào sân (thay người) */
  playerInId?: string | null;
  minute?: number | null;
}

export interface Referees {
  main: string;
  assistant1: string;
  assistant2: string;
  fourth: string;
}

export interface ScorePair {
  home: number | null;
  away: number | null;
}

export interface Match {
  id: string;
  stageId: string;
  groupId?: string | null;
  /** Vòng/lượt trong vòng bảng, hoặc vòng trong nhánh (1 = vòng đầu) */
  round: number;
  /** Mã trận hiển thị: A1, TK1, BK2, CK, HB... */
  code: string;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeSource?: TeamSource | null;
  awaySource?: TeamSource | null;
  date?: string | null; // YYYY-MM-DD
  time?: string | null; // HH:mm
  venueId?: string | null;
  referees: Referees;
  status: MatchStatus;
  score: ScorePair;
  extraTime?: ScorePair | null;
  penalties?: ScorePair | null;
  /** Tổng số lỗi phạm của 2 đội trong trận (dùng xét Fair Play) */
  fouls?: ScorePair | null;
  /** Đội thắng khi xử thua */
  forfeitWinner?: MatchSide | null;
  events: MatchEvent[];
  mvpPlayerId?: string | null;
  reportId?: string | null;
  /** Vị trí trong nhánh đấu (0-based) để vẽ sơ đồ */
  bracketPosition?: number | null;
  isThirdPlace?: boolean;
}

export type DrawMode = 'random' | 'pots';

export interface DrawRecord {
  id: string;
  stageId: string;
  seed: number;
  mode: DrawMode;
  createdAt: string;
  locked: boolean;
  groups: Array<{ groupId: string; teamIds: string[] }>;
  /** Thứ tự từng đội vào bảng (phục vụ lễ bốc thăm) */
  steps: Array<{ teamId: string; groupId: string }>;
  warnings: string[];
}

export interface HistoryEntry {
  id: string;
  at: string;
  actor: string;
  action: string;
  matchId?: string | null;
  before: Match | null;
  after: Match | null;
  undone?: boolean;
}

export interface Sponsor {
  id: string;
  name: string;
  logo: string;
}

export interface Tournament {
  id: string;
  name: string;
  season: string;
  logo: string;
  status: TournamentStatus;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  rules: LeagueRules;
  stages: Stage[];
  teams: Team[];
  players: Player[];
  venues: Venue[];
  /** Các khung giờ sân đã bị giải khác chiếm */
  externalBlockedSlots?: ExternalBlockedSlot[];
  matches: Match[];
  draws: DrawRecord[];
  sponsors: Sponsor[];
  livestreamUrl?: string;
  /** Tăng mỗi lần lưu, dùng để phát hiện ghi đè đồng thời */
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface TournamentSummary {
  id: string;
  name: string;
  season: string;
  status: TournamentStatus;
  startDate: string;
  endDate: string;
  updatedAt: string;
}
