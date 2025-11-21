'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

// --- Types ---
export type DatabaseType = 'HABIT' | 'PROJECT' | 'QUEST' | 'MAINTENANCE';
export type GoalStatus = 'ACTIVE' | 'BLOCKED' | 'ARCHIVED' | 'COMPLETE';
export type RecurrenceType = 'NONE' | 'DAILY' | 'WEEKLY';

// Component 1: Core Types
export interface CoreValue {
  id: string;
  title: string;
  description: string;
}

// Subtask Structure
export interface Subtask {
  id: string;
  title: string;
  isComplete: boolean;
}

// Component 2: Architecture Types
export interface Task {
  id: string;
  title: string;
  isComplete: boolean;
  duration: number;
  recurrence?: RecurrenceType;
  checklist: Subtask[];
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
  linkedValueId?: string;
  milestones: Milestone[];
}

// Component 3: Scheduler Types
export interface ScheduledItem {
  instanceId: string;
  taskId: string;
  dayIndex: number;
  startHour: number;
  duration: number;
}

// Fixed Constraints
export interface FixedBlock {
  id: string;
  title: string;
  dayIndex: number;
  startHour: number;
  duration: number;
  type: 'CLASS' | 'WORK' | 'SLEEP' | 'OTHER';
}

// Helper Type for Backlog Items
export interface BacklogItem {
  id: string;
  title: string;
  database: DatabaseType;
  goalLabel: string;
  duration: number;
  recurrence?: RecurrenceType;
  checklist?: Subtask[]; // [FIX] Added checklist here
}

interface POSContextType {
  // Core
  coreValues: CoreValue[];
  vision: string;
  updateCore: (values: CoreValue[], vision: string) => void;

  // Architecture
  goals: Goal[];
  addGoal: (goal: Goal) => void;
  updateGoal: (goal: Goal) => void;
  deleteGoal: (id: string) => void;
  toggleTaskComplete: (taskId: string) => void;
  toggleSubtask: (taskId: string, subtaskId: string) => void;

  // Scheduler
  schedule: ScheduledItem[];
  scheduleTask: (item: ScheduledItem) => void;
  updateScheduleItem: (item: ScheduledItem) => void;
  deleteScheduleItem: (instanceId: string) => void;

  // Fixed Constraints
  fixedBlocks: FixedBlock[];
  addFixedBlock: (block: FixedBlock) => void;
  removeFixedBlock: (id: string) => void;

  // Helpers
  getBacklog: () => Array<BacklogItem>; // [FIX] Updated return type
  getTaskById: (taskId: string) => { id: string; title: string; database: DatabaseType; goalLabel: string; duration: number; isComplete: boolean; recurrence?: RecurrenceType; checklist: Subtask[] } | undefined;
  resetSystem: () => void;
}

const POSContext = createContext<POSContextType | undefined>(undefined);

