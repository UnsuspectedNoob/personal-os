'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePOS, LogType, SystemLog } from '@/app/context/POSContext';
import {
  Terminal, ArrowLeft, Filter, Download, Trash2,
  AlertCircle, CheckCircle, Info, Clock
} from 'lucide-react';

export default function LogsView() {
  const { systemLogs, clearLogs } = usePOS();
  const [filter, setFilter] = useState<LogType | 'ALL'>('ALL');
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when logs change
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0; // Keep at top (most recent) or bottom? 
      // Usually terminals auto-scroll to bottom, but this list is ordered NEWEST FIRST by the Context.
      // So top is fine.
    }
  }, [systemLogs]);

  const filteredLogs = filter === 'ALL'
    ? systemLogs
    : systemLogs.filter(l => l.type === filter);

  const handleExport = () => {
    const text = systemLogs.map(l => `[${l.timestamp}] [${l.type}] ${l.message} ${l.details || ''}`).join('\n');
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pos_logs_${new Date().toISOString()}.log`;
    a.click();
  };

  const getTypeColor = (type: LogType) => {
    switch (type) {
      case 'SUCCESS': return 'text-emerald-400';
      case 'ERROR': return 'text-red-500';
      case 'WARNING': return 'text-yellow-400';
      case 'CRON': return 'text-purple-400';
      default: return 'text-blue-400';
    }
  };

  return (
    <div className="min-h-screen bg-black text-gray-300 font-mono p-8 selection:bg-emerald-900/50">

      {/* Header */}
      <header className="mb-6 flex items-center justify-between border-b border-gray-800 pb-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight flex items-center gap-3 text-white">
            <Terminal className="w-5 h-5 text-gray-500" />
            /var/log/syslog
          </h1>
          <p className="text-gray-600 text-xs mt-2">
            COMPONENT 4: EVOLVE LOOP // EVENTS
          </p>
        </div>

        <div className="flex gap-4">
          <button onClick={clearLogs} className="px-3 py-2 text-xs text-red-500 hover:text-red-400 hover:bg-red-900/10 border border-transparent hover:border-red-900/50 rounded flex items-center gap-2 transition-all">
            <Trash2 className="w-3 h-3" /> Clear Buffer
          </button>
          <button onClick={handleExport} className="px-3 py-2 text-xs text-emerald-500 hover:text-emerald-400 hover:bg-emerald-900/10 border border-transparent hover:border-emerald-900/50 rounded flex items-center gap-2 transition-all">
            <Download className="w-3 h-3" /> Dump Logs
          </button>
          <Link href="/" className="px-4 py-2 border border-gray-800 hover:border-gray-600 text-gray-400 hover:text-white text-xs font-bold rounded transition-all flex items-center gap-2">
            <ArrowLeft className="w-3 h-3" /> Return to Terminal
          </Link>
        </div>
      </header>

      {/* Filter Bar */}
      <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-2">
        <Filter className="w-3 h-3 text-gray-600 mr-2" />
        {(['ALL', 'INFO', 'SUCCESS', 'WARNING', 'ERROR', 'CRON'] as const).map(type => (
          <button
            key={type}
            onClick={() => setFilter(type)}
            className={`px-3 py-1 text-[10px] font-bold rounded border transition-all ${filter === type
                ? 'bg-gray-800 text-white border-gray-600'
                : 'bg-transparent text-gray-600 border-transparent hover:text-gray-400'
              }`}
          >
            {type}
          </button>
        ))}
      </div>

      {/* Log Stream */}
      <div
        ref={scrollRef}
        className="border border-gray-800 bg-gray-900/30 rounded-lg h-[75vh] overflow-y-auto p-4 font-mono text-xs relative"
      >
        {filteredLogs.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center text-gray-700 italic">
            No events found in buffer.
          </div>
        )}

        {filteredLogs.map((log) => (
          <div key={log.id} className="flex gap-3 mb-1.5 hover:bg-gray-800/50 p-1 rounded transition-colors group">
            <span className="text-gray-600 whitespace-nowrap flex-shrink-0">
              {new Date(log.timestamp).toLocaleTimeString([], { hour12: false })}
            </span>
            <span className={`font-bold w-16 flex-shrink-0 ${getTypeColor(log.type)}`}>
              [{log.type}]
            </span>
            <span className="text-gray-300 flex-1 break-words">
              {log.message}
              {log.details && <span className="text-gray-500 ml-2">// {log.details}</span>}
            </span>
          </div>
        ))}
      </div>

    </div>
  );
}
