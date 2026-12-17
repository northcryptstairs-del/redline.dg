import { useEffect, useRef } from 'react';

export type EngineMood = 'idle' | 'safe' | 'redzone' | 'bullseye' | 'banked' | 'blown';

interface PixelEngineCanvasProps {
  progress: number; // 0..1.3+
  mood: EngineMood;
  redlineLabel: string;
  currentLabel: string;
  resetKey?: string | number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

const W = 320;
const H = 104;

export function PixelEngineCanvas({
  progress,
  mood,
  redlineLabel,
  currentLabel,
  resetKey,
}: PixelEngineCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    targetProgress: progress,
    displayProgress: progress,
    mood,
    redlineLabel,
    currentLabel,
    tick: 0,
    particles: [] as Particle[],
    prevMood: mood,
    prevResetKey: resetKey,
  });

  useEffect(() => {
    const s = stateRef.current;
    if (resetKey !== s.prevResetKey) {
      s.particles = [];
      s.displayProgress = progress;
      s.prevResetKey = resetKey;
    }
    s.targetProgress = progress;
    s.redlineLabel = redlineLabel;
    s.currentLabel = currentLabel;

    if (mood !== s.prevMood || mood === 'blown' || mood === 'bullseye' || mood === 'redzone') {
      if (mood === 'blown') {
        for (let i = 0; i < 24; i++) {
          const angle = -Math.PI * Math.random();
          const speed = 25 + Math.random() * 55;
          s.particles.push({
            x: 84 + (Math.random() - 0.5) * 18,
            y: 44,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 15,
            life: 0.7 + Math.random() * 0.5,
            maxLife: 1.2,
            color: i % 3 === 0 ? '#ef4444' : i % 3 === 1 ? '#f59e0b' : '#94a3b8',
            size: i % 4 === 0 ? 4 : 3,
          });
        }
      } else if (mood === 'bullseye' || mood === 'banked') {
        const colors = ['#fbbf24', '#34d399', '#38bdf8', '#f4f1ea'];
        for (let i = 0; i < 20; i++) {
          s.particles.push({
            x: 195 + (Math.random() - 0.5) * 70,
            y: 48,
            vx: (Math.random() - 0.5) * 65,
            vy: -30 - Math.random() * 45,
            life: 0.8 + Math.random() * 0.5,
            maxLife: 1.3,
            color: colors[i % colors.length],
            size: 3,
          });
        }
      }
    }
    s.mood = mood;
    s.prevMood = mood;
  }, [progress, mood, redlineLabel, currentLabel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const px = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };

    const drawLoop = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      const s = stateRef.current;
      s.tick += dt;

      // Smooth needle & bar interpolation
      const lerpSpeed = prefersReduced ? 1 : Math.min(1, dt * 8);
      s.displayProgress += (s.targetProgress - s.displayProgress) * lerpSpeed;

      // Spawn ambient steam puffs from boiler chimney
      const steamRate = s.mood === 'blown' ? 0.08 : s.mood === 'redzone' ? 0.12 : 0.35;
      if (!prefersReduced && Math.floor((s.tick - dt) / steamRate) !== Math.floor(s.tick / steamRate)) {
        if (s.particles.length < 48) {
          s.particles.push({
            x: 78 + (Math.random() - 0.5) * 4,
            y: 26,
            vx: (Math.random() - 0.5) * 10 + 4,
            vy: -16 - Math.random() * 12,
            life: 0.75,
            maxLife: 0.75,
            color:
              s.mood === 'blown'
                ? '#475569'
                : s.mood === 'redzone'
                  ? '#fca5a5'
                  : '#cbd5e1',
            size: s.mood === 'blown' ? 4 : 3,
          });
        }
      }

      // Update particles
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const p = s.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (s.mood === 'blown' || s.mood === 'bullseye' || s.mood === 'banked') {
          p.vy += 65 * dt; // gravity on sparks/confetti
        }
        p.life -= dt;
        if (p.life <= 0) {
          s.particles.splice(i, 1);
        }
      }

      // Clear stage
      px(0, 0, W, H, '#0c101b');

      // Subtle retro star/rivet grid backdrop
      for (let gx = 16; gx < W; gx += 32) {
        px(gx, 14, 1, 1, '#1e2740');
        px(gx, 52, 1, 1, '#1e2740');
      }

      // Workshop floor platform
      px(0, 86, W, 18, '#171d2e');
      px(0, 86, W, 2, '#36415e');
      for (let tx = 8; tx < W; tx += 24) {
        px(tx, 92, 10, 2, '#242d45');
      }

      // Engine jitter in redzone or blown
      const revFactor = Math.min(1.2, Math.max(0.1, s.displayProgress));
      const jitterY =
        !prefersReduced && (s.mood === 'redzone' || s.mood === 'blown')
          ? Math.round(Math.sin(s.tick * 48) * (s.mood === 'blown' ? 2 : 1))
          : !prefersReduced
            ? Math.round(Math.sin(s.tick * (6 + revFactor * 18)) * 0.6)
            : 0;

      // === LEFT SIDE: PIXEL TURBO ENGINE / BOILER ===
      const ex = 44;
      const ey = 36 + jitterY;

      // Chimney stack
      px(74, 24 + jitterY, 10, 14, '#334155');
      px(72, 22 + jitterY, 14, 3, '#64748b');

      // Boiler body
      const bodyColor =
        s.mood === 'blown'
          ? '#451a1a'
          : s.mood === 'redzone'
            ? '#3b241d'
            : s.mood === 'bullseye'
              ? '#1e3a2f'
              : '#27324d';
      px(ex, ey, 64, 46, '#06080e'); // outline
      px(ex + 2, ey + 2, 60, 42, bodyColor);
      // Top highlight
      px(ex + 4, ey + 4, 56, 3, '#475569');
      // Brass bands
      px(ex + 12, ey + 2, 4, 42, '#b45309');
      px(ex + 46, ey + 2, 4, 42, '#b45309');

      // Core furnace window
      px(ex + 20, ey + 14, 22, 16, '#06080e');
      const furnaceColor =
        s.mood === 'blown'
          ? '#ef4444'
          : s.mood === 'bullseye'
            ? '#34d399'
            : s.mood === 'redzone'
              ? '#f97316'
              : '#fbbf24';
      const flicker = !prefersReduced && Math.sin(s.tick * 24) > 0 ? 1 : 0;
      px(ex + 22, ey + 16, 18, 12, furnaceColor);
      px(ex + 24 + flicker, ey + 18, 10, 6, '#fef3c7');

      // Animated flywheel on right side of boiler
      const wheelX = ex + 64;
      const wheelY = ey + 24;
      px(wheelX - 2, wheelY - 12, 14, 24, '#06080e');
      px(wheelX, wheelY - 10, 10, 20, '#475569');
      const spokeOffset = Math.floor((s.tick * (4 + revFactor * 18)) % 4) * 4;
      px(wheelX + 2, wheelY - 8 + spokeOffset, 6, 3, '#cbd5e1');

      // Engine legs
      px(ex + 6, 82, 8, 4, '#64748b');
      px(ex + 50, 82, 8, 4, '#64748b');

      // === PIXEL MECHANIC MASCOT ("PIP") ===
      const mx = 16;
      const bob =
        s.mood === 'bullseye' || s.mood === 'banked'
          ? -Math.abs(Math.round(Math.sin(s.tick * 10) * 4))
          : !prefersReduced
            ? Math.round(Math.sin(s.tick * 4) * 0.6)
            : 0;
      const my = 56 + bob;

      // Boots & overalls
      px(mx + 2, my + 24, 5, 6, '#1e293b');
      px(mx + 11, my + 24, 5, 6, '#1e293b');
      px(mx + 2, my + 14, 14, 11, s.mood === 'blown' ? '#334155' : '#2563eb');
      px(mx + 4, my + 16, 10, 4, '#60a5fa'); // pocket
      // Head
      px(mx + 3, my + 3, 12, 11, s.mood === 'blown' ? '#78716c' : '#fde68a');
      // Cap & Goggles
      px(mx + 2, my, 14, 5, '#d97706');
      px(mx + 12, my + 2, 6, 2, '#b45309'); // visor
      px(mx + 4, my + 4, 4, 3, '#38bdf8'); // goggle L
      px(mx + 10, my + 4, 4, 3, '#38bdf8'); // goggle R
      // Expression
      if (s.mood === 'blown') {
        px(mx + 7, my + 10, 4, 3, '#06080e'); // shocked O mouth
      } else if (s.mood === 'bullseye' || s.mood === 'banked') {
        px(mx + 6, my + 10, 6, 2, '#06080e'); // big grin
      } else {
        px(mx + 7, my + 10, 4, 1, '#06080e'); // calm mouth
      }
      // Raised wrench arm when celebrating
      if (s.mood === 'bullseye' || s.mood === 'banked') {
        px(mx - 2, my + 8, 4, 8, '#fde68a');
        px(mx - 3, my + 2, 6, 6, '#cbd5e1');
      }

      // === RIGHT SIDE: PRESSURE METER & LED GAUGE ===
      const gx = 132;
      const gy = 20;
      const gw = 172;
      const gh = 54;

      // Gauge housing
      px(gx, gy, gw, gh, '#06080e');
      px(gx + 2, gy + 2, gw - 4, gh - 4, '#141a29');
      px(gx + 4, gy + 4, gw - 8, gh - 8, '#0b0f19');

      // Scale ticks along top of meter
      const barX = gx + 10;
      const barY = gy + 24;
      const barW = gw - 20; // 152px
      const barH = 14;

      // Redline zone marker at 88%-100%
      const redStart = Math.round(barW * 0.85);
      px(barX + redStart, barY - 3, barW - redStart, 2, '#ef4444');
      // 100% vertical target line
      const targetX = barX + Math.round(barW * 0.92);
      px(targetX, barY - 5, 2, barH + 8, '#ef4444');

      // Draw 19 chunky pixel LED segments (each 6px wide + 2px gap)
      const segments = 19;
      const clampedProg = Math.min(1.08, Math.max(0, s.displayProgress));
      const filledSegments = Math.round((clampedProg / 1.0) * (segments - 1));

      for (let i = 0; i < segments; i++) {
        const sx = barX + i * 8;
        const isTargetSlot = i === segments - 2;
        const isOverSlot = i === segments - 1;
        const isLit =
          s.mood === 'blown'
            ? true
            : i < filledSegments || (s.displayProgress >= 1 && i <= segments - 2);

        let segColor = '#1e293b';
        if (isLit) {
          if (s.mood === 'blown' || isOverSlot) {
            segColor = '#ef4444';
          } else if (i >= segments - 4 || isTargetSlot) {
            segColor = s.mood === 'bullseye' ? '#34d399' : '#f97316';
          } else if (i >= segments - 8) {
            segColor = '#fbbf24';
          } else {
            segColor = '#34d399';
          }
        }
        px(sx, barY, 6, barH, segColor);
        if (isLit) {
          px(sx, barY, 6, 3, 'rgba(255,255,255,0.28)');
        }
      }

      // Labels inside gauge
      ctx.font = 'bold 8px monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('PRESSURE', barX, gy + 13);

      ctx.fillStyle =
        s.mood === 'blown'
          ? '#ef4444'
          : s.mood === 'bullseye'
            ? '#34d399'
            : '#fbbf24';
      ctx.textAlign = 'right';
      ctx.fillText(s.currentLabel.slice(0, 18), barX + barW, gy + 13);

      ctx.fillStyle = '#64748b';
      ctx.textAlign = 'left';
      ctx.fillText('0%', barX, barY + barH + 10);

      ctx.fillStyle = '#ef4444';
      ctx.textAlign = 'right';
      ctx.fillText(`REDLINE ${s.redlineLabel}`.slice(0, 20), barX + barW, barY + barH + 10);
      ctx.textAlign = 'left';

      // Render particles last on top
      for (const p of s.particles) {
        ctx.globalAlpha = Math.max(0.2, Math.min(1, p.life / p.maxLife));
        px(p.x, p.y, p.size, p.size, p.color);
      }
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(drawLoop);
    };

    rafId = requestAnimationFrame(drawLoop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="w-full overflow-hidden border-2 border-[#36415e] bg-[#0c101b] shadow-[4px_4px_0px_#06080e]">
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        data-testid="pixel-engine-canvas"
        aria-label="Animated pixel engine pressure gauge"
        className="pixel-canvas block w-full h-auto aspect-[320/104]"
      />
    </div>
  );
}
