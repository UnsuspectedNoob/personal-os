"use client";

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePOS, DatabaseType } from '@/app/context/POSContext';
import {
  Plus, X, Move, ZoomIn, ZoomOut, Crosshair, Database,
  PlayCircle, Shield, Box, Check, Trash2, PanelLeft,
  Maximize2, Terminal, Zap, ArrowRight, Repeat,
  ChevronRight, Lock, Unlock, AlertCircle, List, CheckCircle2, Eraser,
  Play, Square, Clock, Send
} from 'lucide-react';

const GRID_START_HOUR = 5;
const GRID_END_HOUR = 23;
const HOURS_IN_VIEW = GRID_END_HOUR - GRID_START_HOUR;

interface DragOperation {
  type: 'NEW' | 'MOVE';
  taskId: string;
  instanceId?: string;
  originalDuration: number;
}

interface DropPreview {
  dayIndex: number;
  startHour: number;
  isValid: boolean;
}

type WizardStep = 'IDLE' | 'PHASE_1_CONSTRAINTS' | 'PHASE_2_CORE' | 'PHASE_3_QUESTS';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SNAP_MINUTES = 15;
const SNAP_DECIMAL = SNAP_MINUTES / 60;

const DB_CONFIG: Record<DatabaseType, { color: string, label: string, icon: any, borderColor: string }> = {
  HABIT: { color: 'bg-orange-600', borderColor: 'border-orange-400', label: 'CORE (Habits)', icon: Shield },
  PROJECT: { color: 'bg-purple-600', borderColor: 'border-purple-400', label: 'MAIN QUEST', icon: PlayCircle },
  QUEST: { color: 'bg-blue-600', borderColor: 'border-blue-400', label: 'SIDE QUESTS', icon: Box },
  MAINTENANCE: { color: 'bg-slate-600', borderColor: 'border-slate-400', label: 'ADMIN (Maintenance)', icon: Database },
};

