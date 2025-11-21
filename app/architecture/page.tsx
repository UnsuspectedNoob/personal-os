'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePOS, DatabaseType, GoalStatus, Goal, RecurrenceType, FixedBlock } from '@/app/context/POSContext';
import {
  Shield, PlayCircle, Box, Database,
  ChevronRight, ChevronDown, Plus,
  Target, CheckCircle2, Archive, Lock, Trash2, RotateCcw, X, Repeat, CalendarClock, List
} from 'lucide-react';

const StatusBadge = ({ status }: { status: GoalStatus }) => {
  const styles = {
    ACTIVE: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    BLOCKED: 'bg-red-500/10 text-red-400 border-red-500/20',
    ARCHIVED: 'bg-gray-500/10 text-gray-400 border-gray-500/20',
    COMPLETE: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  };
  const icons = { ACTIVE: Target, BLOCKED: Lock, ARCHIVED: Archive, COMPLETE: CheckCircle2 };
  const Icon = icons[status];
  return (
    <span className={`flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold border ${styles[status]}`}>
      <Icon className="w-3 h-3" /> {status}
    </span>
  );
};

type ModalType = 'CREATE_GOAL' | 'ADD_MILESTONE' | 'ADD_TASK' | 'MANAGE_CONSTRAINTS' | null;

