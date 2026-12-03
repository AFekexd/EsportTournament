import type { Match, Tournament } from "../types";

export interface ParticipantMember {
  id: string;
  username: string;
  displayName?: string;
  avatarUrl?: string;
}

export interface RankedParticipant {
  id: string;
  type: "team" | "user";
  name: string;
  username?: string;
  avatarUrl?: string;
  members?: ParticipantMember[];
  rank: number;
  rankLabel: string; // e.g., "1.", "2.", "3.", "3–4.", "5–8."
  wins: number;
  losses: number;
  draws: number;
  played: number;
  points: number;
  scoreFor: number;
  scoreAgainst: number;
  scoreDiff: number;
  winRate: number;
  eliminatedRound?: number;
  seed?: number;
}

export interface FinalMatchSummary {
  match: Match;
  homeName: string;
  awayName: string;
  homeAvatar?: string;
  awayAvatar?: string;
  homeScore: number | null;
  awayScore: number | null;
  winnerId?: string;
}

export interface TournamentSummaryStats {
  totalMatches: number;
  completedMatches: number;
  totalParticipants: number;
  totalRounds: number;
  championWinRate: number;
  championRecord: string;
  isUndefeatedChampion: boolean;
  finalMatch: FinalMatchSummary | null;
}

export interface TournamentResults {
  hasResults: boolean;
  isSolo: boolean;
  champion: RankedParticipant | null;
  runnerUp: RankedParticipant | null;
  thirdPlace: RankedParticipant[]; // 1 entry if explicit 3rd, up to 2 if shared 3rd-4th
  rankings: RankedParticipant[];
  stats: TournamentSummaryStats;
}

interface MutableParticipant {
  id: string;
  type: "team" | "user";
  name: string;
  username?: string;
  avatarUrl?: string;
  members?: ParticipantMember[];
  wins: number;
  losses: number;
  draws: number;
  played: number;
  points: number;
  scoreFor: number;
  scoreAgainst: number;
  highestRound: number;
  highestLowerRound: number;
  eliminatedRound?: number;
  seed?: number;
}

function getMatchParticipantIds(match: Match, isSolo: boolean) {
  const homeId = isSolo ? match.homeUserId : match.homeTeamId;
  const awayId = isSolo ? match.awayUserId : match.awayTeamId;
  const winnerId = isSolo ? match.winnerUserId : match.winnerId;
  return { homeId, awayId, winnerId };
}

function getLoserId(
  homeId?: string | null,
  awayId?: string | null,
  winnerId?: string | null,
): string | null {
  if (!winnerId || !homeId || !awayId) return null;
  if (winnerId === homeId) return awayId;
  if (winnerId === awayId) return homeId;
  return null;
}

