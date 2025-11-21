'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePOS, DatabaseType, GoalStatus, Goal, RecurrenceType, FixedBlock, Task } from '@/app/context/POSContext';
import {
  Shield, PlayCircle, Box, Database,
  ChevronRight, ChevronDown, Plus,
  Target, CheckCircle2, Archive, Lock, Trash2, RotateCcw, X, Repeat, CalendarClock, List, Play, AlertOctagon,
  ArrowRightLeft, Link as LinkIcon, AlertTriangle
} from 'lucide-react';

// ... (StatusBadge component remains same) ...
const StatusBadge = ({ status, reason }: { status: GoalStatus, reason?: string }) => {
  const styles = {
    ACTIVE: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    BLOCKED: 'bg-red-500/10 text-red-400 border-red-500/20',
    ARCHIVED: 'bg-gray-500/10 text-gray-400 border-gray-500/20',
    COMPLETE: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  };
  const icons = { ACTIVE: Target, BLOCKED: Lock, ARCHIVED: Archive, COMPLETE: CheckCircle2 };
  const Icon = icons[status];
  return (
    <div className="flex flex-col items-end">
      <span className={`flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold border ${styles[status]}`}>
        <Icon className="w-3 h-3" /> {status}
      </span>
      {status === 'BLOCKED' && reason && (
        <span className="text-[9px] text-red-400/80 mt-1 max-w-[150px] truncate text-right">
          Waiting for: {reason}
        </span>
      )}
    </div>
  );
};

type ModalType = 'CREATE_GOAL' | 'ADD_MILESTONE' | 'ADD_TASK' | 'MANAGE_CONSTRAINTS' | 'REFACTOR_MODE' | null;
type ViewMode = 'ACTIVE' | 'BLOCKED' | 'ARCHIVED' | 'ALL';