export default function ArchitectureView() {
  const { goals, addGoal, updateGoal, deleteGoal, toggleTaskComplete, resetSystem, fixedBlocks, addFixedBlock, removeFixedBlock } = usePOS();
  const [selectedDb, setSelectedDb] = useState<DatabaseType | 'ALL'>('ALL');
  const [expandedGoalId, setExpandedGoalId] = useState<string | null>(null);

  const [modalType, setModalType] = useState<ModalType>(null);
  const [activeParentId, setActiveParentId] = useState<string | null>(null);
  const [secondaryParentId, setSecondaryParentId] = useState<string | null>(null);

  // Form State
  const [inputTitle, setInputTitle] = useState('');
  const [inputDb, setInputDb] = useState<DatabaseType>('QUEST');
  const [inputDuration, setInputDuration] = useState(1.0);
  const [inputRecurrence, setInputRecurrence] = useState<RecurrenceType>('NONE');
  const [inputProcedure, setInputProcedure] = useState(''); // [NEW] Procedure Text

  const [conDay, setConDay] = useState(0);
  const [conStart, setConStart] = useState(9);
  const [conType, setConType] = useState<'CLASS' | 'WORK' | 'SLEEP'>('CLASS');

  const databases = [
    { id: 'PROJECT', label: 'MAIN QUEST', icon: PlayCircle, color: 'text-purple-400' },
    { id: 'QUEST', label: 'SIDE QUESTS', icon: Box, color: 'text-blue-400' },
    { id: 'HABIT', label: 'CORE HABITS', icon: Shield, color: 'text-orange-400' },
    { id: 'MAINTENANCE', label: 'ADMIN', icon: Database, color: 'text-gray-400' },
  ];

  const filteredGoals = selectedDb === 'ALL' ? goals : goals.filter(g => g.database === selectedDb);

  // Modals
  const openCreateGoal = () => { setModalType('CREATE_GOAL'); setInputTitle(''); setInputDb('QUEST'); };
  const openAddMilestone = (goalId: string) => { setModalType('ADD_MILESTONE'); setActiveParentId(goalId); setInputTitle(''); };
  const openAddTask = (goalId: string, milestoneId: string) => {
    setModalType('ADD_TASK'); setActiveParentId(milestoneId); setSecondaryParentId(goalId);
    setInputTitle(''); setInputDuration(1.0); setInputRecurrence('NONE'); setInputProcedure('');
  };
  const openConstraints = () => { setModalType('MANAGE_CONSTRAINTS'); setInputTitle(''); setInputDuration(1); };

  const closeModal = () => { setModalType(null); setActiveParentId(null); setSecondaryParentId(null); };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputTitle.trim()) return;

    if (modalType === 'CREATE_GOAL') {
      addGoal({ id: crypto.randomUUID(), title: inputTitle, database: inputDb, status: 'ACTIVE', milestones: [] });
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
          // [NEW] Parse Procedure
          const subtasks = inputProcedure.split('\n')
            .filter(line => line.trim().length > 0)
            .map(line => ({ id: crypto.randomUUID(), title: line.trim(), isComplete: false }));

          updated.milestones[mIndex].tasks.push({
            id: crypto.randomUUID(),
            title: inputTitle,
            isComplete: false,
            duration: inputDuration,
            recurrence: inputRecurrence,
            checklist: subtasks // Save Procedure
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

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 font-sans p-8">

      {modalType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-gray-900 border border-gray-700 w-[500px] rounded-xl shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="bg-gray-800/50 p-4 border-b border-gray-700 flex justify-between items-center sticky top-0 z-10">
              <h2 className="font-bold text-white flex items-center gap-2">
                {modalType === 'CREATE_GOAL' && <><Plus className="w-4 h-4 text-emerald-400" /> Initialize Goal</>}
                {modalType === 'ADD_MILESTONE' && <><Target className="w-4 h-4 text-blue-400" /> Add Milestone</>}
                {modalType === 'ADD_TASK' && <><CheckCircle2 className="w-4 h-4 text-gray-400" /> Add Task</>}
                {modalType === 'MANAGE_CONSTRAINTS' && <><CalendarClock className="w-4 h-4 text-red-400" /> Fixed Time Constraints</>}
              </h2>
              <button onClick={closeModal} className="text-gray-500 hover:text-white"><X className="w-4 h-4" /></button>
            </div>

            {modalType === 'MANAGE_CONSTRAINTS' ? (
              /* ... (Existing Constraint Form Logic Omitted for brevity, assume same as before) ... */
              <div className="p-6">
                {/* Constraints form remains the same as previous version */}
                <div className="mb-6">
                  <h3 className="text-xs font-bold text-gray-500 uppercase mb-3">Active Constraints</h3>
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-2">
                    {fixedBlocks.length === 0 && <p className="text-xs text-gray-600 italic">No fixed blocks defined.</p>}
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
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 mb-1">Label</label>
                      <input value={inputTitle} onChange={e => setInputTitle(e.target.value)} className="w-full bg-gray-950 border border-gray-700 rounded p-2 text-xs text-white outline-none focus:border-red-500" placeholder="e.g. CSC 301" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 mb-1">Type</label>
                      <select value={conType} onChange={e => setConType(e.target.value as any)} className="w-full bg-gray-950 border border-gray-700 rounded p-2 text-xs text-white outline-none">
                        <option value="CLASS">Class / Lecture</option>
                        <option value="WORK">Work / Job</option>
                        <option value="SLEEP">Sleep Routine</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 mb-1">Day</label>
                      <select value={conDay} onChange={e => setConDay(Number(e.target.value))} className="w-full bg-gray-950 border border-gray-700 rounded p-2 text-xs text-white outline-none">
                        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => <option key={d} value={i}>{d}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 mb-1">Start Hour (24h)</label>
                      <input type="number" min="0" max="23" value={conStart} onChange={e => setConStart(Number(e.target.value))} className="w-full bg-gray-950 border border-gray-700 rounded p-2 text-xs text-white outline-none" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 mb-1">Duration (h)</label>
                      <input type="number" step="0.5" min="0.5" value={inputDuration} onChange={e => setInputDuration(Number(e.target.value))} className="w-full bg-gray-950 border border-gray-700 rounded p-2 text-xs text-white outline-none" />
                    </div>
                  </div>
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
                    <div className="flex items-center justify-between p-3 border border-gray-700 rounded bg-gray-800/30">
                      <div>
                        <label className="block text-[10px] font-bold text-gray-400 uppercase">Recurrence</label>
                        <div className="text-xs text-gray-500">Repeat this task automatically?</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setInputRecurrence(inputRecurrence === 'DAILY' ? 'NONE' : 'DAILY')}
                        className={`px-3 py-1.5 rounded text-xs font-bold border transition-all flex items-center gap-2 ${inputRecurrence === 'DAILY' ? 'bg-emerald-500 text-black border-emerald-500' : 'bg-transparent text-gray-400 border-gray-600'}`}
                      >
                        <Repeat className="w-3 h-3" />
                        {inputRecurrence === 'DAILY' ? 'DAILY' : 'NONE'}
                      </button>
                    </div>

                    {/* [NEW] Procedure Input */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Procedure / Checklist</label>
                      <textarea
                        value={inputProcedure}
                        onChange={(e) => setInputProcedure(e.target.value)}
                        className="w-full bg-gray-950 border border-gray-700 rounded p-2 text-xs text-white focus:border-emerald-500 outline-none transition-all h-24 resize-none font-mono leading-relaxed"
                        placeholder="Enter steps (one per line)...&#10;e.g. Read 10 mins&#10;Pray&#10;Stretch"
                      />
                    </div>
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

      {/* ... Header, Nav, Grid (Same as before) ... */}
      <header className="mb-10 flex items-center justify-between border-b border-gray-800 pb-6">
        {/* Same header code as previous */}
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

      <nav className="flex gap-6 mb-8 border-b border-gray-800/50">
        <button onClick={() => setSelectedDb('ALL')} className={`pb-3 text-sm font-bold transition-all ${selectedDb === 'ALL' ? 'text-white border-b-2 border-emerald-500' : 'text-gray-500 hover:text-gray-300'}`}>ALL DATABASES</button>
        {databases.map(db => (
          <button key={db.id} onClick={() => setSelectedDb(db.id as DatabaseType)} className={`pb-3 text-sm font-bold transition-all flex items-center gap-2 ${selectedDb === db.id ? 'text-white border-b-2 border-emerald-500' : 'text-gray-500 hover:text-gray-300'}`}>
            <db.icon className={`w-4 h-4 ${selectedDb === db.id ? db.color : 'text-gray-600'}`} /> {db.label}
          </button>
        ))}
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
        {filteredGoals.map(goal => (
          <div key={goal.id} className={`bg-gray-900/50 border rounded-xl overflow-hidden transition-all duration-200 ${expandedGoalId === goal.id ? 'border-emerald-500/50 ring-1 ring-emerald-500/20 col-span-1 lg:col-span-2 xl:col-span-2 row-span-2' : 'border-gray-800 hover:border-gray-700'}`}>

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
                    <StatusBadge status={goal.status} />
                  </div>
                  <p className="text-xs text-gray-500 font-mono uppercase tracking-wider">
                    {goal.milestones.length} Milestones • {goal.milestones.reduce((acc, m) => acc + m.tasks.length, 0)} Tasks
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={(e) => { e.stopPropagation(); deleteGoal(goal.id); }} className="text-gray-700 hover:text-red-500 p-2"><Trash2 className="w-4 h-4" /></button>
                <div className="text-gray-600 group-hover:text-white transition-colors">
                  {expandedGoalId === goal.id ? <ChevronDown /> : <ChevronRight />}
                </div>
              </div>
            </div>

            {expandedGoalId === goal.id && (
              <div className="bg-gray-950/30 border-t border-gray-800 p-6 animate-in fade-in slide-in-from-top-2 duration-200">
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
                          <div key={task.id} className="group/task">
                            <div className="flex items-center gap-3 p-2 rounded hover:bg-gray-800/50 transition-colors cursor-pointer" onClick={() => handleToggleTask(task.id)}>
                              <button className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${task.isComplete ? 'bg-emerald-500/20 border-emerald-500 text-emerald-500' : 'border-gray-600 text-transparent group-hover/task:border-emerald-500/50'}`}>
                                <CheckCircle2 className="w-3 h-3" />
                              </button>
                              <span className={`text-xs ${task.isComplete ? 'text-gray-600 line-through' : 'text-gray-400 group-hover/task:text-gray-300'}`}>{task.title}</span>
                              <div className="ml-auto flex items-center gap-2">
                                {task.checklist && task.checklist.length > 0 && (
                                  <span className="text-[10px] text-gray-600 flex items-center gap-1">
                                    <List className="w-3 h-3" /> {task.checklist.filter(t => t.isComplete).length}/{task.checklist.length}
                                  </span>
                                )}
                                {task.recurrence === 'DAILY' && <Repeat className="w-3 h-3 text-emerald-500/70" />}
                                <span className="text-[10px] text-gray-600">{task.duration}h</span>
                              </div>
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
        ))}

        <button onClick={openCreateGoal} className="border-2 border-dashed border-gray-800 rounded-xl flex flex-col items-center justify-center gap-3 min-h-[160px] text-gray-600 hover:border-emerald-500/30 hover:text-emerald-400 hover:bg-emerald-500/5 transition-all group">
          <div className="p-3 rounded-full bg-gray-900 group-hover:scale-110 transition-transform duration-200"><Plus className="w-6 h-6" /></div>
          <span className="text-sm font-bold">Initialize New Goal</span>
        </button>
      </div>
    </div>
  );
}
