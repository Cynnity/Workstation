import { motion } from "motion/react";
import { SKILLS, type SkillInfo } from "@/lib/rpg";

const W = 340;
const H = 262;
const CX = W / 2;
const CY = 138;
const R = 92;

const point = (i: number, share: number): [number, number] => {
  const angle = -Math.PI / 2 + (i * 2 * Math.PI) / SKILLS.length;
  return [CX + Math.cos(angle) * R * share, CY + Math.sin(angle) * R * share];
};
const shape = (shares: number[]) => shares.map((s, i) => point(i, s).map((n) => n.toFixed(1)).join(",")).join(" ");

/** The five skills as one shape, so it shows at a glance what you put your time into. */
export function SkillMap({ skills }: { skills: SkillInfo[] }) {
  const edge = Math.max(5, Math.ceil(Math.max(...skills.map((s) => s.level)) / 5) * 5);
  // Level 1 is a small shape already, and not a dot
  const shares = skills.map((s) => 0.12 + 0.88 * ((s.level - 1 + s.into / s.need) / edge));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto block w-full max-w-[22rem]" role="img" aria-label={`Skills: ${skills.map((s, i) => `${SKILLS[i].name} level ${s.level}`).join(", ")}`}>
      {[0.34, 0.67, 1].map((ring) => (
        <polygon key={ring} points={shape(SKILLS.map(() => ring))} fill="none" className="stroke-line/10" strokeWidth={1} />
      ))}
      {SKILLS.map(({ id }, i) => {
        const [x, y] = point(i, 1);
        return <line key={id} x1={CX} y1={CY} x2={x} y2={y} className="stroke-line/10" strokeWidth={1} />;
      })}
      <motion.polygon
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        style={{ transformOrigin: `${CX}px ${CY}px` }}
        points={shape(shares)}
        fill="var(--ws-accent)"
        fillOpacity={0.24}
        stroke="var(--ws-accent)"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {SKILLS.map(({ id, name, color }, i) => {
        const [x, y] = point(i, shares[i]);
        const [tx, ty] = point(i, 1.17);
        return (
          <g key={id}>
            <circle cx={x} cy={y} r={4.5} fill={color} className="stroke-card" strokeWidth={2} />
            <text x={tx} y={ty} textAnchor={Math.abs(tx - CX) < 5 ? "middle" : tx > CX ? "start" : "end"} dominantBaseline="middle" className="fill-ink-soft text-[12px]">
              {name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
