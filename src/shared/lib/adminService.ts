import apiClient from './apiClient'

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

  async overrideTimetableSlot(id: string, date: string, facultyId: string, roomId?: string, subjectCode?: string, subjectName?: string) {
    await apiClient.post(`/api/v2/admin/timetable-slots/${id}/override`, {
      date,
      facultyId,
      roomId,
      subjectCode,
      subjectName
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
