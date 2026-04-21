import { useQuery } from '@tanstack/react-query';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../config/firebase';

export interface FacultyMember {
  id: string;
  name: string;
  email: string;
  employeeId: string;
  department: string;
  subjects: string[];
  status: string;
}

export const useFaculty = () => {
  return useQuery({
    queryKey: ['faculty'],
    queryFn: async () => {
      const q = query(collection(db, 'users'), where('role', '==', 'faculty'));
      const querySnapshot = await getDocs(q);
      
      const faculty: FacultyMember[] = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        faculty.push({
          id: doc.id,
          name: data.name,
          email: data.email,
          employeeId: data.employee_id || 'N/A',
          department: data.department || 'N/A',
          subjects: data.subjects || [],
          status: data.status || 'Active'
        });
      });
      return faculty;
    }
  });
};
