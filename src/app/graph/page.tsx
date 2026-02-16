"use client";

import { GraphContainer } from "@/components/graph/graph-container";
import { Network, BarChart3 } from "lucide-react";
import Link from "next/link";

export default function GraphPage() {
  return (
    <div className="h-screen flex flex-col overflow-hidden">
      {/* Top bar */}
      <header className="h-12 border-b border-border/50 px-4 flex items-center justify-between bg-card/50 backdrop-blur-sm shrink-0 z-20">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-primary flex items-center justify-center">
            <Network className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="font-display text-sm font-bold">YCGraph</span>
        </Link>
        <Link
          href="/analytics"
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <BarChart3 className="w-3.5 h-3.5" />
          Analytics
        </Link>
      </header>

      {/* Graph viewport */}
      <div className="flex-1 relative overflow-hidden">
        <GraphContainer />
      </div>
    </div>
  );
}