export default function ArchitectureView() {
  const { goals, coreValues, addGoal, updateGoal, deleteGoal, toggleTaskComplete, resetSystem, fixedBlocks, addFixedBlock, removeFixedBlock, moveTask } = usePOS();

  const [selectedDb, setSelectedDb] = useState<DatabaseType | 'ALL'>('ALL');
  const [viewMode, setViewMode] = useState<ViewMode>('ACTIVE');
  const [expandedGoalId, setExpandedGoalId] = useState<string | null>(null);

  const [modalType, setModalType] = useState<ModalType>(null);
  const [activeParentId, setActiveParentId] = useState<string | null>(null);
  const [secondaryParentId, setSecondaryParentId] = useState<string | null>(null);

  const [inputTitle, setInputTitle] = useState('');
  const [inputDb, setInputDb] = useState<DatabaseType>('QUEST');
  const [inputDuration, setInputDuration] = useState(1.0);
  const [inputRecurrence, setInputRecurrence] = useState<RecurrenceType>('NONE');
  const [inputProcedure, setInputProcedure] = useState('');

  // [NEW] Value Selection State
  const [inputValueId, setInputValueId] = useState<string>('');

  const [conDay, setConDay] = useState(0);
  const [conStart, setConStart] = useState(9);
  const [conType, setConType] = useState<'CLASS' | 'WORK' | 'SLEEP'>('CLASS');

  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);

  const databases = [
    { id: 'PROJECT', label: 'MAIN QUEST', icon: PlayCircle, color: 'text-purple-400' },
    { id: 'QUEST', label: 'SIDE QUESTS', icon: Box, color: 'text-blue-400' },
    { id: 'HABIT', label: 'CORE HABITS', icon: Shield, color: 'text-orange-400' },
    { id: 'MAINTENANCE', label: 'ADMIN', icon: Database, color: 'text-gray-400' },
  ];

  const filteredGoals = goals.filter(g => {
    const dbMatch = selectedDb === 'ALL' || g.database === selectedDb;
    const statusMatch = viewMode === 'ALL' || g.status === viewMode;
    return dbMatch && statusMatch;
  });

  const inboxGoal = goals.find(g => g.title === 'Global Inbox' && g.database === 'MAINTENANCE');
  const inboxTasks = inboxGoal ? inboxGoal.milestones.flatMap(m => m.tasks) : [];

  const openCreateGoal = () => { setModalType('CREATE_GOAL'); setInputTitle(''); setInputDb('QUEST'); setInputValueId(''); };
  const openAddMilestone = (goalId: string) => { setModalType('ADD_MILESTONE'); setActiveParentId(goalId); setInputTitle(''); };
  const openAddTask = (goalId: string, milestoneId: string) => {
    setModalType('ADD_TASK'); setActiveParentId(milestoneId); setSecondaryParentId(goalId);
    setInputTitle(''); setInputDuration(1.0); setInputRecurrence('NONE'); setInputProcedure('');
  };
  const openConstraints = () => { setModalType('MANAGE_CONSTRAINTS'); setInputTitle(''); setInputDuration(1); };
  const openRefactor = () => { setModalType('REFACTOR_MODE'); };

  const closeModal = () => { setModalType(null); setActiveParentId(null); setSecondaryParentId(null); };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputTitle.trim()) return;

    if (modalType === 'CREATE_GOAL') {
      addGoal({
        id: crypto.randomUUID(),
        title: inputTitle,
        database: inputDb,
        status: 'ACTIVE',
        linkedValueId: inputValueId || undefined, // [NEW]
        milestones: []
      });
    } else if (modalType === 'ADD_MILESTONE' && activeParentId) {
      const goal = goals.find(g => g.id === activeParentId);
      if (goal) {
        const updated = { ...goal };
        updated.milestones.push({ id: crypto.randomUUID(), title: inputTitle, status: 'PENDING', tasks: [] });
        updateGoal(updated);
      }
    } else if (modalType === 'ADD_TASK' && activeParentId && secondaryParentId) {
      const goal = goals.find(g => g.id === secondaryParentId);
      if (goal) {
        const updated = { ...goal };
        const mIndex = updated.milestones.findIndex(m => m.id === activeParentId);
        if (mIndex >= 0) {
          const subtasks = inputProcedure.split('\n')
            .filter(line => line.trim().length > 0)
            .map(line => ({ id: crypto.randomUUID(), title: line.trim(), isComplete: false }));

          updated.milestones[mIndex].tasks.push({
            id: crypto.randomUUID(),
            title: inputTitle,
            isComplete: false,
            duration: inputDuration,
            recurrence: inputRecurrence,
            checklist: subtasks
          });
          updateGoal(updated);
        }
      }
    } else if (modalType === 'MANAGE_CONSTRAINTS') {
      addFixedBlock({
        id: crypto.randomUUID(),
        title: inputTitle,
        dayIndex: conDay,
        startHour: conStart,
        duration: inputDuration,
        type: conType
      });
      setInputTitle('');
    }
    if (modalType !== 'MANAGE_CONSTRAINTS') closeModal();
  };

  const handleToggleTask = (taskId: string) => {
    toggleTaskComplete(taskId);
  };

  const changeGoalStatus = (goal: Goal, newStatus: GoalStatus) => {
    if (newStatus === 'BLOCKED') {
      const reason = prompt("Dependency Reason (What are we waiting for?):");
      if (reason) updateGoal({ ...goal, status: newStatus, blockingReason: reason });
    } else {
      updateGoal({ ...goal, status: newStatus, blockingReason: undefined });
    }
  };

  const handleRefactorDragStart = (e: React.DragEvent, taskId: string) => {
    e.dataTransfer.setData('text/plain', taskId);
    setDraggedTaskId(taskId);
  };

  const handleRefactorDrop = (e: React.DragEvent, goalId: string, milestoneId: string) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain');
    if (taskId) {
      moveTask(taskId, goalId, milestoneId);
      setDraggedTaskId(null);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans p-8">

      {modalType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className={`bg-gray-900 border border-gray-700 rounded-xl shadow-2xl overflow-hidden ${modalType === 'REFACTOR_MODE' ? 'w-[900px] h-[600px]' : 'w-[500px] max-h-[90vh]'}`}>
            <div className="bg-gray-800/50 p-4 border-b border-gray-700 flex justify-between items-center">
              <h2 className="font-bold text-white flex items-center gap-2">
                {modalType === 'CREATE_GOAL' && <><Plus className="w-4 h-4 text-emerald-400" /> Initialize Goal</>}
                {/* ... other headers ... */}
              </h2>
              <button onClick={closeModal} className="text-gray-500 hover:text-white"><X className="w-4 h-4" /></button>
            </div>

            {modalType === 'REFACTOR_MODE' ? (
              /* ... Refactor Mode Logic ... */
              <div className="flex h-full overflow-hidden">
                {/* Left Pane: Inbox */}
                <div className="w-1/3 border-r border-gray-800 flex flex-col bg-black/20">
                  <div className="p-3 bg-gray-900/50 border-b border-gray-800 text-xs font-bold text-gray-400 uppercase tracking-wider">Global Inbox ({inboxTasks.length})</div>
                  <div className="flex-1 overflow-y-auto p-3 space-y-2">
                    {inboxTasks.length === 0 && <div className="text-center py-10 text-gray-600 italic text-xs">Inbox Zero Achieved.</div>}
                    {inboxTasks.map(task => (
                      <div
                        key={task.id}
                        draggable
                        onDragStart={(e) => handleRefactorDragStart(e, task.id)}
                        className="p-3 bg-gray-800 border border-gray-700 rounded cursor-grab active:cursor-grabbing hover:border-yellow-500/50 transition-all"
                      >
                        <div className="text-sm font-bold text-gray-200">{task.title}</div>
                        <div className="text-[10px] text-gray-500 mt-1">{task.duration}h</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right Pane: System Tree */}
                <div className="w-2/3 flex flex-col">
                  <div className="p-3 bg-gray-900/50 border-b border-gray-800 text-xs font-bold text-gray-400 uppercase tracking-wider">System Architecture (Drop Targets)</div>
                  <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {goals.filter(g => g.status === 'ACTIVE' && g.title !== 'Global Inbox').map(goal => (
                      <div key={goal.id} className="border border-gray-800 rounded-lg overflow-hidden">
                        <div className="bg-gray-900 p-2 border-b border-gray-800 flex items-center gap-2">
                          {goal.database === 'PROJECT' && <PlayCircle className="w-4 h-4 text-purple-400" />}
                          {goal.database === 'QUEST' && <Box className="w-4 h-4 text-blue-400" />}
                          <span className="text-sm font-bold text-gray-300">{goal.title}</span>
                        </div>
                        <div className="p-2 space-y-2 bg-gray-950/50">
                          {goal.milestones.map(ms => (
                            <div
                              key={ms.id}
                              onDragOver={(e) => e.preventDefault()}
                              onDrop={(e) => handleRefactorDrop(e, goal.id, ms.id)}
                              className="p-2 border border-dashed border-gray-700 rounded hover:bg-emerald-500/5 hover:border-emerald-500/50 transition-all flex items-center justify-between group"
                            >
                              <div className="flex items-center gap-2">
                                <Target className="w-3 h-3 text-gray-600 group-hover:text-emerald-400" />
                                <span className="text-xs text-gray-400 group-hover:text-gray-200">{ms.title}</span>
                              </div>
                              <span className="text-[9px] text-gray-600">{ms.tasks.length} tasks</span>
                            </div>
                          ))}
                          <button
                            onClick={() => { setActiveParentId(goal.id); setModalType('ADD_MILESTONE'); }}
                            className="w-full text-center text-[10px] text-gray-600 hover:text-emerald-400 py-1"
                          >
                            + New Milestone
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : modalType === 'MANAGE_CONSTRAINTS' ? (
              /* ... Constraints Form ... */
              <div className="p-6">
                <div className="mb-6">
                  <h3 className="text-xs font-bold text-gray-500 uppercase mb-3">Active Constraints</h3>
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-2">
                    {fixedBlocks.map(block => (
                      <div key={block.id} className="flex items-center justify-between p-2 bg-gray-950 border border-red-900/30 rounded">
                        <div className="flex items-center gap-3">
                          <div className="w-1 h-6 bg-red-500/50 rounded-full"></div>
                          <div>
                            <p className="text-xs font-bold text-red-200">{block.title}</p>
                            <p className="text-[10px] text-red-400/60">
                              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][block.dayIndex]} • {block.startHour}:00 ({block.duration}h)
                            </p>
                          </div>
                        </div>
                        <button onClick={() => removeFixedBlock(block.id)} className="text-gray-600 hover:text-red-500"><Trash2 className="w-3 h-3" /></button>
                      </div>
                    ))}
                  </div>
                </div>
                <form onSubmit={handleSubmit} className="border-t border-gray-800 pt-4 space-y-4">
                  {/* ... Inputs ... */}
                  <button type="submit" className="w-full py-2 bg-red-900/50 hover:bg-red-800/50 border border-red-500/30 text-red-200 text-xs font-bold rounded transition-all">Add Locked Block</button>
                </form>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="p-6 space-y-4">
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Title</label>
                  <input
                    autoFocus
                    value={inputTitle}
                    onChange={(e) => setInputTitle(e.target.value)}
                    className="w-full bg-gray-950 border border-gray-700 rounded p-2 text-sm text-white focus:border-emerald-500 outline-none transition-all"
                    placeholder="Enter name..."
                  />
                </div>

                {modalType === 'CREATE_GOAL' && (
                  <>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-2">Target Database</label>
                      <div className="grid grid-cols-2 gap-2">
                        {databases.map(db => (
                          <button
                            type="button"
                            key={db.id}
                            onClick={() => setInputDb(db.id as DatabaseType)}
                            className={`text-xs p-2 rounded border text-left flex items-center gap-2 transition-all ${inputDb === db.id
                              ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400'
                              : 'border-gray-700 bg-gray-800 text-gray-400 hover:border-gray-600'}`}
                          >
                            <db.icon className="w-3 h-3" /> {db.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    {/* [NEW] Value Selector */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-2">Parent Value (Alignment)</label>
                      <select
                        value={inputValueId}
                        onChange={(e) => setInputValueId(e.target.value)}
                        className="w-full bg-gray-950 border border-gray-700 rounded p-2 text-xs text-white outline-none"
                      >
                        <option value="">-- Unaligned / Orphan --</option>
                        {coreValues.map(val => (
                          <option key={val.id} value={val.id}>{val.title}</option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                {modalType === 'ADD_TASK' && (
                  <>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Estimated Duration</label>
                      <div className="flex items-center gap-4">
                        <input
                          type="range" min="0.25" max="4" step="0.25"
                          value={inputDuration}
                          onChange={(e) => setInputDuration(parseFloat(e.target.value))}
                          className="flex-1 accent-emerald-500 h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer"
                        />
                        <span className="text-sm font-mono text-emerald-400 w-12 text-right">{inputDuration}h</span>
                      </div>
                    </div>
                    {/* ... Recurrence / Procedure ... */}
                  </>
                )}

                <div className="pt-4 flex justify-end gap-2">
                  <button type="button" onClick={closeModal} className="px-4 py-2 text-xs text-gray-400 hover:text-white">Cancel</button>
                  <button type="submit" className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded shadow-lg shadow-emerald-900/20">
                    Confirm & Write
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      <header className="mb-6 flex items-center justify-between border-b border-gray-800 pb-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
            <Database className="w-6 h-6 text-emerald-500" />
            System Architecture
          </h1>
          <p className="text-gray-500 text-sm mt-2 font-mono">COMPONENT 2: DATA AT REST</p>
        </div>

        <div className="flex gap-4">
          <button onClick={resetSystem} className="text-xs text-red-500 hover:text-red-400 flex items-center gap-1 mr-4">
            <RotateCcw className="w-3 h-3" /> Factory Reset
          </button>
          <button onClick={openRefactor} className="px-4 py-2 border border-yellow-500/30 hover:bg-yellow-500/10 text-yellow-300 text-sm font-bold rounded flex items-center gap-2 transition-all">
            <ArrowRightLeft className="w-4 h-4" /> Process Inbox
          </button>
          <button onClick={openConstraints} className="px-4 py-2 border border-red-500/30 hover:bg-red-500/10 text-red-300 text-sm font-bold rounded flex items-center gap-2 transition-all">
            <Lock className="w-4 h-4" /> Manage Constraints
          </button>
          <Link href="/" className="px-4 py-2 text-sm text-gray-400 hover:text-white transition-colors flex items-center">
            View Scheduler (C3)
          </Link>
          <button onClick={openCreateGoal} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold rounded shadow-lg shadow-emerald-900/20 flex items-center gap-2">
            <Plus className="w-4 h-4" /> New Goal
          </button>
        </div>
      </header>

      {/* View Toggles */}
      <div className="flex items-center gap-4 mb-6">
        {(['ACTIVE', 'BLOCKED', 'ARCHIVED', 'ALL'] as ViewMode[]).map(mode => (
          <button
            key={mode}
            onClick={() => setViewMode(mode)}
            className={`text-[10px] font-bold px-3 py-1 rounded-full border transition-all ${viewMode === mode
              ? 'bg-gray-800 text-white border-gray-600'
              : 'bg-transparent text-gray-600 border-transparent hover:text-gray-400'}`}
          >
            {mode}
          </button>
        ))}
      </div>

      <nav className="flex gap-6 mb-8 border-b border-gray-800/50">
        <button onClick={() => setSelectedDb('ALL')} className={`pb-3 text-sm font-bold transition-all ${selectedDb === 'ALL' ? 'text-white border-b-2 border-emerald-500' : 'text-gray-500 hover:text-gray-300'}`}>ALL DATABASES</button>
        {databases.map(db => (
          <button key={db.id} onClick={() => setSelectedDb(db.id as DatabaseType)} className={`pb-3 text-sm font-bold transition-all flex items-center gap-2 ${selectedDb === db.id ? 'text-white border-b-2 border-emerald-500' : 'text-gray-500 hover:text-gray-300'}`}>
            <db.icon className={`w-4 h-4 ${selectedDb === db.id ? db.color : 'text-gray-600'}`} /> {db.label}
          </button>
        ))}
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
        {filteredGoals.map(goal => {
          // Find linked value
          const linkedValue = coreValues.find(v => v.id === goal.linkedValueId);

          return (
            <div key={goal.id} className={`
                    bg-gray-900/50 border rounded-xl overflow-hidden transition-all duration-200 
                    ${goal.status === 'BLOCKED' ? 'border-red-500/30 shadow-[0_0_15px_-5px_rgba(239,68,68,0.2)]' : ''}
                    ${goal.status === 'ARCHIVED' ? 'opacity-60 grayscale border-gray-800' : ''}
                    ${expandedGoalId === goal.id ? 'border-emerald-500/50 ring-1 ring-emerald-500/20 col-span-1 lg:col-span-2 xl:col-span-2 row-span-2' : 'border-gray-800 hover:border-gray-700'}
                `}>

              <div onClick={() => setExpandedGoalId(expandedGoalId === goal.id ? null : goal.id)} className="p-5 cursor-pointer flex items-start justify-between group">
                <div className="flex items-start gap-4">
                  <div className="mt-1 p-2 rounded-lg bg-gray-800 text-gray-500">
                    {goal.database === 'PROJECT' && <PlayCircle className="w-5 h-5 text-purple-400" />}
                    {goal.database === 'QUEST' && <Box className="w-5 h-5 text-blue-400" />}
                    {goal.database === 'HABIT' && <Shield className="w-5 h-5 text-orange-400" />}
                    {goal.database === 'MAINTENANCE' && <Database className="w-5 h-5 text-gray-400" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-3 mb-1">
                      <h3 className="text-lg font-bold text-gray-100 group-hover:text-white transition-colors">{goal.title}</h3>
                      <StatusBadge status={goal.status} reason={goal.blockingReason} />
                    </div>

                    {/* [NEW] Value Alignment Indicator */}
                    {linkedValue ? (
                      <div className="text-[10px] flex items-center gap-1 text-emerald-500/80 mt-1">
                        <LinkIcon className="w-3 h-3" /> {linkedValue.title}
                      </div>
                    ) : (
                      <div className="text-[10px] flex items-center gap-1 text-yellow-600/80 mt-1">
                        <AlertTriangle className="w-3 h-3" /> Orphaned (No Value)
                      </div>
                    )}

                    <p className="text-xs text-gray-500 font-mono uppercase tracking-wider mt-2">
                      {goal.milestones.length} Milestones • {goal.milestones.reduce((acc, m) => acc + m.tasks.length, 0)} Tasks
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {goal.status === 'ARCHIVED' && <button onClick={(e) => { e.stopPropagation(); deleteGoal(goal.id); }} className="text-gray-700 hover:text-red-500 p-2"><Trash2 className="w-4 h-4" /></button>}
                  <div className="text-gray-600 group-hover:text-white transition-colors">
                    {expandedGoalId === goal.id ? <ChevronDown /> : <ChevronRight />}
                  </div>
                </div>
              </div>

              {expandedGoalId === goal.id && (
                <div className="bg-gray-950/30 border-t border-gray-800 p-6 animate-in fade-in slide-in-from-top-2 duration-200">

                  <div className="flex gap-2 mb-6 pb-6 border-b border-gray-800/50">
                    <button onClick={() => changeGoalStatus(goal, 'ACTIVE')} className={`flex-1 py-2 text-xs font-bold rounded border transition-all ${goal.status === 'ACTIVE' ? 'bg-emerald-500/10 border-emerald-500 text-emerald-400' : 'bg-gray-800 border-transparent text-gray-500 hover:text-white'}`}>
                      <Play className="w-3 h-3 inline mr-1" /> ACTIVE
                    </button>
                    <button onClick={() => changeGoalStatus(goal, 'BLOCKED')} className={`flex-1 py-2 text-xs font-bold rounded border transition-all ${goal.status === 'BLOCKED' ? 'bg-red-500/10 border-red-500 text-red-400' : 'bg-gray-800 border-transparent text-gray-500 hover:text-red-400'}`}>
                      <AlertOctagon className="w-3 h-3 inline mr-1" /> BLOCKED
                    </button>
                    <button onClick={() => changeGoalStatus(goal, 'ARCHIVED')} className={`flex-1 py-2 text-xs font-bold rounded border transition-all ${goal.status === 'ARCHIVED' ? 'bg-gray-700 border-gray-500 text-gray-300' : 'bg-gray-800 border-transparent text-gray-500 hover:text-white'}`}>
                      <Archive className="w-3 h-3 inline mr-1" /> ARCHIVE
                    </button>
                  </div>

                  <div className="flex justify-between items-center mb-6">
                    <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest">Milestone Map</h4>
                    <button onClick={() => openAddMilestone(goal.id)} className="text-xs flex items-center gap-1 text-emerald-400 hover:text-emerald-300"><Plus className="w-3 h-3" /> Add Milestone</button>
                  </div>
                  <div className="space-y-6">
                    {goal.milestones.map((milestone) => (
                      <div key={milestone.id} className="relative pl-6 border-l border-gray-800">
                        <div className={`absolute -left-[5px] top-0 w-2.5 h-2.5 rounded-full border-2 border-gray-950 ${milestone.status === 'COMPLETE' ? 'bg-emerald-500' : 'bg-gray-700'}`} />
                        <div className="flex items-center justify-between mb-3">
                          <h5 className={`text-sm font-bold ${milestone.status === 'COMPLETE' ? 'text-emerald-500 line-through' : 'text-gray-200'}`}>{milestone.title}</h5>
                        </div>
                        <div className="space-y-2">
                          {milestone.tasks.map(task => (
                            <div key={task.id} className="flex items-center gap-3 p-2 rounded hover:bg-gray-800/50 group/task transition-colors cursor-pointer" onClick={() => handleToggleTask(task.id)}>
                              <button className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${task.isComplete ? 'bg-emerald-500/20 border-emerald-500 text-emerald-500' : 'border-gray-600 text-transparent group-hover/task:border-emerald-500/50'}`}>
                                <CheckCircle2 className="w-3 h-3" />
                              </button>
                              <span className={`text-xs ${task.isComplete ? 'text-gray-600 line-through' : 'text-gray-400 group-hover/task:text-gray-300'}`}>{task.title}</span>
                              <div className="ml-auto flex items-center gap-2">
                                {task.checklist && task.checklist.length > 0 && <List className="w-3 h-3 text-gray-500" />}
                                {task.recurrence === 'DAILY' && <Repeat className="w-3 h-3 text-emerald-500/70" />}
                                <span className="text-[10px] text-gray-600">{task.duration}h</span>
                              </div>
                            </div>
                          ))}
                          <button onClick={() => openAddTask(goal.id, milestone.id)} className="w-full text-left p-2 text-xs text-gray-600 hover:text-emerald-400 hover:bg-emerald-500/5 rounded border border-dashed border-gray-800 hover:border-emerald-500/30 transition-all flex items-center gap-2">
                            <Plus className="w-3 h-3" /> Add Task
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        })}

        <button onClick={openCreateGoal} className="border-2 border-dashed border-gray-800 rounded-xl flex flex-col items-center justify-center gap-3 min-h-[160px] text-gray-600 hover:border-emerald-500/30 hover:text-emerald-400 hover:bg-emerald-500/5 transition-all group">
          <div className="p-3 rounded-full bg-gray-900 group-hover:scale-110 transition-transform duration-200"><Plus className="w-6 h-6" /></div>
          <span className="text-sm font-bold">Initialize New Goal</span>
        </button>
      </div>
    </div>
  );
}
