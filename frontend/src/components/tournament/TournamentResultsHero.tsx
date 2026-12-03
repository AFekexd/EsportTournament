import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Crown,
  Medal,
  Award,
  Trophy,
  Download,
  ListOrdered,
  Swords,
  Users,
  ShieldCheck,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Tournament } from "../../types";
import type {
  RankedParticipant,
  TournamentResults,
} from "../../utils/tournamentResults";
import { downloadTournamentResultCard } from "../../utils/resultCardGenerator";

interface TournamentResultsHeroProps {
  tournament: Tournament;
  results: TournamentResults;
  onViewFullStandings: () => void;
}

function getParticipantLink(participant: RankedParticipant): string {
  return participant.type === "team"
    ? `/teams/${participant.id}`
    : `/profile/${participant.id}`;
}

function ParticipantAvatar({
  participant,
  sizeClass,
  accentRingClass,
}: {
  participant: RankedParticipant;
  sizeClass: string;
  accentRingClass: string;
}) {
  const shapeClass = participant.type === "user" ? "rounded-full" : "rounded-xl";
  const initial = (participant.name.trim().charAt(0) || "?").toUpperCase();

  if (participant.avatarUrl) {
    return (
      <img
        src={participant.avatarUrl}
        alt={participant.name}
        className={`${sizeClass} ${shapeClass} object-cover ring-2 ${accentRingClass} bg-secondary shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} ${shapeClass} ring-2 ${accentRingClass} bg-secondary/90 flex items-center justify-center font-display font-bold text-2xl text-foreground shrink-0`}
      aria-hidden="true"
    >
      {initial}
    </div>
  );
}

export function TournamentResultsHero({
  tournament,
  results,
  onViewFullStandings,
}: TournamentResultsHeroProps) {
  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownloadCard = async () => {
    try {
      setIsDownloading(true);
      await downloadTournamentResultCard(tournament, results);
      toast.success("Eredménykártya letöltve!");
    } catch (err) {
      console.error("Failed to generate result card:", err);
      toast.error("Nem sikerült elkészíteni az eredménykártyát.");
    } finally {
      setIsDownloading(false);
    }
  };

  if (!results.hasResults || !results.champion) {
    return (
      <section
        aria-label="Verseny végeredmény"
        className="mb-10 rounded-2xl border border-border bg-card p-6 sm:p-8"
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary shrink-0">
              <Trophy size={24} />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-foreground">
                A verseny lezárult
              </h2>
              <p className="text-sm text-muted-foreground mt-0.5">
                Ehhez a versenyhez még nem kerültek rögzítésre végleges mérkőzés-eredmények.
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={onViewFullStandings}
            className="font-mono text-xs uppercase tracking-wider"
          >
            <ListOrdered size={15} className="mr-2" />
            Részletek megtekintése
          </Button>
        </div>
      </section>
    );
  }

  const { champion, runnerUp, thirdPlace, stats } = results;

  return (
    <section
      aria-label="Verseny dobogó és végeredmény"
      className="relative mb-12 overflow-hidden rounded-2xl border border-[#F6B026]/30 bg-card shadow-[0_20px_50px_-15px_rgba(0,0,0,0.65)]"
    >
      {/* Subtle Championship Top Accent Line & Architectural Glow */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-[#F6B026] to-primary"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 h-64 w-[36rem] rounded-full bg-[#F6B026]/10 blur-3xl"
        aria-hidden="true"
      />

      {/* Top Stage Header */}
      <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4 px-5 sm:px-8 pt-6 pb-5 border-b border-border/70">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="h-11 w-11 rounded-xl bg-[#F6B026]/15 border border-[#F6B026]/40 flex items-center justify-center text-[#F6B026] shrink-0">
            <Trophy size={22} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-foreground leading-none">
                Hivatalos Végeredmény
              </h2>
              {stats.isUndefeatedChampion && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-mono text-[11px] font-bold uppercase tracking-wider">
                  <ShieldCheck size={12} />
                  Veretlen bajnok
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownloadCard}
            disabled={isDownloading}
            className="bg-secondary/70 hover:bg-secondary border-border text-foreground font-mono text-xs font-semibold uppercase tracking-wider h-9 px-3.5"
          >
            {isDownloading ? (
              <Loader2 size={14} className="mr-2 animate-spin" />
            ) : (
              <Download size={14} className="mr-2 text-[#F6B026]" />
            )}
            Eredménykártya (PNG)
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={onViewFullStandings}
            className="bg-primary hover:bg-primary/90 text-primary-foreground font-mono text-xs font-bold uppercase tracking-wider h-9 px-3.5"
          >
            <ListOrdered size={14} className="mr-2" />
            Teljes rangsor
          </Button>
        </div>
      </div>

      {/* 3-Step Championship Podium */}
      <div className="relative px-5 sm:px-8 pt-8 pb-7">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.24fr_1fr] gap-5 items-end">
          {/* 1ST PLACE — Champion (order-1 on mobile, center col on desktop) */}
          <div className="order-1 lg:order-2">
            <div className="relative rounded-xl border border-[#F6B026]/50 bg-[#141D2B] p-6 sm:p-7 flex flex-col items-center text-center shadow-[0_14px_34px_-12px_rgba(246,176,38,0.22)]">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F6B026]/15 border border-[#F6B026]/40 text-[#F6B026] font-mono text-xs font-bold uppercase tracking-wider mb-5">
                <Crown size={14} />
                1. hely · Bajnok
              </div>

              <Link
                to={getParticipantLink(champion)}
                className="group flex flex-col items-center max-w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F6B026] rounded-xl p-1"
              >
                <div className="mb-4 transition-transform duration-200 group-hover:scale-[1.03]">
                  <ParticipantAvatar
                    participant={champion}
                    sizeClass="h-24 w-24 sm:h-28 sm:w-28"
                    accentRingClass="ring-[#F6B026]/80"
                  />
                </div>
                <h3 className="font-display text-3xl sm:text-4xl font-extrabold text-foreground group-hover:text-[#F6B026] transition-colors leading-tight line-clamp-2 break-words max-w-full">
                  {champion.name}
                </h3>
                {champion.type === "user" &&
                  champion.username &&
                  champion.username !== champion.name && (
                    <span className="font-mono text-xs text-muted-foreground mt-0.5">
                      @{champion.username}
                    </span>
                  )}
              </Link>

              {/* Champion Record */}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2 font-mono text-xs tabular-nums">
                <span className="px-2.5 py-1 rounded-md bg-secondary/90 border border-border text-foreground font-bold">
                  {champion.wins} GY – {champion.losses} V
                  {champion.draws > 0 ? ` – ${champion.draws} D` : ""}
                </span>
                <span className="px-2.5 py-1 rounded-md bg-[#F6B026]/10 border border-[#F6B026]/30 text-[#F6B026] font-bold">
                  {champion.winRate}% győzelmi arány
                </span>
              </div>

              {/* Winning Team Roster */}
              {champion.type === "team" &&
                champion.members &&
                champion.members.length > 0 && (
                  <div className="mt-5 pt-4 border-t border-border/60 w-full">
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      {champion.members.slice(0, 6).map((member) => (
                        <Link
                          key={member.id}
                          to={`/profile/${member.id}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary/80 hover:bg-secondary border border-border/80 text-xs text-foreground/90 hover:text-primary transition-colors max-w-[160px]"
                          title={member.displayName || member.username}
                        >
                          {member.avatarUrl ? (
                            <img
                              src={member.avatarUrl}
                              alt=""
                              className="h-4 w-4 rounded-full object-cover shrink-0"
                            />
                          ) : (
                            <span className="h-4 w-4 rounded-full bg-primary/20 text-primary text-[10px] font-bold flex items-center justify-center shrink-0">
                              {(member.displayName || member.username)
                                .charAt(0)
                                .toUpperCase()}
                            </span>
                          )}
                          <span className="truncate">
                            {member.displayName || member.username}
                          </span>
                        </Link>
                      ))}
                      {champion.members.length > 6 && (
                        <span className="text-xs font-mono text-muted-foreground px-1.5">
                          +{champion.members.length - 6}
                        </span>
                      )}
                    </div>
                  </div>
                )}

              {/* Gold Podium Pedestal Base */}
              <div className="mt-6 w-full h-2 rounded-full bg-[#F6B026]/25 overflow-hidden">
                <div className="h-full w-full bg-[#F6B026]" />
              </div>
            </div>
          </div>

          {/* 2ND PLACE — Runner-up (order-2 on mobile, left col on desktop) */}
          <div className="order-2 lg:order-1">
            {runnerUp ? (
              <div className="rounded-xl border border-slate-400/35 bg-[#101824] p-5 flex flex-col items-center text-center">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-300/10 border border-slate-300/30 text-slate-200 font-mono text-[11px] font-bold uppercase tracking-wider mb-4">
                  <Medal size={13} />
                  2. hely · Ezüst
                </div>

                <Link
                  to={getParticipantLink(runnerUp)}
                  className="group flex flex-col items-center max-w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 rounded-xl p-1"
                >
                  <div className="mb-3 transition-transform duration-200 group-hover:scale-[1.03]">
                    <ParticipantAvatar
                      participant={runnerUp}
                      sizeClass="h-16 w-16 sm:h-20 sm:w-20"
                      accentRingClass="ring-slate-300/70"
                    />
                  </div>
                  <h3 className="font-display text-2xl font-bold text-foreground group-hover:text-slate-200 transition-colors leading-tight line-clamp-2 break-words max-w-full">
                    {runnerUp.name}
                  </h3>
                </Link>

                <div className="mt-3 font-mono text-xs text-muted-foreground tabular-nums">
                  <span className="text-foreground font-semibold">
                    {runnerUp.wins} GY – {runnerUp.losses} V
                  </span>
                  <span className="mx-1.5">·</span>
                  <span>{runnerUp.winRate}%</span>
                </div>

                {runnerUp.type === "team" &&
                  runnerUp.members &&
                  runnerUp.members.length > 0 && (
                    <p className="mt-3 text-xs text-muted-foreground line-clamp-1 max-w-full">
                      {runnerUp.members
                        .slice(0, 5)
                        .map((m) => m.displayName || m.username)
                        .join(", ")}
                    </p>
                  )}

                <div className="mt-5 w-full h-1.5 rounded-full bg-slate-300/20 overflow-hidden">
                  <div className="h-full w-4/5 bg-slate-300/80" />
                </div>
              </div>
            ) : (
              <div className="hidden lg:block" />
            )}
          </div>

          {/* 3RD PLACE — Bronze / Shared 3-4 (order-3 on mobile, right col on desktop) */}
          <div className="order-3 lg:order-3">
            {thirdPlace.length > 0 ? (
              <div className="rounded-xl border border-[#D97736]/35 bg-[#101824] p-5 flex flex-col items-center text-center">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D97736]/15 border border-[#D97736]/35 text-[#E5935B] font-mono text-[11px] font-bold uppercase tracking-wider mb-4">
                  <Award size={13} />
                  {thirdPlace.length > 1
                    ? "3–4. hely · Elődöntősök"
                    : "3. hely · Bronz"}
                </div>

                {thirdPlace.length === 1 ? (
                  <>
                    <Link
                      to={getParticipantLink(thirdPlace[0])}
                      className="group flex flex-col items-center max-w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97736] rounded-xl p-1"
                    >
                      <div className="mb-3 transition-transform duration-200 group-hover:scale-[1.03]">
                        <ParticipantAvatar
                          participant={thirdPlace[0]}
                          sizeClass="h-16 w-16"
                          accentRingClass="ring-[#D97736]/75"
                        />
                      </div>
                      <h3 className="font-display text-2xl font-bold text-foreground group-hover:text-[#E5935B] transition-colors leading-tight line-clamp-2 break-words max-w-full">
                        {thirdPlace[0].name}
                      </h3>
                    </Link>

                    <div className="mt-3 font-mono text-xs text-muted-foreground tabular-nums">
                      <span className="text-foreground font-semibold">
                        {thirdPlace[0].wins} GY – {thirdPlace[0].losses} V
                      </span>
                      <span className="mx-1.5">·</span>
                      <span>{thirdPlace[0].winRate}%</span>
                    </div>

                    {thirdPlace[0].type === "team" &&
                      thirdPlace[0].members &&
                      thirdPlace[0].members.length > 0 && (
                        <p className="mt-3 text-xs text-muted-foreground line-clamp-1 max-w-full">
                          {thirdPlace[0].members
                            .slice(0, 5)
                            .map((m) => m.displayName || m.username)
                            .join(", ")}
                        </p>
                      )}
                  </>
                ) : (
                  <div className="w-full space-y-3">
                    {thirdPlace.slice(0, 2).map((p) => (
                      <Link
                        key={p.id}
                        to={getParticipantLink(p)}
                        className="group flex items-center gap-3 p-2.5 rounded-lg bg-secondary/50 hover:bg-secondary/90 border border-border/70 transition-colors text-left"
                      >
                        <ParticipantAvatar
                          participant={p}
                          sizeClass="h-11 w-11"
                          accentRingClass="ring-[#D97736]/70"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-display text-lg font-bold text-foreground group-hover:text-[#E5935B] truncate leading-tight">
                            {p.name}
                          </p>
                          <p className="font-mono text-xs text-muted-foreground tabular-nums">
                            {p.wins} GY – {p.losses} V · {p.winRate}%
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}

                <div className="mt-5 w-full h-1.5 rounded-full bg-[#D97736]/20 overflow-hidden">
                  <div className="h-full w-3/5 bg-[#D97736]/85" />
                </div>
              </div>
            ) : (
              <div className="hidden lg:block" />
            )}
          </div>
        </div>
      </div>

      {/* Bottom Broadcast Summary Strip (Final Scoreline + Tournament Metrics) */}
      <div className="relative border-t border-border/70 bg-secondary/35 px-5 sm:px-8 py-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Final Match Scoreline */}
          {stats.finalMatch ? (
            <div className="flex flex-wrap items-center gap-3 min-w-0">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded bg-primary/15 border border-primary/30 text-primary shrink-0">
                {tournament.format === "DOUBLE_ELIMINATION"
                  ? "Nagydöntő"
                  : "Döntő"}
              </span>
              <div className="flex items-center gap-2.5 text-sm sm:text-base min-w-0">
                <span
                  className={`font-display font-bold truncate max-w-[140px] sm:max-w-[200px] ${
                    stats.finalMatch.winnerId &&
                    (stats.finalMatch.winnerId ===
                      stats.finalMatch.match.homeTeamId ||
                      stats.finalMatch.winnerId ===
                        stats.finalMatch.match.homeUserId)
                      ? "text-[#F6B026]"
                      : "text-muted-foreground"
                  }`}
                >
                  {stats.finalMatch.homeName}
                </span>

                <span className="font-mono font-bold text-sm px-2.5 py-0.5 rounded bg-background border border-border text-foreground tabular-nums shrink-0">
                  {stats.finalMatch.homeScore ?? "–"} :{" "}
                  {stats.finalMatch.awayScore ?? "–"}
                </span>

                <span
                  className={`font-display font-bold truncate max-w-[140px] sm:max-w-[200px] ${
                    stats.finalMatch.winnerId &&
                    (stats.finalMatch.winnerId ===
                      stats.finalMatch.match.awayTeamId ||
                      stats.finalMatch.winnerId ===
                        stats.finalMatch.match.awayUserId)
                      ? "text-[#F6B026]"
                      : "text-muted-foreground"
                  }`}
                >
                  {stats.finalMatch.awayName}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground uppercase tracking-wider">
              <Trophy size={14} className="text-[#F6B026]" />
              <span>Bajnok mérlege: {stats.championRecord}</span>
            </div>
          )}

          {/* Compact Telemetry Metrics */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-xs text-muted-foreground tabular-nums shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <Users size={14} className="text-primary" />
              <strong className="text-foreground">
                {stats.totalParticipants}
              </strong>{" "}
              {results.isSolo ? "játékos" : "csapat"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Swords size={14} className="text-primary" />
              <strong className="text-foreground">
                {stats.completedMatches}
              </strong>{" "}
              lejátszott meccs
            </span>
            {stats.totalRounds > 0 && (
              <span>
                <strong className="text-foreground">{stats.totalRounds}</strong>{" "}
                forduló
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
