import { useQuery } from '@tanstack/react-query';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../config/firebase';

export const useStats = () => {
  return useQuery({
    queryKey: ['stats'],
    queryFn: async () => {
      // Fetch stats in parallel
      const [studentsSnap, activeSessionsSnap] = await Promise.all([
        getDocs(collection(db, 'students')),
        getDocs(query(collection(db, 'sessions'), where('status', '==', 'active')))
      ]);

      const totalStudents = studentsSnap.size;
      const activeSessions = activeSessionsSnap.size;

      let totalAttendanceSum = 0;
      let defaultersCount = 0;

      studentsSnap.forEach(doc => {
        const attendance = doc.data().attendance_percentage || 0;
        totalAttendanceSum += attendance;
        if (attendance < 75) {
          defaultersCount++;
        }
      });

      const avgAttendance = totalStudents > 0 ? (totalAttendanceSum / totalStudents) : 0;

      return {
        totalStudents,
        avgAttendance: avgAttendance.toFixed(1),
        activeSessions,
        defaultersCount
      };
    }
  });
};
