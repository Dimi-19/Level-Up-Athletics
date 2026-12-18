"use client";

import dynamic from "next/dynamic";

export const RunTracker = dynamic(() => import("./RunTracker").then((m) => m.RunTracker), {
  ssr: false,
  loading: () => <div className="card h-24 animate-pulse" />,
});
