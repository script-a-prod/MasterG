import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import type { User, WeeklyPlan, ActualTime, ChangeRequest, Workplace, Project } from '../types';
import { startOfWeek, addDays, format, parseISO } from 'date-fns';
import { io, Socket } from 'socket.io-client';

interface AppState {
  currentUser: User | null;
  users: User[];
  workplaces: Workplace[];
  plans: WeeklyPlan[];
  actuals: ActualTime[];
  changeRequests: ChangeRequest[];
  projects: Project[];
}

interface AppContextType extends AppState {
  login: (userId: string) => boolean;
  logout: () => void;
  saveUser: (user: User) => void;
  saveProject: (project: Project) => void;
  saveWorkplace: (wp: Workplace) => void;
  deleteWorkplace: (id: string) => void;
  savePlan: (plan: WeeklyPlan) => void;
  getPlanForWeek: (userId: string, date: Date) => WeeklyPlan | undefined;
  saveActualTime: (actual: ActualTime) => void;
  submitChangeRequest: (request: ChangeRequest) => void;
  getActualForDate: (userId: string, date: string) => ActualTime | undefined;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [workplaces, setWorkplaces] = useState<Workplace[]>([]);
  const [plans, setPlans] = useState<WeeklyPlan[]>([]);
  const [actuals, setActuals] = useState<ActualTime[]>([]);
  const [changeRequests, setChangeRequests] = useState<ChangeRequest[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const socketRef = useRef<Socket | null>(null);
  
  const showNotification = useCallback((title: string, body: string) => {
    if (Notification.permission === "granted") {
      new Notification(title, { body, icon: '/vite.svg' });
    }
  }, []);

  useEffect(() => {
    // Request notification permission
    if (typeof Notification !== 'undefined' && Notification.permission !== "granted" && Notification.permission !== "denied") {
      Notification.requestPermission();
    }

    // Connect WebSocket
    const socket = io();
    socketRef.current = socket;

    // Load initial data
    fetch('/api/data').then(res => res.json()).then(data => {
      setUsers(data.users || []);
      setWorkplaces(data.workplaces || []);
      setPlans(data.plans || []);
      setActuals(data.actuals || []);
      setChangeRequests(data.changeRequests || []);
      setProjects(data.projects || []);
    }).catch(err => console.error("Could not load initial data:", err));

    socket.on('projectUpdated', (project: Project) => {
      setProjects(prev => prev.filter(p => p.id !== project.id).concat(project));
    });

    socket.on('workplaceUpdated', (wp: Workplace) => {
      setWorkplaces(prev => prev.find(w => w.id === wp.id) ? prev.map(w => w.id === wp.id ? wp : w) : [...prev, wp]);
    });

    socket.on('workplaceDeleted', (id: string) => {
      setWorkplaces(prev => prev.filter(w => w.id !== id));
    });

    socket.on('planUpdated', (plan: WeeklyPlan) => {
      setPlans(prev => prev.filter(p => p.id !== plan.id).concat(plan));
      // Try to read current user from state closure
      const loggedUserId = localStorage.getItem('app_user_id');
      if (plan.userId === loggedUserId) {
        showNotification("Обновление графика", "Администратор изменил ваш график или назначил вас на новое место.");
      }
    });

    socket.on('actualUpdated', (actual: ActualTime) => {
      setActuals(prev => prev.filter(a => a.id !== actual.id).concat(actual));
    });

    socket.on('requestUpdated', (req: ChangeRequest) => {
      setChangeRequests(prev => prev.filter(r => r.id !== req.id).concat(req));
      const loggedUserId = localStorage.getItem('app_user_id');
      if (req.userId === loggedUserId && req.status !== 'pending') {
         const statusTxt = req.status === 'approved' ? 'согласована' : 'отклонена';
         showNotification("Ответ на заявку", `Ваша заявка от ${new Date(req.date).toLocaleDateString()} была ${statusTxt}.`);
      }
    });

    socket.on('userUpdated', (user: User) => {
      setUsers(prev => prev.map(u => u.id === user.id ? user : u).concat(prev.find(u => u.id === user.id) ? [] : [user]));
      const loggedUserId = localStorage.getItem('app_user_id');
      if (loggedUserId === user.id && !user.isActive) {
        setCurrentUser(null);
        localStorage.removeItem('app_user_id');
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [showNotification]);

  useEffect(() => {
    const storedUserId = localStorage.getItem('app_user_id');
    if (storedUserId && users.length > 0 && !currentUser) {
      const user = users.find(u => u.id === storedUserId);
      if (user && user.isActive) {
        setCurrentUser(user);
      }
    }
  }, [users, currentUser]);

  const saveUser = useCallback((user: User) => {
    setUsers(prev => prev.find(u => u.id === user.id) ? prev.map(u => u.id === user.id ? user : u) : [...prev, user]);
    socketRef.current?.emit("saveUser", user);
  }, []);

  const saveProject = useCallback((project: Project) => {
    setProjects(prev => prev.find(p => p.id === project.id) ? prev.map(p => p.id === project.id ? project : p) : [...prev, project]);
    socketRef.current?.emit("saveProject", project);
  }, []);

  const login = useCallback((userId: string) => {
    const user = users.find(u => u.id === userId);
    
    if (user && user.isActive) {
      setCurrentUser(user);
      localStorage.setItem('app_user_id', user.id);
      
      if (typeof Notification !== 'undefined' && Notification.permission !== "granted" && Notification.permission !== "denied") {
         Notification.requestPermission();
      }

      return true;
    }
    return false;
  }, [users, saveUser]);

  const logout = useCallback(() => {
    setCurrentUser(null);
    localStorage.removeItem('app_user_id');
  }, []);

  const saveWorkplace = useCallback((wp: Workplace) => {
    setWorkplaces(prev => prev.find(w => w.id === wp.id) ? prev.map(w => w.id === wp.id ? wp : w) : [...prev, wp]);
    socketRef.current?.emit("saveWorkplace", wp);
  }, []);

  const deleteWorkplace = useCallback((id: string) => {
    setWorkplaces(prev => prev.filter(w => w.id !== id));
    socketRef.current?.emit("deleteWorkplace", id);
  }, []);

  const savePlan = useCallback((plan: WeeklyPlan) => {
    setPlans(prev => prev.filter(p => p.id !== plan.id).concat(plan));
    socketRef.current?.emit("savePlan", plan);
  }, []);

  const getPlanForWeek = useCallback((userId: string, date: Date) => {
    const weekStart = startOfWeek(date, { weekStartsOn: 1 });
    const weekDays = Array.from({ length: 7 }).map((_, i) => format(addDays(weekStart, i), 'yyyy-MM-dd'));

    const userPlans = plans.filter(p => p.userId === userId && (p.status === 'approved' || p.isLocked));
    const allDays = userPlans.flatMap(p => p.days || []);
    
    const weekPlanDays = weekDays.map(dateStr => {
        const found = allDays.find(d => {
            if (!d.date) return false;
            try { return format(parseISO(d.date), 'yyyy-MM-dd') === dateStr; } 
            catch (e) { return d.date.includes(dateStr); }
        });
        return found ? { ...found } : { date: dateStr + 'T00:00:00.000Z', isWorkingDay: false };
    });

    return {
      id: 'computed-week',
      userId,
      startDate: weekStart.toISOString(),
      isLocked: true,
      status: 'approved',
      days: weekPlanDays
    } as WeeklyPlan;
  }, [plans]);

  const saveActualTime = useCallback((actual: ActualTime) => {
    setActuals(prev => prev.filter(a => a.id !== actual.id).concat(actual));
    socketRef.current?.emit("saveActual", actual);
  }, []);

  const getActualForDate = useCallback((userId: string, date: string) => {
    return actuals.find(a => a.userId === userId && a.date === date);
  }, [actuals]);

  const submitChangeRequest = useCallback((request: ChangeRequest) => {
    setChangeRequests(prev => prev.filter(r => r.id !== request.id).concat(request));
    socketRef.current?.emit("saveRequest", request);
  }, []);

  return (
    <AppContext.Provider value={{ 
      currentUser, users, workplaces, plans, actuals, changeRequests, projects,
      login, logout, saveUser, saveProject, saveWorkplace, deleteWorkplace, savePlan, getPlanForWeek, saveActualTime, submitChangeRequest, getActualForDate 
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
}


