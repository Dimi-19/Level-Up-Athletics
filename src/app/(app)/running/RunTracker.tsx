"use client";

import { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, Polyline, CircleMarker } from "react-leaflet";
import { MapPin, Play, Square, Check, X } from "lucide-react";
import type { RoutePoint } from "@/lib/supabase/types";
import { logRun } from "./actions";
import "leaflet/dist/leaflet.css";

function haversineMeters(a: RoutePoint, b: RoutePoint): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function totalDistanceKm(points: RoutePoint[]): number {
  let meters = 0;
  for (let i = 1; i < points.length; i++) {
    meters += haversineMeters(points[i - 1], points[i]);
  }
  return meters / 1000;
}

function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function RunTracker({ unit }: { unit: "km" | "mi" }) {
  const [status, setStatus] = useState<"idle" | "tracking" | "finished">("idle");
  const [points, setPoints] = useState<RoutePoint[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [startTime, setStartTime] = useState(0);
  const watchIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (status !== "tracking") return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [status]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current != null) navigator.geolocation.clearWatch(watchIdRef.current);
    };
  }, []);

  function start() {
    if (!("geolocation" in navigator)) {
      setError("This browser doesn't support location tracking.");
      return;
    }
    setError(null);
    setPoints([]);
    const start = Date.now();
    setStartTime(start);
    setNow(start);
    setStatus("tracking");

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setPoints((prev) => [...prev, { lat: pos.coords.latitude, lng: pos.coords.longitude, t: Date.now() }]);
      },
      (err) => setError(`Location error: ${err.message}`),
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 15000 },
    );
  }

  function finish() {
    if (watchIdRef.current != null) navigator.geolocation.clearWatch(watchIdRef.current);
    setStatus("finished");
  }

  function discard() {
    setPoints([]);
    setStatus("idle");
  }

  const elapsedMs = status === "idle" ? 0 : now - startTime;
  const distanceKm = totalDistanceKm(points);
  const distanceDisplay = unit === "mi" ? distanceKm * 0.621371 : distanceKm;
  const endTime = status === "finished" ? (points[points.length - 1]?.t ?? now) : now;
  const durationSeconds = Math.round((endTime - startTime) / 1000);
  const center: [number, number] = points.length > 0 ? [points[points.length - 1].lat, points[points.length - 1].lng] : [0, 0];

  if (status === "idle") {
    return (
      <div className="card-accent flex flex-col items-center gap-2 text-center">
        <MapPin className="h-6 w-6 text-sky-400" />
        <p className="text-sm font-medium text-white">Track a run with GPS</p>
        <p className="text-xs text-zinc-400">
          Keep this tab open and your screen on while you run — tracking pauses if the browser is backgrounded or
          the screen locks.
        </p>
        <button type="button" onClick={start} className="btn-primary mt-1">
          <Play className="h-4 w-4" /> Start GPS run
        </button>
        {error && <p className="text-xs text-red-300">{error}</p>}
      </div>
    );
  }

  return (
    <div className="card space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-zinc-500">Time</p>
          <p className="font-mono text-lg font-semibold text-white">{formatClock(elapsedMs)}</p>
        </div>
        <div>
          <p className="text-xs text-zinc-500">Distance</p>
          <p className="font-mono text-lg font-semibold text-white">
            {distanceDisplay.toFixed(2)} {unit}
          </p>
        </div>
        {status === "tracking" ? (
          <button type="button" onClick={finish} className="btn-primary">
            <Square className="h-4 w-4" /> Finish
          </button>
        ) : (
          <div className="flex gap-2">
            <button type="button" onClick={discard} className="btn-ghost">
              <X className="h-4 w-4" /> Discard
            </button>
          </div>
        )}
      </div>

      {points.length > 0 && (
        <div className="h-64 overflow-hidden rounded-xl">
          <MapContainer center={center} zoom={16} scrollWheelZoom={false} style={{ height: "100%", width: "100%" }}>
            <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <Polyline positions={points.map((p) => [p.lat, p.lng])} color="#10b981" weight={4} />
            <CircleMarker center={center} radius={6} pathOptions={{ color: "#10b981", fillColor: "#10b981", fillOpacity: 1 }} />
          </MapContainer>
        </div>
      )}
      {points.length === 0 && status === "tracking" && (
        <p className="text-sm text-zinc-500">Waiting for a GPS signal...</p>
      )}

      {status === "finished" && (
        <form action={logRun} className="space-y-2 border-t border-white/5 pt-3">
          <input type="hidden" name="route" value={JSON.stringify(points)} />
          <input type="hidden" name="runDate" value={new Date().toISOString().slice(0, 10)} />
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col">
              <label className="text-xs text-zinc-500">Distance ({unit})</label>
              <input type="number" name="distance" step="0.01" defaultValue={distanceDisplay.toFixed(2)} className="input-field w-24" />
            </div>
            <div className="flex flex-col">
              <label className="text-xs text-zinc-500">Minutes</label>
              <input type="number" name="minutes" defaultValue={Math.floor(durationSeconds / 60)} className="input-field w-20" />
            </div>
            <div className="flex flex-col">
              <label className="text-xs text-zinc-500">Seconds</label>
              <input type="number" name="seconds" defaultValue={durationSeconds % 60} className="input-field w-20" />
            </div>
            <div className="flex flex-col">
              <label className="text-xs text-zinc-500">RPE (1-10)</label>
              <input type="number" name="rpe" min="1" max="10" className="input-field w-20" />
            </div>
            <button type="submit" className="btn-primary">
              <Check className="h-4 w-4" /> Save run
            </button>
            <button type="button" onClick={discard} className="btn-ghost">
              Discard
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
