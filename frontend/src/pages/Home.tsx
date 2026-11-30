import { useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Trophy,
  Users,
  Monitor,
  ArrowRight,
  Swords,
  Calendar,
  Tv,
  Medal,
  LogIn,
  ScrollText,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { Button } from "@/components/ui/button";
import { useAppDispatch, useAppSelector } from "../hooks/useRedux";
import { fetchStats } from "../store/slices/statsSlice";
import { Skeleton } from "@/components/ui/skeleton";

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  IN_PROGRESS: {
    label: "Élőben zajlik",
    className: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  REGISTRATION: {
    label: "Nevezés nyitva",
    className: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  COMPLETED: {
    label: "Lezárult",
    className: "bg-primary/15 text-accent border-primary/30",
  },
};

export function HomePage() {
  const { isAuthenticated, user, login } = useAuth();
  const dispatch = useAppDispatch();
  const { data: stats, loading: statsLoading } = useAppSelector(
    (state) => state.stats,
  );

  useEffect(() => {
    dispatch(fetchStats());
    const interval = setInterval(() => {
      dispatch(fetchStats());
    }, 30000);
    return () => clearInterval(interval);
  }, [dispatch]);

  const featuredTournaments = stats?.featuredTournaments || [];
  const spotlightTournament = featuredTournaments[0] || null;
  const secondaryTournaments = featuredTournaments.slice(1, 4);
  const recentMatches = stats?.recentMatches || [];
  const topPlayers = stats?.topPlayers || [];
  const availableComputers = stats?.availableComputers ?? 10;

  const metrics = [
    {
      label: "Aktív versenyek",
      value: stats?.activeTournaments ?? 0,
      to: "/tournaments",
      icon: Trophy,
    },
    {
      label: "Játékosok",
      value: stats?.registeredUsers ?? 0,
      to: "/leaderboards",
      icon: Users,
    },
    {
      label: "Csapatok",
      value: stats?.createdTeams ?? 0,
      to: "/teams",
      icon: Swords,
    },
    {
      label: "Lejátszott meccsek",
      value: stats?.playedMatches ?? 0,
      to: "/tournaments",
      icon: Medal,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl flex flex-col gap-10 pb-16">
      {/* Hero + Live Spotlight */}
      <section className="relative overflow-hidden rounded-2xl border border-border bg-card p-6 sm:p-8 lg:p-10">
        {/* Subtle Pollák Ice-Blue Radial Atmosphere */}
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full opacity-20 blur-3xl"
          style={{
            background:
              "radial-gradient(circle, hsl(var(--primary)) 0%, transparent 70%)",
          }}
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left: Clean Brand Statement & Primary Actions */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <img
                src="/esportlogo.png"
                alt="Pollák Esport címer"
                className="h-11 w-11 object-contain"
              />
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                  Szentesi Pollák Antal Technikum
                </p>
                <p className="text-xs text-muted-foreground">
                  Hivatalos Esport Központ
                </p>
              </div>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-foreground leading-[1.05]">
              {isAuthenticated && user ? (
                <>
                  Szia,{" "}
                  <span className="text-primary">
                    {user.displayName || user.username}
                  </span>
                </>
              ) : (
                <>
                  Pollák <span className="text-primary">Esport</span> Aréna
                </>
              )}
            </h1>

            <p className="max-w-xl text-sm sm:text-base text-muted-foreground leading-relaxed">
              Iskolai bajnokságok, csapatok, ranglisták és a{" "}
              {availableComputers} gépes esport terem foglalása egy helyen.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                asChild
                size="lg"
                className="h-11 px-6 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
              >
                <Link to="/tournaments" className="flex items-center gap-2">
                  <Trophy className="h-4 w-4" />
                  <span>Versenyek</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>

              <Button
                asChild
                variant="outline"
                size="lg"
                className="h-11 px-5 rounded-lg border-border bg-secondary/50 hover:bg-secondary text-foreground font-semibold"
              >
                <Link to="/booking" className="flex items-center gap-2">
                  <Monitor className="h-4 w-4 text-accent" />
                  <span>Gépfoglalás</span>
                </Link>
              </Button>

              {!isAuthenticated && (
                <Button
                  variant="ghost"
                  onClick={login}
                  className="h-11 px-4 text-muted-foreground hover:text-foreground"
                >
                  <LogIn className="h-4 w-4 mr-2" />
                  Bejelentkezés
                </Button>
              )}
            </div>
          </div>

          {/* Right: Live Featured Tournament Spotlight */}
          <div className="lg:col-span-5">
            {statsLoading && !stats ? (
              <div className="rounded-xl border border-border bg-background/60 p-5 space-y-4">
                <Skeleton className="h-36 w-full rounded-lg bg-secondary" />
                <Skeleton className="h-6 w-2/3 bg-secondary" />
                <Skeleton className="h-4 w-1/2 bg-secondary" />
              </div>
            ) : spotlightTournament ? (
              <Link
                to={`/tournaments/${spotlightTournament.id}`}
                className="group block overflow-hidden rounded-xl border border-border/80 bg-background/70 transition-all duration-200 hover:border-primary/60"
              >
                <div className="relative h-40 w-full overflow-hidden bg-secondary">
                  {spotlightTournament.imageUrl ||
                  spotlightTournament.game?.imageUrl ? (
                    <img
                      src={
                        spotlightTournament.imageUrl ||
                        spotlightTournament.game?.imageUrl ||
                        ""
                      }
                      alt={spotlightTournament.name}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <Trophy className="h-10 w-10 text-muted-foreground/30" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-background via-background/30 to-transparent" />

                  {/* Single clean status badge */}
                  <div className="absolute top-3 left-3 flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-md ${
                        STATUS_BADGE[spotlightTournament.status]?.className ||
                        "bg-secondary/90 text-foreground border-border"
                      }`}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-current" />
                      {STATUS_BADGE[spotlightTournament.status]?.label ||
                        spotlightTournament.status}
                    </span>
                    {spotlightTournament.streamUrl && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-500/20 border border-red-500/40 px-2 py-0.5 text-[11px] font-semibold text-red-300 backdrop-blur-md">
                        <Tv className="h-3 w-3" />
                        Élő
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-4 space-y-3">
                  <div>
                    {spotlightTournament.game?.name && (
                      <p className="text-xs font-medium text-accent">
                        {spotlightTournament.game.name}
                      </p>
                    )}
                    <h2 className="font-display text-xl font-bold text-foreground group-hover:text-primary transition-colors line-clamp-1">
                      {spotlightTournament.name}
                    </h2>
                  </div>

                  <div className="flex items-center justify-between text-xs text-muted-foreground pt-2 border-t border-border/60">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-primary" />
                      {new Date(
                        spotlightTournament.startDate,
                      ).toLocaleDateString("hu-HU", {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                    <span className="flex items-center gap-1.5 font-mono">
                      <Users className="h-3.5 w-3.5 text-primary" />
                      {spotlightTournament._count?.entries ?? 0} /{" "}
                      {spotlightTournament.maxTeams}
                    </span>
                    <span className="font-semibold text-primary flex items-center gap-1">
                      Megnyitás
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </div>
              </Link>
            ) : (
              <div className="rounded-xl border border-border bg-background/60 p-6 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    Esport Terem nyitva
                  </span>
                  <h2 className="font-display text-2xl font-bold text-foreground">
                    {availableComputers} gép elérhető
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Foglalj gépet edzéshez vagy közös játékhoz az iskola esport
                    termében.
                  </p>
                </div>
                <Button asChild variant="secondary" className="w-full">
                  <Link to="/booking">Időpont foglalása</Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Compact Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-border/70 rounded-xl border border-border bg-card overflow-hidden">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <Link
              key={m.label}
              to={m.to}
              className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-secondary/40"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="font-mono text-2xl font-bold text-foreground tabular-nums leading-tight group-hover:text-primary transition-colors">
                  {statsLoading && !stats ? "–" : m.value.toLocaleString("hu-HU")}
                </div>
                <div className="text-xs text-muted-foreground truncate">
                  {m.label}
                </div>
              </div>
            </Link>
          );
        })}
      </section>

      {/* Main Live Hub Grid: Recent Matches & Tournaments + Top Players */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Recent Results & More Tournaments */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          {/* Secondary Tournaments if more than 1 exist */}
          {secondaryTournaments.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-foreground">
                  További versenyek
                </h2>
                <Link
                  to="/tournaments"
                  className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
                >
                  Összes verseny
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {secondaryTournaments.map((t) => {
                  const badge = STATUS_BADGE[t.status];
                  return (
                    <Link
                      key={t.id}
                      to={`/tournaments/${t.id}`}
                      className="group flex items-center gap-4 rounded-xl border border-border bg-card p-3.5 transition-all hover:border-primary/50"
                    >
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-secondary">
                        {t.imageUrl || t.game?.imageUrl ? (
                          <img
                            src={t.imageUrl || t.game?.imageUrl || ""}
                            alt={t.name}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center">
                            <Trophy className="h-6 w-6 text-muted-foreground/40" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-0.5">
                          {t.game?.name && (
                            <span className="text-[11px] font-medium text-accent truncate">
                              {t.game.name}
                            </span>
                          )}
                          {badge && (
                            <span className="text-[10px] font-semibold text-muted-foreground">
                              • {badge.label}
                            </span>
                          )}
                        </div>
                        <h3 className="font-display text-base font-bold text-foreground group-hover:text-primary transition-colors truncate">
                          {t.name}
                        </h3>
                        <p className="text-xs text-muted-foreground font-mono mt-0.5">
                          {t._count?.entries ?? 0}/{t.maxTeams} fő •{" "}
                          {new Date(t.startDate).toLocaleDateString("hu-HU", {
                            month: "short",
                            day: "numeric",
                          })}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* Latest Match Results */}
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border/70">
              <h2 className="font-display text-lg font-bold text-foreground flex items-center gap-2">
                <Swords className="h-4 w-4 text-primary" />
                Legutóbbi eredmények
              </h2>
              <Link
                to="/tournaments"
                className="text-xs font-semibold text-muted-foreground hover:text-primary transition-colors"
              >
                Bajnokságok →
              </Link>
            </div>

            {recentMatches.length > 0 ? (
              <div className="divide-y divide-border/50">
                {recentMatches.map((m) => {
                  const homeName =
                    m.homeUser?.displayName ||
                    m.homeUser?.username ||
                    m.homeTeam?.name ||
                    "TBD";
                  const awayName =
                    m.awayUser?.displayName ||
                    m.awayUser?.username ||
                    m.awayTeam?.name ||
                    "TBD";
                  const homeWon = Boolean(
                    (m.winnerId && m.winnerId === m.homeTeam?.id) ||
                      (m.winnerUserId && m.winnerUserId === m.homeUser?.id),
                  );
                  const awayWon = Boolean(
                    (m.winnerId && m.winnerId === m.awayTeam?.id) ||
                      (m.winnerUserId && m.winnerUserId === m.awayUser?.id),
                  );

                  return (
                    <Link
                      key={m.id}
                      to={
                        m.tournament?.id
                          ? `/tournaments/${m.tournament.id}`
                          : "/tournaments"
                      }
                      className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-secondary/40 transition-colors"
                    >
                      <div className="min-w-0 flex-1 flex items-center gap-3">
                        <span
                          className={`truncate text-sm ${
                            homeWon
                              ? "font-bold text-foreground"
                              : "text-muted-foreground"
                          }`}
                        >
                          {homeName}
                        </span>
                        <span className="shrink-0 rounded bg-secondary px-2.5 py-0.5 font-mono text-xs font-bold text-foreground">
                          {m.homeScore ?? 0} – {m.awayScore ?? 0}
                        </span>
                        <span
                          className={`truncate text-sm ${
                            awayWon
                              ? "font-bold text-foreground"
                              : "text-muted-foreground"
                          }`}
                        >
                          {awayName}
                        </span>
                      </div>
                      {m.tournament && (
                        <span className="hidden sm:inline-block shrink-0 text-xs text-muted-foreground truncate max-w-[180px]">
                          {m.tournament.name}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="px-5 py-10 text-center text-sm text-muted-foreground">
                Még nincsenek lejátszott mérkőzések.
              </div>
            )}
          </div>
        </div>

        {/* Right: Top 3 Leaderboard + Quick Links */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border/70">
              <h2 className="font-display text-lg font-bold text-foreground flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-400" />
                Top játékosok
              </h2>
              <Link
                to="/leaderboards"
                className="text-xs font-semibold text-muted-foreground hover:text-primary transition-colors"
              >
                Teljes lista →
              </Link>
            </div>

            {topPlayers.length > 0 ? (
              <div className="divide-y divide-border/50">
                {topPlayers.map((player, idx) => (
                  <Link
                    key={player.id}
                    to={`/profile/${player.id}`}
                    className="flex items-center gap-3 px-5 py-3.5 hover:bg-secondary/40 transition-colors"
                  >
                    <span
                      className={`w-5 text-center font-mono text-sm font-bold ${
                        idx === 0
                          ? "text-amber-400"
                          : idx === 1
                            ? "text-slate-300"
                            : "text-amber-600"
                      }`}
                    >
                      {idx + 1}.
                    </span>
                    <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-secondary border border-border flex items-center justify-center text-xs font-bold text-foreground">
                      {player.avatarUrl ? (
                        <img
                          src={player.avatarUrl}
                          alt={player.displayName || player.username}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        (player.displayName || player.username)
                          .charAt(0)
                          .toUpperCase()
                      )}
                    </div>
                    <span className="flex-1 truncate text-sm font-medium text-foreground">
                      {player.displayName || player.username}
                    </span>
                    <span className="font-mono text-xs font-semibold text-primary">
                      {player.elo} ELO
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="px-5 py-8 text-center text-sm text-muted-foreground">
                Még nincs rangsor adat.
              </div>
            )}
          </div>

          {/* Compact Community & Room Card */}
          <div className="rounded-xl border border-border bg-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-foreground">
                  Pollák Discord
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Csapatkereső, meccsértesítők és szervezők
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Button
                asChild
                size="sm"
                className="flex-1 bg-[#5865F2] hover:bg-[#4752C4] text-white font-semibold"
              >
                <a
                  href="https://discord.gg/BsAz7YqjWx"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Csatlakozás
                </a>
              </Button>
              <Button
                asChild
                size="sm"
                variant="outline"
                className="border-border bg-secondary/50 hover:bg-secondary text-foreground"
              >
                <Link to="/rules" className="flex items-center gap-1.5">
                  <ScrollText className="h-3.5 w-3.5" />
                  Házirend
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
