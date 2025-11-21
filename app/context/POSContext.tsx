'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

// --- Types ---
export type DatabaseType = 'HABIT' | 'PROJECT' | 'QUEST' | 'MAINTENANCE';
export type GoalStatus = 'ACTIVE' | 'BLOCKED' | 'ARCHIVED' | 'COMPLETE';
export type RecurrenceType = 'NONE' | 'DAILY' | 'WEEKLY';
export type LogType = 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR' | 'CRON'; // [NEW] Log Levels

export interface CoreValue {
  id: string;
  title: string;
  description: string;
}

export interface Subtask {
  id: string;
  title: string;
  isComplete: boolean;
}

// Task Journal (User Notes)
export interface TaskLog {
  id: string;
  timestamp: string;
  content: string;
}

// [NEW] System Event Log (Automated)
export interface SystemLog {
  id: string;
  timestamp: string;
  type: LogType;
  message: string;
  details?: string;
}

export interface Task {
  id: string;
  title: string;
  isComplete: boolean;
  duration: number;
  actualDuration?: number;
  recurrence?: RecurrenceType;
  checklist: Subtask[];
  logs?: TaskLog[];
}

export interface Milestone {
  id: string;
  title: string;
  status: 'PENDING' | 'COMPLETE';
  tasks: Task[];
}

export interface Goal {
  id: string;
  title: string;
  database: DatabaseType;
  status: GoalStatus;
  blockingReason?: string;
  linkedValueId?: string;
  milestones: Milestone[];
}

export interface ScheduledItem {
  instanceId: string;
  taskId: string;
  dayIndex: number;
  startHour: number;
  duration: number;
}

export interface FixedBlock {
  id: string;
  title: string;
  dayIndex: number;
  startHour: number;
  duration: number;
  type: 'CLASS' | 'WORK' | 'SLEEP' | 'OTHER';
}

export interface BacklogItem {
  id: string;
  title: string;
  database: DatabaseType;
  goalLabel: string;
  duration: number;
  recurrence?: RecurrenceType;
  checklist?: Subtask[];
}

export interface ActiveSession {
  taskId: string;
  startTime: number;
}

export interface SystemMetrics {
  totalGoals: number;
  activeGoals: number;
  blockedGoals: number;
  archivedGoals: number;
  totalTasks: number;
  completedTasks: number;
  hoursByType: Record<DatabaseType, number>;
  hoursByValue: Record<string, number>;
  unalignedHours: number;
}

interface POSContextType {
  coreValues: CoreValue[];
  vision: string;
  updateCore: (values: CoreValue[], vision: string) => void;

  goals: Goal[];
  addGoal: (goal: Goal) => void;
  updateGoal: (goal: Goal) => void;
  deleteGoal: (id: string) => void;
  toggleTaskComplete: (taskId: string) => void;
  toggleSubtask: (taskId: string, subtaskId: string) => void;
  moveTask: (taskId: string, targetGoalId: string, targetMilestoneId: string) => void;
  addTaskLog: (taskId: string, content: string) => void;

  schedule: ScheduledItem[];
  scheduleTask: (item: ScheduledItem) => void;
  updateScheduleItem: (item: ScheduledItem) => void;
  deleteScheduleItem: (instanceId: string) => void;
  clearCompletedSchedule: () => void;

  fixedBlocks: FixedBlock[];
  addFixedBlock: (block: FixedBlock) => void;
  removeFixedBlock: (id: string) => void;

  activeSession: ActiveSession | null;
  startSession: (taskId: string) => void;
  stopSession: () => void;

  // Logs
  systemLogs: SystemLog[]; // [NEW]
  logEvent: (type: LogType, message: string, details?: string) => void; // [NEW]
  clearLogs: () => void; // [NEW]

  getBacklog: () => Array<BacklogItem>;
  getTaskById: (taskId: string) => { id: string; title: string; database: DatabaseType; goalLabel: string; duration: number; isComplete: boolean; recurrence?: RecurrenceType; checklist: Subtask[]; logs?: TaskLog[]; actualDuration?: number } | undefined;
  getMetrics: () => SystemMetrics;
  createBackup: () => string;
  restoreBackup: (json: string) => boolean;
  resetSystem: () => void;
}

