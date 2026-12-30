import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Award, Flame, Heart, Play, RotateCcw, Trophy, Zap } from 'lucide-react';
import { formatRupiah, SportActivityDef } from '../shared/types';

export interface SportPerformance {
  score: number;
  target: number;
  rating: 'Sempurna' | 'Bagus' | 'Cukup';
  bonusCash: number;
  energyGain: number;
  healthBoost: number;
  fitnessXp: number;
}

function buildPerformance(sport: SportActivityDef, score: number, target: number): SportPerformance {
  const ratio = target > 0 ? score / target : 1;
  const rating: SportPerformance['rating'] =
    ratio >= 0.9 ? 'Sempurna' : ratio >= 0.55 ? 'Bagus' : 'Cukup';
  const mult = rating === 'Sempurna' ? 1.25 : rating === 'Bagus' ? 1.0 : 0.75;
  return {
    score,
    target,
    rating,
    bonusCash: Math.round((sport.cashBonus * mult) / 1000) * 1000,
    energyGain: Math.min(100, Math.round(sport.energyGain * (0.85 + Math.min(0.3, ratio * 0.3)))),
    healthBoost: Math.round(sport.healthBoost * mult),
    fitnessXp: Math.round(sport.xpReward * mult),
  };
}

/**
 * 1) Jogging / Lari Pagi — Rhythm/timing tap mini-game (Space or tap in green zone)
 */
