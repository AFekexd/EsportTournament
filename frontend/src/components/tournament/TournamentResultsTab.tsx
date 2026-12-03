import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Crown,
  Medal,
  Award,
  Search,
  Swords,
  Trophy,
  Download,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Match, Tournament } from "../../types";
import type {
  RankedParticipant,
  TournamentResults,
} from "../../utils/tournamentResults";
import { downloadTournamentResultCard } from "../../utils/resultCardGenerator";

interface TournamentResultsTabProps {
  tournament: Tournament;
  results: TournamentResults;
  onMatchClick?: (match: Match) => void;
}

function getRankBadge(rank: number, rankLabel: string) {
  if (rank === 1) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F6B026]/15 border border-[#F6B026]/40 text-[#F6B026] font-mono text-xs font-bold tabular-nums">
        <Crown size={13} />
        {rankLabel}
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-300/15 border border-slate-300/35 text-slate-200 font-mono text-xs font-bold tabular-nums">
        <Medal size={13} />
        {rankLabel}
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#D97736]/15 border border-[#D97736]/35 text-[#E5935B] font-mono text-xs font-bold tabular-nums">
        <Award size={13} />
        {rankLabel}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center justify-center min-w-[2.5rem] px-2 py-1 rounded-md bg-secondary/70 border border-border text-muted-foreground font-mono text-xs font-semibold tabular-nums">
      {rankLabel}
    </span>
  );
}

function getParticipantLink(participant: RankedParticipant): string {
  return participant.type === "team"
    ? `/teams/${participant.id}`
    : `/profile/${participant.id}`;
}