const SEED_VALUES: CoreValue[] = [
  { id: 'v1', title: 'Excellence', description: 'We do not accept mediocrity. Every output is a signature.' },
];
const SEED_VISION = "I am a world-class Cybersecurity Engineer...";
const SEED_DATA: Goal[] = [
  {
    id: 'g1', title: 'Morning Protocol', database: 'HABIT', status: 'ACTIVE',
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

  const [isLoaded, setIsLoaded] = useState(false);

  // --- Cron Daemon ---
  const runCronJob = (currentGoals: Goal[]) => {
    const lastRunDate = localStorage.getItem('pos_cron_date');
    const today = new Date().toDateString();

    if (lastRunDate !== today) {
      console.log(" [CRON] New Day Detected. Executing Daily Reset Protocol...");
      const updatedGoals = currentGoals.map(goal => ({
        ...goal,
        milestones: goal.milestones.map(ms => ({
          ...ms,
          tasks: ms.tasks.map(task => {
            if (task.recurrence === 'DAILY') {
              const resetChecklist = task.checklist.map(st => ({ ...st, isComplete: false }));
              return { ...task, isComplete: false, checklist: resetChecklist };
            }
            return task;
          })
        }))
      }));
      setGoals(updatedGoals);
      localStorage.setItem('pos_cron_date', today);
      return true;
    }
    return false;
  };

  // Boot Sequence
  useEffect(() => {
    const savedGoals = localStorage.getItem('pos_goals');
    const savedSchedule = localStorage.getItem('pos_schedule');
    const savedValues = localStorage.getItem('pos_values');
    const savedVision = localStorage.getItem('pos_vision');
    const savedFixed = localStorage.getItem('pos_fixed_blocks');

    let loadedGoals = savedGoals ? JSON.parse(savedGoals) : SEED_DATA;

    if (savedSchedule) setSchedule(JSON.parse(savedSchedule));
    if (savedValues) setCoreValues(JSON.parse(savedValues));
    else setCoreValues(SEED_VALUES);
    if (savedVision) setVision(savedVision);
    else setVision(SEED_VISION);
    if (savedFixed) setFixedBlocks(JSON.parse(savedFixed));

    runCronJob(loadedGoals);

    if (localStorage.getItem('pos_cron_date') === new Date().toDateString()) {
      setGoals(loadedGoals);
    }
    setIsLoaded(true);
  }, []);

  // Auto-Save
  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem('pos_goals', JSON.stringify(goals));
      localStorage.setItem('pos_schedule', JSON.stringify(schedule));
      localStorage.setItem('pos_values', JSON.stringify(coreValues));
      localStorage.setItem('pos_vision', vision);
      localStorage.setItem('pos_fixed_blocks', JSON.stringify(fixedBlocks));
    }
  }, [goals, schedule, coreValues, vision, fixedBlocks, isLoaded]);

  // --- Actions ---
  const updateCore = (values: CoreValue[], newVision: string) => { setCoreValues(values); setVision(newVision); };
  const addGoal = (goal: Goal) => setGoals(prev => [...prev, goal]);
  const updateGoal = (updatedGoal: Goal) => setGoals(prev => prev.map(g => g.id === updatedGoal.id ? updatedGoal : g));
  const deleteGoal = (id: string) => setGoals(prev => prev.filter(g => g.id !== id));

  const toggleTaskComplete = (taskId: string) => {
    setGoals(prevGoals => prevGoals.map(goal => {
      const newMilestones = goal.milestones.map(ms => {
        const taskExists = ms.tasks.find(t => t.id === taskId);
        if (taskExists) {
          return { ...ms, tasks: ms.tasks.map(t => t.id === taskId ? { ...t, isComplete: !t.isComplete } : t) };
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
                const newChecklist = t.checklist.map(st => st.id === subtaskId ? { ...st, isComplete: !st.isComplete } : st);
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

  const scheduleTask = (item: ScheduledItem) => setSchedule(prev => [...prev, item]);
  const updateScheduleItem = (updatedItem: ScheduledItem) => setSchedule(prev => prev.map(item => item.instanceId === updatedItem.instanceId ? updatedItem : item));
  const deleteScheduleItem = (instanceId: string) => setSchedule(prev => prev.filter(i => i.instanceId !== instanceId));

  const addFixedBlock = (block: FixedBlock) => setFixedBlocks(prev => [...prev, block]);
  const removeFixedBlock = (id: string) => setFixedBlocks(prev => prev.filter(b => b.id !== id));

  const resetSystem = () => {
    if (confirm("FACTORY RESET: Are you sure? This wipes all data.")) {
      localStorage.clear();
      window.location.reload();
    }
  }

  const getBacklog = () => {
    const backlog: Array<BacklogItem> = []; // [FIX] Using new interface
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
              checklist: task.checklist // [FIX] Including checklist
            });
          }
        });
      });
    });
    return backlog;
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
            checklist: task.checklist || []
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
      addGoal, updateGoal, deleteGoal, toggleTaskComplete, toggleSubtask,
      scheduleTask, updateScheduleItem, deleteScheduleItem,
      addFixedBlock, removeFixedBlock,
      getBacklog, getTaskById, resetSystem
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