export function JoggingMiniGame({
  sport,
  onComplete,
  onCancel,
}: {
  sport: SportActivityDef;
  onComplete: (perf: SportPerformance) => void;
  onCancel: () => void;
}) {
  const TOTAL_STEPS = 8;
  const [step, setStep] = useState(0);
  const [hits, setHits] = useState(0);
  const [streak, setStreak] = useState(0);
  const [feedback, setFeedback] = useState<'idle' | 'perfect' | 'good' | 'miss'>('idle');
  const [pos, setPos] = useState(0.5);
  const [zoneCenter, setZoneCenter] = useState(0.5);
  const zoneHalf = 0.14;

  const posRef = useRef(0.1);
  const dirRef = useRef(1);
  const speedRef = useRef(1.05);
  const stepRef = useRef(0);
  const hitsRef = useRef(0);
  const doneRef = useRef(false);
  const zoneRef = useRef(0.5);
  const lockFeedbackRef = useRef(0);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!doneRef.current) {
        let p = posRef.current + dirRef.current * speedRef.current * dt;
        if (p >= 1) {
          p = 1;
          dirRef.current = -1;
        } else if (p <= 0) {
          p = 0;
          dirRef.current = 1;
        }
        posRef.current = p;
        setPos(p);
      }
      if (lockFeedbackRef.current > 0 && now > lockFeedbackRef.current) {
        lockFeedbackRef.current = 0;
        setFeedback('idle');
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const triggerStep = useCallback(() => {
    if (doneRef.current) return;
    const dist = Math.abs(posRef.current - zoneRef.current);
    const nextStep = stepRef.current + 1;
    stepRef.current = nextStep;
    let nextHits = hitsRef.current;

    if (dist <= zoneHalf * 0.5) {
      nextHits += 1;
      setStreak((s) => s + 1);
      setFeedback('perfect');
    } else if (dist <= zoneHalf) {
      nextHits += 1;
      setStreak((s) => s + 1);
      setFeedback('good');
    } else {
      setStreak(0);
      setFeedback('miss');
    }
    hitsRef.current = nextHits;
    setHits(nextHits);
    setStep(nextStep);
    lockFeedbackRef.current = performance.now() + 420;

    if (nextStep >= TOTAL_STEPS) {
      doneRef.current = true;
      window.setTimeout(() => {
        onComplete(buildPerformance(sport, nextHits, TOTAL_STEPS));
      }, 360);
    } else {
      const nextCenter = 0.22 + Math.random() * 0.56;
      zoneRef.current = nextCenter;
      setZoneCenter(nextCenter);
      speedRef.current = 1.05 + nextStep * 0.08;
    }
  }, [onComplete, sport]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        triggerStep();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [triggerStep]);

  const progressPct = Math.round((step / TOTAL_STEPS) * 100);
  const runnerPct = Math.min(96, Math.max(4, progressPct));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-slate-300 tabular-nums">
        <span>
          Langkah: <strong className="text-white">{step}/{TOTAL_STEPS}</strong>
        </span>
        <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
          <Flame className="w-3.5 h-3.5" />
          Tepat: {hits} {streak >= 2 ? `(${streak}x)` : ''}
        </span>
      </div>

      {/* Track Progress */}
      <div className="relative h-14 rounded-xl bg-slate-950 border border-white/10 overflow-hidden px-3 flex items-center">
        <div className="absolute inset-x-3 h-0.5 bg-white/15 border-t border-dashed border-white/25" />
        <div
          className="h-2 rounded-full bg-emerald-500/80 transition-transform duration-150"
          style={{ width: `${progressPct}%` }}
        />
        <div
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-emerald-500 border-2 border-white flex items-center justify-center text-[11px] font-black text-slate-950 shadow-md transition-[left] duration-200"
          style={{ left: `${runnerPct}%` }}
        >
          {step}
        </div>
        <div className="absolute right-3 top-1.5 text-[10px] font-mono text-emerald-300/80">
          FINISH
        </div>
      </div>

      {/* Timing Bar */}
      <div className="space-y-2">
        <div className="relative h-11 rounded-xl bg-slate-950 border border-white/15 overflow-hidden">
          {/* Green target zone */}
          <div
            className="absolute inset-y-0 bg-emerald-500/30 border-x-2 border-emerald-400"
            style={{
              left: `${(zoneCenter - zoneHalf) * 100}%`,
              width: `${zoneHalf * 2 * 100}%`,
            }}
          />
          <div
            className="absolute inset-y-0 bg-emerald-400/35"
            style={{
              left: `${(zoneCenter - zoneHalf * 0.5) * 100}%`,
              width: `${zoneHalf * 100}%`,
            }}
          />
          {/* Moving rhythm marker */}
          <div
            className="absolute top-1 bottom-1 w-2.5 -ml-1.5 rounded bg-amber-300 shadow-[0_0_10px_rgba(252,211,77,0.8)]"
            style={{ left: `${pos * 100}%` }}
          />
        </div>

        <div className="h-5 text-center text-xs font-bold">
          {feedback === 'perfect' && <span className="text-emerald-300">Pas Banget! Ritme Mantap!</span>}
          {feedback === 'good' && <span className="text-sky-300">Bagus! Lanjutkan!</span>}
          {feedback === 'miss' && <span className="text-amber-300">Sedikit meleset, coba lagi!</span>}
          {feedback === 'idle' && (
            <span className="text-slate-400 font-normal">
              Tekan <strong className="text-white">Spasi</strong> atau ketuk tombol saat garis di zona hijau
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={triggerStep}
          className="flex-1 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 font-extrabold text-sm transition-transform"
        >
          Tap / Spasi — Langkah!
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
        >
          Batal
        </button>
      </div>
    </div>
  );
}

/**
 * 2) Push-Up / Fitness — Rapid-tap / hold-and-release strength meter with 12s timer
 */
export function PushupMiniGame({
  sport,
  onComplete,
  onCancel,
}: {
  sport: SportActivityDef;
  onComplete: (perf: SportPerformance) => void;
  onCancel: () => void;
}) {
  const TARGET_REPS = 18;
  const DURATION = sport.durationSec || 12;
  const [timeLeft, setTimeLeft] = useState(DURATION);
  const [meter, setMeter] = useState(0);
  const [reps, setReps] = useState(0);
  const [holding, setHolding] = useState(false);

  const meterRef = useRef(0);
  const repsRef = useRef(0);
  const timeRef = useRef(DURATION);
  const holdingRef = useRef(false);
  const doneRef = useRef(false);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (doneRef.current) return;

      timeRef.current = Math.max(0, timeRef.current - dt);
      setTimeLeft(timeRef.current);

      if (holdingRef.current) {
        meterRef.current = Math.min(100, meterRef.current + dt * 95);
        setMeter(meterRef.current);
      } else if (meterRef.current > 0) {
        meterRef.current = Math.max(0, meterRef.current - dt * 28);
        setMeter(meterRef.current);
      }

      if (timeRef.current <= 0) {
        doneRef.current = true;
        onComplete(buildPerformance(sport, repsRef.current, TARGET_REPS));
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [onComplete, sport]);

  const registerRep = useCallback((boost = 1) => {
    if (doneRef.current) return;
    const nextReps = repsRef.current + boost;
    repsRef.current = nextReps;
    setReps(nextReps);
    if (nextReps >= TARGET_REPS) {
      doneRef.current = true;
      onComplete(buildPerformance(sport, nextReps, TARGET_REPS));
    }
  }, [onComplete, sport]);

  const handleTap = useCallback(() => {
    if (doneRef.current) return;
    meterRef.current = Math.min(100, meterRef.current + 26);
    setMeter(meterRef.current);
    if (meterRef.current >= 90) {
      meterRef.current = 20;
      setMeter(20);
      registerRep(2);
    } else {
      registerRep(1);
    }
  }, [registerRep]);

  const handleRelease = useCallback(() => {
    if (!holdingRef.current) return;
    holdingRef.current = false;
    setHolding(false);
    if (meterRef.current >= 55) {
      const gained = meterRef.current >= 88 ? 2 : 1;
      meterRef.current = 12;
      setMeter(12);
      registerRep(gained);
    }
  }, [registerRep]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        handleTap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTap]);

  const pct = Math.min(100, Math.round((reps / TARGET_REPS) * 100));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs tabular-nums">
        <span className="text-slate-300">
          Rep: <strong className="text-white text-sm">{reps}</strong> / {TARGET_REPS}
        </span>
        <span className="font-mono font-bold text-amber-300">
          Sisa {timeLeft.toFixed(1)}d
        </span>
      </div>

      {/* Strength meter */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span>Power Meter</span>
          <span className="font-mono text-emerald-300">{Math.round(meter)}%</span>
        </div>
        <div className="h-5 rounded-lg bg-slate-950 border border-white/15 overflow-hidden">
          <div
            className="h-full transition-[width] duration-75 rounded-r-md"
            style={{
              width: `${meter}%`,
              background:
                meter >= 85
                  ? 'linear-gradient(90deg, #f59e0b, #10b981)'
                  : 'linear-gradient(90deg, #0284c7, #22c55e)',
            }}
          />
        </div>
      </div>

      {/* Reps Progress */}
      <div className="p-3 rounded-xl bg-slate-950 border border-white/10 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-300">Progres Target Latihan</span>
          <span className="font-mono text-white font-bold">{pct}%</span>
        </div>
        <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-emerald-400 transition-[width] duration-100"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="text-[11px] text-slate-400">
          Tap cepat <strong className="text-white">Spasi / Tombol</strong> atau tahan lalu lepas saat bar penuh untuk bonus 2 rep!
        </p>
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={handleTap}
          onPointerDown={() => {
            holdingRef.current = true;
            setHolding(true);
          }}
          onPointerUp={handleRelease}
          onPointerLeave={handleRelease}
          className={`flex-1 py-3.5 rounded-xl font-extrabold text-sm transition-transform select-none ${
            holding
              ? 'bg-amber-400 text-slate-950 scale-[0.98]'
              : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 active:scale-[0.98]'
          }`}
        >
          {holding ? 'Lepas untuk Push-Up!' : 'Tap / Tahan — Push-Up!'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
        >
          Batal
        </button>
      </div>
    </div>
  );
}

/**
 * 3) Badminton / Sepak Bola (Quick Rally) — Lightweight 2D Canvas reflex mini-game
 */
interface RallyTarget {
  id: number;
  kind: 'shuttle' | 'ball';
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export function RallyMiniGame({
  sport,
  onComplete,
  onCancel,
}: {
  sport: SportActivityDef;
  onComplete: (perf: SportPerformance) => void;
  onCancel: () => void;
}) {
  const TARGET_SCORE = 12;
  const DURATION = sport.durationSec || 15;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetsRef = useRef<RallyTarget[]>([]);
  const nextIdRef = useRef(1);
  const scoreRef = useRef(0);
  const missesRef = useRef(0);
  const timeRef = useRef(DURATION);
  const spawnRef = useRef(0);
  const doneRef = useRef(false);

  const [score, setScore] = useState(0);
  const [misses, setMisses] = useState(0);
  const [timeLeft, setTimeLeft] = useState(DURATION);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    let raf = 0;
    let last = performance.now();

    const spawnOne = () => {
      const isShuttle = Math.random() < 0.5;
      const startX = 48 + Math.random() * (W - 96);
      targetsRef.current.push({
        id: nextIdRef.current++,
        kind: isShuttle ? 'shuttle' : 'ball',
        x: startX,
        y: H - 22,
        vx: (W / 2 - startX) * (0.25 + Math.random() * 0.35),
        vy: -(245 + Math.random() * 75),
        r: isShuttle ? 22 : 24,
      });
    };

    spawnOne();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (doneRef.current) return;

      timeRef.current = Math.max(0, timeRef.current - dt);
      setTimeLeft(timeRef.current);

      spawnRef.current += dt;
      const spawnGap = Math.max(0.75, 1.35 - scoreRef.current * 0.03);
      if (spawnRef.current >= spawnGap && targetsRef.current.length < 3) {
        spawnRef.current = 0;
        spawnOne();
      }

      // Draw court background
      ctx.fillStyle = '#0f2f24';
      ctx.fillRect(0, 0, W, H);

      // Court lines
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(14, 14, W - 28, H - 28);
      ctx.beginPath();
      ctx.moveTo(W / 2, 14);
      ctx.lineTo(W / 2, H - 14);
      ctx.moveTo(14, H * 0.72);
      ctx.lineTo(W - 14, H * 0.72);
      ctx.stroke();

      // Update & draw flying targets
      const alive: RallyTarget[] = [];
      for (const t of targetsRef.current) {
        t.vy += 290 * dt;
        t.x += t.vx * dt;
        t.y += t.vy * dt;
        if (t.x < t.r + 8) {
          t.x = t.r + 8;
          t.vx = Math.abs(t.vx);
        } else if (t.x > W - t.r - 8) {
          t.x = W - t.r - 8;
          t.vx = -Math.abs(t.vx);
        }
        if (t.y > H + t.r) {
          missesRef.current += 1;
          setMisses(missesRef.current);
          continue;
        }
        alive.push(t);

        ctx.save();
        ctx.translate(t.x, t.y);
        // Subtle glow ring so touch/click hitbox is crystal clear
        ctx.strokeStyle = t.kind === 'shuttle' ? 'rgba(250,204,21,0.55)' : 'rgba(56,189,248,0.55)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, t.r + 4, 0, Math.PI * 2);
        ctx.stroke();

        if (t.kind === 'shuttle') {
          // Crisp shuttlecock vector
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.moveTo(0, -16);
          ctx.lineTo(14, 6);
          ctx.lineTo(-14, 6);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(-10, 4, 20, 4);
          ctx.fillStyle = '#fef3c7';
          ctx.beginPath();
          ctx.arc(0, 11, 7, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Crisp soccer ball vector
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.arc(0, 0, t.r - 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(0, 0, 7, 0, Math.PI * 2);
          ctx.fill();
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(Math.cos(a) * 14, Math.sin(a) * 14, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
      targetsRef.current = alive;

      if (timeRef.current <= 0) {
        doneRef.current = true;
        onComplete(buildPerformance(sport, scoreRef.current, TARGET_SCORE));
        return;
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [onComplete, sport]);

  const handleCanvasTap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (doneRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;

    const hitIdx = targetsRef.current.findIndex(
      (t) => Math.hypot(t.x - x, t.y - y) <= t.r + 18
    );
    if (hitIdx >= 0) {
      targetsRef.current.splice(hitIdx, 1);
      scoreRef.current += 1;
      setScore(scoreRef.current);
      if (scoreRef.current >= TARGET_SCORE) {
        doneRef.current = true;
        onComplete(buildPerformance(sport, scoreRef.current, TARGET_SCORE));
      }
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs tabular-nums">
        <span className="text-slate-300">
          Skor: <strong className="text-emerald-300 text-sm">{score}</strong> / {TARGET_SCORE}
          {misses > 0 ? <span className="ml-2 text-slate-400">· Jatuh {misses}</span> : null}
        </span>
        <span className="font-mono font-bold text-amber-300">Sisa {timeLeft.toFixed(1)}d</span>
      </div>

      <canvas
        ref={canvasRef}
        width={420}
        height={230}
        onPointerDown={handleCanvasTap}
        className="w-full h-auto rounded-xl border border-emerald-500/40 cursor-crosshair touch-none block"
      />

      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
        <span>Ketuk/klik kok &amp; bola sebelum jatuh ke garis bawah.</span>
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold shrink-0"
        >
          Batal
        </button>
      </div>
    </div>
  );
}

/**
 * Cheerful Completion Popup shown inside ActivityModal after any sport mini-game
 */
export function SportResultView({
  sport,
  result,
  fitnessTotal,
  onPlayAgain,
  onPickOther,
  onClose,
}: {
  sport: SportActivityDef;
  result: SportPerformance;
  fitnessTotal: number;
  onPlayAgain: () => void;
  onPickOther: () => void;
  onClose: () => void;
}) {
  return (
    <div className="p-4 rounded-xl bg-slate-950 border border-emerald-400/50 text-center space-y-4">
      <div className="mx-auto w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-400/70 flex items-center justify-center">
        <Trophy className="w-6 h-6 text-amber-300" />
      </div>
      <div className="space-y-1">
        <div className="text-lg font-extrabold text-white">
          {result.rating === 'Sempurna'
            ? 'Luar Biasa! Latihan Sempurna'
            : result.rating === 'Bagus'
              ? 'Mantap! Tubuh Makin Bugar'
              : 'Selesai! Tetap Semangat Olahraga'}
        </div>
        <p className="text-xs text-slate-400">
          {sport.name} · Skor {result.score} / {result.target}
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs tabular-nums">
        <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10">
          <div className="text-emerald-300 font-bold inline-flex items-center gap-1">
            <Zap className="w-3.5 h-3.5" />+{result.energyGain}%
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Energi</div>
        </div>
        <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10">
          <div className="text-rose-300 font-bold inline-flex items-center gap-1">
            <Heart className="w-3.5 h-3.5" />+{result.healthBoost}%
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Kesehatan</div>
        </div>
        <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10">
          <div className="text-amber-300 font-bold">{formatRupiah(result.bonusCash)}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">Bonus Sehat</div>
        </div>
        <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10">
          <div className="text-sky-300 font-bold inline-flex items-center gap-1">
            <Award className="w-3.5 h-3.5" />+{result.fitnessXp}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Skor Fit ({fitnessTotal})</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={onPlayAgain}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Main Lagi
        </button>
        <button
          type="button"
          onClick={onPickOther}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold"
        >
          <Play className="w-3.5 h-3.5" />
          Pilih Olahraga Lain
        </button>
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-lg border border-white/15 hover:bg-white/10 text-slate-300 text-xs font-semibold"
        >
          Selesai
        </button>
      </div>
    </div>
  );
}