export function TournamentResultsTab({
  tournament,
  results,
  onMatchClick,
}: TournamentResultsTabProps) {
  const [search, setSearch] = useState("");
  const [isDownloading, setIsDownloading] = useState(false);

  const isLeague =
    tournament.format === "ROUND_ROBIN" || tournament.format === "SWISS";
  const hasDraws = results.rankings.some((r) => r.draws > 0);
  const hasScores = results.rankings.some(
    (r) => r.scoreFor > 0 || r.scoreAgainst > 0,
  );

  const filteredRankings = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return results.rankings;
    return results.rankings.filter((r) => {
      if (r.name.toLowerCase().includes(q)) return true;
      if (r.username?.toLowerCase().includes(q)) return true;
      if (
        r.members?.some(
          (m) =>
            m.username.toLowerCase().includes(q) ||
            m.displayName?.toLowerCase().includes(q),
        )
      ) {
        return true;
      }
      return false;
    });
  }, [results.rankings, search]);

  // Decisive / Late-stage completed matches for quick highlight review
  const keyMatches = useMemo(() => {
    const completed = (tournament.matches ?? []).filter((m) => {
      const hasHome = Boolean(m.homeTeamId || m.homeUserId);
      const hasAway = Boolean(m.awayTeamId || m.awayUserId);
      return m.status === "COMPLETED" && hasHome && hasAway;
    });

    if (completed.length === 0) return [];

    // Sort newest/deepest rounds first, Grand Final at top
    const sorted = [...completed].sort((a, b) => {
      const aGF = a.bracketType === "GRAND_FINAL" ? 1 : 0;
      const bGF = b.bracketType === "GRAND_FINAL" ? 1 : 0;
      if (bGF !== aGF) return bGF - aGF;
      if (b.round !== a.round) return b.round - a.round;
      return a.position - b.position;
    });

    return sorted.slice(0, 6);
  }, [tournament.matches]);

  const getMatchLabel = (match: Match): string => {
    if (match.bracketType === "GRAND_FINAL") return "Nagydöntő";
    if (isLeague) return `${match.round}. forduló`;
    const maxUpper = (tournament.matches ?? [])
      .filter((m) => m.bracketType !== "LOWER")
      .reduce((acc, m) => Math.max(acc, m.round), 0);

    if (match.bracketType === "LOWER") {
      return `Alsó ág · ${match.round}. kör`;
    }
    if (match.round === maxUpper) {
      return match.position === 2 ? "Bronzmérkőzés" : "Döntő";
    }
    if (match.round === maxUpper - 1) return "Elődöntő";
    if (match.round === maxUpper - 2) return "Negyeddöntő";
    return `${match.round}. forduló`;
  };

  const handleDownload = async () => {
    try {
      setIsDownloading(true);
      await downloadTournamentResultCard(tournament, results);
      toast.success("Eredménykártya letöltve!");
    } catch {
      toast.error("Nem sikerült elkészíteni az eredménykártyát.");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Final Standings Table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card/90">
          <div className="flex items-center gap-3">
            <Trophy size={19} className="text-[#F6B026] shrink-0" />
            <h2 className="text-lg font-display font-bold uppercase tracking-wider text-foreground">
              Teljes végső rangsor
            </h2>
            <span className="bg-secondary/80 border border-border text-muted-foreground font-mono text-xs px-2.5 py-0.5 rounded tabular-nums">
              {results.rankings.length} {results.isSolo ? "játékos" : "csapat"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {results.rankings.length > 6 && (
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Keresés..."
                  className="h-9 pl-8 pr-3 rounded-lg bg-secondary/80 border border-border text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary w-44 sm:w-56"
                />
              </div>
            )}

            {results.hasResults && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownload}
                disabled={isDownloading}
                className="h-9 font-mono text-xs uppercase tracking-wider bg-secondary/70 hover:bg-secondary border-border"
              >
                {isDownloading ? (
                  <Loader2 size={14} className="mr-1.5 animate-spin" />
                ) : (
                  <Download size={14} className="mr-1.5 text-[#F6B026]" />
                )}
                PNG letöltés
              </Button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          {filteredRankings.length > 0 ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-secondary/60 border-b border-border text-xs font-mono text-muted-foreground uppercase tracking-wider">
                  <th className="px-4 sm:px-6 py-3.5 font-semibold w-28">
                    Helyezés
                  </th>
                  <th className="px-4 sm:px-6 py-3.5 font-semibold">
                    {results.isSolo ? "Játékos" : "Csapat"}
                  </th>
                  <th className="px-3 py-3.5 font-semibold text-center">M</th>
                  <th className="px-3 py-3.5 font-semibold text-center text-emerald-400">
                    GY
                  </th>
                  {hasDraws && (
                    <th className="px-3 py-3.5 font-semibold text-center text-amber-400">
                      D
                    </th>
                  )}
                  <th className="px-3 py-3.5 font-semibold text-center text-red-400">
                    V
                  </th>
                  {hasScores && (
                    <th className="px-3 py-3.5 font-semibold text-center hidden md:table-cell">
                      Arány
                    </th>
                  )}
                  {isLeague && (
                    <th className="px-4 py-3.5 font-semibold text-center text-primary">
                      Pont
                    </th>
                  )}
                  <th className="px-4 sm:px-6 py-3.5 font-semibold text-right w-40">
                    Győzelmi %
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filteredRankings.map((participant) => {
                  const rowAccent =
                    participant.rank === 1
                      ? "bg-[#F6B026]/[0.05] hover:bg-[#F6B026]/[0.09]"
                      : participant.rank === 2
                        ? "bg-slate-300/[0.03] hover:bg-slate-300/[0.07]"
                        : participant.rank === 3
                          ? "bg-[#D97736]/[0.03] hover:bg-[#D97736]/[0.07]"
                          : "hover:bg-secondary/40";

                  return (
                    <tr
                      key={participant.id}
                      className={`transition-colors ${rowAccent}`}
                    >
                      <td className="px-4 sm:px-6 py-3.5 whitespace-nowrap">
                        {getRankBadge(participant.rank, participant.rankLabel)}
                      </td>

                      <td className="px-4 sm:px-6 py-3.5">
                        <Link
                          to={getParticipantLink(participant)}
                          className="group flex items-center gap-3 min-w-0"
                        >
                          {participant.avatarUrl ? (
                            <img
                              src={participant.avatarUrl}
                              alt={participant.name}
                              className={`h-9 w-9 object-cover bg-secondary border border-border shrink-0 ${
                                participant.type === "user"
                                  ? "rounded-full"
                                  : "rounded-lg"
                              }`}
                            />
                          ) : (
                            <div
                              className={`h-9 w-9 bg-primary/15 border border-primary/25 text-primary font-display font-bold flex items-center justify-center shrink-0 ${
                                participant.type === "user"
                                  ? "rounded-full"
                                  : "rounded-lg"
                              }`}
                            >
                              {(participant.name.charAt(0) || "?").toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground group-hover:text-primary transition-colors truncate max-w-[200px] sm:max-w-[300px]">
                              {participant.name}
                            </p>
                            {participant.type === "team" &&
                              participant.members &&
                              participant.members.length > 0 && (
                                <p className="text-xs text-muted-foreground truncate max-w-[200px] sm:max-w-[320px]">
                                  {participant.members
                                    .map((m) => m.displayName || m.username)
                                    .join(", ")}
                                </p>
                              )}
                          </div>
                        </Link>
                      </td>

                      <td className="px-3 py-3.5 text-center font-mono text-sm text-muted-foreground tabular-nums">
                        {participant.played}
                      </td>
                      <td className="px-3 py-3.5 text-center font-mono text-sm font-semibold text-emerald-400 tabular-nums">
                        {participant.wins}
                      </td>
                      {hasDraws && (
                        <td className="px-3 py-3.5 text-center font-mono text-sm text-amber-400 tabular-nums">
                          {participant.draws}
                        </td>
                      )}
                      <td className="px-3 py-3.5 text-center font-mono text-sm text-red-400 tabular-nums">
                        {participant.losses}
                      </td>
                      {hasScores && (
                        <td className="px-3 py-3.5 text-center font-mono text-xs text-muted-foreground tabular-nums hidden md:table-cell">
                          {participant.scoreFor}:{participant.scoreAgainst}
                          <span
                            className={`ml-1.5 ${
                              participant.scoreDiff > 0
                                ? "text-emerald-400"
                                : participant.scoreDiff < 0
                                  ? "text-red-400"
                                  : "text-muted-foreground"
                            }`}
                          >
                            ({participant.scoreDiff > 0 ? "+" : ""}
                            {participant.scoreDiff})
                          </span>
                        </td>
                      )}
                      {isLeague && (
                        <td className="px-4 py-3.5 text-center font-mono text-base font-bold text-primary tabular-nums">
                          {participant.points}
                        </td>
                      )}
                      <td className="px-4 sm:px-6 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-2.5 w-full max-w-[130px]">
                          <div className="hidden sm:block flex-1 h-1.5 rounded-full bg-secondary overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                participant.rank === 1
                                  ? "bg-[#F6B026]"
                                  : "bg-primary"
                              }`}
                              style={{ width: `${participant.winRate}%` }}
                            />
                          </div>
                          <span className="font-mono text-xs font-semibold text-foreground tabular-nums w-10 text-right">
                            {participant.winRate}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="py-12 text-center text-sm text-muted-foreground">
              {search
                ? "Nincs a keresésnek megfelelő résztvevő."
                : "Nincsenek megjeleníthető végeredmény adatok."}
            </div>
          )}
        </div>
      </div>

      {/* Key / Decisive Matches */}
      {keyMatches.length > 0 && (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-border flex items-center justify-between bg-card/90">
            <h2 className="text-lg font-display font-bold uppercase tracking-wider text-foreground flex items-center gap-2.5">
              <Swords size={18} className="text-primary" />
              Döntő és kulcsmérkőzések
            </h2>
            <span className="font-mono text-xs text-muted-foreground">
              Top {keyMatches.length} mérkőzés
            </span>
          </div>

          <div className="divide-y divide-border/70">
            {keyMatches.map((match) => {
              const isSolo = Boolean(match.homeUserId || match.awayUserId);
              const homeName = isSolo
                ? match.homeUser?.displayName ||
                  match.homeUser?.username ||
                  "Ismeretlen"
                : match.homeTeam?.name || "Ismeretlen";
              const awayName = isSolo
                ? match.awayUser?.displayName ||
                  match.awayUser?.username ||
                  "Ismeretlen"
                : match.awayTeam?.name || "Ismeretlen";
              const homeWon = isSolo
                ? Boolean(
                    match.winnerUserId &&
                      match.winnerUserId === match.homeUserId,
                  )
                : Boolean(match.winnerId && match.winnerId === match.homeTeamId);
              const awayWon = isSolo
                ? Boolean(
                    match.winnerUserId &&
                      match.winnerUserId === match.awayUserId,
                  )
                : Boolean(match.winnerId && match.winnerId === match.awayTeamId);
              const label = getMatchLabel(match);
              const isFinal =
                label === "Döntő" || label === "Nagydöntő";

              return (
                <div
                  key={match.id}
                  onClick={() => onMatchClick?.(match)}
                  className={`px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    onMatchClick
                      ? "cursor-pointer hover:bg-secondary/50"
                      : ""
                  }`}
                >
                  <div className="flex items-center gap-2 sm:w-36 shrink-0">
                    <span
                      className={`font-mono text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                        isFinal
                          ? "bg-[#F6B026]/15 border-[#F6B026]/40 text-[#F6B026]"
                          : "bg-secondary border-border text-muted-foreground"
                      }`}
                    >
                      {label}
                    </span>
                  </div>

                  <div className="flex items-center justify-between sm:justify-center gap-3 flex-1 min-w-0">
                    <span
                      className={`font-display text-base sm:text-lg font-bold truncate flex-1 sm:text-right ${
                        homeWon ? "text-foreground" : "text-muted-foreground"
                      }`}
                    >
                      {homeName}
                    </span>

                    <div className="font-mono text-sm sm:text-base font-bold px-3 py-1 rounded-md bg-secondary border border-border text-foreground tabular-nums shrink-0">
                      <span className={homeWon ? "text-emerald-400" : ""}>
                        {match.homeScore ?? "–"}
                      </span>
                      <span className="mx-1.5 text-muted-foreground">:</span>
                      <span className={awayWon ? "text-emerald-400" : ""}>
                        {match.awayScore ?? "–"}
                      </span>
                    </div>

                    <span
                      className={`font-display text-base sm:text-lg font-bold truncate flex-1 text-left ${
                        awayWon ? "text-foreground" : "text-muted-foreground"
                      }`}
                    >
                      {awayName}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
