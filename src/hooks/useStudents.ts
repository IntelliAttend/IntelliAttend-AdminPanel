import { useQuery } from '@tanstack/react-query';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../config/firebase';

export interface Student {
  id: string;
  name: string;
  email: string;
  rollNumber: string;
  department: string;
  section: string;
  year: number;
  attendance: number;
  status: string;
}

export const useStudents = () => {
  return useQuery({
    queryKey: ['students'],
    queryFn: async () => {
      const q = collection(db, 'students');
      const querySnapshot = await getDocs(q);
      
      const students: Student[] = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        students.push({
          id: doc.id,
          name: data.name,
          email: data.email,
          rollNumber: data.roll_number || doc.id,
          department: data.department,
          section: data.section_id,
          year: data.year,
          attendance: data.attendance_percentage || 0,
          status: data.status || 'Active'
        });
      });
      return students;
    }
  });
};
