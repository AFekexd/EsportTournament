import { useState, useMemo, useEffect } from "react";
import {
  X,
  Shuffle,
  ListOrdered,
  Trash2,
  Plus,
  ArrowUpDown,
  AlertTriangle,
  Users,
  GitBranch,
  Check,
  Sparkles,
} from "lucide-react";
import type { Tournament } from "../../types";

export interface ManualBracketPayload {
  bracketSize?: number;
  matches: Array<{
    round: number;
    position: number;
    bracketType?: "UPPER" | "LOWER" | "GRAND_FINAL";
    homeId?: string | null;
    awayId?: string | null;
  }>;
  autoAdvanceByes: boolean;
}

interface ManualBracketModalProps {
  tournament: Tournament;
  onClose: () => void;
  onSave: (payload: ManualBracketPayload) => Promise<void> | void;
  isLoading?: boolean;
}

interface ParticipantOption {
  id: string;
  name: string;
  avatar?: string;
  qualifierPoints?: number;
  isQualified: boolean;
}

const VALID_BRACKET_SIZES = [2, 4, 8, 16, 32, 64];

function getDefaultBracketSize(count: number): number {
  if (count <= 2) return 2;
  const pow = Math.pow(2, Math.ceil(Math.log2(count)));
  return Math.min(64, Math.max(2, pow));
}

