import { useState } from "react";
import { toast } from "sonner";
import { X, Users, Search, Crown, Plus, Shield } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../../hooks/useRedux";
import { createTeam } from "../../store/slices/teamsSlice";
import { searchUsers } from "../../store/slices/usersSlice";
import type { Team } from "../../types";

interface SelectedUser {
  id: string;
  username: string;
  displayName?: string;
  avatarUrl?: string;
}

interface AdminTeamCreateModalProps {
  onClose: () => void;
  onCreated?: (team: Team) => void;
  requiredTeamSize?: number;
}

export function AdminTeamCreateModal({
  onClose,
  onCreated,
  requiredTeamSize,
}: AdminTeamCreateModalProps) {
  const dispatch = useAppDispatch();
  const { createLoading } = useAppSelector((state) => state.teams);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SelectedUser[]>([]);
  const [selectedMembers, setSelectedMembers] = useState<SelectedUser[]>([]);
  const [ownerId, setOwnerId] = useState<string>("");

  const handleSearchChange = async (value: string) => {
    setSearchQuery(value);
    if (value.trim().length >= 2) {
      try {
        const results = await dispatch(searchUsers(value.trim())).unwrap();
        setSearchResults(results);
      } catch (err) {
        console.error("Failed to search users:", err);
      }
    } else {
      setSearchResults([]);
    }
  };

  const handleAddMember = (user: SelectedUser) => {
    if (selectedMembers.some((m) => m.id === user.id)) return;
    const next = [...selectedMembers, user];
    setSelectedMembers(next);
    if (!ownerId) {
      setOwnerId(user.id);
    }
    setSearchQuery("");
    setSearchResults([]);
  };

  const handleRemoveMember = (userId: string) => {
    const next = selectedMembers.filter((m) => m.id !== userId);
    setSelectedMembers(next);
    if (ownerId === userId) {
      setOwnerId(next[0]?.id || "");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (name.trim().length < 3) {
      toast.error("A csapat nevének legalább 3 karakternek kell lennie");
      return;
    }

    if (selectedMembers.length === 0) {
      toast.error("Adj hozzá legalább 1 tagot a csapathoz");
      return;
    }

    try {
      const created = await dispatch(
        createTeam({
          name: name.trim(),
          description: description.trim() || undefined,
          ownerId: ownerId || selectedMembers[0].id,
          memberIds: selectedMembers.map((m) => m.id),
        }),
      ).unwrap();

      toast.success(`„${created.name}” csapat sikeresen létrehozva!`);
      onCreated?.(created);
      onClose();
    } catch (err: any) {
      console.error("Failed to create team as admin:", err);
      toast.error(err?.message || "Nem sikerült létrehozni a csapatot");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-card rounded-2xl border border-border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-border flex items-center justify-between bg-gradient-to-r from-primary/10 to-transparent">
          <div>
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2.5">
              <Shield className="text-primary" size={20} />
              Új csapat létrehozása (Admin)
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Hozz létre csapatot más játékosok számára, és válaszd ki a tagokat.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground hover:bg-secondary/80 p-2 rounded-lg transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          {/* Team Name */}
          <div className="space-y-1.5">
            <label
              htmlFor="admin-team-name"
              className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Csapat neve <span className="text-primary">*</span>
            </label>
            <input
              id="admin-team-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Pl: Pollák Wolves"
              maxLength={50}
              required
              autoFocus
              className="w-full bg-secondary border border-border rounded-lg px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label
              htmlFor="admin-team-desc"
              className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Leírás (opcionális)
            </label>
            <input
              id="admin-team-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Rövid megjegyzés..."
              maxLength={200}
              className="w-full bg-secondary border border-border rounded-lg px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
            />
          </div>

          {/* Member Search */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Users size={13} className="text-primary" />
                Tagok felvétele ({selectedMembers.length}
                {requiredTeamSize ? ` / ${requiredTeamSize} fő` : ""})
              </label>
              {requiredTeamSize && (
                <span className="text-[11px] text-muted-foreground">
                  Ehhez a versenyhez {requiredTeamSize} tag kell
                </span>
              )}
            </div>

            <div className="relative">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Felhasználó keresése név vagy felhasználónév alapján..."
                className="w-full bg-secondary border border-border rounded-lg pl-9 pr-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
              />
            </div>

            {searchResults.length > 0 && searchQuery.trim().length >= 2 && (
              <div className="max-h-40 overflow-y-auto bg-secondary rounded-lg border border-border divide-y divide-border/50">
                {searchResults.map((u) => {
                  const alreadyAdded = selectedMembers.some((m) => m.id === u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      disabled={alreadyAdded}
                      onClick={() => handleAddMember(u)}
                      className={`w-full px-3 py-2 text-left text-sm flex items-center justify-between transition-colors ${
                        alreadyAdded
                          ? "opacity-45 cursor-not-allowed text-muted-foreground"
                          : "hover:bg-card text-foreground"
                      }`}
                    >
                      <span className="font-medium truncate">
                        {u.displayName || u.username}
                      </span>
                      <span className="text-xs text-muted-foreground flex items-center gap-1.5 shrink-0">
                        @{u.username}
                        {!alreadyAdded && <Plus size={14} className="text-primary" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Selected Members List */}
            {selectedMembers.length > 0 ? (
              <div className="space-y-2 pt-1">
                {selectedMembers.map((member) => {
                  const isCaptain = ownerId === member.id;
                  return (
                    <div
                      key={member.id}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border ${
                        isCaptain
                          ? "bg-primary/10 border-primary/40"
                          : "bg-secondary/60 border-border"
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-secondary border border-border overflow-hidden flex items-center justify-center text-xs font-bold text-foreground shrink-0">
                          {member.avatarUrl ? (
                            <img
                              src={member.avatarUrl}
                              alt={member.username}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            (member.displayName || member.username)
                              .charAt(0)
                              .toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">
                            {member.displayName || member.username}
                          </p>
                          <p className="text-[11px] text-muted-foreground font-mono truncate">
                            @{member.username}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setOwnerId(member.id)}
                          className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                            isCaptain
                              ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                              : "bg-secondary text-muted-foreground hover:text-foreground border border-border"
                          }`}
                          title="Beállítás csapatkapitánynak"
                        >
                          <Crown size={12} />
                          {isCaptain ? "Kapitány" : "Legyen kapitány"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(member.id)}
                          className="p-1 text-muted-foreground hover:text-red-400 hover:bg-red-500/10 rounded transition-colors"
                          title="Eltávolítás"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground italic pt-1">
                Keress rá a játékosokra és add hozzá őket a csapathoz. Az első
                tag automatikusan kapitány lesz.
              </p>
            )}
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-2.5 pt-4 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            >
              Mégse
            </button>
            <button
              type="submit"
              disabled={createLoading || name.trim().length < 3 || selectedMembers.length === 0}
              className="px-5 py-2 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {createLoading ? "Létrehozás..." : "Csapat létrehozása"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
