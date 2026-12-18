"use client";

import { MapContainer, TileLayer, Polyline } from "react-leaflet";
import type { RoutePoint } from "@/lib/supabase/types";
import "leaflet/dist/leaflet.css";

export function RunRouteMap({ route }: { route: RoutePoint[] }) {
  if (route.length === 0) return null;
  const positions: [number, number][] = route.map((p) => [p.lat, p.lng]);
  const center = positions[Math.floor(positions.length / 2)];

  return (
    <div className="h-48 overflow-hidden rounded-xl">
      <MapContainer center={center} zoom={14} scrollWheelZoom={false} dragging={false} zoomControl={false} style={{ height: "100%", width: "100%" }}>
        <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Polyline positions={positions} color="#10b981" weight={4} />
      </MapContainer>
    </div>
  );
}
