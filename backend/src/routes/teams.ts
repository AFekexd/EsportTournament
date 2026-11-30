import { Router, Response } from 'express';
import { logSystemActivity } from '../services/logService.js';
import { randomBytes } from 'crypto';
import prisma from '../lib/prisma.js';
import { authenticate, AuthenticatedRequest, optionalAuth } from '../middleware/auth.js';
import { asyncHandler, ApiError } from '../middleware/errorHandler.js';
import { processAndValidateImage } from '../utils/imageProcessor.js';

export const teamsRouter: Router = Router();

// Generate unique join code
function generateJoinCode(): string {
    return randomBytes(4).toString('hex').toUpperCase();
}

// Get all teams
// Get all teams
teamsRouter.get(
    '/',
    optionalAuth,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
        const { search, page = '1', limit = '10', my } = req.query;

        // If 'my' param is present, user must be authenticated
        if (my === 'true') {
            if (!req.user) {
                throw new ApiError('Bejelentkezés szükséges a csapatok lekéréséhez', 401, 'UNAUTHORIZED');
            }

            const user = await prisma.user.findUnique({
                where: { keycloakId: req.user.sub },
            });

            if (!user) {
                throw new ApiError('Felhasználó nem található', 404, 'USER_NOT_FOUND');
            }

            const myTeams = await prisma.team.findMany({
                where: {
                    members: {
                        some: { userId: user.id }
                    }
                },
                include: {
                    owner: { select: { id: true, username: true, displayName: true } },
                    members: {
                        include: {
                            user: {
                                select: {
                                    id: true,
                                    username: true,
                                    displayName: true,
                                    avatarUrl: true,
                                    ranks: true
                                }
                            },
                        },
                    },
                    _count: { select: { tournamentEntries: true } },
                },
                orderBy: { createdAt: 'desc' }, // Show newest teams first for 'my teams'
            });

            // For 'my teams', we typically don't need pagination as much, or handle it differently
            // Returning all for now to ensure dropdowns work correctly
            res.json({
                success: true,
                data: myTeams,
                pagination: {
                    page: 1,
                    limit: myTeams.length,
                    total: myTeams.length,
                    pages: 1,
                },
            });
            return;
        }

        const where = search
            ? {
                OR: [
                    { name: { contains: search as string, mode: 'insensitive' as const } },
                    { description: { contains: search as string, mode: 'insensitive' as const } },
                ],
            }
            : {};

        const teams = await prisma.team.findMany({
            where,
            include: {
                owner: { select: { id: true, username: true, displayName: true } },
                members: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                username: true,
                                displayName: true,
                                avatarUrl: true,
                                ranks: true
                            }
                        },
                    },
                },
                _count: { select: { tournamentEntries: true } },
            },
            orderBy: { elo: 'desc' },
            skip: (parseInt(page as string) - 1) * parseInt(limit as string),
            take: parseInt(limit as string),
        });

        const total = await prisma.team.count({ where });

        res.json({
            success: true,
            data: teams,
            pagination: {
                page: parseInt(page as string),
                limit: parseInt(limit as string),
                total,
                pages: Math.ceil(total / parseInt(limit as string)),
            },
        });
    })
);

