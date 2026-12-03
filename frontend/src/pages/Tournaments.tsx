import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Trophy,
  Calendar,
  Users,
  Search,
  Tv,
  Crown,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "../hooks/useRedux";
import { fetchTournaments } from "../store/slices/tournamentsSlice";
import { fetchGames } from "../store/slices/gamesSlice";
import { LazyImage } from "../components/common/LazyImage";
import type { Tournament, Game } from "../types";

const statusLabels: Record<string, { label: string; colors: string; dot: string }> = {
  DRAFT: {
    label: "Tervezet",
    colors: "bg-slate-900/85 text-slate-300 border-slate-700/60",
    dot: "bg-slate-400",
  },
  REGISTRATION: {
    label: "Nevezés nyitva",
    colors: "bg-emerald-950/85 text-emerald-300 border-emerald-500/40",
    dot: "bg-emerald-400",
  },
  IN_PROGRESS: {
    label: "Élőben zajlik",
    colors: "bg-amber-950/85 text-amber-300 border-amber-500/40",
    dot: "bg-amber-400 animate-pulse",
  },
  COMPLETED: {
    label: "Lezárult",
    colors: "bg-[#1A170D]/90 text-[#F6B026] border-[#F6B026]/40",
    dot: "bg-[#F6B026]",
  },
  CANCELLED: {
    label: "Törölve",
    colors: "bg-red-950/85 text-red-300 border-red-500/40",
    dot: "bg-red-400",
  },
};

const formatLabels: Record<string, string> = {
  SINGLE_ELIMINATION: "Egyenes kieséses",
  DOUBLE_ELIMINATION: "Dupla kieséses",
  ROUND_ROBIN: "Körmérkőzés",
  SWISS: "Svájci",
};

function TournamentCard({ tournament }: { tournament: Tournament }) {
  const startDate = new Date(tournament.startDate);
  const statusInfo = statusLabels[tournament.status] || statusLabels.DRAFT;
  const teamSize = tournament.teamSize || tournament.game?.teamSize || 1;
  const entriesCount = tournament._count?.entries || 0;
  const fillPercent = Math.min(
    100,
    Math.round((entriesCount / Math.max(1, tournament.maxTeams)) * 100),
  );

  return (
    <Link
      to={`/tournaments/${tournament.id}`}
      className="group relative flex flex-col bg-card rounded-xl overflow-hidden border border-border/80 transition-all duration-200 hover:border-primary/60 hover:-translate-y-0.5 hover:shadow-lg"
    >
      {/* Game Image Header — max 1 status badge + optional live stream dot */}
      <div className="relative w-full h-44 overflow-hidden bg-background">
        {tournament.imageUrl || tournament.game?.imageUrl ? (
          <LazyImage
            src={tournament.imageUrl || tournament.game?.imageUrl}
            alt={tournament.name}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            containerClassName="w-full h-full"
          />
        ) : (
          <div className="w-full h-full bg-secondary/40 flex items-center justify-center">
            <Trophy size={36} className="text-muted-foreground/30" />
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-card via-card/25 to-transparent" />

        {/* Status Pill (top-left) */}
        <div className="absolute top-3 left-3 z-10">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border backdrop-blur-md ${statusInfo.colors}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dot}`} />
            {statusInfo.label}
          </span>
        </div>

        {/* Stream Pill (top-right, only if active) */}
        {tournament.streamUrl && (
          <div className="absolute top-3 right-3 bg-red-950/85 border border-red-500/40 px-2.5 py-1 rounded-full flex items-center gap-1.5 z-10 backdrop-blur-md">
            <Tv size={11} className="text-red-300" />
            <span className="text-[11px] font-semibold text-red-200">
              Stream
            </span>
          </div>
        )}
      </div>

      {/* Clean Content */}
      <div className="p-5 flex flex-col flex-grow gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
            {tournament.game?.name && (
              <span className="font-semibold text-accent">
                {tournament.game.name}
              </span>
            )}
            <span>•</span>
            <span>{teamSize === 1 ? "1v1" : `${teamSize}v${teamSize}`}</span>
            <span>•</span>
            <span>{formatLabels[tournament.format] || tournament.format}</span>
          </div>

          <h3 className="font-display text-xl font-bold text-foreground group-hover:text-primary transition-colors line-clamp-1">
            {tournament.name}
          </h3>
        </div>

        {tournament.description && (
          <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
            {tournament.description}
          </p>
        )}

        {/* Winner Banner for Completed Tournaments */}
        {tournament.status === "COMPLETED" && tournament.winner && (
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-[#F6B026]/10 border border-[#F6B026]/30">
            <Crown size={15} className="text-[#F6B026] shrink-0" />
            {tournament.winner.avatarUrl ? (
              <img
                src={tournament.winner.avatarUrl}
                alt={tournament.winner.name}
                className={`h-6 w-6 object-cover border border-[#F6B026]/50 shrink-0 ${
                  tournament.winner.type === "user" ? "rounded-full" : "rounded"
                }`}
              />
            ) : (
              <div
                className={`h-6 w-6 bg-[#F6B026]/20 text-[#F6B026] text-[11px] font-bold flex items-center justify-center shrink-0 ${
                  tournament.winner.type === "user" ? "rounded-full" : "rounded"
                }`}
              >
                {(tournament.winner.name.charAt(0) || "?").toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#F6B026]/90 block leading-none">
                Bajnok
              </span>
              <span className="text-sm font-display font-bold text-foreground truncate block leading-tight mt-0.5">
                {tournament.winner.name}
              </span>
            </div>
          </div>
        )}

        {/* Footer Meta + Subtle Fill Bar */}
        <div className="mt-auto pt-3 border-t border-border/60 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Calendar size={14} className="text-primary" />
              {startDate.toLocaleDateString("hu-HU", {
                year: "numeric",
                month: "short",
                day: "numeric",
              })}
            </span>
            <span className="flex items-center gap-1.5 font-mono text-foreground font-semibold">
              <Users size={14} className="text-primary" />
              {entriesCount} / {tournament.maxTeams}
            </span>
          </div>

          <div className="h-1 w-full rounded-full bg-secondary overflow-hidden">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${fillPercent}%` }}
            />
          </div>
        </div>
      </div>
    </Link>
  );
}

