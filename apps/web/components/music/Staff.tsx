/**
 * Draws a problem's music figure from plain SVG shapes: staff, clefs, key and
 * time signatures, notes (heads, stems, flags, dots, ties, ledger lines,
 * accidentals), rests and the gap to fill. No music font is needed.
 *
 * Positions count steps up from the bottom line: 0 = bottom line, 8 = top line.
 */
import type { Accidental, Duration, Figure, StaffEvent } from "@/lib/api/types";

const SP = 12; // distance between two staff lines
const HALF = SP / 2;
const TOP_POS = 16; // room above the staff for ledger notes
const BOTTOM_POS = -8;
const PAD_Y = 10;
const SLOT = 58;

const y = (pos: number) => PAD_Y + (TOP_POS - pos) * HALF;

/** The rows a figure needs: the clef and stems always, ledger notes and their accidentals when there are any. */
function rows(figure: Figure): [top: number, bottom: number] {
  const at = figure.events.flatMap((e) => (e.type === "note" ? [e.pos] : []));
  return [Math.min(TOP_POS, Math.max(12, ...at.map((p) => p + 3))), Math.max(BOTTOM_POS, Math.min(-4, ...at.map((p) => p - 3)))];
}

const INK = "var(--color-ink)";

export function Staff({ figure, className, label = "Music notation for this problem", cropped }: {
  figure: Figure;
  className?: string;
  label?: string;
  /** Drop the empty rows above and below, where height is scarce. */
  cropped?: boolean;
}) {
  const [top, bottom] = cropped ? rows(figure) : [TOP_POS, BOTTOM_POS];
  let x = 14;
  const parts: React.ReactNode[] = [];

  if (figure.clef) {
    parts.push(figure.clef === "treble" ? <TrebleClef key="clef" x={x + 14} /> : <BassClef key="clef" x={x + 8} />);
    x += 46;
  }
  if (figure.key && figure.key.count > 0) {
    figure.key.positions.forEach((pos, i) => {
      parts.push(<AccidentalGlyph key={`ks${i}`} kind={figure.key!.kind} x={x + 6 + i * 11} y={y(pos)} />);
    });
    x += figure.key.count * 11 + 12;
  } else if (figure.key) {
    x += 8;
  }
  if (figure.time) {
    const [top, bottom] = figure.time;
    parts.push(
      <g key="time" fontFamily="var(--font-display)" fontWeight={700} fontSize={25} fill={INK} textAnchor="middle">
        <text x={x + 10} y={y(6) + 9}>{top}</text>
        <text x={x + 10} y={y(2) + 9}>{bottom}</text>
      </g>,
    );
    x += 32;
  }

  const events = figure.events;
  const noteXs: number[] = [];
  const startX = x + (events.length ? SLOT / 2 : 0);
  events.forEach((e, i) => {
    const ex = startX + i * SLOT;
    noteXs.push(ex);
    parts.push(<EventGlyph key={`e${i}`} event={e} x={ex} highlight={showMarks(figure) && e.type === "note" && e.mark} />);
  });
  // ties join a note to the next one
  events.forEach((e, i) => {
    const next = events[i + 1];
    if (e.type === "note" && e.tie && next?.type === "note") {
      parts.push(<Tie key={`t${i}`} x1={noteXs[i]} x2={noteXs[i + 1]} pos={e.pos} />);
    }
  });

  const width = Math.max(x + events.length * SLOT + (figure.time ? 10 : 18), 180);
  const barline = figure.time ? (
    <g>
      <line x1={width - 10} x2={width - 10} y1={y(8)} y2={y(0)} stroke={INK} strokeWidth={1.4} />
    </g>
  ) : null;

  return (
    <svg
      viewBox={`0 ${y(top) - PAD_Y} ${width} ${(top - bottom) * HALF + PAD_Y * 2}`}
      role="img"
      aria-label={label}
      className={className}
      style={{ maxWidth: width * 2.4 }}
    >
      {[0, 2, 4, 6, 8].map((p) => (
        <line key={p} x1={4} x2={width - 4} y1={y(p)} y2={y(p)} stroke="var(--color-rule-strong)" strokeWidth={1.1} />
      ))}
      <line x1={4} x2={4} y1={y(8)} y2={y(0)} stroke="var(--color-rule-strong)" strokeWidth={1.1} />
      {barline}
      {parts}
    </svg>
  );
}

/** Only ring the marked notes when some notes are not marked. */
function showMarks(figure: Figure): boolean {
  const notes = figure.events.filter((e) => e.type === "note");
  return notes.length > 1 && notes.some((n) => n.type === "note" && !n.mark);
}

function EventGlyph({ event, x, highlight }: { event: StaffEvent; x: number; highlight: boolean }) {
  if (event.type === "gap") return <Gap x={x} />;
  if (event.type === "rest") return <Rest dur={event.dur} x={x} />;
  return (
    <g>
      {highlight && <circle cx={x} cy={y(event.pos)} r={13} fill="var(--color-help-bg)" />}
      <Ledgers pos={event.pos} x={x} />
      {event.acc && <AccidentalGlyph kind={event.acc} x={x - 19} y={y(event.pos)} />}
      <NoteGlyph pos={event.pos} dur={event.dur} dots={event.dots} x={x} />
    </g>
  );
}