// Create team
teamsRouter.post(
    '/',
    authenticate,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
        const { name, description, logoUrl, coverUrl, ownerId, memberIds } = req.body as {
            name: string;
            description?: string;
            logoUrl?: string;
            coverUrl?: string;
            ownerId?: string;
            memberIds?: string[];
        };

        if (!name || name.trim().length < 3) {
            throw new ApiError('A csapatnévnek legalább 3 karakternek kell lennie', 400, 'INVALID_NAME');
        }

        const user = await prisma.user.findUnique({
            where: { keycloakId: req.user!.sub },
        });

        if (!user) {
            throw new ApiError('Felhasználó nem található', 404, 'USER_NOT_FOUND');
        }

        const isAdminOrOrg = ['ADMIN', 'ORGANIZER'].includes(user.role);

        // Determine owner & initial members (admins/organizers can create teams for other users)
        let actualOwnerId = user.id;
        let uniqueMemberIds: string[] = [user.id];

        if (isAdminOrOrg && (ownerId || (Array.isArray(memberIds) && memberIds.length > 0))) {
            const providedMembers = Array.isArray(memberIds)
                ? memberIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
                : [];

            actualOwnerId = (ownerId && ownerId.trim()) || providedMembers[0] || user.id;
            uniqueMemberIds = Array.from(new Set([actualOwnerId, ...providedMembers]));

            // Verify all target users exist
            const existingUsers = await prisma.user.findMany({
                where: { id: { in: uniqueMemberIds } },
                select: { id: true },
            });
            if (existingUsers.length !== uniqueMemberIds.length) {
                throw new ApiError('Egy vagy több kiválasztott felhasználó nem található', 400, 'INVALID_MEMBERS');
            }
        }

        // Process logo image safely
        let processedLogoUrl: string | undefined = undefined;
        if (logoUrl) {
            try {
                processedLogoUrl = await processAndValidateImage(logoUrl, 15);
            } catch (err: any) {
                throw new ApiError(err.message || 'Érvénytelen logó kép', 400, 'INVALID_IMAGE');
            }
        }

        // Process cover image safely
        let processedCoverUrl: string | undefined = undefined;
        if (coverUrl) {
            try {
                processedCoverUrl = await processAndValidateImage(coverUrl, 15);
            } catch (err: any) {
                throw new ApiError(err.message || 'Érvénytelen borítókép', 400, 'INVALID_IMAGE');
            }
        }

        const team = await prisma.team.create({
            data: {
                name: name.trim(),
                description,
                logoUrl: processedLogoUrl || null,
                coverUrl: processedCoverUrl || null,
                joinCode: generateJoinCode(),
                ownerId: actualOwnerId,
                members: {
                    create: uniqueMemberIds.map((memberUserId) => ({
                        userId: memberUserId,
                        role: memberUserId === actualOwnerId ? 'CAPTAIN' : 'MEMBER',
                    })),
                },
            },
            include: {
                owner: { select: { id: true, username: true, displayName: true } },
                members: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                username: true,
                                displayName: true,
                                avatarUrl: true,
                                ranks: true,
                            },
                        },
                    },
                },
            },
        });

        // Log team creation
        await logSystemActivity(
            'TEAM_CREATE',
            `Team '${team.name}' created by ${user.username}${actualOwnerId !== user.id ? ' (admin on behalf of others)' : ''}`,
            {
                userId: user.id,
                metadata: {
                    teamId: team.id,
                    teamName: team.name,
                    ownerId: actualOwnerId,
                    memberCount: uniqueMemberIds.length,
                }
            }
        );

        // Web-Discord Sync (best-effort)
        const { webSyncService } = await import('../services/webSyncService.js');
        await webSyncService.onTeamCreated(actualOwnerId, team.id).catch(() => {});
        await Promise.allSettled(
            uniqueMemberIds.map((memberUserId) => webSyncService.onTeamJoin(memberUserId, team.id))
        );

        res.status(201).json({ success: true, data: team });
    })
);

// Get team by ID
teamsRouter.get(
    '/:id',
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
        const team = await prisma.team.findUnique({
            where: { id: req.params.id },
            include: {
                owner: { select: { id: true, username: true, displayName: true } },
                members: {
                    include: {
                        user: { select: { id: true, username: true, displayName: true, avatarUrl: true, elo: true, role: true } },
                    },
                },
                tournamentEntries: {
                    include: {
                        tournament: {
                            include: { game: true },
                        },
                    },
                },
            },
        });

        if (!team) {
            throw new ApiError('Csapat nem található', 404, 'NOT_FOUND');
        }

        res.json({ success: true, data: team });
    })
);

// Update team
teamsRouter.patch(
    '/:id',
    authenticate,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
        const team = await prisma.team.findUnique({
            where: { id: req.params.id },
            include: { owner: true },
        });

        if (!team) {
            throw new ApiError('Team not found', 404, 'NOT_FOUND');
        }

        const user = await prisma.user.findUnique({
            where: { keycloakId: req.user!.sub },
        });

        if (!user) {
            throw new ApiError('User not found', 404, 'USER_NOT_FOUND');
        }

        if (team.owner.keycloakId !== req.user!.sub && !['ADMIN', 'ORGANIZER'].includes(user.role)) {
            throw new ApiError('Only team owner or admin can update team', 403, 'FORBIDDEN');
        }

        const { name, description, logoUrl, coverUrl } = req.body;

        // Process logo image safely
        let processedLogoUrl: string | undefined = undefined;
        if (logoUrl !== undefined && logoUrl !== null && logoUrl !== '') {
            try {
                processedLogoUrl = await processAndValidateImage(logoUrl, 15);
            } catch (err: any) {
                throw new ApiError(err.message || 'Érvénytelen logó kép', 400, 'INVALID_IMAGE');
            }
        }

        // Process cover image safely
        let processedCoverUrl: string | undefined = undefined;
        if (coverUrl !== undefined && coverUrl !== null && coverUrl !== '') {
            try {
                processedCoverUrl = await processAndValidateImage(coverUrl, 15);
            } catch (err: any) {
                throw new ApiError(err.message || 'Érvénytelen borítókép', 400, 'INVALID_IMAGE');
            }
        }

        const updateData: any = {
            ...(name && { name }),
            ...(description !== undefined && { description }),
            ...(processedLogoUrl !== undefined && { logoUrl: processedLogoUrl }),
            ...(processedCoverUrl !== undefined && { coverUrl: processedCoverUrl }),
        };

        const { calculateDiff } = await import('../utils/diffUtils.js');
        const changes = calculateDiff(team, updateData);

        const updatedTeam = await prisma.team.update({
            where: { id: req.params.id },
            data: updateData,
        });

        // Log team update
        await logSystemActivity(
            'TEAM_UPDATE',
            `Team '${updatedTeam.name}' updated by ${user.username}`,
            {
                userId: user.id,
                metadata: {
                    teamId: updatedTeam.id,
                    changes: changes
                }
            }
        );

        res.json({ success: true, data: updatedTeam });
    })
);

