import { useQuery } from '@tanstack/react-query';
import { collection, query, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from '../config/firebase';

export interface Session {
  id: string;
  facultyName: string;
  courseName: string;
  sectionId: string;
  status: string;
  createdAt: any;
  presentCount: number;
  totalEnrolled: number;
}

export const useSessions = (maxResults = 50) => {
  return useQuery({
    queryKey: ['sessions', maxResults],
    queryFn: async () => {
      const q = query(
        collection(db, 'sessions'), 
        orderBy('created_at', 'desc'), 
        limit(maxResults)
      );
      const querySnapshot = await getDocs(q);
      
      const sessions: Session[] = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        sessions.push({
          id: doc.id,
          facultyName: data.faculty_name,
          courseName: data.course_name,
          sectionId: data.section_id,
          status: data.status,
          createdAt: data.created_at,
          presentCount: data.total_students_present || 0,
          totalEnrolled: data.total_students_enrolled || 0
        });
      });
      return sessions;
    }
  });
};