export function computeTournamentResults(
  tournament: Tournament,
): TournamentResults {
  const teamSize = tournament.teamSize ?? tournament.game?.teamSize ?? 1;
  const matches = tournament.matches ?? [];
  const entries = tournament.entries ?? [];

  // Infer solo vs team robustly
  const hasUserMatch = matches.some((m) => m.homeUserId || m.awayUserId);
  const hasTeamMatch = matches.some((m) => m.homeTeamId || m.awayTeamId);
  const isSolo = hasTeamMatch ? false : hasUserMatch ? true : teamSize === 1;

  const participantMap = new Map<string, MutableParticipant>();

  const ensureParticipant = (
    id: string,
    type: "team" | "user",
    name: string,
    avatarUrl?: string,
    username?: string,
    members?: ParticipantMember[],
    seed?: number,
  ) => {
    const existing = participantMap.get(id);
    if (existing) {
      if (!existing.avatarUrl && avatarUrl) existing.avatarUrl = avatarUrl;
      if (!existing.members?.length && members?.length) existing.members = members;
      if (existing.seed === undefined && seed !== undefined) existing.seed = seed;
      return existing;
    }
    const created: MutableParticipant = {
      id,
      type,
      name,
      username,
      avatarUrl,
      members,
      wins: 0,
      losses: 0,
      draws: 0,
      played: 0,
      points: 0,
      scoreFor: 0,
      scoreAgainst: 0,
      highestRound: 0,
      highestLowerRound: 0,
      seed,
    };
    participantMap.set(id, created);
    return created;
  };

  // 1. Seed map from entries
  for (const entry of entries) {
    if (!isSolo && entry.team) {
      const roster: ParticipantMember[] =
        (entry as any).participants?.length > 0
          ? (entry as any).participants
          : (entry.team.members ?? [])
              .map((m) => m.user)
              .filter(Boolean) as ParticipantMember[];

      ensureParticipant(
        entry.team.id,
        "team",
        entry.team.name,
        entry.team.logoUrl,
        undefined,
        roster,
        entry.seed,
      );
    } else if (isSolo && entry.user) {
      ensureParticipant(
        entry.user.id,
        "user",
        entry.user.displayName || entry.user.username,
        entry.user.avatarUrl,
        entry.user.username,
        undefined,
        entry.seed,
      );
    }
  }

  // 2. Also ensure any participant appearing in matches is tracked & accumulate match stats
  const realCompletedMatches: Match[] = [];
  let maxRoundAll = 0;

  for (const match of matches) {
    if (match.round > maxRoundAll) maxRoundAll = match.round;

    if (!isSolo) {
      if (match.homeTeam) {
        ensureParticipant(
          match.homeTeam.id,
          "team",
          match.homeTeam.name,
          match.homeTeam.logoUrl,
        );
      }
      if (match.awayTeam) {
        ensureParticipant(
          match.awayTeam.id,
          "team",
          match.awayTeam.name,
          match.awayTeam.logoUrl,
        );
      }
    } else {
      if (match.homeUser) {
        ensureParticipant(
          match.homeUser.id,
          "user",
          match.homeUser.displayName || match.homeUser.username,
          match.homeUser.avatarUrl,
          match.homeUser.username,
        );
      }
      if (match.awayUser) {
        ensureParticipant(
          match.awayUser.id,
          "user",
          match.awayUser.displayName || match.awayUser.username,
          match.awayUser.avatarUrl,
          match.awayUser.username,
        );
      }
    }

    const { homeId, awayId, winnerId } = getMatchParticipantIds(match, isSolo);

    if (homeId) {
      const hp = participantMap.get(homeId);
      if (hp) {
        if (match.bracketType === "LOWER") {
          hp.highestLowerRound = Math.max(hp.highestLowerRound, match.round);
        } else {
          hp.highestRound = Math.max(hp.highestRound, match.round);
        }
      }
    }
    if (awayId) {
      const ap = participantMap.get(awayId);
      if (ap) {
        if (match.bracketType === "LOWER") {
          ap.highestLowerRound = Math.max(ap.highestLowerRound, match.round);
        } else {
          ap.highestRound = Math.max(ap.highestRound, match.round);
        }
      }
    }

    // Only count real (non-BYE) completed matches in W/L statistics
    if (match.status === "COMPLETED" && homeId && awayId) {
      realCompletedMatches.push(match);
      const hp = participantMap.get(homeId);
      const ap = participantMap.get(awayId);
      if (!hp || !ap) continue;

      hp.played++;
      ap.played++;

      const hScore = match.homeScore ?? 0;
      const aScore = match.awayScore ?? 0;
      hp.scoreFor += hScore;
      hp.scoreAgainst += aScore;
      ap.scoreFor += aScore;
      ap.scoreAgainst += hScore;

      if (winnerId === homeId) {
        hp.wins++;
        hp.points += 3;
        ap.losses++;
        ap.eliminatedRound = Math.max(ap.eliminatedRound ?? 0, match.round);
      } else if (winnerId === awayId) {
        ap.wins++;
        ap.points += 3;
        hp.losses++;
        hp.eliminatedRound = Math.max(hp.eliminatedRound ?? 0, match.round);
      } else {
        hp.draws++;
        hp.points += 1;
        ap.draws++;
        ap.points += 1;
      }
    }
  }

  const toRanked = (
    p: MutableParticipant,
    rank: number,
    rankLabel: string,
  ): RankedParticipant => ({
    id: p.id,
    type: p.type,
    name: p.name,
    username: p.username,
    avatarUrl: p.avatarUrl,
    members: p.members,
    rank,
    rankLabel,
    wins: p.wins,
    losses: p.losses,
    draws: p.draws,
    played: p.played,
    points: p.points,
    scoreFor: p.scoreFor,
    scoreAgainst: p.scoreAgainst,
    scoreDiff: p.scoreFor - p.scoreAgainst,
    winRate: p.played > 0 ? Math.round((p.wins / p.played) * 100) : 0,
    eliminatedRound: p.eliminatedRound,
    seed: p.seed,
  });

  const buildFinalSummary = (finalMatch: Match | null): FinalMatchSummary | null => {
    if (!finalMatch) return null;
    const { homeId, awayId, winnerId } = getMatchParticipantIds(finalMatch, isSolo);
    const hp = homeId ? participantMap.get(homeId) : undefined;
    const ap = awayId ? participantMap.get(awayId) : undefined;
    return {
      match: finalMatch,
      homeName: hp?.name ?? "Ismeretlen",
      awayName: ap?.name ?? "Ismeretlen",
      homeAvatar: hp?.avatarUrl,
      awayAvatar: ap?.avatarUrl,
      homeScore: finalMatch.homeScore ?? null,
      awayScore: finalMatch.awayScore ?? null,
      winnerId: winnerId ?? undefined,
    };
  };

  let champion: RankedParticipant | null = null;
  let runnerUp: RankedParticipant | null = null;
  let thirdPlace: RankedParticipant[] = [];
  let rankings: RankedParticipant[] = [];
  let finalMatchObj: Match | null = null;

  const isLeagueFormat =
    tournament.format === "ROUND_ROBIN" || tournament.format === "SWISS";

  if (isLeagueFormat) {
    const sorted = Array.from(participantMap.values()).sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.wins !== a.wins) return b.wins - a.wins;
      const diffA = a.scoreFor - a.scoreAgainst;
      const diffB = b.scoreFor - b.scoreAgainst;
      if (diffB !== diffA) return diffB - diffA;
      if (b.scoreFor !== a.scoreFor) return b.scoreFor - a.scoreFor;
      return a.played - b.played;
    });

    if (realCompletedMatches.length > 0 && sorted.length > 0) {
      rankings = sorted.map((p, idx) => toRanked(p, idx + 1, `${idx + 1}.`));
      champion = rankings[0] ?? null;
      runnerUp = rankings[1] ?? null;
      thirdPlace = rankings[2] ? [rankings[2]] : [];
    }
  } else if (tournament.format === "DOUBLE_ELIMINATION") {
    const grandFinals = matches
      .filter((m) => m.bracketType === "GRAND_FINAL")
      .sort((a, b) => b.round - a.round);

    finalMatchObj =
      grandFinals.find((m) => m.status === "COMPLETED") ??
      grandFinals[0] ??
      null;

    const placedIds = new Set<string>();

    if (finalMatchObj && finalMatchObj.status === "COMPLETED") {
      const { homeId, awayId, winnerId } = getMatchParticipantIds(
        finalMatchObj,
        isSolo,
      );
      const loserId = getLoserId(homeId, awayId, winnerId);

      if (winnerId && participantMap.has(winnerId)) {
        champion = toRanked(participantMap.get(winnerId)!, 1, "1.");
        placedIds.add(winnerId);
        rankings.push(champion);
      }
      if (loserId && participantMap.has(loserId)) {
        runnerUp = toRanked(participantMap.get(loserId)!, 2, "2.");
        placedIds.add(loserId);
        rankings.push(runnerUp);
      }
    }

    // 3rd place = loser of Lower Bracket Final
    const lowerMatches = matches
      .filter((m) => m.bracketType === "LOWER" && m.status === "COMPLETED")
      .sort((a, b) => b.round - a.round);

    if (lowerMatches.length > 0) {
      const lbFinal = lowerMatches[0];
      const { homeId, awayId, winnerId } = getMatchParticipantIds(
        lbFinal,
        isSolo,
      );
      const lbLoserId = getLoserId(homeId, awayId, winnerId);
      if (lbLoserId && !placedIds.has(lbLoserId) && participantMap.has(lbLoserId)) {
        const third = toRanked(participantMap.get(lbLoserId)!, 3, "3.");
        thirdPlace = [third];
        placedIds.add(lbLoserId);
        rankings.push(third);
      }
    }

    // Remaining participants sorted by lower round, upper round, wins, score diff
    const remaining = Array.from(participantMap.values())
      .filter((p) => !placedIds.has(p.id))
      .sort((a, b) => {
        if (b.highestLowerRound !== a.highestLowerRound) {
          return b.highestLowerRound - a.highestLowerRound;
        }
        if (b.highestRound !== a.highestRound) {
          return b.highestRound - a.highestRound;
        }
        if (b.wins !== a.wins) return b.wins - a.wins;
        return b.scoreFor - b.scoreAgainst - (a.scoreFor - a.scoreAgainst);
      });

    let nextRank = rankings.length + 1;
    for (const p of remaining) {
      rankings.push(toRanked(p, nextRank, `${nextRank}.`));
      nextRank++;
    }
  } else {
    // SINGLE_ELIMINATION (and any fallback elimination bracket)
    const upperMatches = matches.filter((m) => m.bracketType !== "LOWER");
    const maxRound = upperMatches.reduce(
      (max, m) => Math.max(max, m.round),
      0,
    );
    const maxRoundMatches = upperMatches
      .filter((m) => m.round === maxRound)
      .sort((a, b) => a.position - b.position);

    finalMatchObj =
      maxRoundMatches.find((m) => m.position === 1) ??
      maxRoundMatches[0] ??
      null;

    const bronzeMatch =
      maxRoundMatches.length > 1
        ? maxRoundMatches.find((m) => m.id !== finalMatchObj?.id) ?? null
        : null;

    const placedIds = new Set<string>();

    if (finalMatchObj && finalMatchObj.status === "COMPLETED") {
      const { homeId, awayId, winnerId } = getMatchParticipantIds(
        finalMatchObj,
        isSolo,
      );
      const loserId = getLoserId(homeId, awayId, winnerId);

      if (winnerId && participantMap.has(winnerId)) {
        champion = toRanked(participantMap.get(winnerId)!, 1, "1.");
        placedIds.add(winnerId);
        rankings.push(champion);
      }
      if (loserId && participantMap.has(loserId)) {
        runnerUp = toRanked(participantMap.get(loserId)!, 2, "2.");
        placedIds.add(loserId);
        rankings.push(runnerUp);
      }
    }

    // Explicit 3rd place match if present
    if (bronzeMatch && bronzeMatch.status === "COMPLETED") {
      const { homeId, awayId, winnerId } = getMatchParticipantIds(
        bronzeMatch,
        isSolo,
      );
      const loserId = getLoserId(homeId, awayId, winnerId);
      if (winnerId && !placedIds.has(winnerId) && participantMap.has(winnerId)) {
        const third = toRanked(participantMap.get(winnerId)!, 3, "3.");
        thirdPlace = [third];
        placedIds.add(winnerId);
        rankings.push(third);
      }
      if (loserId && !placedIds.has(loserId) && participantMap.has(loserId)) {
        const fourth = toRanked(participantMap.get(loserId)!, 4, "4.");
        placedIds.add(loserId);
        rankings.push(fourth);
      }
    } else if (maxRound >= 2) {
      // Semifinal losers share 3rd–4th place
      const semiMatches = upperMatches.filter(
        (m) => m.round === maxRound - 1 && m.status === "COMPLETED",
      );
      const semiLosers: MutableParticipant[] = [];
      for (const sm of semiMatches) {
        const { homeId, awayId, winnerId } = getMatchParticipantIds(sm, isSolo);
        const loserId = getLoserId(homeId, awayId, winnerId);
        if (loserId && !placedIds.has(loserId) && participantMap.has(loserId)) {
          semiLosers.push(participantMap.get(loserId)!);
        }
      }
      semiLosers.sort((a, b) => {
        if (b.wins !== a.wins) return b.wins - a.wins;
        return b.scoreFor - b.scoreAgainst - (a.scoreFor - a.scoreAgainst);
      });

      const label = semiLosers.length > 1 ? "3–4." : "3.";
      for (const sl of semiLosers) {
        const ranked = toRanked(sl, 3, label);
        thirdPlace.push(ranked);
        placedIds.add(sl.id);
        rankings.push(ranked);
      }
    }

    // Group remaining participants by deepest round reached
    const remaining = Array.from(participantMap.values())
      .filter((p) => !placedIds.has(p.id))
      .sort((a, b) => {
        if (b.highestRound !== a.highestRound) {
          return b.highestRound - a.highestRound;
        }
        if (b.wins !== a.wins) return b.wins - a.wins;
        return b.scoreFor - b.scoreAgainst - (a.scoreFor - a.scoreAgainst);
      });

    // Assign tiered rank labels (e.g. "5–8.", "9–16.") when multiple share an elimination round
    let cursor = rankings.length + 1;
    let i = 0;
    while (i < remaining.length) {
      const roundKey = remaining[i].highestRound;
      let j = i;
      while (j < remaining.length && remaining[j].highestRound === roundKey) {
        j++;
      }
      const groupSize = j - i;
      const startRank = cursor;
      const endRank = cursor + groupSize - 1;
      const label = groupSize > 1 ? `${startRank}–${endRank}.` : `${startRank}.`;
      for (let k = i; k < j; k++) {
        rankings.push(toRanked(remaining[k], startRank, label));
      }
      cursor = endRank + 1;
      i = j;
    }
  }

  const hasResults = Boolean(champion);
  const totalParticipants = Math.max(
    participantMap.size,
    tournament.participantsCount ?? entries.length,
  );

  return {
    hasResults,
    isSolo,
    champion,
    runnerUp,
    thirdPlace,
    rankings,
    stats: {
      totalMatches: matches.filter((m) => {
        const { homeId, awayId } = getMatchParticipantIds(m, isSolo);
        return Boolean(homeId && awayId);
      }).length,
      completedMatches: realCompletedMatches.length,
      totalParticipants,
      totalRounds: maxRoundAll,
      championWinRate: champion?.winRate ?? 0,
      championRecord: champion
        ? `${champion.wins} GY – ${champion.losses} V${champion.draws > 0 ? ` – ${champion.draws} D` : ""}`
        : "—",
      isUndefeatedChampion: Boolean(
        champion && champion.played > 0 && champion.losses === 0,
      ),
      finalMatch: buildFinalSummary(finalMatchObj),
    },
  };
}
