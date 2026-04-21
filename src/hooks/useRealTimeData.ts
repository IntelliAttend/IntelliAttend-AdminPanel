import { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  limit, 
  orderBy,
  Timestamp,
  doc
} from 'firebase/firestore';
import { db } from '../config/firebase';

// ── TYPES ──────────────────────────────────────────────────────────────────

export interface RealTimeFaculty {
  id: string;
  full_name: string;
  email: string;
  department_id?: string;
  status?: string;
  role: string;
}

export interface RealTimeStudent {
  id: string;
  full_name: string;
  roll_number: string;
  email: string;
  department_id?: string;
  section_id?: string;
  attendance_percentage?: number;
  status?: string;
}

export interface RealTimeSession {
  id: string;
  faculty_id: string;
  subject_id: string;
  room_id: string;
  status: string;
  present_count: number;
  student_count?: number; // Total students expected in the section
  ignition_time?: Timestamp;
}

export interface DashboardStats {
  totalStudents: number;
  activeSessions: number;
  avgAttendance: string;
  defaultersCount: number;
}

// ── HOOKS ──────────────────────────────────────────────────────────────────

/**
 * Hook for real-time Faculty list
 */
export const useRealTimeFaculty = (maxLimit = 100) => {
  const [data, setData] = useState<RealTimeFaculty[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const q = query(
      collection(db, 'users'),
      where('role', '==', 'faculty'),
      limit(maxLimit)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const faculty = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as RealTimeFaculty[];
      
      setData(faculty);
      setLoading(false);
    }, (err) => {
      console.error('Faculty Listener Error:', err);
      setError(err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [maxLimit]);

  return { data, loading, error };
};

/**
 * Hook for real-time Student list
 */
export const useRealTimeStudents = (maxLimit = 100) => {
  const [data, setData] = useState<RealTimeStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    // Current database structure might store metadata in 'users' or a separate 'students' collection
    // Based on AdminService, we query 'users' where role == 'student' or just the 'students' collection.
    // Standardizing on 'users' with role 'student' for consistent query logic.
    const q = query(
      collection(db, 'users'),
      where('role', '==', 'student'),
      limit(maxLimit)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const students = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as RealTimeStudent[];
      
      setData(students);
      setLoading(false);
    }, (err) => {
      console.error('Student Listener Error:', err);
      setError(err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [maxLimit]);

  return { data, loading, error };
};

/**
 * Hook for real-time Active Sessions monitoring
 */
export const useRealTimeSessions = () => {
  const [data, setData] = useState<RealTimeSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    // We listen to 'ActiveSessions' for live data as verified in backend services
    const q = query(
      collection(db, 'ActiveSessions'),
      where('status', '==', 'active')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const sessions = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as RealTimeSession[];
      
      setData(sessions);
      setLoading(false);
    }, (err) => {
      console.error('Sessions Listener Error:', err);
      setError(err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return { data, loading, error };
};

/**
 * Hook for real-time Dashboard Statistics
 */
export const useRealTimeDashboardStats = () => {
  const [stats, setStats] = useState<DashboardStats>({
    totalStudents: 0,
    activeSessions: 0,
    avgAttendance: '0',
    defaultersCount: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    // 1. Listen for total students (from users collection)
    const studentsUnsubscribe = onSnapshot(
      query(collection(db, 'users'), where('role', '==', 'student')),
      (snapshot) => {
        const total = snapshot.size;
        let sum = 0;
        let defaulters = 0;

        snapshot.forEach(doc => {
          const attendance = doc.data().attendance_percentage || 0;
          sum += attendance;
          if (attendance < 75) defaulters++;
        });

        const avg = total > 0 ? (sum / total).toFixed(1) : '0';
        
        setStats(prev => ({
          ...prev,
          totalStudents: total,
          avgAttendance: avg,
          defaultersCount: defaulters
        }));
        setLoading(false);
      },
      (err) => {
        console.error('Dashboard Stats Error:', err);
        setError(err);
        setLoading(false);
      }
    );

    // 2. Listen for active sessions
    const sessionsUnsubscribe = onSnapshot(
      query(collection(db, 'ActiveSessions'), where('status', '==', 'active')),
      (snapshot) => {
        setStats(prev => ({
          ...prev,
          activeSessions: snapshot.size
        }));
      },
      (err) => {
        console.error('Active Sessions Error:', err);
        setError(err);
      }
    );

    return () => {
      studentsUnsubscribe();
      sessionsUnsubscribe();
    };
  }, []);

  return { stats, loading, error };
};