function Ledgers({ pos, x }: { pos: number; x: number }) {
  const lines: number[] = [];
  for (let p = -2; p >= pos; p -= 2) lines.push(p);
  for (let p = 10; p <= pos; p += 2) lines.push(p);
  return (
    <>
      {lines.map((p) => (
        <line key={p} x1={x - 12} x2={x + 12} y1={y(p)} y2={y(p)} stroke={INK} strokeWidth={1.3} />
      ))}
    </>
  );
}

const FILLED: Record<Duration, boolean> = { w: false, h: false, q: true, "8": true, "16": true };
const FLAGS: Record<Duration, number> = { w: 0, h: 0, q: 0, "8": 1, "16": 2 };

function NoteGlyph({ pos, dur, dots, x }: { pos: number; dur: Duration; dots: number; x: number }) {
  const cy = y(pos);
  const up = pos < 4;
  const filled = FILLED[dur];
  const stemLen = SP * 3.2;
  const stemX = up ? x + 6.2 : x - 6.2;
  const stemEnd = up ? cy - stemLen : cy + stemLen;
  const dotY = pos % 2 === 0 ? y(pos + 1) : cy;

  return (
    <g>
      {dur === "w" ? (
        <g transform={`translate(${x} ${cy})`}>
          <ellipse rx={8.4} ry={5.6} fill={INK} />
          <ellipse rx={3.6} ry={4.4} transform="rotate(-50)" fill="var(--color-surface)" />
        </g>
      ) : (
        <g transform={`translate(${x} ${cy}) rotate(-22)`}>
          <ellipse rx={7} ry={5} fill={filled ? INK : "var(--color-surface)"} stroke={INK} strokeWidth={filled ? 0 : 1.8} />
          {!filled && <ellipse rx={5.4} ry={2.2} fill="none" stroke={INK} strokeWidth={0.9} />}
        </g>
      )}
      {dur !== "w" && <line x1={stemX} x2={stemX} y1={cy} y2={stemEnd} stroke={INK} strokeWidth={1.5} />}
      {Array.from({ length: FLAGS[dur] }, (_, i) => (
        <path
          key={i}
          d={
            up
              ? `M ${stemX} ${stemEnd + i * 8} c 1 6 10 9 9 19 c -1 -6 -5 -9 -9 -10`
              : `M ${stemX} ${stemEnd - i * 8} c 1 -6 10 -9 9 -19 c -1 6 -5 9 -9 10`
          }
          fill={INK}
          stroke={INK}
          strokeWidth={1}
          strokeLinejoin="round"
        />
      ))}
      {Array.from({ length: dots }, (_, i) => (
        <circle key={i} cx={x + 13 + i * 6} cy={dotY} r={2.2} fill={INK} />
      ))}
    </g>
  );
}

function Tie({ x1, x2, pos }: { x1: number; x2: number; pos: number }) {
  const up = pos < 4; // stems up, so the tie curves below the heads
  const cy = y(pos) + (up ? 7 : -7);
  const bend = up ? 10 : -10;
  const mid = (x1 + x2) / 2;
  return (
    <path
      d={`M ${x1 + 4} ${cy} Q ${mid} ${cy + bend * 1.4} ${x2 - 4} ${cy} Q ${mid} ${cy + bend} ${x1 + 4} ${cy}`}
      fill={INK}
      stroke={INK}
      strokeWidth={1}
    />
  );
}

function Rest({ dur, x }: { dur: Duration; x: number }) {
  const mid = y(4);
  switch (dur) {
    case "w":
      return <rect x={x - 8} y={y(6)} width={16} height={6.5} fill={INK} />;
    case "h":
      return <rect x={x - 8} y={y(4) - 6.5} width={16} height={6.5} fill={INK} />;
    case "q":
      return (
        <path
          d={`M ${x - 3} ${mid - 17} L ${x + 5} ${mid - 7} L ${x - 2} ${mid + 1} L ${x + 5} ${mid + 9}
              C ${x - 3} ${mid + 5} ${x - 6} ${mid + 13} ${x + 1} ${mid + 18}`}
          fill="none"
          stroke={INK}
          strokeWidth={3.2}
          strokeLinejoin="bevel"
          strokeLinecap="round"
        />
      );
    case "8":
    case "16": {
      const flags = dur === "8" ? 1 : 2;
      const top = mid - 9;
      return (
        <g fill={INK} stroke={INK}>
          <line x1={x + 5} y1={top} x2={x - 3} y2={mid + 16 + (flags - 1) * 6} strokeWidth={1.8} />
          {Array.from({ length: flags }, (_, i) => {
            const fy = top + i * 9;
            const fx = x + 5 - i * 2.2;
            return (
              <g key={i}>
                <circle cx={fx - 8} cy={fy + 1} r={3} stroke="none" />
                <path d={`M ${fx - 9} ${fy + 3} Q ${fx - 3} ${fy + 4} ${fx} ${fy}`} fill="none" strokeWidth={1.6} />
              </g>
            );
          })}
        </g>
      );
    }
  }
}