// Helper: Format seconds to MM:SS
const formatTime = (ms: number) => {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

export default function WeekViewOS() {
  const { goals, addGoal, updateGoal, schedule, scheduleTask, updateScheduleItem, deleteScheduleItem, toggleTaskComplete, toggleSubtask, getBacklog, getTaskById, fixedBlocks, clearCompletedSchedule, activeSession, startSession, stopSession, addTaskLog } = usePOS();
  const backlog = getBacklog();

  const [cellWidth, setCellWidth] = useState(60);
  const [now, setNow] = useState(new Date());
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isTerminalOpen, setIsTerminalOpen] = useState(false);
  const [terminalInput, setTerminalInput] = useState('');
  const [wizardStep, setWizardStep] = useState<WizardStep>('IDLE');

  const [selectedTaskInstance, setSelectedTaskInstance] = useState<string | null>(null);
  // Local state for log input in modal
  const [newLog, setNewLog] = useState('');

  const [dragOp, setDragOp] = useState<DragOperation | null>(null);
  const [dropPreview, setDropPreview] = useState<DropPreview | null>(null);
  const [resizingItem, setResizingItem] = useState<{ instanceId: string, startX: number, initialDuration: number } | null>(null);

  // Timer State for HUD
  const [elapsedTime, setElapsedTime] = useState(0);

  const gridRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const mainContainerRef = useRef<HTMLDivElement>(null);
  const terminalInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  // Timer Tick
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (activeSession) {
      interval = setInterval(() => {
        setElapsedTime(Date.now() - activeSession.startTime);
      }, 1000);
    } else {
      setElapsedTime(0);
    }
    return () => clearInterval(interval);
  }, [activeSession]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.code === 'Space') {
        e.preventDefault();
        setIsTerminalOpen(prev => !prev);
      }
      if (e.key === 'Escape') {
        if (isTerminalOpen) setIsTerminalOpen(false);
        if (selectedTaskInstance) setSelectedTaskInstance(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTerminalOpen, selectedTaskInstance]);

  useEffect(() => {
    if (isTerminalOpen && terminalInputRef.current) {
      terminalInputRef.current.focus();
    }
  }, [isTerminalOpen]);

  useEffect(() => {
    const transitionTimer = setTimeout(() => {
      fitToScreen();
    }, 350);
    return () => clearTimeout(transitionTimer);
  }, [sidebarOpen]);

  const getCurrentDayIndex = () => {
    const day = now.getDay();
    return day === 0 ? 6 : day - 1;
  };

  const getCurrentHour = () => now.getHours() + now.getMinutes() / 60;

  const jumpToNow = () => {
    if (gridRef.current) {
      const currentHour = getCurrentHour();
      if (currentHour < GRID_START_HOUR) return;
      const scrollPos = ((currentHour - GRID_START_HOUR) * cellWidth) - (gridRef.current.clientWidth / 2);
      gridRef.current.scrollTo({ left: scrollPos, behavior: 'smooth' });
    }
  };

  const fitToScreen = () => {
    if (mainContainerRef.current) {
      const containerWidth = mainContainerRef.current.clientWidth;
      const trackWidth = containerWidth - 96;
      const newCellWidth = Math.max(trackWidth / HOURS_IN_VIEW, 20);
      setCellWidth(newCellWidth);
    }
  };

  const handleTerminalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!terminalInput.trim()) return;
    let inboxGoal = goals.find(g => g.title === "Global Inbox" && g.database === 'MAINTENANCE');
    let isNewGoal = false;
    if (!inboxGoal) {
      inboxGoal = { id: crypto.randomUUID(), title: "Global Inbox", database: 'MAINTENANCE', status: 'ACTIVE', milestones: [{ id: crypto.randomUUID(), title: "Unprocessed Items", status: 'PENDING', tasks: [] }] };
      isNewGoal = true;
    }
    const updatedGoal = { ...inboxGoal };
    let defaultMilestone = updatedGoal.milestones[0];
    if (!defaultMilestone) {
      defaultMilestone = { id: crypto.randomUUID(), title: "Unprocessed Items", status: 'PENDING', tasks: [] };
      updatedGoal.milestones.push(defaultMilestone);
    }
    defaultMilestone.tasks.push({ id: crypto.randomUUID(), title: terminalInput, isComplete: false, duration: 0.5, checklist: [] });
    if (isNewGoal) addGoal(updatedGoal); else updateGoal(updatedGoal);
    setTerminalInput('');
    setIsTerminalOpen(false);
  };

  const handleLogSubmit = (e: React.FormEvent, taskId: string) => {
    e.preventDefault();
    if (!newLog.trim()) return;
    addTaskLog(taskId, newLog);
    setNewLog('');
  };

  const startCommitProtocol = () => {
    setWizardStep('PHASE_1_CONSTRAINTS');
    setSidebarOpen(true);
  };

  const nextWizardStep = () => {
    if (wizardStep === 'PHASE_1_CONSTRAINTS') setWizardStep('PHASE_2_CORE');
    else if (wizardStep === 'PHASE_2_CORE') setWizardStep('PHASE_3_QUESTS');
    else if (wizardStep === 'PHASE_3_QUESTS') setWizardStep('IDLE');
  };

  const getFilteredBacklog = () => {
    if (wizardStep === 'IDLE') return backlog;
    if (wizardStep === 'PHASE_1_CONSTRAINTS') return backlog.filter(b => b.database === 'MAINTENANCE');
    if (wizardStep === 'PHASE_2_CORE') return backlog.filter(b => b.database === 'HABIT' || b.database === 'PROJECT');
    if (wizardStep === 'PHASE_3_QUESTS') return backlog.filter(b => b.database === 'QUEST');
    return backlog;
  };

  const filteredBacklog = getFilteredBacklog();

  const checkCollision = (dayIndex: number, start: number, duration: number, excludeInstanceId?: string) => {
    const end = start + duration;
    const scheduleOverlap = schedule.some(item => {
      if (item.instanceId === excludeInstanceId) return false;
      if (item.dayIndex !== dayIndex) return false;
      const itemEnd = item.startHour + item.duration;
      return (start < itemEnd) && (end > item.startHour);
    });
    const fixedOverlap = fixedBlocks.some(block => {
      if (block.dayIndex !== dayIndex) return false;
      const blockEnd = block.startHour + block.duration;
      return (start < blockEnd) && (end > block.startHour);
    });
    return scheduleOverlap || fixedOverlap;
  };

  const handleBacklogDragStart = (e: React.DragEvent, item: { id: string, duration: number }) => {
    e.dataTransfer.setData('application/json', JSON.stringify({ type: 'NEW', id: item.id }));
    e.dataTransfer.effectAllowed = 'copy';
    setDragOp({ type: 'NEW', taskId: item.id, originalDuration: item.duration });
  };

  const handleGridDragStart = (e: React.DragEvent, item: { instanceId: string, taskId: string, duration: number }) => {
    e.stopPropagation();
    e.dataTransfer.setData('application/json', JSON.stringify({ type: 'MOVE', instanceId: item.instanceId }));
    e.dataTransfer.effectAllowed = 'move';
    const img = new Image();
    img.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    e.dataTransfer.setDragImage(img, 0, 0);
    setDragOp({ type: 'MOVE', taskId: item.taskId, instanceId: item.instanceId, originalDuration: item.duration });
  };

  const handleDragOver = (e: React.DragEvent, dayIndex: number) => {
    e.preventDefault();
    if (!dragOp || !gridRef.current) return;
    const rowRect = e.currentTarget.getBoundingClientRect();
    const relativeX = e.clientX - rowRect.left;
    let rawHourOffset = relativeX / cellWidth;
    rawHourOffset -= (dragOp.originalDuration / 2);
    let absoluteHour = rawHourOffset + GRID_START_HOUR;
    let snappedHour = Math.round(absoluteHour / SNAP_DECIMAL) * SNAP_DECIMAL;
    if (snappedHour < GRID_START_HOUR) snappedHour = GRID_START_HOUR;
    if (snappedHour + dragOp.originalDuration > GRID_END_HOUR) snappedHour = GRID_END_HOUR - dragOp.originalDuration;
    const isColliding = checkCollision(dayIndex, snappedHour, dragOp.originalDuration, dragOp.instanceId);
    setDropPreview({ dayIndex, startHour: snappedHour, isValid: !isColliding });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (dragOp && dropPreview && dropPreview.isValid) {
      if (dragOp.type === 'NEW') {
        scheduleTask({ instanceId: crypto.randomUUID(), taskId: dragOp.taskId, dayIndex: dropPreview.dayIndex, startHour: dropPreview.startHour, duration: dragOp.originalDuration });
      } else if (dragOp.type === 'MOVE' && dragOp.instanceId) {
        const original = schedule.find(s => s.instanceId === dragOp.instanceId);
        if (original) {
          updateScheduleItem({ ...original, dayIndex: dropPreview.dayIndex, startHour: dropPreview.startHour });
        }
      }
    }
    cleanupDrag();
  };

  const cleanupDrag = () => { setDragOp(null); setDropPreview(null); };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!resizingItem) return;
      const pixelDelta = e.clientX - resizingItem.startX;
      const hourDelta = pixelDelta / cellWidth;
      let newDuration = resizingItem.initialDuration + hourDelta;
      newDuration = Math.round(newDuration / SNAP_DECIMAL) * SNAP_DECIMAL;
      if (newDuration < SNAP_DECIMAL) newDuration = SNAP_DECIMAL;
      const currentItem = schedule.find(i => i.instanceId === resizingItem.instanceId);
      if (!currentItem) return;
      if (currentItem.startHour + newDuration > GRID_END_HOUR) newDuration = GRID_END_HOUR - currentItem.startHour;
      const isOverlapping = checkCollision(currentItem.dayIndex, currentItem.startHour, newDuration, currentItem.instanceId);
      if (!isOverlapping) { updateScheduleItem({ ...currentItem, duration: newDuration }); }
    };
    const handleMouseUp = () => setResizingItem(null);
    if (resizingItem) { window.addEventListener('mousemove', handleMouseMove); window.addEventListener('mouseup', handleMouseUp); }
    return () => { window.removeEventListener('mousemove', handleMouseMove); window.removeEventListener('mouseup', handleMouseUp); };
  }, [resizingItem, schedule, cellWidth, fixedBlocks]);

  const handleGridScroll = (e: React.UIEvent<HTMLDivElement>) => { if (headerRef.current) headerRef.current.scrollLeft = e.currentTarget.scrollLeft; };

  const getSelectedTaskData = () => {
    if (!selectedTaskInstance) return null;
    const scheduledItem = schedule.find(s => s.instanceId === selectedTaskInstance);
    if (!scheduledItem) return null;
    const task = getTaskById(scheduledItem.taskId);
    return { scheduledItem, task };
  };

  const selectedData = getSelectedTaskData();

  // Resolve active task name if one is running
  const activeTaskTitle = activeSession ? getTaskById(activeSession.taskId)?.title : '';

  return (
    <div className="flex h-screen w-full bg-gray-950 text-gray-100 font-sans overflow-hidden selection:bg-emerald-500/30" onDragEnd={cleanupDrag}>

      {/* --- [NEW] HEADS UP DISPLAY (HUD) --- */}
      {activeSession && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-black/90 border border-emerald-500/50 rounded-full px-6 py-2 shadow-[0_0_30px_-5px_rgba(16,185,129,0.4)] flex items-center gap-4 animate-pulse border-t-2 border-t-emerald-400">
          <div className="w-2 h-2 bg-red-500 rounded-full animate-ping"></div>
          <div className="flex flex-col items-start">
            <span className="text-[10px] text-emerald-500 uppercase font-bold tracking-widest">Execution Mode</span>
            <span className="text-sm font-bold text-white truncate max-w-[200px]">{activeTaskTitle}</span>
          </div>
          <div className="font-mono text-xl font-bold text-emerald-400 w-24 text-right">
            {formatTime(elapsedTime)}
          </div>
          <button onClick={stopSession} className="bg-red-900/50 hover:bg-red-600 text-red-200 p-1 rounded-full transition-colors">
            <Square className="w-4 h-4 fill-current" />
          </button>
        </div>
      )}

      {isTerminalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-[600px] bg-black border border-emerald-500/50 rounded-lg shadow-[0_0_40px_-10px_rgba(16,185,129,0.3)] overflow-hidden">
            <div className="bg-emerald-950/30 p-2 border-b border-emerald-500/20 flex items-center gap-2">
              <div className="flex gap-1.5 px-2">
                <div className="w-2.5 h-2.5 rounded-full bg-red-500/50"></div>
                <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/50"></div>
                <div className="w-2.5 h-2.5 rounded-full bg-green-500/50"></div>
              </div>
              <span className="text-[10px] font-mono text-emerald-500/70">root@pos:~/inbox/capture</span>
            </div>
            <form onSubmit={handleTerminalSubmit} className="p-6">
              <div className="flex items-center gap-3">
                <ArrowRight className="w-5 h-5 text-emerald-500 animate-pulse" />
                <input
                  ref={terminalInputRef}
                  value={terminalInput}
                  onChange={(e) => setTerminalInput(e.target.value)}
                  className="flex-1 bg-transparent border-none outline-none text-lg font-mono text-emerald-400 placeholder-emerald-500/30"
                  placeholder="Quick Capture (Press Enter)"
                  autoComplete="off"
                />
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- Task Detail Modal (Script Engine) --- */}
      {selectedData && selectedData.task && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-150" onClick={() => setSelectedTaskInstance(null)}>
          <div className="w-[600px] bg-gray-900 border border-gray-700 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-gray-800 flex justify-between items-start flex-shrink-0">
              <div>
                <h2 className="text-xl font-bold text-white">{selectedData.task.title}</h2>
                <p className="text-xs text-gray-500 uppercase tracking-wider mt-1 flex items-center gap-2">
                  {selectedData.task.goalLabel}
                  {selectedData.task.recurrence === 'DAILY' && <span className="bg-emerald-900/30 text-emerald-400 px-1.5 rounded text-[10px]">DAILY CYCLE</span>}
                </p>
              </div>
              <button onClick={() => setSelectedTaskInstance(null)} className="text-gray-500 hover:text-white"><X className="w-5 h-5" /></button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {/* [NEW] Timer Control */}
              <div className="mb-6 flex items-center justify-between p-4 bg-gray-950 rounded-lg border border-gray-800">
                <div className="flex flex-col">
                  <span className="text-[10px] text-gray-500 uppercase">Actual Duration</span>
                  <span className="text-2xl font-mono font-bold text-emerald-400">
                    {(selectedData.task.actualDuration || 0).toFixed(2)}h
                  </span>
                </div>
                {activeSession?.taskId === selectedData.task.id ? (
                  <button onClick={stopSession} className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded font-bold text-xs flex items-center gap-2">
                    <Square className="w-3 h-3 fill-current" /> STOP
                  </button>
                ) : (
                  <button onClick={() => startSession(selectedData.task!.id)} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-bold text-xs flex items-center gap-2">
                    <Play className="w-3 h-3 fill-current" /> START
                  </button>
                )}
              </div>

              {/* Checklist */}
              <div className="mb-6">
                <h3 className="text-xs font-bold text-gray-400 uppercase mb-2">Procedure</h3>
                {selectedData.task.checklist && selectedData.task.checklist.length > 0 ? (
                  <div className="space-y-2">
                    {selectedData.task.checklist.map(subtask => (
                      <div key={subtask.id}
                        className={`flex items-center gap-3 p-3 rounded border transition-all cursor-pointer ${subtask.isComplete ? 'bg-emerald-900/10 border-emerald-500/20 opacity-50' : 'bg-gray-800/50 border-gray-700 hover:bg-gray-800'}`}
                        onClick={() => toggleSubtask(selectedData.task!.id, subtask.id)}
                      >
                        <div className={`w-5 h-5 rounded border flex items-center justify-center transition-all ${subtask.isComplete ? 'bg-emerald-500 border-emerald-500 text-black' : 'border-gray-500'}`}>
                          {subtask.isComplete && <Check className="w-3 h-3" />}
                        </div>
                        <span className={`text-sm ${subtask.isComplete ? 'line-through text-gray-500' : 'text-gray-200'}`}>{subtask.title}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-600 italic text-xs">No checklist defined.</p>
                )}
              </div>

              {/* [NEW] Journal / Logs */}
              <div>
                <h3 className="text-xs font-bold text-gray-400 uppercase mb-2">Execution Logs (Journal)</h3>
                <div className="space-y-2 mb-3">
                  {selectedData.task.logs?.map(log => (
                    <div key={log.id} className="text-xs border-l-2 border-gray-700 pl-3 py-1">
                      <span className="text-gray-500 text-[9px] block">{new Date(log.timestamp).toLocaleTimeString()}</span>
                      <span className="text-gray-300 block">{log.content}</span>
                    </div>
                  ))}
                  {(!selectedData.task.logs || selectedData.task.logs.length === 0) && <p className="text-gray-600 italic text-xs">No logs recorded.</p>}
                </div>
                <form onSubmit={(e) => handleLogSubmit(e, selectedData.task!.id)} className="flex gap-2">
                  <input
                    value={newLog}
                    onChange={(e) => setNewLog(e.target.value)}
                    className="flex-1 bg-gray-950 border border-gray-800 rounded px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                    placeholder="Add note (SOAP/Observation)..."
                  />
                  <button type="submit" className="p-2 bg-gray-800 hover:bg-gray-700 text-emerald-400 rounded border border-gray-700">
                    <Send className="w-3 h-3" />
                  </button>
                </form>
              </div>
            </div>

            <div className="p-4 bg-gray-950 border-t border-gray-800 flex justify-between items-center flex-shrink-0">
              <span className="text-xs text-gray-500">Planned: {selectedData.task.duration}h</span>
              <button
                onClick={() => { toggleTaskComplete(selectedData.task!.id); setSelectedTaskInstance(null); }}
                className={`px-4 py-2 rounded font-bold text-sm flex items-center gap-2 ${selectedData.task.isComplete ? 'bg-gray-800 text-gray-400 hover:text-white' : 'bg-emerald-600 hover:bg-emerald-500 text-white'}`}
              >
                {selectedData.task.isComplete ? 'Mark Incomplete' : 'Complete Task'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ... Wizard Overlay ... */}
      {wizardStep !== 'IDLE' && (
        <div className="fixed bottom-0 left-0 right-0 z-50 bg-gray-900/95 border-t border-emerald-500/30 backdrop-blur-md p-4 flex items-center justify-between shadow-[0_-10px_40px_-10px_rgba(0,0,0,0.8)]">
          <div className="flex items-center gap-6 pl-4">
            <div className="flex flex-col">
              <span className="text-xs font-mono text-emerald-500 uppercase tracking-widest mb-1">Level 2: Daily Commit Protocol</span>
              <h2 className="text-xl font-bold text-white flex items-center gap-3">
                {wizardStep === 'PHASE_1_CONSTRAINTS' && "Phase 1: Review Constraints"}
                {wizardStep === 'PHASE_2_CORE' && "Phase 2: Load Core Habits"}
                {wizardStep === 'PHASE_3_QUESTS' && "Phase 3: Budget Quest Time"}
              </h2>
            </div>
            <div className="h-10 w-px bg-gray-700"></div>
            <p className="text-sm text-gray-400 max-w-lg">
              {wizardStep === 'PHASE_1_CONSTRAINTS' && "Check your grid for existing Fixed Blocks. Ensure external commitments are accurate before loading Habits."}
              {wizardStep === 'PHASE_2_CORE' && "Drag your recurring Habits and Main Quest tasks onto the grid. These are non-negotiable."}
              {wizardStep === 'PHASE_3_QUESTS' && "You have secured your Core. Now, fill the remaining 'Quest Budget' with Side Quests."}
            </p>
          </div>
          <button
            onClick={nextWizardStep}
            className="px-8 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg shadow-lg shadow-emerald-900/30 flex items-center gap-2 transition-all"
          >
            {wizardStep === 'PHASE_3_QUESTS' ? 'Finish Commit' : 'Next Phase'} <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      )}

      <div className={`flex-shrink-0 border-r border-gray-800 bg-gray-900 flex flex-col z-30 shadow-xl transition-all duration-300 overflow-hidden ${sidebarOpen ? 'w-80' : 'w-0 opacity-0'}`}>
        <div className="p-5 border-b border-gray-800 bg-gray-900 w-80">
          <h1 className="text-lg font-bold tracking-tight text-emerald-400 flex items-center gap-2">
            <Move className="w-5 h-5" />
            POS v1.0
          </h1>
          <Link href="/architecture" className="text-[10px] text-gray-500 mt-1 font-mono hover:text-emerald-400 cursor-pointer block transition-colors">
            COMPONENT 2: ARCHITECTURE →
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-6 w-80">
          {wizardStep !== 'IDLE' ? (
            <div className="p-3 mb-2 rounded bg-emerald-500/10 border border-emerald-500/30 text-center">
              <Lock className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
              <p className="text-xs font-bold text-emerald-400">PROTOCOL ACTIVE</p>
              <p className="text-[10px] text-emerald-500/60">Sidebar Filtered by Phase</p>
            </div>
          ) : (
            <div className="p-3 mb-2 rounded border border-emerald-500/20 bg-emerald-500/5 flex items-start gap-3 group cursor-pointer" onClick={() => setIsTerminalOpen(true)}>
              <Terminal className="w-4 h-4 text-emerald-500 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-emerald-400">Inbox Terminal</p>
                <p className="text-[10px] text-emerald-500/60 font-mono">Ctrl + Space to capture</p>
              </div>
            </div>
          )}

          {(['HABIT', 'PROJECT', 'QUEST', 'MAINTENANCE'] as DatabaseType[]).map(dbType => {
            const items = filteredBacklog.filter(b => b.database === dbType);
            if (items.length === 0 && wizardStep !== 'IDLE') return null;

            return (
              <div key={dbType}>
                <h2 className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  {React.createElement(DB_CONFIG[dbType].icon, { className: "w-3 h-3" })}
                  {DB_CONFIG[dbType].label}
                </h2>
                <div className="space-y-2">
                  {items.map(item => (
                    <div
                      key={item.id}
                      draggable
                      onDragStart={(e) => handleBacklogDragStart(e, item)}
                      className={`
                        group relative p-3 rounded border border-gray-700/50 bg-gray-800/50 
                        hover:border-emerald-500/50 hover:bg-gray-800 cursor-grab active:cursor-grabbing
                        transition-all duration-200 select-none flex items-center gap-3
                        `}
                    >
                      <div className={`w-1.5 h-8 rounded-full ${DB_CONFIG[item.database].color}`}></div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm text-gray-200 truncate">{item.title}</p>
                        <div className="flex items-center justify-between text-[10px] text-gray-500 mt-0.5">
                          <span className="truncate max-w-[120px]">{item.goalLabel}</span>
                          <div className="flex items-center gap-2">
                            {item.checklist && item.checklist.length > 0 && <List className="w-3 h-3 text-gray-500" />}
                            {item.recurrence === 'DAILY' && <Repeat className="w-3 h-3 text-emerald-500/70" />}
                            <span>{item.duration}h</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {wizardStep === 'IDLE' && filteredBacklog.length === 0 && (
            <div className="text-center py-10 opacity-50">
              <Check className="w-8 h-8 mx-auto mb-2 text-gray-600" />
              <p className="text-xs text-gray-500">All tasks scheduled.</p>
            </div>
          )}
        </div>
      </div>

      <main ref={mainContainerRef} className="flex-1 flex flex-col min-w-0 bg-gray-950">

        <div className="h-14 border-b border-gray-800 flex items-center justify-between px-4 bg-gray-900 z-20">
          <div className="flex items-center gap-4">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded transition-colors">
              <PanelLeft className="w-5 h-5" />
            </button>

            <div className="h-4 w-px bg-gray-800 mx-1"></div>

            <button onClick={() => setIsTerminalOpen(true)} className="p-2 text-emerald-500 hover:bg-emerald-500/10 rounded transition-colors" title="Quick Capture (Ctrl+Space)">
              <Terminal className="w-4 h-4" />
            </button>

            {wizardStep === 'IDLE' && (
              <>
                <button
                  onClick={startCommitProtocol}
                  className="flex items-center gap-2 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded shadow-md transition-colors ml-2"
                >
                  <Zap className="w-3 h-3 fill-current" /> Commit Protocol
                </button>
                <button
                  onClick={clearCompletedSchedule}
                  className="flex items-center gap-2 px-3 py-1.5 border border-gray-700 hover:bg-gray-800 text-gray-400 text-xs font-bold rounded transition-colors"
                  title="Clear Completed from Grid"
                >
                  <Eraser className="w-3 h-3" /> Clear
                </button>
              </>
            )}

            <button onClick={jumpToNow} className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 text-emerald-400 text-xs font-bold rounded border border-emerald-500/20 hover:bg-emerald-500/20 transition-colors">
              <Crosshair className="w-3 h-3" /> Jump to Now
            </button>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={fitToScreen} className="p-2 text-gray-400 hover:text-emerald-400 hover:bg-gray-800 rounded transition-colors" title="Fit to Screen">
              <Maximize2 className="w-4 h-4" />
            </button>
            <ZoomOut className="w-4 h-4 text-gray-500" />
            <input type="range" min="40" max="150" value={cellWidth} onChange={(e) => setCellWidth(Number(e.target.value))} className="w-32 accent-emerald-500 h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer" />
            <ZoomIn className="w-4 h-4 text-gray-500" />
          </div>
        </div>

        <div className="h-10 border-b border-gray-800 flex bg-gray-900/50 z-20">
          <div className="w-24 flex-shrink-0 border-r border-gray-800 bg-gray-900/50"></div>
          <div ref={headerRef} className="flex-1 overflow-hidden flex items-end">
            <div className="flex" style={{ width: HOURS_IN_VIEW * cellWidth }}>
              {Array.from({ length: HOURS_IN_VIEW }).map((_, i) => (
                <div key={i} style={{ width: cellWidth }} className="flex-shrink-0 text-[10px] text-gray-500 border-l border-gray-800 pl-1 pb-1 select-none">
                  {i + GRID_START_HOUR}:00
                </div>
              ))}
            </div>
          </div>
        </div>

        <div ref={gridRef} onScroll={handleGridScroll} className="flex-1 overflow-auto relative scrollbar-thin scrollbar-thumb-gray-700 scrollbar-track-gray-900">
          <div style={{ width: (HOURS_IN_VIEW * cellWidth) + 96 }} className="pb-10">
            {DAYS.map((day, dayIndex) => (
              <div key={day} className="flex border-b border-gray-800/50 h-24 relative group/row">

                <div className="sticky left-0 z-10 w-24 flex-shrink-0 bg-gray-950/95 backdrop-blur border-r border-gray-800 flex flex-col justify-center px-3 text-right">
                  <span className={`text-sm font-bold ${dayIndex === getCurrentDayIndex() ? 'text-emerald-400' : 'text-gray-300'}`}>{day}</span>
                  {dayIndex === getCurrentDayIndex() && <span className="text-[10px] text-emerald-500/70 font-mono">TODAY</span>}
                </div>

                <div className="relative h-full" style={{ width: HOURS_IN_VIEW * cellWidth }} onDragOver={(e) => handleDragOver(e, dayIndex)} onDrop={handleDrop}>

                  <div className="absolute inset-0 flex pointer-events-none">
                    {Array.from({ length: HOURS_IN_VIEW }).map((_, i) => (
                      <div key={i} className="h-full border-r border-gray-800/30" style={{ width: cellWidth }} />
                    ))}
                  </div>

                  {dayIndex === getCurrentDayIndex() && (
                    <div className="absolute top-0 bottom-0 z-20 pointer-events-none border-r-2 border-red-500/70 shadow-[0_0_10px_rgba(239,68,68,0.4)]"
                      style={{ left: (getCurrentHour() - GRID_START_HOUR) * cellWidth, display: getCurrentHour() < GRID_START_HOUR ? 'none' : 'block' }}>
                      <div className="absolute -top-1 -right-[5px] w-2.5 h-2.5 bg-red-500 rounded-full" />
                    </div>
                  )}

                  {fixedBlocks.filter(b => b.dayIndex === dayIndex).map(block => (
                    <div
                      key={block.id}
                      className="absolute top-0 bottom-0 z-0 flex flex-col justify-center px-2 pointer-events-none border-l border-r border-red-900/50"
                      style={{
                        left: (block.startHour - GRID_START_HOUR) * cellWidth,
                        width: block.duration * cellWidth,
                        background: 'repeating-linear-gradient(45deg, rgba(127, 29, 29, 0.1), rgba(127, 29, 29, 0.1) 10px, rgba(127, 29, 29, 0.2) 10px, rgba(127, 29, 29, 0.2) 20px)'
                      }}
                    >
                      <span className="text-[10px] font-bold text-red-500/50 uppercase truncate">{block.title}</span>
                    </div>
                  ))}

                  {dropPreview && dropPreview.dayIndex === dayIndex && dragOp && (
                    <div className={`absolute top-2 bottom-2 rounded-md border-2 border-dashed transition-all duration-75 flex items-center justify-center text-xs font-bold z-0 pointer-events-none ${dropPreview.isValid ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200' : 'border-red-500/50 bg-red-500/10 text-red-200'}`}
                      style={{ left: (dropPreview.startHour - GRID_START_HOUR) * cellWidth, width: dragOp.originalDuration * cellWidth }}>
                      {dropPreview.isValid ? 'Drop Here' : 'Overlap!'}
                    </div>
                  )}

                  {schedule.filter(s => s.dayIndex === dayIndex).map(item => {
                    const backlogItem = getTaskById(item.taskId);
                    if (!backlogItem) return null;

                    const isBeingMoved = dragOp?.type === 'MOVE' && dragOp.instanceId === item.instanceId;
                    const style = DB_CONFIG[backlogItem.database];
                    const isDone = backlogItem.isComplete;
                    const bgStyle = isDone
                      ? 'bg-emerald-900/40 border-emerald-700/50 grayscale-[0.5]'
                      : `${style.color} ${style.borderColor} bg-opacity-80 backdrop-blur-sm`;

                    return (
                      <div
                        key={item.instanceId}
                        draggable
                        onClick={(e) => { e.stopPropagation(); setSelectedTaskInstance(item.instanceId); }}
                        onDragStart={(e) => handleGridDragStart(e, { ...item, duration: item.duration })}
                        className={`
                          absolute top-2 bottom-2 rounded shadow-md border 
                          ${bgStyle}
                          flex flex-col justify-center px-2 text-xs overflow-hidden
                          group/item cursor-grab active:cursor-grabbing select-none
                          z-10 hover:z-20 transition-all cursor-pointer
                          ${isBeingMoved ? 'opacity-30' : 'opacity-100'}
                        `}
                        style={{ left: (item.startHour - GRID_START_HOUR) * cellWidth, width: item.duration * cellWidth }}
                      >
                        <div className={`font-bold truncate shadow-black drop-shadow-md ${isDone ? 'text-emerald-200 line-through' : 'text-white'}`}>{backlogItem.title}</div>
                        <div className="text-white/80 text-[10px] truncate flex gap-1">
                          {backlogItem.goalLabel && <span className="opacity-75">{backlogItem.goalLabel}</span>}
                        </div>

                        {/* Show Progress if Checklist */}
                        {backlogItem.checklist && backlogItem.checklist.length > 0 && (
                          <div className="absolute bottom-1 right-1 flex gap-0.5">
                            {backlogItem.checklist.map(sub => (
                              <div key={sub.id} className={`w-1 h-1 rounded-full ${sub.isComplete ? 'bg-white' : 'bg-white/30'}`} />
                            ))}
                          </div>
                        )}

                        <div className="absolute top-0 left-0 right-0 h-full opacity-0 group-hover/item:opacity-100 transition-opacity bg-black/20">
                          <button onClick={(e) => { e.stopPropagation(); deleteScheduleItem(item.instanceId); }} className="absolute top-0.5 left-0.5 text-white hover:text-red-300 p-0.5">
                            <X className="w-3 h-3" />
                          </button>
                        </div>

                        <div onMouseDown={(e) => { e.stopPropagation(); e.preventDefault(); setResizingItem({ instanceId: item.instanceId, startX: e.clientX, initialDuration: item.duration }); }} className="absolute right-0 top-0 bottom-0 w-3 cursor-col-resize hover:bg-white/20 flex items-center justify-center z-30">
                          <div className="w-0.5 h-3 bg-white/50 rounded-full" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
