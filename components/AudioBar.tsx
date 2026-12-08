"use client";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { fmtTime } from "@/lib/toeic";
import { useLang } from "@/lib/i18n";

export interface AudioBarHandle {
  play: () => void;
  pause: () => void;
  audio: HTMLAudioElement | null;
}

interface Props {
  src: string;
  /** exam = เล่นต่อเนื่อง ห้ามเลื่อน, practice = เล่นเฉพาะช่วง เลื่อน/ปรับความเร็วได้ */
  variant: "exam" | "practice";
  segment?: [number, number];
  label?: string;
  onTime?: (t: number) => void;
  onEnded?: () => void;
  compact?: boolean;
}

const SPEEDS = [0.75, 0.9, 1, 1.1, 1.25, 1.5];

const AudioBar = forwardRef<AudioBarHandle, Props>(function AudioBar(
  { src, variant, segment, label, onTime, onEnded, compact },
  ref,
) {
  const a = useRef<HTMLAudioElement>(null);
  const { t: tr } = useLang();
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [started, setStarted] = useState(false);
  const [loading, setLoading] = useState(false);
  const segRef = useRef(segment);
  segRef.current = segment;

  useImperativeHandle(ref, () => ({
    play: () => void a.current?.play(),
    pause: () => a.current?.pause(),
    audio: a.current,
  }));

  // เปลี่ยนช่วงเสียง (practice) → หยุดและย้ายไปจุดเริ่ม
  useEffect(() => {
    if (variant !== "practice" || !a.current || !segment) return;
    a.current.pause();
    try {
      a.current.currentTime = segment[0];
    } catch {}
    setT(segment[0]);
  }, [variant, segment?.[0], segment?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (a.current) a.current.playbackRate = speed;
  }, [speed]);

  const onTimeUpdate = () => {
    const el = a.current!;
    const now = el.currentTime;
    setT(now);
    onTime?.(now);
    const seg = segRef.current;
    if (variant === "practice" && seg && now >= seg[1]) {
      el.pause();
      el.currentTime = seg[1];
    }
  };

  const toggle = async () => {
    const el = a.current;
    if (!el) return;
    if (el.paused) {
      const seg = segRef.current;
      if (variant === "practice" && seg && (el.currentTime < seg[0] - 0.5 || el.currentTime >= seg[1] - 0.2)) {
        el.currentTime = seg[0];
      }
      setLoading(true);
      try {
        await el.play();
        setStarted(true);
      } catch {
        /* ผู้ใช้ต้องแตะก่อน (autoplay policy) */
      } finally {
        setLoading(false);
      }
    } else el.pause();
  };

  const seekBy = (d: number) => {
    const el = a.current;
    if (!el) return;
    const seg = segRef.current;
    const lo = seg ? seg[0] : 0;
    const hi = seg ? seg[1] : el.duration || 0;
    el.currentTime = Math.min(hi, Math.max(lo, el.currentTime + d));
  };

  const lo = variant === "practice" && segment ? segment[0] : 0;
  const hi = variant === "practice" && segment ? segment[1] : dur;
  const pos = Math.max(0, Math.min(hi - lo, t - lo));

  return (
    <div className={`w-full ${compact ? "" : "rounded-2xl bg-white p-3 shadow-lg ring-1 ring-black/10"}`}>
      <audio
        ref={a}
        src={src}
        preload={variant === "exam" ? "auto" : "metadata"}
        onTimeUpdate={onTimeUpdate}
        onLoadedMetadata={(e) => setDur(e.currentTarget.duration)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onWaiting={() => setLoading(true)}
        onPlaying={() => setLoading(false)}
        onEnded={() => {
          setPlaying(false);
          onEnded?.();
        }}
      />
      {variant === "exam" && !started ? (
        <button onClick={toggle} className="btn-lc w-full py-3 text-base">
          {loading ? tr("audio.loading") : tr("audio.start")}
        </button>
      ) : (
        <div className="flex items-center gap-2">
          <button
            onClick={toggle}
            aria-label={playing ? "Pause" : "Play"}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-teal-500 to-emerald-500 text-lg text-white shadow active:scale-95"
          >
            {loading ? "…" : playing ? "❚❚" : "▶"}
          </button>
          {variant === "practice" && (
            <button onClick={() => seekBy(-5)} className="hidden h-9 shrink-0 rounded-lg px-2 text-xs font-bold ring-1 ring-black/10 sm:block">
              −5s
            </button>
          )}
          <div className="min-w-0 flex-1">
            {label && <div className="truncate text-xs font-semibold text-ink-soft">{label}</div>}
            <input
              type="range"
              min={0}
              max={Math.max(1, hi - lo)}
              step={0.1}
              value={pos}
              disabled={variant === "exam"}
              onChange={(e) => {
                if (a.current) a.current.currentTime = lo + Number(e.target.value);
              }}
              className="h-2 w-full cursor-pointer accent-lc-500 disabled:cursor-default"
            />
            <div className="flex justify-between text-[11px] tabular-nums text-gray-500">
              <span>{fmtTime(pos)}</span>
              <span>{fmtTime(hi - lo)}</span>
            </div>
          </div>
          {variant === "practice" && (
            <>
              <button onClick={() => seekBy(5)} className="hidden h-9 shrink-0 rounded-lg px-2 text-xs font-bold ring-1 ring-black/10 sm:block">
                +5s
              </button>
              <select
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="h-9 shrink-0 rounded-lg bg-white px-1 text-xs font-bold ring-1 ring-black/10"
                aria-label={tr("audio.speed")}
              >
                {SPEEDS.map((s) => (
                  <option key={s} value={s}>
                    {s}x
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
      )}
    </div>
  );
});

export default AudioBar;