const POSContext = createContext<POSContextType | undefined>(undefined);

const SEED_VALUES: CoreValue[] = [
  { id: 'v1', title: 'Excellence', description: 'We do not accept mediocrity. Every output is a signature.' },
];
const SEED_VISION = "I am a world-class Cybersecurity Engineer...";
const SEED_DATA: Goal[] = [
  {
    id: 'g1', title: 'Morning Protocol', database: 'HABIT', status: 'ACTIVE', linkedValueId: 'v1',
    milestones: [
      { id: 'm1', title: 'Routine', status: 'PENDING', tasks: [{ id: 't1', title: '5:00 AM Wake', isComplete: false, duration: 0.25, recurrence: 'DAILY', checklist: [] }] }
    ]
  }
];

export function POSProvider({ children }: { children: React.ReactNode }) {
  const [coreValues, setCoreValues] = useState<CoreValue[]>([]);
  const [vision, setVision] = useState<string>("");
  const [goals, setGoals] = useState<Goal[]>([]);
  const [schedule, setSchedule] = useState<ScheduledItem[]>([]);
  const [fixedBlocks, setFixedBlocks] = useState<FixedBlock[]>([]);
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);
  const [systemLogs, setSystemLogs] = useState<SystemLog[]>([]); // [NEW]

  const [isLoaded, setIsLoaded] = useState(false);

  // [NEW] Internal Logger Helper
  const logEvent = (type: LogType, message: string, details?: string) => {
    const newLog: SystemLog = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      type,
      message,
      details
    };
    setSystemLogs(prev => [newLog, ...prev].slice(0, 1000)); // Keep last 1000 logs (Circular Buffer)
  };

  const clearLogs = () => {
    setSystemLogs([]);
    logEvent('INFO', 'System logs cleared by user.');
  };

  const runCronJob = (currentGoals: Goal[]) => {
    const lastRunDate = localStorage.getItem('pos_cron_date');
    const today = new Date().toDateString();

    if (lastRunDate !== today) {
      console.log(" [CRON] New Day Detected.");
      let resetCount = 0;

      const updatedGoals = currentGoals.map(goal => ({
        ...goal,
        milestones: goal.milestones.map(ms => ({
          ...ms,
          tasks: ms.tasks.map(task => {
            if (task.recurrence === 'DAILY') {
              resetCount++;
              const resetChecklist = task.checklist.map(st => ({ ...st, isComplete: false }));
              return { ...task, isComplete: false, checklist: resetChecklist, actualDuration: 0 };
            }
            return task;
          })
        }))
      }));

      setGoals(updatedGoals);
      localStorage.setItem('pos_cron_date', today);
      logEvent('CRON', 'Daily Reset Protocol Executed', `Respawed ${resetCount} daily tasks.`);
      return true;
    }
    return false;
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const savedGoals = localStorage.getItem('pos_goals');
    const savedSchedule = localStorage.getItem('pos_schedule');
    const savedValues = localStorage.getItem('pos_values');
    const savedVision = localStorage.getItem('pos_vision');
    const savedFixed = localStorage.getItem('pos_fixed_blocks');
    const savedLogs = localStorage.getItem('pos_system_logs'); // [NEW]

    let loadedGoals = savedGoals ? JSON.parse(savedGoals) : SEED_DATA;

    if (savedSchedule) setSchedule(JSON.parse(savedSchedule));
    if (savedValues) setCoreValues(JSON.parse(savedValues));
    else setCoreValues(SEED_VALUES);
    if (savedVision) setVision(savedVision);
    else setVision(SEED_VISION);
    if (savedFixed) setFixedBlocks(JSON.parse(savedFixed));
    if (savedLogs) setSystemLogs(JSON.parse(savedLogs)); // [NEW]

    runCronJob(loadedGoals);

    if (localStorage.getItem('pos_cron_date') === new Date().toDateString()) {
      setGoals(loadedGoals);
    }
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    if (isLoaded && typeof window !== 'undefined') {
      localStorage.setItem('pos_goals', JSON.stringify(goals));
      localStorage.setItem('pos_schedule', JSON.stringify(schedule));
      localStorage.setItem('pos_values', JSON.stringify(coreValues));
      localStorage.setItem('pos_vision', vision);
      localStorage.setItem('pos_fixed_blocks', JSON.stringify(fixedBlocks));
      localStorage.setItem('pos_system_logs', JSON.stringify(systemLogs)); // [NEW] 
    }
  }, [goals, schedule, coreValues, vision, fixedBlocks, systemLogs, isLoaded]);

  const updateCore = (values: CoreValue[], newVision: string) => {
    setCoreValues(values); setVision(newVision);
    logEvent('INFO', 'Kernel Updated (Values/Vision)');
  };

  const addGoal = (goal: Goal) => {
    setGoals(prev => [...prev, goal]);
    logEvent('INFO', `New Goal Initialized: ${goal.title}`, `Database: ${goal.database}`);
  };

  const updateGoal = (updatedGoal: Goal) => {
    setGoals(prev => prev.map(g => g.id === updatedGoal.id ? updatedGoal : g));
    // Too noisy to log every update, rely on specific actions
  };

  const deleteGoal = (id: string) => {
    setGoals(prev => prev.filter(g => g.id !== id));
    logEvent('WARNING', 'Goal Deleted from Architecture');
  };

  const toggleTaskComplete = (taskId: string) => {
    setGoals(prevGoals => prevGoals.map(goal => {
      const newMilestones = goal.milestones.map(ms => {
        const taskExists = ms.tasks.find(t => t.id === taskId);
        if (taskExists) {
          return {
            ...ms,
            tasks: ms.tasks.map(t => {
              if (t.id === taskId) {
                const isNowComplete = !t.isComplete;
                logEvent(isNowComplete ? 'SUCCESS' : 'INFO', `${isNowComplete ? 'COMPLETED' : 'RESET'}: ${t.title}`, `Goal: ${goal.title}`);

                const currentChecklist = t.checklist || [];
                let newChecklist = currentChecklist;

                if (currentChecklist.length > 0) {
                  if (isNowComplete) {
                    newChecklist = currentChecklist.map(st => ({ ...st, isComplete: true }));
                  } else {
                    const lastCompletedIndex = [...currentChecklist].reverse().findIndex(st => st.isComplete);
                    if (lastCompletedIndex !== -1) {
                      const realIndex = currentChecklist.length - 1 - lastCompletedIndex;
                      newChecklist = [...currentChecklist];
                      newChecklist[realIndex] = { ...newChecklist[realIndex], isComplete: false };
                    }
                  }
                }
                return { ...t, isComplete: isNowComplete, checklist: newChecklist };
              }
              return t;
            })
          };
        }
        return ms;
      });
      return { ...goal, milestones: newMilestones };
    }));
  };

  const toggleSubtask = (taskId: string, subtaskId: string) => {
    setGoals(prevGoals => prevGoals.map(goal => {
      const newMilestones = goal.milestones.map(ms => {
        const taskExists = ms.tasks.find(t => t.id === taskId);
        if (taskExists) {
          return {
            ...ms,
            tasks: ms.tasks.map(t => {
              if (t.id === taskId) {
                const currentChecklist = t.checklist || [];
                const newChecklist = currentChecklist.map(st => st.id === subtaskId ? { ...st, isComplete: !st.isComplete } : st);
                return { ...t, checklist: newChecklist };
              }
              return t;
            })
          }
        }
        return ms;
      });
      return { ...goal, milestones: newMilestones };
    }));
  };

  const moveTask = (taskId: string, targetGoalId: string, targetMilestoneId: string) => {
    setGoals(prevGoals => {
      let extractedTask: Task | null = null;
      let oldGoalName = "";
      const goalsWithoutTask = prevGoals.map(g => ({
        ...g,
        milestones: g.milestones.map(m => {
          const found = m.tasks.find(t => t.id === taskId);
          if (found) {
            extractedTask = found;
            oldGoalName = g.title;
            return { ...m, tasks: m.tasks.filter(t => t.id !== taskId) };
          }
          return m;
        })
      }));

      if (!extractedTask) return prevGoals;

      return goalsWithoutTask.map(g => {
        if (g.id === targetGoalId) {
          logEvent('INFO', `Refactored Task: ${extractedTask!.title}`, `Moved from [${oldGoalName}] to [${g.title}]`);
          return {
            ...g,
            milestones: g.milestones.map(m => {
              if (m.id === targetMilestoneId) {
                return { ...m, tasks: [...m.tasks, extractedTask!] };
              }
              return m;
            })
          };
        }
        return g;
      });
    });
  };

  const addTaskLog = (taskId: string, content: string) => {
    setGoals(prev => prev.map(g => ({
      ...g,
      milestones: g.milestones.map(m => ({
        ...m,
        tasks: m.tasks.map(t => {
          if (t.id === taskId) {
            const newLogs = t.logs ? [...t.logs] : [];
            newLogs.push({ id: crypto.randomUUID(), timestamp: new Date().toISOString(), content });
            logEvent('INFO', `Journal Entry Added`, `Task: ${t.title}`);
            return { ...t, logs: newLogs };
          }
          return t;
        })
      }))
    })));
  };

  const startSession = (taskId: string) => {
    setActiveSession({ taskId, startTime: Date.now() });
    logEvent('INFO', 'Execution Session Started');
  };

  const stopSession = () => {
    if (!activeSession) return;

    const elapsedMs = Date.now() - activeSession.startTime;
    const elapsedHours = elapsedMs / (1000 * 60 * 60);

    setGoals(prev => prev.map(g => ({
      ...g,
      milestones: g.milestones.map(m => ({
        ...m,
        tasks: m.tasks.map(t => {
          if (t.id === activeSession.taskId) {
            const currentActual = t.actualDuration || 0;
            logEvent('SUCCESS', `Execution Session Ended: ${t.title}`, `Duration: ${elapsedHours.toFixed(2)}h`);
            return { ...t, actualDuration: currentActual + elapsedHours };
          }
          return t;
        })
      }))
    })));

    setActiveSession(null);
  };

  const scheduleTask = (item: ScheduledItem) => setSchedule(prev => [...prev, item]);
  const updateScheduleItem = (updatedItem: ScheduledItem) => setSchedule(prev => prev.map(item => item.instanceId === updatedItem.instanceId ? updatedItem : item));
  const deleteScheduleItem = (instanceId: string) => setSchedule(prev => prev.filter(i => i.instanceId !== instanceId));

  const addFixedBlock = (block: FixedBlock) => {
    setFixedBlocks(prev => [...prev, block]);
    logEvent('WARNING', `Fixed Constraint Added: ${block.title}`);
  };

  const removeFixedBlock = (id: string) => setFixedBlocks(prev => prev.filter(b => b.id !== id));

  const clearCompletedSchedule = () => {
    if (confirm("Garbage Collection: Clear all completed tasks from grid?")) {
      setSchedule(prev => prev.filter(item => {
        for (const goal of goals) {
          for (const ms of goal.milestones) {
            const task = ms.tasks.find(t => t.id === item.taskId);
            if (task && task.isComplete) { return false; }
          }
        }
        return true;
      }));
      logEvent('INFO', 'Grid Garbage Collection Run');
    }
  };

  const createBackup = () => {
    const data = {
      version: "1.0",
      date: new Date().toISOString(),
      goals, schedule, coreValues, vision, fixedBlocks, systemLogs
    };
    logEvent('INFO', 'System Snapshot Created');
    return JSON.stringify(data, null, 2);
  };

  const restoreBackup = (json: string) => {
    try {
      const data = JSON.parse(json);
      if (data.goals) setGoals(data.goals);
      if (data.schedule) setSchedule(data.schedule);
      if (data.coreValues) setCoreValues(data.coreValues);
      if (data.vision) setVision(data.vision);
      if (data.fixedBlocks) setFixedBlocks(data.fixedBlocks);
      if (data.systemLogs) setSystemLogs(data.systemLogs);
      logEvent('WARNING', 'System Restored from Snapshot');
      return true;
    } catch (e) {
      console.error("Corruption detected during restore", e);
      return false;
    }
  };

  const resetSystem = () => {
    if (confirm("FACTORY RESET: Are you sure? This wipes all data.")) {
      localStorage.clear();
      window.location.reload();
    }
  }

  const getBacklog = () => {
    const backlog: Array<BacklogItem> = [];
    goals.forEach(goal => {
      if (goal.status === 'ARCHIVED' || goal.status === 'BLOCKED') return;
      goal.milestones.forEach(milestone => {
        milestone.tasks.forEach(task => {
          if (!task.isComplete) {
            backlog.push({
              id: task.id,
              title: task.title,
              database: goal.database,
              goalLabel: goal.title,
              duration: task.duration,
              recurrence: task.recurrence,
              checklist: task.checklist || []
            });
          }
        });
      });
    });
    return backlog;
  };

  const getMetrics = () => {
    const metrics: SystemMetrics = {
      totalGoals: goals.length,
      activeGoals: goals.filter(g => g.status === 'ACTIVE').length,
      blockedGoals: goals.filter(g => g.status === 'BLOCKED').length,
      archivedGoals: goals.filter(g => g.status === 'ARCHIVED').length,
      totalTasks: 0,
      completedTasks: 0,
      hoursByType: { HABIT: 0, PROJECT: 0, QUEST: 0, MAINTENANCE: 0 },
      hoursByValue: {},
      unalignedHours: 0
    };

    coreValues.forEach(val => {
      metrics.hoursByValue[val.id] = 0;
    });

    goals.forEach(g => {
      g.milestones.forEach(m => {
        m.tasks.forEach(t => {
          metrics.totalTasks++;
          if (t.isComplete) metrics.completedTasks++;
        });
      });
    });

    schedule.forEach(item => {
      let ownerGoal: Goal | undefined;
      for (const g of goals) {
        for (const m of g.milestones) {
          if (m.tasks.find(t => t.id === item.taskId)) {
            ownerGoal = g;
            break;
          }
        }
        if (ownerGoal) break;
      }

      if (ownerGoal) {
        metrics.hoursByType[ownerGoal.database] += item.duration;
        if (ownerGoal.linkedValueId && metrics.hoursByValue[ownerGoal.linkedValueId] !== undefined) {
          metrics.hoursByValue[ownerGoal.linkedValueId] += item.duration;
        } else {
          metrics.unalignedHours += item.duration;
        }
      }
    });

    return metrics;
  };

  const getTaskById = (taskId: string) => {
    for (const goal of goals) {
      for (const ms of goal.milestones) {
        const task = ms.tasks.find(t => t.id === taskId);
        if (task) {
          return {
            id: task.id,
            title: task.title,
            database: goal.database,
            goalLabel: goal.title,
            duration: task.duration,
            isComplete: task.isComplete,
            recurrence: task.recurrence,
            checklist: task.checklist || [],
            logs: task.logs,
            actualDuration: task.actualDuration
          };
        }
      }
    }
    return undefined;
  };

  return (
    <POSContext.Provider value={{
      coreValues, vision, updateCore,
      goals, schedule, fixedBlocks,
      addGoal, updateGoal, deleteGoal, toggleTaskComplete, toggleSubtask, moveTask, addTaskLog,
      scheduleTask, updateScheduleItem, deleteScheduleItem, clearCompletedSchedule,
      addFixedBlock, removeFixedBlock,
      activeSession, startSession, stopSession,
      systemLogs, logEvent, clearLogs, // [NEW]
      getBacklog, getTaskById, resetSystem,
      createBackup, restoreBackup, getMetrics
    }}>
      {children}
    </POSContext.Provider>
  );
}

export function usePOS() {
  const context = useContext(POSContext);
  if (context === undefined) throw new Error('usePOS must be used within a POSProvider');
  return context;
}
