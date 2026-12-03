import type { Tournament } from "../types";
import type { RankedParticipant, TournamentResults } from "./tournamentResults";

const CARD_WIDTH = 1200;
const CARD_HEIGHT = 630;

function loadImageSafe(url?: string | null): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timeout = window.setTimeout(() => resolve(null), 4000);
    img.onload = () => {
      window.clearTimeout(timeout);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timeout);
      resolve(null);
    };
    img.src = url;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let truncated = text;
  while (truncated.length > 1 && ctx.measureText(`${truncated}…`).width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  return `${truncated}…`;
}

function drawAvatar(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  name: string,
  cx: number,
  cy: number,
  radius: number,
  accentColor: string,
  isCircle: boolean,
) {
  ctx.save();
  if (isCircle) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.closePath();
  } else {
    drawRoundedRect(ctx, cx - radius, cy - radius, radius * 2, radius * 2, 14);
  }
  ctx.fillStyle = "#162030";
  ctx.fill();
  ctx.clip();

  if (img && img.width > 0 && img.height > 0) {
    const scale = Math.max((radius * 2) / img.width, (radius * 2) / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
  } else {
    ctx.fillStyle = accentColor;
    ctx.font = `700 ${Math.round(radius * 0.85)}px "Rajdhani", "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText((name.trim().charAt(0) || "?").toUpperCase(), cx, cy + 2);
  }
  ctx.restore();

  // Crisp border ring
  ctx.save();
  if (isCircle) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.closePath();
  } else {
    drawRoundedRect(ctx, cx - radius, cy - radius, radius * 2, radius * 2, 14);
  }
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

export async function downloadTournamentResultCard(
  tournament: Tournament,
  results: TournamentResults,
): Promise<void> {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas nem támogatott ebben a böngészőben.");
  }

  // Preload podium avatars safely
  const [champImg, runnerImg, thirdImg] = await Promise.all([
    loadImageSafe(results.champion?.avatarUrl),
    loadImageSafe(results.runnerUp?.avatarUrl),
    loadImageSafe(results.thirdPlace[0]?.avatarUrl),
  ]);

  // 1. Deep Midnight Navy Background
  ctx.fillStyle = "#090E16";
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Subtle architectural radial highlight behind champion
  const centerGlow = ctx.createRadialGradient(
    CARD_WIDTH / 2,
    255,
    20,
    CARD_WIDTH / 2,
    255,
    460,
  );
  centerGlow.addColorStop(0, "rgba(246, 176, 38, 0.14)");
  centerGlow.addColorStop(0.55, "rgba(55, 160, 240, 0.06)");
  centerGlow.addColorStop(1, "rgba(9, 14, 22, 0)");
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Subtle diagonal broadcast lines
  ctx.save();
  ctx.strokeStyle = "rgba(55, 160, 240, 0.07)";
  ctx.lineWidth = 1;
  for (let x = -200; x < CARD_WIDTH + 200; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 180, CARD_HEIGHT);
    ctx.stroke();
  }
  ctx.restore();

  // Outer crisp frame
  ctx.strokeStyle = "rgba(147, 163, 184, 0.22)";
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 20, 20, CARD_WIDTH - 40, CARD_HEIGHT - 40, 16);
  ctx.stroke();

  // Top accent bar
  ctx.fillStyle = "#37A0F0";
  ctx.fillRect(48, 20, 140, 4);
  ctx.fillStyle = "#F6B026";
  ctx.fillRect(196, 20, 48, 4);

  // 2. Header Row
  const dateStr = new Date(
    tournament.endDate || tournament.startDate,
  ).toLocaleDateString("hu-HU", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  ctx.fillStyle = "#76C8FC";
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const metaParts = [
    tournament.game?.name?.toUpperCase() || "ESPORT",
    dateStr.toUpperCase(),
  ];
  ctx.fillText(metaParts.join("  •  "), 52, 68);

  // Right brand mark
  ctx.fillStyle = "#93A3B8";
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.textAlign = "right";
  ctx.fillText("POLLÁK ESPORT", CARD_WIDTH - 52, 68);

  // Tournament Title
  ctx.fillStyle = "#F5F8FC";
  ctx.font = '800 42px "Rajdhani", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = "left";
  ctx.fillText(
    truncateText(ctx, tournament.name.toUpperCase(), CARD_WIDTH - 104),
    52,
    116,
  );

  // Hairline divider
  ctx.strokeStyle = "rgba(147, 163, 184, 0.16)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(52, 136);
  ctx.lineTo(CARD_WIDTH - 52, 136);
  ctx.stroke();

  // 3. Podium Columns (2nd Left, 1st Center, 3rd Right)
  const drawPodiumColumn = (
    participant: RankedParticipant | null,
    img: HTMLImageElement | null,
    opts: {
      x: number;
      y: number;
      w: number;
      h: number;
      rankText: string;
      subtitle: string;
      accent: string;
      bgTint: string;
      avatarRadius: number;
      extraName?: string;
    },
  ) => {
    // Card surface
    drawRoundedRect(ctx, opts.x, opts.y, opts.w, opts.h, 14);
    ctx.fillStyle = opts.bgTint;
    ctx.fill();
    ctx.strokeStyle = opts.accent;
    ctx.lineWidth = opts.rankText === "1." ? 2 : 1.2;
    ctx.stroke();

    // Top colored strip
    ctx.save();
    drawRoundedRect(ctx, opts.x, opts.y, opts.w, 6, 4);
    ctx.fillStyle = opts.accent;
    ctx.fill();
    ctx.restore();

    const cx = opts.x + opts.w / 2;

    // Rank pill
    ctx.fillStyle = opts.accent;
    ctx.font = '800 18px "JetBrains Mono", monospace';
    ctx.textAlign = "center";
    ctx.fillText(`${opts.rankText} HELY  —  ${opts.subtitle}`, cx, opts.y + 38);

    if (!participant) {
      ctx.fillStyle = "#64748B";
      ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText("—", cx, opts.y + opts.h / 2 + 12);
      return;
    }

    // Avatar
    const avatarY = opts.y + 56 + opts.avatarRadius;
    drawAvatar(
      ctx,
      img,
      participant.name,
      cx,
      avatarY,
      opts.avatarRadius,
      opts.accent,
      results.isSolo,
    );

    // Name
    const nameY = avatarY + opts.avatarRadius + 34;
    ctx.fillStyle = "#F5F8FC";
    ctx.font = `800 ${opts.rankText === "1." ? 30 : 24}px "Rajdhani", "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(truncateText(ctx, participant.name, opts.w - 36), cx, nameY);

    if (opts.extraName) {
      ctx.fillStyle = "#CBD5E1";
      ctx.font = '700 20px "Rajdhani", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(truncateText(ctx, `& ${opts.extraName}`, opts.w - 36), cx, nameY + 26);
    }

    // Record
    const recordY = opts.extraName ? nameY + 54 : nameY + 30;
    ctx.fillStyle = "#93A3B8";
    ctx.font = '600 15px "JetBrains Mono", monospace';
    const recordText = `${participant.wins} GY – ${participant.losses} V${participant.draws > 0 ? ` – ${participant.draws} D` : ""}  •  ${participant.winRate}%`;
    ctx.fillText(recordText, cx, recordY);

    // Roster members for champion team
    if (
      opts.rankText === "1." &&
      !results.isSolo &&
      participant.members &&
      participant.members.length > 0
    ) {
      const rosterStr = participant.members
        .slice(0, 6)
        .map((m) => m.displayName || m.username)
        .join("  ·  ");
      ctx.fillStyle = "#CBD5E1";
      ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(truncateText(ctx, rosterStr, opts.w - 40), cx, recordY + 28);
    }
  };

  // 2nd Place (Left)
  drawPodiumColumn(results.runnerUp, runnerImg, {
    x: 52,
    y: 205,
    w: 330,
    h: 295,
    rankText: "2.",
    subtitle: "EZÜST",
    accent: "#CBD5E1",
    bgTint: "rgba(16, 24, 36, 0.92)",
    avatarRadius: 42,
  });

  // 1st Place (Center, elevated)
  drawPodiumColumn(results.champion, champImg, {
    x: 404,
    y: 162,
    w: 392,
    h: 338,
    rankText: "1.",
    subtitle: "BAJNOK",
    accent: "#F6B026",
    bgTint: "rgba(22, 30, 44, 0.96)",
    avatarRadius: 54,
  });

  // 3rd Place (Right)
  const thirdPrimary = results.thirdPlace[0] ?? null;
  const thirdSecondary = results.thirdPlace[1] ?? null;
  drawPodiumColumn(thirdPrimary, thirdImg, {
    x: 818,
    y: 225,
    w: 330,
    h: 275,
    rankText: thirdSecondary ? "3–4." : "3.",
    subtitle: "BRONZ",
    accent: "#D97736",
    bgTint: "rgba(16, 24, 36, 0.92)",
    avatarRadius: 38,
    extraName: thirdSecondary?.name,
  });

  // 4. Bottom Stats Bar
  drawRoundedRect(ctx, 52, 524, CARD_WIDTH - 104, 64, 12);
  ctx.fillStyle = "#101824";
  ctx.fill();
  ctx.strokeStyle = "rgba(147, 163, 184, 0.18)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textBaseline = "middle";
  const barCenterY = 556;

  if (results.stats.finalMatch) {
    const fm = results.stats.finalMatch;
    ctx.textAlign = "left";
    ctx.fillStyle = "#76C8FC";
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText("DÖNTŐ", 76, barCenterY);

    ctx.fillStyle = "#F5F8FC";
    ctx.font = '700 18px "Rajdhani", "Plus Jakarta Sans", sans-serif';
    const scorePart =
      fm.homeScore !== null && fm.awayScore !== null
        ? `${fm.homeScore} : ${fm.awayScore}`
        : "VS";
    const finalLine = `${fm.homeName}   ${scorePart}   ${fm.awayName}`;
    ctx.fillText(truncateText(ctx, finalLine, 560), 146, barCenterY);
  } else {
    ctx.textAlign = "left";
    ctx.fillStyle = "#93A3B8";
    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.fillText("HIVATALOS VÉGEREDMÉNY", 76, barCenterY);
  }

  ctx.textAlign = "right";
  ctx.fillStyle = "#CBD5E1";
  ctx.font = '600 14px "JetBrains Mono", monospace';
  const rightSummary = `${results.stats.totalParticipants} ${results.isSolo ? "JÁTÉKOS" : "CSAPAT"}   •   ${results.stats.completedMatches} MÉRKŐZÉS`;
  ctx.fillText(rightSummary, CARD_WIDTH - 76, barCenterY);

  // Trigger download
  const slug = tournament.name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  const dataUrl = canvas.toDataURL("image/png");
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `${slug || "verseny"}-eredmenyek.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
