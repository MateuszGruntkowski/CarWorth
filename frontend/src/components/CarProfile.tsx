/** Original side-view drawings, one shape per body type. The car faces right. */
interface Shape { roof: number; rearBase: number; roofRear: number; roofFront: number; screenBase: number; belt: number; tail: number; nose: number; start: number; end: number }

const SEDAN: Shape = { start: 30, end: 572, rearBase: 122, roofRear: 196, roofFront: 330, screenBase: 420, roof: 58, belt: 106, tail: 108, nose: 128 };
const SHAPES: Record<string, Partial<Shape>> = {
  sedan: {},
  combi: { rearBase: 44, roofRear: 82, tail: 112 },
  suv: { rearBase: 46, roofRear: 76, roofFront: 342, roof: 36, belt: 98, tail: 100, nose: 116 },
  compact: { start: 62, end: 548, rearBase: 74, roofRear: 130, screenBase: 418, roof: 52 },
  "city-car": { start: 88, end: 522, rearBase: 100, roofRear: 134, roofFront: 330, screenBase: 420, roof: 44, nose: 126 },
  mini: { start: 100, end: 512, rearBase: 110, roofRear: 142, roofFront: 322, screenBase: 408, roof: 50 },
  minivan: { rearBase: 46, roofRear: 72, roofFront: 350, screenBase: 470, roof: 34, belt: 102, nose: 132 },
  coupe: { rearBase: 96, roofRear: 222, roofFront: 322, screenBase: 418, roof: 70, tail: 112, nose: 134 },
  cabrio: {},
};

export default function CarProfile({ body, color = "#f4f0e6", glass = "#0d1530", className = "" }:
  { body?: string; color?: string; glass?: string; className?: string }) {
  const s: Shape = { ...SEDAN, ...SHAPES[body ?? "sedan"] };
  const open = body === "cabrio";
  const [rear, front] = [s.start + 96, s.end - 100];
  const top = open
    ? `L ${s.screenBase} ${s.belt}`
    : `L ${s.rearBase} ${s.belt} Q ${s.roofRear - 24} ${s.roof + 6} ${s.roofRear} ${s.roof}
       Q ${(s.roofRear + s.roofFront) / 2} ${s.roof - 8} ${s.roofFront} ${s.roof} Q ${s.roofFront + 22} ${s.roof + 4} ${s.screenBase} ${s.belt}`;
  return (
    <svg viewBox="0 0 600 210" className={className} role="img" aria-label={`Side view of a ${body ?? "sedan"} car`}>
      <rect x="10" y="190" width="580" height="4" fill="#e00a17" />
      <path fill={color} d={`M ${s.start} 166 L ${s.start} ${s.tail + 14} Q ${s.start} ${s.tail} ${s.start + 16} ${s.tail - 2} ${top}
        L ${s.end - 42} ${s.nose} Q ${s.end} ${s.nose + 8} ${s.end} 148 L ${s.end - 4} 170 L ${front + 46} 170
        A 46 46 0 0 0 ${front - 46} 170 L ${rear + 46} 170 A 46 46 0 0 0 ${rear - 46} 170 L ${s.start + 6} 170 Z`} />
      {open ? (
        <g stroke={color} strokeWidth="9" strokeLinecap="round" fill="none">
          <path d={`M ${s.screenBase - 6} ${s.belt} L ${s.screenBase - 52} 68`} />
          <path d={`M 250 ${s.belt} q 0 -26 24 -20 l 6 20`} />
        </g>
      ) : (
        <>
          <path fill={glass} d={`M ${s.rearBase + 22} ${s.belt - 5} Q ${s.roofRear - 8} ${s.roof + 10} ${s.roofRear + 10} ${s.roof + 9}
            L ${s.roofFront - 4} ${s.roof + 9} Q ${s.roofFront + 16} ${s.roof + 14} ${s.screenBase - 22} ${s.belt - 5} Z`} />
          <path stroke={color} strokeWidth="11" d={`M ${(s.roofRear + s.roofFront) / 2 + 14} ${s.roof} l -6 ${s.belt - s.roof}`} />
        </>
      )}
      <path d={`M ${s.start + 4} 138 L ${s.end - 30} 138`} stroke="#e00a17" strokeWidth="7" />
      <path d={`M ${s.end - 34} ${s.nose + 7} l 30 8 l -28 4 Z`} fill="#ffc94d" />
      <rect x={s.start} y={s.tail + 8} width="11" height="18" fill="#e00a17" />
      {[rear, front].map((x) => (
        <g key={x} transform={`translate(${x} 156)`}>
          <circle r="38" fill="#070b19" />
          <circle r="25" fill="#c9cede" />
          {[0, 72, 144, 216, 288].map((a) => <path key={a} d="M -4 -6 L -7 -23 L 7 -23 L 4 -6 Z" fill="#17224a" transform={`rotate(${a})`} />)}
          <circle r="6" fill="#e00a17" />
        </g>
      ))}
    </svg>
  );
}
