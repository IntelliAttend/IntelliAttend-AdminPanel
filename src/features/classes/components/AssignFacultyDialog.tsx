/* eslint-disable @typescript-eslint/no-explicit-any */
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography } from '@mui/material'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { AdminService } from '../../../shared/lib/adminService'
import type { ClassData } from '../hooks/useClasses'

interface DropSlot {
  slot: ClassData | null
  day: string
  col: unknown
}

interface AssignFacultyDialogProps {
  open: boolean
  onClose: () => void
  dropSlot: DropSlot | null
  faculty: { code: string; name: string; faculty: string } | null
  onNotify: (message: string, severity: 'success' | 'error') => void
}

// Shared "Assign Faculty" flow reused by the Admin Timetable and Blueprint pages:
// Assign Faculty dialog → confirm for today only / permanently → applies via the same
// AdminService + optimistic cache update logic as the original Admin Timetable implementation.
const AssignFacultyDialog: React.FC<AssignFacultyDialogProps> = ({
  open,
  onClose,
  dropSlot,
  faculty,
  onNotify,
}) => {
  const queryClient = useQueryClient()
  const [confirmTodayOpen, setConfirmTodayOpen] = useState(false)
  const [confirmPermanentOpen, setConfirmPermanentOpen] = useState(false)

  const classLabel = dropSlot?.slot?.subjectName || 'New Slot'
  const facultyLabel = faculty?.faculty || dropSlot?.slot?.classTeacher || ''

  const handleAssign = async (isPermanent: boolean) => {
    if (!dropSlot?.slot || !faculty) return

    try {
      if (isPermanent) {
        const payload = {
          ...dropSlot.slot,
          classTeacher: faculty.faculty,
          subjectCode: faculty.code,
          subjectName: faculty.name,
          faculty_emails: [faculty.faculty],
          classroom_id: dropSlot.slot.room,
          section_id: `${dropSlot.slot.department}-${dropSlot.slot.section}`,
        }
        await AdminService.updateTimetableSlot(dropSlot.slot.id, payload)

        // Optimistic update for mock data
        queryClient.setQueryData(['admin', 'classes'], (oldData: any) => {
          if (!oldData) return oldData
          return oldData.map((cls: ClassData) =>
            cls.id === dropSlot.slot!.id
              ? { ...cls, classTeacher: faculty.faculty, subjectCode: faculty.code, subjectName: faculty.name }
              : cls,
          )
        })

        onNotify('Faculty and class assigned permanently', 'success')
      } else {
        const todayStr = new Date().toLocaleDateString('en-CA')
        await AdminService.overrideTimetableSlot(
          dropSlot.slot.id,
          todayStr,
          faculty.faculty,
          dropSlot.slot.room,
          faculty.code,
          faculty.name,
        )

        // Optimistic update for override
        queryClient.setQueryData(['admin', 'classes'], (oldData: any) => {
          if (!oldData) return oldData
          return oldData.map((cls: ClassData) =>
            cls.id === dropSlot.slot!.id
              ? {
                  ...cls,
                  overrideFacultyName: faculty.faculty,
                  overrideSubjectCode: faculty.code,
                  overrideSubjectName: faculty.name,
                }
              : cls,
          )
        })

        onNotify('Faculty assigned for today only', 'success')
      }
      onClose()
    } catch (err) {
      console.error('Failed to assign faculty:', err)
      onNotify('Failed to assign faculty', 'error')
    }
  }

  return (
    <>
      <Dialog aria-labelledby="dialog-title-1" open={open} onClose={onClose} fullWidth maxWidth="xs">
        <DialogTitle id="dialog-title-1" sx={{ fontWeight: 800 }}>Assign Faculty</DialogTitle>
        <DialogContent dividers>
          <Typography>
            Do you want to assign <strong>{facultyLabel}</strong> to this class ({classLabel}) for today only, or
            permanently?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            onClick={() => {
              onClose()
              setConfirmTodayOpen(true)
            }}
            variant="outlined"
            color="primary"
          >
            Today Only
          </Button>
          <Button
            onClick={() => {
              onClose()
              setConfirmPermanentOpen(true)
            }}
            variant="contained"
            color="primary"
          >
            Permanently
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-2" open={confirmTodayOpen} onClose={() => setConfirmTodayOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle id="dialog-title-2" sx={{ fontWeight: 800 }}>Confirm Ad-Hoc Assignment</DialogTitle>
        <DialogContent dividers>
          <Typography>
            Are you sure you want to assign <strong>{facultyLabel}</strong> to this class ({classLabel}) for{' '}
            <strong>today only</strong>? This will only affect the schedule for the current date.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setConfirmTodayOpen(false)} color="inherit">
            Cancel
          </Button>
          <Button
            onClick={() => {
              setConfirmTodayOpen(false)
              handleAssign(false)
            }}
            variant="contained"
            color="primary"
          >
            Yes, Assign for Today
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-3" open={confirmPermanentOpen} onClose={() => setConfirmPermanentOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle id="dialog-title-3" sx={{ fontWeight: 800 }}>Confirm Permanent Assignment</DialogTitle>
        <DialogContent dividers>
          <Typography>
            Are you absolutely sure you want to permanently assign <strong>{facultyLabel}</strong> to this class (
            {classLabel})? This will update the core timetable blueprint for all future weeks.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setConfirmPermanentOpen(false)} color="inherit">
            Cancel
          </Button>
          <Button
            onClick={() => {
              setConfirmPermanentOpen(false)
              handleAssign(true)
            }}
            variant="contained"
            color="error"
          >
            Yes, Assign Permanently
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

export default AssignFacultyDialog