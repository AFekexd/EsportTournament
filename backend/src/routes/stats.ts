import { Router } from 'express';
import prisma from '../lib/prisma.js';

const router: Router = Router();

// In-memory cache for aggregate platform metrics
let cachedStats: any = null;
let statsExpiry = 0;
const STATS_TTL = 30 * 1000; // 30 seconds

/**
 * GET /api/stats
 * Get platform statistics (Cached for 30s)
 */
router.get('/', async (req, res, next) => {
  try {
    if (cachedStats && Date.now() < statsExpiry) {
      res.setHeader('Cache-Control', 'public, max-age=30');
      return res.json(cachedStats);
    }
    const [
      activeTournamentsCount,
      registeredUsersCount,
      createdTeamsCount,
      playedMatchesCount,
      usersByRole,
      recentRegistrations,
      activeTournaments,
      recentMatches,
      topPlayers,
      availableComputersCount,
    ] = await Promise.all([
      // Count active tournaments (REGISTRATION or IN_PROGRESS)
      prisma.tournament.count({
        where: {
          status: {
            in: ['REGISTRATION', 'IN_PROGRESS'],
          },
        },
      }),
      // Count registered users
      prisma.user.count(),
      // Count created teams
      prisma.team.count(),
      // Count completed matches
      prisma.match.count({
        where: {
          OR: [
            { status: 'COMPLETED' },
            { playedAt: { not: null } }
          ]
        },
      }),
      // Count users by role
      prisma.user.groupBy({
        by: ['role'],
        _count: {
          role: true
        }
      }),
      // Get recent registrations
      prisma.tournamentEntry.findMany({
        take: 5,
        orderBy: { registeredAt: 'desc' },
        include: {
          user: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
          team: { select: { id: true, name: true, logoUrl: true } },
          tournament: { 
             select: { 
               id: true, 
               name: true,
               game: { select: { name: true } }
             } 
          }
        }
      }),
      // Featured tournaments (live or open registration first, then latest)
      prisma.tournament.findMany({
        where: {
          status: { in: ['IN_PROGRESS', 'REGISTRATION', 'COMPLETED'] },
        },
        orderBy: [
          { startDate: 'desc' },
        ],
        take: 6,
        include: {
          game: { select: { id: true, name: true, imageUrl: true, teamSize: true } },
          _count: { select: { entries: true } },
        },
      }),
      // Latest completed matches
      prisma.match.findMany({
        where: {
          status: 'COMPLETED',
          OR: [
            { homeTeamId: { not: null }, awayTeamId: { not: null } },
            { homeUserId: { not: null }, awayUserId: { not: null } },
          ],
        },
        orderBy: [
          { playedAt: 'desc' },
          { updatedAt: 'desc' },
        ],
        take: 4,
        include: {
          tournament: {
            select: {
              id: true,
              name: true,
              game: { select: { name: true } },
            },
          },
          homeTeam: { select: { id: true, name: true, logoUrl: true } },
          awayTeam: { select: { id: true, name: true, logoUrl: true } },
          homeUser: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
          awayUser: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
        },
      }),
      // Top 3 players by ELO
      prisma.user.findMany({
        orderBy: { elo: 'desc' },
        take: 3,
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarUrl: true,
          elo: true,
        },
      }),
      // Available computers in the esport room
      prisma.computer.count({
        where: {
          isActive: true,
          status: 'AVAILABLE',
        },
      }),
    ]);

    // Prioritize IN_PROGRESS -> REGISTRATION -> COMPLETED
    const statusPriority: Record<string, number> = {
      IN_PROGRESS: 0,
      REGISTRATION: 1,
      COMPLETED: 2,
    };
    const featuredTournaments = [...activeTournaments]
      .sort((a, b) => (statusPriority[a.status] ?? 9) - (statusPriority[b.status] ?? 9))
      .slice(0, 3);

    const roleCounts = usersByRole.reduce((acc, curr) => {
      acc[curr.role] = curr._count.role;
      return acc;
    }, {} as Record<string, number>);

    cachedStats = {
      activeTournaments: activeTournamentsCount,
      registeredUsers: registeredUsersCount,
      createdTeams: createdTeamsCount,
      playedMatches: playedMatchesCount,
      availableComputers: availableComputersCount,
      usersByRole: roleCounts,
      recentRegistrations,
      featuredTournaments,
      recentMatches,
      topPlayers,
    };
    statsExpiry = Date.now() + STATS_TTL;

    res.setHeader('Cache-Control', 'public, max-age=30');
    res.json(cachedStats);
  } catch (error) {
    next(error);
  }
});

export { router as statsRouter };