// Delete team
teamsRouter.delete(
    '/:id',
    authenticate,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
        const team = await prisma.team.findUnique({
            where: { id: req.params.id },
            include: { owner: true },
        });

        if (!team) {
            throw new ApiError('Team not found', 404, 'NOT_FOUND');
        }

        const user = await prisma.user.findUnique({
            where: { keycloakId: req.user!.sub },
        });

        if (!user) {
            throw new ApiError('User not found', 404, 'USER_NOT_FOUND');
        }

        if (team.owner.keycloakId !== req.user!.sub && !['ADMIN', 'ORGANIZER'].includes(user.role)) {
            throw new ApiError('Only team owner or admin can delete team', 403, 'FORBIDDEN');
        }

        await prisma.team.delete({ where: { id: req.params.id } });

        // Log team deletion
        await logSystemActivity(
            'TEAM_DELETE',
            `Team '${team.name}' deleted by ${user.username}`,
            {
                userId: user.id,
                metadata: {
                    teamId: team.id,
                    teamName: team.name,
                    deletedBy: user.username
                }
            }
        );

        res.json({ success: true, message: 'Team deleted' });
    })
);

// Join team with code
teamsRouter.post(
    '/join',
    authenticate,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
        const { code } = req.body;

        if (!code) {
            throw new ApiError('Join code is required', 400, 'MISSING_CODE');
        }

        const team = await prisma.team.findUnique({
            where: { joinCode: code.toUpperCase() },
        });

        if (!team) {
            throw new ApiError('Invalid join code', 404, 'INVALID_CODE');
        }

        const user = await prisma.user.findUnique({
            where: { keycloakId: req.user!.sub },
        });

        if (!user) {
            throw new ApiError('Felhasználó nem található', 404, 'USER_NOT_FOUND');
        }

        // Check if already a member
        const existingMember = await prisma.teamMember.findUnique({
            where: { userId_teamId: { userId: user.id, teamId: team.id } },
        });

        if (existingMember) {
            throw new ApiError('Már tagja vagy ennek a csapatnak', 400, 'ALREADY_MEMBER');
        }

        const member = await prisma.teamMember.create({
            data: {
                userId: user.id,
                teamId: team.id,
                role: 'MEMBER',
            },
            include: {
                team: true,
                user: { select: { id: true, username: true, displayName: true } },
            },
        });

        // Log join
        await logSystemActivity(
            'TEAM_JOIN',
            `User ${user.username} joined team '${team.name}'`,
            {
                userId: user.id,
                metadata: {
                    teamId: team.id,
                    teamName: team.name
                }
            }
        );

        // Web-Discord Sync
        const { webSyncService } = await import('../services/webSyncService.js');
        await webSyncService.onTeamJoin(user.id, team.id);

        res.status(201).json({ success: true, data: member });
    })
);

// Leave team
teamsRouter.post(
    '/:id/leave',
    authenticate,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
        const user = await prisma.user.findUnique({
            where: { keycloakId: req.user!.sub },
        });

        if (!user) {
            throw new ApiError('Felhasználó nem található', 404, 'USER_NOT_FOUND');
        }

        const team = await prisma.team.findUnique({
            where: { id: req.params.id },
        });

        if (!team) {
            throw new ApiError('Team not found', 404, 'NOT_FOUND');
        }

        // Owner cannot leave, must delete or transfer
        if (team.ownerId === user.id) {
            throw new ApiError('Team owner cannot leave. Transfer ownership or delete the team.', 400, 'OWNER_CANNOT_LEAVE');
        }

        await prisma.teamMember.delete({
            where: { userId_teamId: { userId: user.id, teamId: team.id } },
        });

        // Log leave
        await logSystemActivity(
            'TEAM_LEAVE',
            `User ${user.username} left team '${team.name}'`,
            {
                userId: user.id,
                metadata: {
                    teamId: team.id,
                    teamName: team.name
                }
            }
        );

        // Web-Discord Sync
        const { webSyncService } = await import('../services/webSyncService.js');
        await webSyncService.onTeamLeave(user.id, team.id);

        res.json({ success: true, message: 'Left team successfully' });
    })
);

