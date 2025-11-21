'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePOS, DatabaseType } from '@/app/context/POSContext';
import {
  Activity, Server, Cpu, HardDrive,
  PieChart, BarChart, ArrowLeft, Zap, ShieldCheck
} from 'lucide-react';

export default function DiagnosticsView() {
  const { getMetrics, coreValues } = usePOS();
  const [metrics, setMetrics] = useState(getMetrics());

  const [uptime, setUptime] = useState('N/A');

  useEffect(() => {
    setMetrics(getMetrics());
    if (typeof window !== 'undefined') {
      setUptime(Math.round(performance.now() / 60000) + ' mins');
    }
  }, []);

  const totalScheduledHours = Object.values(metrics.hoursByType).reduce((a, b) => a + b, 0);

  const getPercent = (val: number, total: number) => {
    if (total === 0) return 0;
    return Math.round((val / total) * 100);
  };

  const cpuLoad = getPercent(metrics.hoursByType.PROJECT + metrics.hoursByType.QUEST, totalScheduledHours);
  const systemOverhead = getPercent(metrics.hoursByType.MAINTENANCE + metrics.hoursByType.HABIT, totalScheduledHours);

  return (
    <div className="min-h-screen bg-black text-emerald-500 font-mono p-8 selection:bg-emerald-900/50">

      {/* Header */}
      <header className="mb-10 flex items-center justify-between border-b border-emerald-900/50 pb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-3">
            <Activity className="w-6 h-6 animate-pulse" />
            SYSTEM DIAGNOSTICS
          </h1>
          <p className="text-emerald-700 text-xs mt-2">
            COMPONENT 4: EVOLVE LOOP // TELEMETRY
          </p>
        </div>

        <Link href="/" className="px-4 py-2 border border-emerald-900 hover:border-emerald-500 hover:bg-emerald-900/20 text-emerald-600 hover:text-emerald-400 text-xs font-bold rounded transition-all flex items-center gap-2">
          <ArrowLeft className="w-3 h-3" /> Return to Terminal
        </Link>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* --- CARD 1: CPU LOAD (Time Allocation) --- */}
        <div className="border border-emerald-900/50 bg-emerald-950/10 rounded-lg p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-sm font-bold flex items-center gap-2"><Cpu className="w-4 h-4" /> CPU LOAD (Time)</h2>
            <span className="text-xs text-emerald-700">{totalScheduledHours}h Total</span>
          </div>

          <div className="space-y-6">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span>Deep Work (Project/Quest)</span>
                <span>{cpuLoad}%</span>
              </div>
              <div className="w-full bg-emerald-900/30 h-2 rounded-full overflow-hidden">
                <div className="bg-emerald-500 h-full transition-all duration-1000" style={{ width: `${cpuLoad}%` }}></div>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span>System Overhead (Habit/Admin)</span>
                <span>{systemOverhead}%</span>
              </div>
              <div className="w-full bg-emerald-900/30 h-2 rounded-full overflow-hidden">
                <div className="bg-emerald-800 h-full transition-all duration-1000" style={{ width: `${systemOverhead}%` }}></div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-emerald-900/30">
              {(['PROJECT', 'QUEST', 'HABIT', 'MAINTENANCE'] as DatabaseType[]).map(type => (
                <div key={type}>
                  <p className="text-[10px] text-emerald-700 uppercase">{type}</p>
                  <p className="text-lg font-bold">{metrics.hoursByType[type]}<span className="text-xs font-normal text-emerald-800">h</span></p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* --- CARD 2: VALUE ALIGNMENT (New!) --- */}
        <div className="border border-emerald-900/50 bg-emerald-950/10 rounded-lg p-6 flex flex-col">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-sm font-bold flex items-center gap-2"><ShieldCheck className="w-4 h-4" /> CORE ALIGNMENT</h2>
            <span className="text-xs text-emerald-700">Values</span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-4 max-h-[200px] pr-2 scrollbar-thin scrollbar-thumb-emerald-900">
            {coreValues.map(val => {
              const hours = metrics.hoursByValue[val.id] || 0;
              const percent = getPercent(hours, totalScheduledHours);
              return (
                <div key={val.id}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-emerald-200">{val.title}</span>
                    <span>{hours}h ({percent}%)</span>
                  </div>
                  <div className="w-full bg-emerald-900/30 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-emerald-400 h-full transition-all duration-1000" style={{ width: `${percent}%` }}></div>
                  </div>
                </div>
              );
            })}
            {/* Unaligned */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-yellow-600">Unaligned / Overhead</span>
                <span>{metrics.unalignedHours}h ({getPercent(metrics.unalignedHours, totalScheduledHours)}%)</span>
              </div>
              <div className="w-full bg-emerald-900/30 h-1.5 rounded-full overflow-hidden">
                <div className="bg-yellow-700/50 h-full transition-all duration-1000" style={{ width: `${getPercent(metrics.unalignedHours, totalScheduledHours)}%` }}></div>
              </div>
            </div>
          </div>
        </div>

        {/* --- CARD 3: I/O (Throughput) --- */}
        <div className="border border-emerald-900/50 bg-emerald-950/10 rounded-lg p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-sm font-bold flex items-center gap-2"><Server className="w-4 h-4" /> I/O (Tasks)</h2>
            <span className="text-xs text-emerald-700">Throughput</span>
          </div>

          <div className="relative w-40 h-40 mx-auto mb-6 flex items-center justify-center">
            <svg className="w-full h-full" viewBox="0 0 36 36">
              <path
                className="text-emerald-900/30"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
              />
              <path
                className="text-emerald-500"
                strokeDasharray={`${getPercent(metrics.completedTasks, metrics.totalTasks)}, 100`}
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
              />
            </svg>
            <div className="absolute text-center">
              <span className="text-3xl font-bold block">{getPercent(metrics.completedTasks, metrics.totalTasks)}%</span>
              <span className="text-[9px] text-emerald-700">COMPLETION</span>
            </div>
          </div>

          <div className="text-center space-y-1">
            <p className="text-xs">
              <span className="font-bold text-emerald-400">{metrics.completedTasks}</span>
              <span className="text-emerald-800"> / </span>
              <span className="font-bold text-emerald-600">{metrics.totalTasks}</span>
            </p>
            <p className="text-[10px] text-emerald-800">Tasks Resolved vs Total</p>
          </div>
        </div>

      </div>

      {/* --- System Footer --- */}
      <div className="mt-10 border-t border-emerald-900/50 pt-6 flex justify-between items-center text-[10px] text-emerald-800 font-mono">
        <div className="flex gap-4">
          <span>KERNEL: v1.0</span>
          <span>UPTIME: {uptime}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
          SYSTEM ONLINE
        </div>
      </div>

    </div>
  );
}
