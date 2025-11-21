'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePOS, CoreValue } from '@/app/context/POSContext';
import {
  Cpu, ShieldAlert, Lock, Unlock, Save, RotateCcw,
  Terminal, BookOpen, ChevronRight, AlertTriangle, Plus, X,
  HardDrive, Download, Upload
} from 'lucide-react';

export default function CoreView() {
  const { coreValues, vision, updateCore, resetSystem, createBackup, restoreBackup } = usePOS();

  const [isRootAccess, setIsRootAccess] = useState(false);
  const [localValues, setLocalValues] = useState<CoreValue[]>([]);
  const [localVision, setLocalVision] = useState('');

  // Backup State
  const [backupData, setBackupData] = useState('');
  const [importData, setImportData] = useState('');

  useEffect(() => {
    setLocalValues(coreValues);
    setLocalVision(vision);
  }, [coreValues, vision]);

  const handleSave = () => {
    updateCore(localValues, localVision);
    setIsRootAccess(false);
  };

  const handleValueChange = (id: string, field: keyof CoreValue, text: string) => {
    setLocalValues(prev => prev.map(v => v.id === id ? { ...v, [field]: text } : v));
  };

  const addValue = () => {
    if (localValues.length >= 7) return alert("Constraint Violation: Max 7 Core Values allowed.");
    setLocalValues(prev => [...prev, { id: crypto.randomUUID(), title: 'New Value', description: 'Description...' }]);
  };

  const removeValue = (id: string) => {
    setLocalValues(prev => prev.filter(v => v.id !== id));
  };

  const handleBackup = () => {
    const data = createBackup();
    setBackupData(data);
  };

  const handleRestore = () => {
    if (confirm("WARNING: Restoring will overwrite ALL current data. Proceed?")) {
      const success = restoreBackup(importData);
      if (success) {
        alert("System restored successfully. Rebooting...");
        window.location.reload();
      } else {
        alert("Restore failed. Invalid JSON.");
      }
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans p-8 selection:bg-emerald-500/30">

      <header className="mb-10 flex items-center justify-between border-b border-gray-800 pb-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
            <Cpu className={`w-6 h-6 ${isRootAccess ? 'text-red-500 animate-pulse' : 'text-emerald-500'}`} />
            System Kernel
          </h1>
          <p className="text-gray-500 text-sm mt-2 font-mono flex items-center gap-2">
            COMPONENT 1: CORE // {isRootAccess ? <span className="text-red-500 font-bold">ROOT ACCESS GRANTED</span> : <span className="text-emerald-500">READ ONLY</span>}
          </p>
        </div>

        <div className="flex gap-4">
          {isRootAccess ? (
            <button onClick={handleSave} className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-sm font-bold rounded shadow-lg shadow-red-900/20 flex items-center gap-2">
              <Save className="w-4 h-4" /> Write to Kernel
            </button>
          ) : (
            <button onClick={() => setIsRootAccess(true)} className="px-4 py-2 border border-gray-700 hover:border-emerald-500/50 text-gray-400 hover:text-white text-sm font-bold rounded flex items-center gap-2 transition-all">
              <Unlock className="w-4 h-4" /> Sudo (Edit)
            </button>
          )}

          <Link href="/" className="px-4 py-2 text-sm text-gray-400 hover:text-white transition-colors flex items-center">
            Exit to Scheduler
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* --- Value Layer --- */}
        <div className="lg:col-span-1 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2">
              <ShieldAlert className="w-4 h-4" /> Value Layer
            </h2>
            {isRootAccess && (
              <button onClick={addValue} className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1">
                <Plus className="w-3 h-3" /> Add Value
              </button>
            )}
          </div>

          <div className="space-y-4">
            {localValues.map((val, index) => (
              <div
                key={val.id}
                className={`
                  relative p-4 rounded-lg border transition-all duration-300
                  ${isRootAccess ? 'border-red-500/30 bg-red-500/5' : 'border-gray-800 bg-gray-900'}
                `}
              >
                {isRootAccess && (
                  <button onClick={() => removeValue(val.id)} className="absolute top-2 right-2 text-gray-600 hover:text-red-500">
                    <X className="w-3 h-3" />
                  </button>
                )}

                <div className="flex items-center gap-3 mb-2">
                  <span className="font-mono text-xs text-gray-600">0{index + 1}</span>
                  {isRootAccess ? (
                    <input
                      value={val.title}
                      onChange={(e) => handleValueChange(val.id, 'title', e.target.value)}
                      className="bg-gray-950 border border-gray-700 rounded px-2 py-1 text-white font-bold w-full focus:border-red-500 outline-none"
                    />
                  ) : (
                    <h3 className="text-lg font-bold text-white">{val.title}</h3>
                  )}
                </div>

                {isRootAccess ? (
                  <textarea
                    value={val.description}
                    onChange={(e) => handleValueChange(val.id, 'description', e.target.value)}
                    className="w-full bg-gray-950 border border-gray-700 rounded px-2 py-1 text-xs text-gray-300 focus:border-red-500 outline-none resize-none h-20"
                  />
                ) : (
                  <p className="text-sm text-gray-400 leading-relaxed">
                    {val.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* --- Vision Layer --- */}
        <div className="lg:col-span-2 flex flex-col h-full space-y-8">
          <div className="flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2">
                <BookOpen className="w-4 h-4" /> Vision Layer
              </h2>
              <span className="text-[10px] font-mono text-gray-600">
                {isRootAccess ? 'WRITE MODE (MARKDOWN SUPPORTED)' : 'READ ONLY'}
              </span>
            </div>

            <div className={`
                flex-1 rounded-xl border overflow-hidden flex flex-col min-h-[300px]
                ${isRootAccess ? 'border-red-500/30 shadow-[0_0_30px_-10px_rgba(239,68,68,0.1)]' : 'border-gray-800 bg-gray-900/50'}
            `}>
              <div className="bg-gray-900 border-b border-gray-800 p-2 flex items-center gap-2 px-4">
                <div className="flex gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-red-500/20"></div>
                  <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/20"></div>
                  <div className="w-2.5 h-2.5 rounded-full bg-green-500/20"></div>
                </div>
                <div className="ml-4 text-[10px] font-mono text-gray-500 flex items-center gap-2">
                  <Terminal className="w-3 h-3" />
                  ~/sys/core/vision.md
                </div>
              </div>

              {isRootAccess ? (
                <textarea
                  value={localVision}
                  onChange={(e) => setLocalVision(e.target.value)}
                  className="flex-1 w-full bg-gray-950 p-6 text-gray-300 font-mono text-sm outline-none resize-none leading-relaxed"
                  placeholder="# Future Self Description..."
                  spellCheck={false}
                />
              ) : (
                <div className="flex-1 w-full bg-gray-950/50 p-8 text-gray-300 font-sans text-base leading-relaxed whitespace-pre-wrap">
                  {localVision || <span className="text-gray-600 italic">Vision layer empty. Initialize via Sudo mode.</span>}
                </div>
              )}
            </div>
          </div>

          {/* --- System Recovery Partition --- */}
          <div className="border-t border-gray-800 pt-8">
            <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2 mb-4">
              <HardDrive className="w-4 h-4" /> Recovery Partition (Backup/Restore)
            </h2>

            <div className="grid grid-cols-2 gap-6">
              <div className="bg-gray-900 p-4 rounded-lg border border-gray-800">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-xs font-bold text-emerald-500">Create Snapshot</span>
                  <button onClick={handleBackup} className="text-[10px] flex items-center gap-1 bg-emerald-900/30 text-emerald-400 px-2 py-1 rounded hover:bg-emerald-900/50">
                    <Download className="w-3 h-3" /> Generate
                  </button>
                </div>
                <textarea
                  readOnly
                  value={backupData}
                  placeholder="Click Generate to create a system dump..."
                  className="w-full h-24 bg-black border border-gray-800 rounded p-2 text-[10px] font-mono text-gray-500 outline-none resize-none"
                />
              </div>

              <div className="bg-gray-900 p-4 rounded-lg border border-gray-800">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-xs font-bold text-red-500">Restore Snapshot</span>
                  <button onClick={handleRestore} className="text-[10px] flex items-center gap-1 bg-red-900/30 text-red-400 px-2 py-1 rounded hover:bg-red-900/50">
                    <Upload className="w-3 h-3" /> Flash
                  </button>
                </div>
                <textarea
                  value={importData}
                  onChange={(e) => setImportData(e.target.value)}
                  placeholder="Paste JSON snapshot here..."
                  className="w-full h-24 bg-black border border-gray-800 rounded p-2 text-[10px] font-mono text-gray-300 outline-none resize-none focus:border-red-900/50"
                />
              </div>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
