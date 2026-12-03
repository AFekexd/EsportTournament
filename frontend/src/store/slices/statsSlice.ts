import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';

export interface FeaturedTournamentSummary {
  id: string;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  streamUrl?: string | null;
  format: string;
  status: string;
  teamSize?: number | null;
  maxTeams: number;
  startDate: string;
  registrationDeadline: string;
  game?: {
    id: string;
    name: string;
    imageUrl?: string | null;
    teamSize?: number | null;
  } | null;
  _count?: {
    entries: number;
  };
}

export interface RecentMatchSummary {
  id: string;
  homeScore?: number | null;
  awayScore?: number | null;
  winnerId?: string | null;
  winnerUserId?: string | null;
  playedAt?: string | null;
  tournament?: {
    id: string;
    name: string;
    game?: { name: string } | null;
  } | null;
  homeTeam?: { id: string; name: string; logoUrl?: string | null } | null;
  awayTeam?: { id: string; name: string; logoUrl?: string | null } | null;
  homeUser?: { id: string; username: string; displayName?: string | null; avatarUrl?: string | null } | null;
  awayUser?: { id: string; username: string; displayName?: string | null; avatarUrl?: string | null } | null;
}

export interface TopPlayerSummary {
  id: string;
  username: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  elo: number;
}

export interface LatestCompletedTournamentSummary {
  id: string;
  name: string;
  imageUrl?: string | null;
  format: string;
  startDate: string;
  endDate?: string | null;
  game?: {
    id: string;
    name: string;
    imageUrl?: string | null;
    teamSize?: number | null;
  } | null;
  participantsCount?: number;
  winner: {
    id: string;
    name: string;
    type: 'team' | 'user';
    avatarUrl?: string | null;
    members?: {
      id: string;
      username: string;
      displayName?: string | null;
      avatarUrl?: string | null;
    }[];
  };
  runnerUp?: {
    id: string;
    name: string;
    type: 'team' | 'user';
    avatarUrl?: string | null;
  } | null;
  finalScore?: {
    homeScore: number | null;
    awayScore: number | null;
  } | null;
}

export interface Stats {
  activeTournaments: number;
  registeredUsers: number;
  createdTeams: number;
  playedMatches: number;
  availableComputers?: number;
  featuredTournaments?: FeaturedTournamentSummary[];
  recentMatches?: RecentMatchSummary[];
  topPlayers?: TopPlayerSummary[];
  latestCompletedTournament?: LatestCompletedTournamentSummary | null;
}

interface StatsState {
  data: Stats | null;
  loading: boolean;
  error: string | null;
  lastUpdated: number | null;
}

const initialState: StatsState = {
  data: null,
  loading: false,
  error: null,
  lastUpdated: null,
};

// Async thunk to fetch stats
export const fetchStats = createAsyncThunk('stats/fetch', async () => {
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
  const response = await fetch(`${apiUrl}/stats`);
  
  if (!response.ok) {
    throw new Error('Failed to fetch stats');
  }
  
  const data = await response.json();
  return data as Stats;
});

const statsSlice = createSlice({
  name: 'stats',
  initialState,
  reducers: {
    clearStatsError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchStats.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchStats.fulfilled, (state, action: PayloadAction<Stats>) => {
        state.loading = false;
        state.data = action.payload;
        state.lastUpdated = Date.now();
        state.error = null;
      })
      .addCase(fetchStats.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to fetch stats';
      });
  },
});

export const { clearStatsError } = statsSlice.actions;
export default statsSlice.reducer;