// School year starts September 1
// If month >= 8 (September..December), start year is year
// If month < 8 (January..August), start year is year - 1
function getAcademicYearStart(dateInput?: string | Date): number {
  const d = dateInput ? new Date(dateInput) : new Date();
  if (isNaN(d.getTime())) return getAcademicYearStart(new Date());
  const year = d.getFullYear();
  const month = d.getMonth(); // 0 is January, 8 is September
  return month >= 8 ? year : year - 1;
}

function formatAcademicYear(startYear: number): string {
  return `${startYear}/${startYear + 1}`;
}

export function TournamentsPage() {
  const dispatch = useAppDispatch();
  const { tournaments, isLoading, pagination } = useAppSelector(
    (state) => state.tournaments,
  );
  const { games } = useAppSelector((state) => state.games);

  const currentAcademicYearStart = getAcademicYearStart(new Date());
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [gameFilter, setGameFilter] = useState<string>("");
  const [teamSizeFilter, setTeamSizeFilter] = useState<string>("");
  const [academicYearFilter, setAcademicYearFilter] = useState<string>("");

  useEffect(() => {
    dispatch(
      fetchTournaments({ page: 1, limit: 50, status: statusFilter, gameId: gameFilter }),
    );
    dispatch(fetchGames());
  }, [dispatch, statusFilter, gameFilter]);

  // Extract available academic years from all loaded tournaments, always placing currentAcademicYearStart at the top
  const availableAcademicYears = useMemo(() => {
    const yearsSet = new Set<number>();
    yearsSet.add(currentAcademicYearStart);
    tournaments.forEach((t) => {
      const y = getAcademicYearStart(t.startDate || t.createdAt);
      yearsSet.add(y);
    });
    return Array.from(yearsSet).sort((a, b) => {
      if (a === currentAcademicYearStart) return -1;
      if (b === currentAcademicYearStart) return 1;
      return b - a;
    });
  }, [tournaments, currentAcademicYearStart]);

  // Filter tournaments by search, team size, and selected academic year
  const filteredTournaments = useMemo(() => {
    return tournaments.filter((t: Tournament) => {
      const matchesSearch = t.name.toLowerCase().includes(search.toLowerCase());
      const size = t.teamSize || t.game?.teamSize || 1;
      const matchesTeamSize =
        teamSizeFilter === "" || size.toString() === teamSizeFilter;

      const tournamentAcademicYear = getAcademicYearStart(t.startDate || t.createdAt);
      const matchesAcademicYear =
        academicYearFilter === "" || tournamentAcademicYear.toString() === academicYearFilter;

      return matchesSearch && matchesTeamSize && matchesAcademicYear;
    });
  }, [tournaments, search, teamSizeFilter, academicYearFilter]);

  // Group tournaments by academic year
  const groupedByAcademicYear = useMemo(() => {
    const groups = new Map<number, Tournament[]>();

    filteredTournaments.forEach((t) => {
      const startYear = getAcademicYearStart(t.startDate || t.createdAt);
      if (!groups.has(startYear)) {
        groups.set(startYear, []);
      }
      groups.get(startYear)!.push(t);
    });

    // Sort tournaments inside each school year by start date descending
    groups.forEach((yearTournaments) => {
      yearTournaments.sort((a, b) => {
        const dateA = new Date(a.startDate || a.createdAt).getTime();
        const dateB = new Date(b.startDate || b.createdAt).getTime();
        return dateB - dateA;
      });
    });

    return groups;
  }, [filteredTournaments]);

  // Determine which academic years to display, ALWAYS putting currentAcademicYearStart at the top
  const academicYearsToDisplay = useMemo(() => {
    if (academicYearFilter) {
      return [Number(academicYearFilter)];
    }

    const yearsSet = new Set<number>();
    // Collect all academic years that have matching tournaments
    groupedByAcademicYear.forEach((list, y) => {
      if (list.length > 0) yearsSet.add(y);
    });

    // When no search or filters are active, ensure current academic year is always displayed at the top
    if (!search && !statusFilter && !gameFilter && !teamSizeFilter) {
      yearsSet.add(currentAcademicYearStart);
    }

    return Array.from(yearsSet).sort((a, b) => {
      if (a === currentAcademicYearStart) return -1;
      if (b === currentAcademicYearStart) return 1;
      return b - a; // descending order for previous school years
    });
  }, [groupedByAcademicYear, academicYearFilter, currentAcademicYearStart, search, statusFilter, gameFilter, teamSizeFilter]);

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Page Header */}
      <div className="mb-8 flex flex-col gap-1.5">
        <h1 className="font-display text-3xl md:text-4xl font-bold text-foreground">
          Bajnokságok
        </h1>
        <p className="text-sm text-muted-foreground max-w-2xl">
          Aktív és korábbi iskolai versenyek — válassz játékot vagy státuszt a szűréshez.
        </p>
      </div>

      {/* Filters Bar */}
      <div className="mb-8 flex flex-col md:flex-row gap-3">
        {/* Search Box */}
        <div className="flex-1">
          <div className="relative flex items-center">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none z-10"
            />
            <input
              type="text"
              placeholder="Verseny keresése..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-10 pl-10 pr-4 bg-card border border-border/80 rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
            />
          </div>
        </div>

        {/* Filter Group */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-auto h-10 px-3.5 bg-card border border-border/80 rounded-lg text-sm text-foreground focus:outline-none focus:border-primary transition-colors cursor-pointer min-w-[150px]"
          >
            <option value="">Összes státusz</option>
            <option value="REGISTRATION">Nevezés nyitva</option>
            <option value="IN_PROGRESS">Folyamatban</option>
            <option value="COMPLETED">Lezárult</option>
          </select>

          <select
            value={teamSizeFilter}
            onChange={(e) => setTeamSizeFilter(e.target.value)}
            className="w-full sm:w-auto h-10 px-3.5 bg-card border border-border/80 rounded-lg text-sm text-foreground focus:outline-none focus:border-primary transition-colors cursor-pointer"
          >
            <option value="">Összes méret</option>
            <option value="1">1v1</option>
            <option value="2">2v2</option>
            <option value="3">3v3</option>
            <option value="4">4v4</option>
            <option value="5">5v5</option>
            <option value="6">6v6</option>
          </select>

          <select
            value={gameFilter}
            onChange={(e) => setGameFilter(e.target.value)}
            className="w-full sm:w-auto h-10 px-3.5 bg-card border border-border/80 rounded-lg text-sm text-foreground focus:outline-none focus:border-primary transition-colors cursor-pointer"
          >
            <option value="">Összes játék</option>
            {games.map((game: Game) => (
              <option key={game.id} value={game.id}>
                {game.name}
              </option>
            ))}
          </select>

          <select
            value={academicYearFilter}
            onChange={(e) => setAcademicYearFilter(e.target.value)}
            className="w-full sm:w-auto h-10 px-3.5 bg-card border border-border/80 rounded-lg text-sm text-foreground focus:outline-none focus:border-primary transition-colors cursor-pointer"
          >
            <option value="">Összes tanév</option>
            {availableAcademicYears.map((startYear) => (
              <option key={startYear} value={startYear}>
                {formatAcademicYear(startYear)} {startYear === currentAcademicYearStart ? "(jelenlegi)" : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="bg-[#121824] rounded-lg overflow-hidden border border-border/60 h-[340px] animate-pulse"
            >
              <div className="h-44 bg-[#0B0F17]" />
              <div className="p-5 space-y-4">
                <div className="h-6 w-2/3 bg-secondary rounded" />
                <div className="h-4 w-full bg-secondary rounded" />
                <div className="h-10 w-full bg-secondary rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredTournaments.length === 0 && academicYearsToDisplay.every((y) => (groupedByAcademicYear.get(y) || []).length === 0) ? (
        <div className="flex flex-col items-center justify-center py-20 bg-[#121824] rounded-lg border border-border/80">
          <div className="w-16 h-16 bg-[#0B0F17] rounded border border-border flex items-center justify-center mb-4">
            <Trophy size={32} className="text-muted-foreground" />
          </div>
          <h3 className="font-display text-xl font-bold uppercase tracking-wider text-foreground mb-2">
            Nincs aktív verseny a megadott szűrőkkel
          </h3>
          <p className="text-xs text-muted-foreground">
            Módosítsd a szűrőket vagy a keresési kifejezést.
          </p>
        </div>
      ) : (
        <div className="space-y-12">
          {academicYearsToDisplay.map((startYear) => {
            const yearTournaments = groupedByAcademicYear.get(startYear) || [];
            const isCurrent = startYear === currentAcademicYearStart;

            return (
              <section key={startYear} className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-border/70 gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex items-center justify-center h-8 px-2.5 rounded font-mono text-xs font-bold border tracking-wider ${
                        isCurrent
                          ? "bg-primary/15 text-primary border-primary/40 shadow-sm shadow-primary/10"
                          : "bg-secondary/60 text-muted-foreground border-border"
                      }`}
                    >
                      {formatAcademicYear(startYear)}
                    </div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="font-display text-2xl font-bold uppercase tracking-wider text-foreground">
                        {formatAcademicYear(startYear)} Tanév
                      </h2>
                      {isCurrent && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-widest bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                          Jelenlegi tanév
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
                    <Calendar size={13} className="text-muted-foreground/80" />
                    <span>
                      {yearTournaments.length} {yearTournaments.length === 1 ? "verseny" : "verseny"}
                    </span>
                  </div>
                </div>

                {yearTournaments.length === 0 ? (
                  <div className="py-8 px-6 bg-[#121824]/60 rounded-lg border border-border/60 text-center">
                    <p className="text-xs font-mono text-muted-foreground">
                      Ebben a tanévben jelenleg nincs megjeleníthető verseny.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {yearTournaments.map((tournament: Tournament) => (
                      <TournamentCard key={tournament.id} tournament={tournament} />
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.pages > 1 && (
        <div className="flex justify-center gap-2 mt-12">
          {[...Array(pagination.pages)].map((_, i) => (
            <button
              key={i}
              className={`px-4 py-2 rounded font-mono text-xs font-semibold transition-all ${
                pagination.page === i + 1
                  ? "bg-primary text-foreground border border-primary shadow-sm"
                  : "bg-[#121824] text-muted-foreground hover:text-foreground border border-border/80"
              }`}
              onClick={() =>
                dispatch(
                  fetchTournaments({
                    page: i + 1,
                    limit: 50,
                    status: statusFilter,
                    gameId: gameFilter,
                  }),
                )
              }
            >
              {i + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