export function ManualBracketModal({
  tournament,
  onClose,
  onSave,
  isLoading = false,
}: ManualBracketModalProps) {
  const teamSize = tournament.teamSize ?? tournament.game?.teamSize ?? 1;
  const isSolo = teamSize === 1;
  const isRoundBased =
    tournament.format === "ROUND_ROBIN" || tournament.format === "SWISS";
  const hasExistingMatches = (tournament.matches?.length || 0) > 0;

  const hasQualifierFilter = Boolean(
    tournament.hasQualifier && tournament.qualifierMinPoints,
  );
  const [showAllEntries, setShowAllEntries] = useState(false);

  const allParticipants = useMemo<ParticipantOption[]>(() => {
    const entries = tournament.entries || [];
    const seen = new Set<string>();
    const list: ParticipantOption[] = [];

    for (const entry of entries) {
      const id = isSolo ? entry.userId || entry.user?.id : entry.teamId || entry.team?.id;
      if (!id || seen.has(id)) continue;
      seen.add(id);

      const name = isSolo
        ? entry.user?.displayName || entry.user?.username || "Ismeretlen játékos"
        : entry.team?.name || "Ismeretlen csapat";
      const avatar = isSolo ? entry.user?.avatarUrl : entry.team?.logoUrl;
      const isQualified =
        !hasQualifierFilter ||
        (entry.qualifierPoints || 0) >= (tournament.qualifierMinPoints || 0);

      list.push({
        id,
        name,
        avatar,
        qualifierPoints: entry.qualifierPoints,
        isQualified,
      });
    }

    return list;
  }, [tournament.entries, isSolo, hasQualifierFilter, tournament.qualifierMinPoints]);

  const participants = useMemo(() => {
    if (!hasQualifierFilter || showAllEntries) return allParticipants;
    const qualified = allParticipants.filter((p) => p.isQualified);
    return qualified.length > 0 ? qualified : allParticipants;
  }, [allParticipants, hasQualifierFilter, showAllEntries]);

  const participantMap = useMemo(() => {
    const map = new Map<string, ParticipantOption>();
    allParticipants.forEach((p) => map.set(p.id, p));
    return map;
  }, [allParticipants]);

  // --- Elimination state ---
  const [bracketSize, setBracketSize] = useState<number>(() =>
    getDefaultBracketSize(Math.max(2, participants.length)),
  );
  const [elimSlots, setElimSlots] = useState<
    Array<{ homeId: string | null; awayId: string | null }>
  >(() =>
    Array.from({ length: getDefaultBracketSize(Math.max(2, participants.length)) / 2 }, () => ({
      homeId: null,
      awayId: null,
    })),
  );
  const [autoAdvanceByes, setAutoAdvanceByes] = useState(true);
  const [selectedParticipantId, setSelectedParticipantId] = useState<string | null>(null);

  // --- Round Robin / Swiss state ---
  const [roundMatches, setRoundMatches] = useState<
    Array<{
      round: number;
      matches: Array<{ key: string; homeId: string | null; awayId: string | null }>;
    }>
  >([
    {
      round: 1,
      matches: [{ key: "r1-1", homeId: null, awayId: null }],
    },
  ]);

  // Keep elimSlots synced when bracketSize changes
  useEffect(() => {
    const targetCount = bracketSize / 2;
    setElimSlots((prev) => {
      if (prev.length === targetCount) return prev;
      if (prev.length < targetCount) {
        return [
          ...prev,
          ...Array.from({ length: targetCount - prev.length }, () => ({
            homeId: null,
            awayId: null,
          })),
        ];
      }
      return prev.slice(0, targetCount);
    });
  }, [bracketSize]);

  // Track which participants are already placed (Elimination)
  const assignedElimIds = useMemo(() => {
    const set = new Set<string>();
    elimSlots.forEach((s) => {
      if (s.homeId) set.add(s.homeId);
      if (s.awayId) set.add(s.awayId);
    });
    return set;
  }, [elimSlots]);

  const unassignedParticipants = useMemo(
    () => participants.filter((p) => !assignedElimIds.has(p.id)),
    [participants, assignedElimIds],
  );

  // Elimination helpers
  const setElimSlot = (
    matchIdx: number,
    side: "homeId" | "awayId",
    value: string | null,
  ) => {
    setElimSlots((prev) =>
      prev.map((slot, idx) => {
        if (idx === matchIdx) {
          return { ...slot, [side]: value || null };
        }
        // Ensure uniqueness across round 1: remove value if placed elsewhere
        if (value) {
          return {
            homeId: slot.homeId === value ? null : slot.homeId,
            awayId: slot.awayId === value ? null : slot.awayId,
          };
        }
        return slot;
      }),
    );
  };

  const swapElimMatch = (matchIdx: number) => {
    setElimSlots((prev) =>
      prev.map((slot, idx) =>
        idx === matchIdx
          ? { homeId: slot.awayId, awayId: slot.homeId }
          : slot,
      ),
    );
  };

  const fillElimSlots = (randomize: boolean) => {
    const list = [...participants];
    if (randomize) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
    }
    const targetCount = bracketSize / 2;
    const nextSlots = Array.from({ length: targetCount }, (_, i) => ({
      homeId: list[i * 2]?.id || null,
      awayId: list[i * 2 + 1]?.id || null,
    }));
    setElimSlots(nextSlots);
    setSelectedParticipantId(null);
  };

  const clearElimSlots = () => {
    setElimSlots(
      Array.from({ length: bracketSize / 2 }, () => ({
        homeId: null,
        awayId: null,
      })),
    );
    setSelectedParticipantId(null);
  };

  // Round Robin / Swiss helpers
  const addRound = () => {
    setRoundMatches((prev) => {
      const nextRoundNum = prev.length + 1;
      return [
        ...prev,
        {
          round: nextRoundNum,
          matches: [
            { key: `r${nextRoundNum}-${Date.now()}`, homeId: null, awayId: null },
          ],
        },
      ];
    });
  };

  const removeRound = (roundIdx: number) => {
    setRoundMatches((prev) =>
      prev
        .filter((_, idx) => idx !== roundIdx)
        .map((r, idx) => ({ ...r, round: idx + 1 })),
    );
  };

  const addMatchToRound = (roundIdx: number) => {
    setRoundMatches((prev) =>
      prev.map((r, idx) =>
        idx === roundIdx
          ? {
              ...r,
              matches: [
                ...r.matches,
                {
                  key: `r${r.round}-${Date.now()}-${Math.random()}`,
                  homeId: null,
                  awayId: null,
                },
              ],
            }
          : r,
      ),
    );
  };

  const removeMatchFromRound = (roundIdx: number, matchIdx: number) => {
    setRoundMatches((prev) =>
      prev.map((r, idx) =>
        idx === roundIdx
          ? { ...r, matches: r.matches.filter((_, mIdx) => mIdx !== matchIdx) }
          : r,
      ),
    );
  };

  const updateRoundMatch = (
    roundIdx: number,
    matchIdx: number,
    side: "homeId" | "awayId",
    value: string | null,
  ) => {
    setRoundMatches((prev) =>
      prev.map((r, idx) =>
        idx === roundIdx
          ? {
              ...r,
              matches: r.matches.map((m, mIdx) =>
                mIdx === matchIdx ? { ...m, [side]: value || null } : m,
              ),
            }
          : r,
      ),
    );
  };

  const prefillRoundRobin = () => {
    if (participants.length < 2) return;
    const pool: (ParticipantOption | null)[] = [...participants];
    if (pool.length % 2 !== 0) pool.push(null);

    const n = pool.length;
    const numRounds = n - 1;
    const matchesPerRound = n / 2;
    const generated: typeof roundMatches = [];

    for (let round = 0; round < numRounds; round++) {
      const roundList: Array<{ key: string; homeId: string | null; awayId: string | null }> = [];
      for (let i = 0; i < matchesPerRound; i++) {
        const home = pool[i];
        const away = pool[n - 1 - i];
        if (!home || !away) continue;
        roundList.push({
          key: `rr-${round + 1}-${i + 1}`,
          homeId: home.id,
          awayId: away.id,
        });
      }
      generated.push({ round: round + 1, matches: roundList });
      const moving = pool.pop();
      if (moving !== undefined) pool.splice(1, 0, moving);
    }

    setRoundMatches(generated);
  };

  const handleSubmit = async () => {
    if (isRoundBased) {
      const flatMatches: ManualBracketPayload["matches"] = [];
      roundMatches.forEach((r) => {
        r.matches.forEach((m, idx) => {
          flatMatches.push({
            round: r.round,
            position: idx + 1,
            bracketType: "UPPER",
            homeId: m.homeId,
            awayId: m.awayId,
          });
        });
      });

      await onSave({
        matches: flatMatches,
        autoAdvanceByes: false,
      });
    } else {
      const matches = elimSlots.map((slot, idx) => ({
        round: 1,
        position: idx + 1,
        bracketType: "UPPER" as const,
        homeId: slot.homeId,
        awayId: slot.awayId,
      }));

      await onSave({
        bracketSize,
        matches,
        autoAdvanceByes,
      });
    }
  };

  const formatLabel =
    tournament.format === "SINGLE_ELIMINATION"
      ? "Egyenes kieséses"
      : tournament.format === "DOUBLE_ELIMINATION"
        ? "Dupla kieséses"
        : tournament.format === "ROUND_ROBIN"
          ? "Körmérkőzés"
          : "Swiss";

  const totalRoundMatches = roundMatches.reduce(
    (sum, r) => sum + r.matches.length,
    0,
  );

  const hasDuplicateInRoundMatch = isRoundBased && roundMatches.some((r) =>
    r.matches.some((m) => m.homeId && m.awayId && m.homeId === m.awayId),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-background/80 backdrop-blur-md" />

      {/* Modal */}
      <div
        className="relative w-full max-w-5xl bg-gradient-to-b from-card to-background rounded-2xl border border-border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-border flex items-start justify-between bg-gradient-to-r from-primary/10 via-purple-500/5 to-transparent shrink-0">
          <div>
            <h2 className="text-xl font-bold text-foreground flex items-center gap-2.5">
              <GitBranch className="text-primary" size={22} />
              Manuális bracket létrehozása
            </h2>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <span className="px-2.5 py-0.5 bg-primary/20 text-primary text-xs font-bold rounded-full border border-primary/30">
                {formatLabel}
              </span>
              <span className="text-xs text-muted-foreground font-mono">
                {participants.length} {isSolo ? "játékos" : "csapat"} elérhető
              </span>
            </div>
          </div>
          <button
            type="button"
            className="text-muted-foreground hover:text-foreground hover:bg-secondary/80 p-2 rounded-xl transition-colors"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        {/* Warning if overwriting existing bracket */}
        {hasExistingMatches && (
          <div className="px-6 py-3 bg-yellow-500/10 border-b border-yellow-500/20 flex items-center gap-3 shrink-0">
            <AlertTriangle size={18} className="text-yellow-400 shrink-0" />
            <p className="text-xs text-yellow-200">
              Figyelem: Ennek a versenynek már van ágrajza. A manuális bracket
              mentése törli az összes jelenlegi meccset és eredményt!
            </p>
          </div>
        )}

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {/* Qualifier toggle if applicable */}
          {hasQualifierFilter && (
            <div className="flex items-center justify-between bg-secondary/50 border border-border rounded-xl px-4 py-2.5">
              <span className="text-xs text-muted-foreground">
                Selejtező aktív (min. {tournament.qualifierMinPoints} pont)
              </span>
              <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={showAllEntries}
                  onChange={(e) => setShowAllEntries(e.target.checked)}
                  className="rounded border-border accent-primary"
                />
                Összes regisztrált mutatása ({allParticipants.length})
              </label>
            </div>
          )}

          {!isRoundBased ? (
            /* ================= ELIMINATION BUILDER ================= */
            <>
              {/* Controls bar */}
              <div className="flex flex-wrap items-center justify-between gap-4 bg-secondary/40 border border-border rounded-xl p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Bracket méret:
                  </label>
                  <div className="flex gap-1.5">
                    {VALID_BRACKET_SIZES.map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setBracketSize(size)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border transition-all ${
                          bracketSize === size
                            ? "bg-primary text-primary-foreground border-primary shadow-sm"
                            : "bg-secondary text-muted-foreground border-border hover:text-foreground"
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fillElimSlots(false)}
                    className="px-3 py-1.5 rounded-lg bg-secondary hover:bg-secondary/80 border border-border text-xs font-semibold text-foreground flex items-center gap-1.5 transition-colors"
                    title="Kitöltés sorrendben"
                  >
                    <ListOrdered size={14} className="text-primary" />
                    Sorrendben
                  </button>
                  <button
                    type="button"
                    onClick={() => fillElimSlots(true)}
                    className="px-3 py-1.5 rounded-lg bg-secondary hover:bg-secondary/80 border border-border text-xs font-semibold text-foreground flex items-center gap-1.5 transition-colors"
                    title="Véletlenszerű kitöltés"
                  >
                    <Shuffle size={14} className="text-primary" />
                    Véletlenszerű
                  </button>
                  <button
                    type="button"
                    onClick={clearElimSlots}
                    className="px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-xs font-semibold text-red-400 flex items-center gap-1.5 transition-colors"
                    title="Összes mező ürítése"
                  >
                    <Trash2 size={14} />
                    Ürítés
                  </button>
                </div>
              </div>

              {/* Auto-advance BYEs toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <label className="flex items-center gap-2.5 text-sm text-foreground cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoAdvanceByes}
                    onChange={(e) => setAutoAdvanceByes(e.target.checked)}
                    className="w-4 h-4 rounded border-border accent-primary"
                  />
                  <span>
                    Üres párok (BYE) automatikus továbbjuttatása a 2. körbe
                  </span>
                </label>
                <span className="text-xs font-mono text-muted-foreground">
                  Elhelyezve: {assignedElimIds.size} / {participants.length}
                </span>
              </div>

              {/* Unassigned participants pool */}
              <div className="bg-secondary/30 border border-border rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Users size={14} className="text-primary" />
                    Elérhető résztvevők ({unassignedParticipants.length})
                  </span>
                  {selectedParticipantId && (
                    <span className="text-xs text-primary font-medium animate-pulse">
                      Kattints egy meccs mezőre a beillesztéshez!
                    </span>
                  )}
                </div>

                {unassignedParticipants.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {unassignedParticipants.map((p) => {
                      const isSelected = selectedParticipantId === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() =>
                            setSelectedParticipantId(isSelected ? null : p.id)
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-2 transition-all ${
                            isSelected
                              ? "bg-primary/20 border-primary text-foreground ring-2 ring-primary/30"
                              : "bg-card hover:bg-secondary border-border text-foreground/90"
                          }`}
                        >
                          {p.avatar ? (
                            <img
                              src={p.avatar}
                              alt={p.name}
                              className="w-4 h-4 rounded-full object-cover"
                            />
                          ) : (
                            <span className="w-4 h-4 rounded-full bg-primary/20 text-primary text-[10px] font-bold flex items-center justify-center">
                              {p.name.charAt(0).toUpperCase()}
                            </span>
                          )}
                          <span>{p.name}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground italic">
                    Minden elérhető résztvevő elhelyezve.
                  </p>
                )}
              </div>

              {/* Round 1 Matchups Grid */}
              <div className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  1. kör párosításai ({elimSlots.length} meccs)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {elimSlots.map((slot, idx) => {
                    const isBye =
                      (slot.homeId && !slot.awayId) ||
                      (!slot.homeId && slot.awayId);
                    const isEmpty = !slot.homeId && !slot.awayId;

                    const getOptionsForSide = (currentId: string | null) =>
                      participants.filter(
                        (p) => p.id === currentId || !assignedElimIds.has(p.id),
                      );

                    return (
                      <div
                        key={idx}
                        className="bg-card border border-border rounded-xl p-4 space-y-3 hover:border-primary/40 transition-colors"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-mono font-bold text-muted-foreground uppercase">
                            #{idx + 1}. Meccs
                          </span>
                          <div className="flex items-center gap-2">
                            {isBye && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-amber-500/15 text-amber-400 border border-amber-500/30">
                                BYE
                              </span>
                            )}
                            {isEmpty && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-secondary text-muted-foreground border border-border">
                                Üres
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => swapElimMatch(idx)}
                              className="p-1 text-muted-foreground hover:text-foreground hover:bg-secondary rounded transition-colors"
                              title="Hazai és vendég felcserélése"
                            >
                              <ArrowUpDown size={14} />
                            </button>
                          </div>
                        </div>

                        {/* Home slot */}
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono uppercase text-muted-foreground w-10 shrink-0">
                            Hazai
                          </span>
                          {selectedParticipantId ? (
                            <button
                              type="button"
                              onClick={() => {
                                setElimSlot(idx, "homeId", selectedParticipantId);
                                setSelectedParticipantId(null);
                              }}
                              className="flex-1 text-left px-3 py-2 rounded-lg border-2 border-dashed border-primary/60 bg-primary/10 hover:bg-primary/20 text-xs font-medium text-foreground transition-colors truncate"
                            >
                              {slot.homeId
                                ? `${participantMap.get(slot.homeId)?.name} (csere)`
                                : "+ Beillesztés ide"}
                            </button>
                          ) : (
                            <select
                              value={slot.homeId || ""}
                              onChange={(e) =>
                                setElimSlot(idx, "homeId", e.target.value || null)
                              }
                              className="flex-1 bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:border-primary"
                            >
                              <option value="">— Üres / BYE —</option>
                              {getOptionsForSide(slot.homeId).map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                          )}
                          {slot.homeId && (
                            <button
                              type="button"
                              onClick={() => setElimSlot(idx, "homeId", null)}
                              className="p-1.5 text-muted-foreground hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                              title="Törlés"
                            >
                              <X size={14} />
                            </button>
                          )}
                        </div>

                        {/* Away slot */}
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono uppercase text-muted-foreground w-10 shrink-0">
                            Vendég
                          </span>
                          {selectedParticipantId ? (
                            <button
                              type="button"
                              onClick={() => {
                                setElimSlot(idx, "awayId", selectedParticipantId);
                                setSelectedParticipantId(null);
                              }}
                              className="flex-1 text-left px-3 py-2 rounded-lg border-2 border-dashed border-primary/60 bg-primary/10 hover:bg-primary/20 text-xs font-medium text-foreground transition-colors truncate"
                            >
                              {slot.awayId
                                ? `${participantMap.get(slot.awayId)?.name} (csere)`
                                : "+ Beillesztés ide"}
                            </button>
                          ) : (
                            <select
                              value={slot.awayId || ""}
                              onChange={(e) =>
                                setElimSlot(idx, "awayId", e.target.value || null)
                              }
                              className="flex-1 bg-secondary border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:border-primary"
                            >
                              <option value="">— Üres / BYE —</option>
                              {getOptionsForSide(slot.awayId).map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                          )}
                          {slot.awayId && (
                            <button
                              type="button"
                              onClick={() => setElimSlot(idx, "awayId", null)}
                              className="p-1.5 text-muted-foreground hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                              title="Törlés"
                            >
                              <X size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            /* ================= ROUND ROBIN / SWISS BUILDER ================= */
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 bg-secondary/40 border border-border rounded-xl p-4">
                <div className="text-xs text-muted-foreground">
                  Állítsd össze manuálisan a köröket és mérkőzéseket, vagy töltsd
                  elő körmérkőzéses sorsolással.
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={prefillRoundRobin}
                    disabled={participants.length < 2}
                    className="px-3 py-1.5 rounded-lg bg-secondary hover:bg-secondary/80 border border-border text-xs font-semibold text-foreground flex items-center gap-1.5 transition-colors disabled:opacity-50"
                  >
                    <Sparkles size={14} className="text-primary" />
                    Körmérkőzés előtöltése
                  </button>
                  <button
                    type="button"
                    onClick={addRound}
                    className="px-3 py-1.5 rounded-lg bg-primary/15 hover:bg-primary/25 border border-primary/30 text-xs font-semibold text-primary flex items-center gap-1.5 transition-colors"
                  >
                    <Plus size={14} />
                    Új kör
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {roundMatches.map((roundItem, rIdx) => (
                  <div
                    key={rIdx}
                    className="bg-card border border-border rounded-xl p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-foreground font-mono uppercase">
                        {roundItem.round}. kör
                      </h3>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => addMatchToRound(rIdx)}
                          className="px-2.5 py-1 rounded-lg bg-secondary hover:bg-secondary/80 border border-border text-xs font-semibold text-foreground flex items-center gap-1"
                        >
                          <Plus size={13} />
                          Meccs
                        </button>
                        {roundMatches.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeRound(rIdx)}
                            className="p-1.5 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10"
                            title="Kör törlése"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      {roundItem.matches.map((m, mIdx) => {
                        const isSame = Boolean(
                          m.homeId && m.awayId && m.homeId === m.awayId,
                        );
                        return (
                          <div
                            key={m.key}
                            className={`flex flex-col sm:flex-row items-center gap-2 p-2.5 rounded-lg border ${
                              isSame
                                ? "border-red-500/50 bg-red-500/5"
                                : "border-border bg-secondary/30"
                            }`}
                          >
                            <span className="text-xs font-mono text-muted-foreground w-8 shrink-0">
                              #{mIdx + 1}
                            </span>
                            <select
                              value={m.homeId || ""}
                              onChange={(e) =>
                                updateRoundMatch(
                                  rIdx,
                                  mIdx,
                                  "homeId",
                                  e.target.value || null,
                                )
                              }
                              className="w-full sm:flex-1 bg-secondary border border-border rounded-lg px-3 py-1.5 text-sm text-foreground focus:outline-none focus:border-primary"
                            >
                              <option value="">— Válassz hazait —</option>
                              {participants.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                            <span className="text-xs font-bold text-muted-foreground px-1">
                              VS
                            </span>
                            <select
                              value={m.awayId || ""}
                              onChange={(e) =>
                                updateRoundMatch(
                                  rIdx,
                                  mIdx,
                                  "awayId",
                                  e.target.value || null,
                                )
                              }
                              className="w-full sm:flex-1 bg-secondary border border-border rounded-lg px-3 py-1.5 text-sm text-foreground focus:outline-none focus:border-primary"
                            >
                              <option value="">— Válassz vendéget —</option>
                              {participants.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => removeMatchFromRound(rIdx, mIdx)}
                              className="p-1.5 text-muted-foreground hover:text-red-400 hover:bg-red-500/10 rounded-lg"
                              title="Meccs törlése"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        );
                      })}
                      {roundItem.matches.length === 0 && (
                        <p className="text-xs text-muted-foreground italic py-2 text-center">
                          Nincs meccs ebben a körben.
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-secondary/60 border-t border-border flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-muted-foreground">
            {isRoundBased ? (
              <span>Összesen {totalRoundMatches} mérkőzés</span>
            ) : (
              <span>
                {bracketSize} fős ágrajz • {Math.log2(bracketSize)} felső kör
                {tournament.format === "DOUBLE_ELIMINATION"
                  ? " + alsó ág + nagydöntő"
                  : ""}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold text-muted-foreground hover:text-foreground hover:bg-secondary rounded-xl transition-colors"
            >
              Mégse
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={
                isLoading ||
                (isRoundBased && (totalRoundMatches === 0 || hasDuplicateInRoundMatch))
              }
              className="px-5 py-2 bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold rounded-xl shadow-sm transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-border border-t-white rounded-full animate-spin" />
                  Létrehozás...
                </>
              ) : (
                <>
                  <Check size={16} />
                  Bracket létrehozása
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
