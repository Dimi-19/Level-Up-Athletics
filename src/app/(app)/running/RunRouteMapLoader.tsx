"use client";

import dynamic from "next/dynamic";

export const RunRouteMap = dynamic(() => import("./RunRouteMap").then((m) => m.RunRouteMap), { ssr: false });
