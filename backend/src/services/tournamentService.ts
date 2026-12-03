import prisma from '../lib/prisma.js';
import { ApiError } from '../middleware/errorHandler.js';
import { UserRole, TournamentStatus } from '../utils/enums.js';

interface RegistrationData {
    tournamentId: string;
    userId?: string;
    teamId?: string;
    memberIds?: string[];
    registrantUser: any; // Authenticated user
}

export interface ResolvedParticipantSummary {
    id: string;
    name: string;
    type: 'team' | 'user';
    avatarUrl?: string | null;
}

export interface ResolvedTournamentOutcome {
    winner: ResolvedParticipantSummary | null;
    runnerUp: ResolvedParticipantSummary | null;
    finalScore: { homeScore: number | null; awayScore: number | null } | null;
}

export function resolveTournamentOutcomeFromMatches(
    format: string,
    matches: Array<{
        round: number;
        position: number;
        bracketType?: string | null;
        homeTeamId?: string | null;
        awayTeamId?: string | null;
        winnerId?: string | null;
        homeUserId?: string | null;
        awayUserId?: string | null;
        winnerUserId?: string | null;
        homeScore?: number | null;
        awayScore?: number | null;
        winner?: { id: string; name: string; logoUrl?: string | null } | null;
        winnerUser?: { id: string; username: string; displayName?: string | null; avatarUrl?: string | null } | null;
        homeTeam?: { id: string; name: string; logoUrl?: string | null } | null;
        awayTeam?: { id: string; name: string; logoUrl?: string | null } | null;
        homeUser?: { id: string; username: string; displayName?: string | null; avatarUrl?: string | null } | null;
        awayUser?: { id: string; username: string; displayName?: string | null; avatarUrl?: string | null } | null;
    }>
): ResolvedTournamentOutcome {
    if (!matches || matches.length === 0) {
        return { winner: null, runnerUp: null, finalScore: null };
    }

    if (format === 'ROUND_ROBIN' || format === 'SWISS') {
        const table = new Map<
            string,
            { id: string; name: string; type: 'team' | 'user'; avatarUrl?: string | null; points: number; wins: number; scoreDiff: number }
        >();

        const touch = (id: string, name: string, type: 'team' | 'user', avatarUrl?: string | null) => {
            if (!table.has(id)) {
                table.set(id, { id, name, type, avatarUrl, points: 0, wins: 0, scoreDiff: 0 });
            }
            return table.get(id)!;
        };

        for (const m of matches) {
            const isSolo = Boolean(m.homeUserId || m.awayUserId);
            const hId = isSolo ? m.homeUserId : m.homeTeamId;
            const aId = isSolo ? m.awayUserId : m.awayTeamId;
            const wId = isSolo ? m.winnerUserId : m.winnerId;
            if (!hId || !aId) continue;

            const h = touch(
                hId,
                isSolo ? (m.homeUser?.displayName || m.homeUser?.username || 'Ismeretlen') : (m.homeTeam?.name || 'Ismeretlen'),
                isSolo ? 'user' : 'team',
                isSolo ? m.homeUser?.avatarUrl : m.homeTeam?.logoUrl
            );
            const a = touch(
                aId,
                isSolo ? (m.awayUser?.displayName || m.awayUser?.username || 'Ismeretlen') : (m.awayTeam?.name || 'Ismeretlen'),
                isSolo ? 'user' : 'team',
                isSolo ? m.awayUser?.avatarUrl : m.awayTeam?.logoUrl
            );

            const hs = m.homeScore ?? 0;
            const as = m.awayScore ?? 0;
            h.scoreDiff += hs - as;
            a.scoreDiff += as - hs;

            if (wId === hId) {
                h.points += 3;
                h.wins += 1;
            } else if (wId === aId) {
                a.points += 3;
                a.wins += 1;
            } else {
                h.points += 1;
                a.points += 1;
            }
        }

        const sorted = Array.from(table.values()).sort((a, b) => {
            if (b.points !== a.points) return b.points - a.points;
            if (b.wins !== a.wins) return b.wins - a.wins;
            return b.scoreDiff - a.scoreDiff;
        });

        const top = sorted[0];
        const second = sorted[1];

        return {
            winner: top ? { id: top.id, name: top.name, type: top.type, avatarUrl: top.avatarUrl } : null,
            runnerUp: second ? { id: second.id, name: second.name, type: second.type, avatarUrl: second.avatarUrl } : null,
            finalScore: null,
        };
    }

    const gf = matches
        .filter((m) => m.bracketType === 'GRAND_FINAL')
        .sort((a, b) => b.round - a.round)[0];

    const upper = matches
        .filter((m) => m.bracketType !== 'LOWER')
        .sort((a, b) => (b.round !== a.round ? b.round - a.round : a.position - b.position));

    const finalMatch = gf ?? upper[0];
    if (!finalMatch) {
        return { winner: null, runnerUp: null, finalScore: null };
    }

    let winner: ResolvedParticipantSummary | null = null;
    let runnerUp: ResolvedParticipantSummary | null = null;

    if (finalMatch.winner) {
        winner = {
            id: finalMatch.winner.id,
            name: finalMatch.winner.name,
            type: 'team',
            avatarUrl: finalMatch.winner.logoUrl,
        };
        const loserTeam =
            finalMatch.winner.id === finalMatch.homeTeamId ? finalMatch.awayTeam : finalMatch.homeTeam;
        if (loserTeam) {
            runnerUp = {
                id: loserTeam.id,
                name: loserTeam.name,
                type: 'team',
                avatarUrl: loserTeam.logoUrl,
            };
        }
    } else if (finalMatch.winnerUser) {
        winner = {
            id: finalMatch.winnerUser.id,
            name: finalMatch.winnerUser.displayName || finalMatch.winnerUser.username,
            type: 'user',
            avatarUrl: finalMatch.winnerUser.avatarUrl,
        };
        const loserUser =
            finalMatch.winnerUser.id === finalMatch.homeUserId ? finalMatch.awayUser : finalMatch.homeUser;
        if (loserUser) {
            runnerUp = {
                id: loserUser.id,
                name: loserUser.displayName || loserUser.username,
                type: 'user',
                avatarUrl: loserUser.avatarUrl,
            };
        }
    }

    const finalScore =
        finalMatch.homeScore !== null &&
        finalMatch.homeScore !== undefined &&
        finalMatch.awayScore !== null &&
        finalMatch.awayScore !== undefined
            ? { homeScore: finalMatch.homeScore, awayScore: finalMatch.awayScore }
            : null;

    return { winner, runnerUp, finalScore };
}