// Add member directly to team (admin/organizer only)
teamsRouter.post(
    '/:id/members',
    authenticate,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
        const currentUser = await prisma.user.findUnique({
            where: { keycloakId: req.user!.sub },
        });

        if (!currentUser || !['ADMIN', 'ORGANIZER'].includes(currentUser.role)) {
            throw new ApiError('Csak adminisztrátorok és szervezők adhatnak hozzá közvetlenül tagot', 403, 'FORBIDDEN');
        }

        const { userId } = req.body as { userId?: string };
        if (!userId) {
            throw new ApiError('A felhasználó azonosítója kötelező', 400, 'MISSING_USER_ID');
        }

        const [team, targetUser] = await Promise.all([
            prisma.team.findUnique({ where: { id: req.params.id } }),
            prisma.user.findUnique({ where: { id: userId } }),
        ]);

        if (!team) {
            throw new ApiError('Csapat nem található', 404, 'NOT_FOUND');
        }
        if (!targetUser) {
            throw new ApiError('Felhasználó nem található', 404, 'USER_NOT_FOUND');
        }

        const existingMember = await prisma.teamMember.findUnique({
            where: { userId_teamId: { userId: targetUser.id, teamId: team.id } },
        });
        if (existingMember) {
            throw new ApiError('Ez a felhasználó már tagja a csapatnak', 400, 'ALREADY_MEMBER');
        }

        const member = await prisma.teamMember.create({
            data: {
                userId: targetUser.id,
                teamId: team.id,
                role: 'MEMBER',
            },
            include: {
                user: {
                    select: {
                        id: true,
                        username: true,
                        displayName: true,
                        avatarUrl: true,
                        elo: true,
                        role: true,
                        ranks: true,
                    },
                },
            },
        });

        await logSystemActivity(
            'TEAM_ADMIN_ADD_MEMBER',
            `User ${targetUser.username} added to team '${team.name}' by ${currentUser.username}`,
            {
                userId: targetUser.id,
                adminId: currentUser.id,
                metadata: {
                    teamId: team.id,
                    teamName: team.name,
                },
            }
        );

        const { webSyncService } = await import('../services/webSyncService.js');
        await webSyncService.onTeamJoin(targetUser.id, team.id).catch(() => {});

        res.status(201).json({ success: true, data: member });
    })
);

// Remove member (captain only)
teamsRouter.delete(
    '/:id/members/:memberId',
    authenticate,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
        const user = await prisma.user.findUnique({
            where: { keycloakId: req.user!.sub },
        });

        if (!user) {
            throw new ApiError('User not found', 404, 'USER_NOT_FOUND');
        }

        const team = await prisma.team.findUnique({
            where: { id: req.params.id },
        });

        if (!team) {
            throw new ApiError('Team not found', 404, 'NOT_FOUND');
        }

        if (team.ownerId !== user.id && !['ADMIN', 'ORGANIZER'].includes(user.role)) {
            throw new ApiError('Only team owner or admin can remove members', 403, 'FORBIDDEN');
        }

        // Cannot remove owner
        if (req.params.memberId === team.ownerId) {
            throw new ApiError('Cannot remove team owner', 400, 'CANNOT_REMOVE_OWNER');
        }

        await prisma.teamMember.delete({
            where: { userId_teamId: { userId: req.params.memberId, teamId: team.id } },
        });

        // Log kick
        await logSystemActivity(
            'TEAM_KICK',
            `Member removed from team '${team.name}' by ${user.username}`,
            {
                userId: user.id,
                metadata: {
                    teamId: team.id,
                    teamName: team.name,
                    kickedMemberId: req.params.memberId
                }
            }
        );

        // Web-Discord Sync
        const { webSyncService } = await import('../services/webSyncService.js');
        await webSyncService.onTeamLeave(req.params.memberId, team.id);

        res.json({ success: true, message: 'Member removed' });
    })
);

// Regenerate join code (captain only)
teamsRouter.post(
    '/:id/regenerate-code',
    authenticate,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
        const team = await prisma.team.findUnique({
            where: { id: req.params.id },
            include: { owner: true },
        });

        if (!team) {
            throw new ApiError('Team not found', 404, 'NOT_FOUND');
        }

        if (team.owner.keycloakId !== req.user!.sub) {
            throw new ApiError('Only team owner can regenerate join code', 403, 'FORBIDDEN');
        }

        const updatedTeam = await prisma.team.update({
            where: { id: req.params.id },
            data: { joinCode: generateJoinCode() },
        });

        // Log code regen
        await logSystemActivity(
            'TEAM_CODE_UPDATE',
            `Join code regenerated for team '${team.name}' by ${req.user!.sub}`,
            {
                userId: team.ownerId,
                metadata: {
                    teamId: team.id
                }
            }
        );

        res.json({ success: true, data: { joinCode: updatedTeam.joinCode } });
    })
);