function Gap({ x }: { x: number }) {
  return (
    <g>
      <rect
        x={x - 15}
        y={y(8) - 6}
        width={30}
        height={SP * 4 + 12}
        rx={5}
        fill="var(--color-help-bg)"
        stroke="var(--color-help)"
        strokeWidth={1.4}
        strokeDasharray="4 3"
      />
      <text x={x} y={y(4) + 7} textAnchor="middle" fontFamily="var(--font-display)" fontWeight={700} fontSize={20} fill="var(--color-help)">
        ?
      </text>
    </g>
  );
}

export function AccidentalGlyph({ kind, x, y: cy }: { kind: Accidental | "sharp" | "flat"; x: number; y: number }) {
  if (kind === "sharp") {
    return (
      <g stroke={INK} strokeLinecap="butt">
        <line x1={x - 2.4} x2={x - 2.4} y1={cy - 11} y2={cy + 12} strokeWidth={1.3} />
        <line x1={x + 2.4} x2={x + 2.4} y1={cy - 12} y2={cy + 11} strokeWidth={1.3} />
        <line x1={x - 5} x2={x + 5} y1={cy - 2} y2={cy - 5.5} strokeWidth={2.4} />
        <line x1={x - 5} x2={x + 5} y1={cy + 5.5} y2={cy + 2} strokeWidth={2.4} />
      </g>
    );
  }
  if (kind === "flat") {
    return (
      <g stroke={INK} fill="none">
        <line x1={x - 3} x2={x - 3} y1={cy - 17} y2={cy + 6} strokeWidth={1.4} />
        <path d={`M ${x - 3} ${cy + 6} C ${x + 7} ${cy} ${x + 7} ${cy - 7} ${x - 3} ${cy - 2}`} strokeWidth={2.2} />
      </g>
    );
  }
  return (
    <g stroke={INK}>
      <line x1={x - 3} x2={x - 3} y1={cy - 13} y2={cy + 5} strokeWidth={1.3} />
      <line x1={x + 3} x2={x + 3} y1={cy - 5} y2={cy + 13} strokeWidth={1.3} />
      <line x1={x - 3} x2={x + 3} y1={cy - 2.5} y2={cy - 5} strokeWidth={2.4} />
      <line x1={x - 3} x2={x + 3} y1={cy + 5} y2={cy + 2.5} strokeWidth={2.4} />
    </g>
  );
}

/** Treble (G) clef: its spiral curls around the G line (position 2). */
function TrebleClef({ x }: { x: number }) {
  const g = y(2);
  const s = SP / 12;
  const p = (dx: number, dy: number) => `${x + dx * s} ${g + dy * s}`;
  return (
    <g fill="none" stroke={INK} strokeLinecap="round" strokeLinejoin="round">
      <path
        strokeWidth={2.6}
        d={`M ${p(1, 0)}
            C ${p(-5, -3)} ${p(-7, 7)} ${p(0, 9)}
            C ${p(9, 10)} ${p(13, 1)} ${p(10, -6)}
            C ${p(6, -14)} ${p(-6, -13)} ${p(-11, -5)}
            C ${p(-17, 5)} ${p(-10, 18)} ${p(3, 17)}
            C ${p(14, 16)} ${p(15, 3)} ${p(10, -6)}`}
      />
      <path
        strokeWidth={2.6}
        d={`M ${p(-11, -5)}
            C ${p(-4, -14)} ${p(10, -26)} ${p(9, -42)}
            C ${p(8, -52)} ${p(0, -52)} ${p(-1, -42)}
            C ${p(-2, -30)} ${p(1, -12)} ${p(4, 8)}
            L ${p(6, 26)}
            C ${p(7, 33)} ${p(0, 36)} ${p(-4, 31)}`}
      />
      <circle cx={x - 3.4 * s} cy={g + 29 * s} r={3.4 * s} fill={INK} stroke="none" />
    </g>
  );
}

/** Bass (F) clef: the dot sits on the F line (position 6), with two dots either side of it. */
function BassClef({ x }: { x: number }) {
  const f = y(6);
  return (
    <g fill={INK} stroke={INK} strokeLinecap="round">
      <circle cx={x} cy={f} r={4.4} stroke="none" />
      <path
        d={`M ${x - 2} ${f - 3} C ${x + 2} ${f - 13} ${x + 22} ${f - 13} ${x + 22} ${f + 3}
            C ${x + 22} ${f + 17} ${x + 8} ${f + 27} ${x - 4} ${f + 32}`}
        fill="none"
        strokeWidth={2.8}
      />
      <circle cx={x + 29} cy={y(7)} r={2.3} stroke="none" />
      <circle cx={x + 29} cy={y(5)} r={2.3} stroke="none" />
    </g>
  );
}
