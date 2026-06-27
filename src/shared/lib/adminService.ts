import apiClient from './apiClient'

function toSnakeCase(obj: Record<string, unknown>): Record<string, unknown> {
  const fieldMap: Record<string, string> = {
    subjectName: 'subject_name',
    subjectCode: 'subject_code',
    classTeacher: 'class_teacher',
    startTime: 'start_time',
    endTime: 'end_time',
    dayOfWeek: 'day_of_week',
    studentCount: 'student_count',
    roomNumber: 'room_number',
    slotDefId: 'slot_definition_id',
  }
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(obj)) {
    result[fieldMap[key] || key] = value
  }
  return result
}

export const AdminService = {
  async resetStudentDevice(studentId: string) {
    await apiClient.post(`/api/v2/admin/students/${studentId}/reset-device`)
  },

  async toggleAccountStatus(userId: string, currentStatus: string) {
    await apiClient.post(`/api/v2/admin/students/${userId}/toggle-status`, {
      current_status: currentStatus,
    })
  },

  async addTimetableSlot(data: Record<string, unknown>) {
    const res = await apiClient.post('/api/v2/admin/timetable-slots', data)
    return res.data
  },

  async updateTimetableSlot(id: string, data: Record<string, unknown>) {
    await apiClient.put(`/api/v2/admin/timetable-slots/${id}`, data)
  },

  async deleteTimetableSlot(id: string) {
    await apiClient.delete(`/api/v2/admin/timetable-slots/${id}`)
  },

  async overrideTimetableSlot(id: string, date: string, facultyId: string, roomId?: string) {
    await apiClient.post(`/api/v2/admin/timetable-slots/${id}/override`, {
      date,
      facultyId,
      roomId,
    })
  },

  async getSettings() {
    const res = await apiClient.get('/api/v2/admin/settings')
    return res.data
  },

  async saveSettings(data: Record<string, unknown>) {
    await apiClient.put('/api/v2/admin/settings', data)
  },
}