export const tournamentService = {
    async deleteBracket(tournamentId: string) {
        return await prisma.match.deleteMany({
            where: { tournamentId }
        });
    },

    async register(data: RegistrationData) {
        const { tournamentId, userId, teamId, memberIds, registrantUser } = data;

        // Transaction to ensure data consistency
        return await prisma.$transaction(async (tx) => {
            const tournament = await tx.tournament.findUnique({
                where: { id: tournamentId },
                include: { _count: { select: { entries: true } }, entries: true, game: true }
            });

            if (!tournament) throw new ApiError('Verseny nem található', 404, 'NOT_FOUND');

            if (tournament.status !== TournamentStatus.REGISTRATION) {
                // Allow admins to override? For now, stick to strict rules or check permission before calling service
                if (![UserRole.ADMIN, UserRole.ORGANIZER].includes(registrantUser.role)) {
                    throw new ApiError('A versenyre jelenleg nem lehet regisztrálni', 400, 'REGISTRATION_CLOSED');
                }
            }

            if (new Date() > tournament.registrationDeadline && ![UserRole.ADMIN, UserRole.ORGANIZER].includes(registrantUser.role)) {
                throw new ApiError('A verseny befejezve', 400, 'DEADLINE_PASSED');
            }

            // Determine tournament type and size
            const teamSize = tournament.teamSize ?? tournament.game?.teamSize ?? 1;
            const isSolo = teamSize === 1;

            // Check capacity
            let currentCount = tournament._count.entries;
            if (!isSolo) {
                const uniqueTeams = new Set(tournament.entries.map(e => e.teamId).filter(Boolean));
                currentCount = uniqueTeams.size;
            } else {
                currentCount = tournament.entries.length;
            }

            if (currentCount >= tournament.maxTeams) {
                throw new ApiError('A verseny megtelt', 400, 'TOURNAMENT_FULL');
            }

            let entryData: any = {
                tournamentId: tournament.id,
                registeredAt: new Date(),
            };

            if (isSolo) {
                // --- SOLO LOGIC ---
                let targetUser = registrantUser;
                // If admin is registering someone else
                if (userId && userId !== registrantUser.id) {
                    if (![UserRole.ADMIN, UserRole.ORGANIZER].includes(registrantUser.role)) {
                        throw new ApiError('Csak szervezők regisztrálhatnak más felhasználókat', 403, 'FORBIDDEN');
                    }
                    targetUser = await tx.user.findUnique({ where: { id: userId } });
                    if (!targetUser) throw new ApiError('A célszemély nem található', 404, 'TARGET_USER_NOT_FOUND');
                }

                // Check duplicate
                const existingEntry = await tx.tournamentEntry.findUnique({
                    where: { tournamentId_userId: { tournamentId: tournament.id, userId: targetUser.id } },
                });
                if (existingEntry) throw new ApiError('Ez a felhasználó már regisztrált', 400, 'ALREADY_REGISTERED');

                // Check rank
                if (tournament.requireRank) {
                    const userRank = await tx.userRank.findUnique({
                        where: { userId_gameId: { userId: targetUser.id, gameId: tournament.gameId } }
                    });
                    if (!userRank) {
                        throw new ApiError(`${targetUser.displayName || targetUser.username} nem rendelkezik ranggal ebben a játékban.`, 400, 'RANK_REQUIRED');
                    }
                }

                entryData.userId = targetUser.id;
                entryData.seed = targetUser.elo;
                entryData.participants = { connect: [{ id: targetUser.id }] };

            } else {
                // --- TEAM LOGIC ---
                if (!teamId) throw new ApiError('Csapat azonosító szükséges', 400, 'MISSING_TEAM_ID');

                const team = await tx.team.findUnique({
                    where: { id: teamId },
                    include: { members: { include: { user: true } } }
                });
                if (!team) throw new ApiError('Csapat nem található', 404, 'TEAM_NOT_FOUND');

                // Captain check
                if (team.ownerId !== registrantUser.id && ![UserRole.ADMIN, UserRole.ORGANIZER].includes(registrantUser.role)) {
                    throw new ApiError('Csak a csapatkapitány regisztrálhat', 403, 'NOT_CAPTAIN');
                }

                // Member validation
                if (!memberIds || memberIds.length !== teamSize) {
                    throw new ApiError(`Pontosan ${teamSize} tagot válassz ki.`, 400, 'INVALID_TEAM_SIZE');
                }

                const teamMemberIds = team.members.map(m => m.userId);
                if (!memberIds.every(id => teamMemberIds.includes(id))) {
                    throw new ApiError('Egy vagy több játékos nem tagja a csapatnak.', 400, 'INVALID_MEMBERS');
                }

                // Check duplicate
                const existingEntry = await tx.tournamentEntry.findUnique({
                    where: { tournamentId_teamId: { tournamentId: tournament.id, teamId } },
                });
                if (existingEntry) throw new ApiError('A csapat már regisztrált', 400, 'ALREADY_REGISTERED');

                // Check if any member is already registered with another team
                const existingMemberEntry = await tx.tournamentEntry.findFirst({
                    where: {
                        tournamentId: tournament.id,
                        participants: {
                            some: {
                                id: { in: memberIds }
                            }
                        }
                    },
                    include: {
                        participants: {
                            where: {
                                id: { in: memberIds }
                            }
                        },
                        team: true
                    }
                });

                if (existingMemberEntry) {
                    const duplicateMember = existingMemberEntry.participants[0];
                    const teamName = existingMemberEntry.team?.name || 'egy másik csapat';
                    throw new ApiError(
                        `${duplicateMember.displayName || duplicateMember.username} már regisztrált a versenyre a(z) ${teamName} csapattal.`,
                        400,
                        'MEMBER_ALREADY_REGISTERED'
                    );
                }

                // Rank check
                if (tournament.requireRank) {
                    const userRanks = await tx.userRank.findMany({
                        where: { userId: { in: memberIds }, gameId: tournament.gameId }
                    });
                    if (userRanks.length !== memberIds.length) {
                        throw new ApiError('Minden csapattagnak rendelkeznie kell ranggal.', 400, 'RANK_REQUIRED');
                    }
                }

                entryData.teamId = team.id;
                entryData.seed = team.elo;
                entryData.participants = { connect: memberIds.map(id => ({ id })) };
            }

            return await tx.tournamentEntry.create({
                data: entryData,
                include: {
                    team: true,
                    tournament: true,
                    user: { select: { id: true, username: true, displayName: true, avatarUrl: true, elo: true } },
                    participants: { select: { id: true, username: true, displayName: true, avatarUrl: true } }
                }
            });
        });
    }
};
