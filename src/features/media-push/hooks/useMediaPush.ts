import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../../config/apiClient';
import { validateMediaFile } from '@shared/utils/uploadValidation';
import type {
  MediaPushActionResult,
  MediaPushRequest,
  MediaPushScheduleSession,
  MediaPushSession,
  MediaPushUploadResponse,
  ScheduleConfig,
} from '../types';

export const useUploadMedia = () => {
  return useMutation({
    mutationFn: async (file: File): Promise<MediaPushUploadResponse> => {
      // QE-012: mirror backend media_push artifact policy (50 MB, media exts).
      const validationError = validateMediaFile(file, ['mp4', 'webm', 'mov', 'avi', 'jpg', 'jpeg', 'png', 'gif', 'webp']);
      if (validationError) throw new Error(validationError);
      const formData = new FormData();
      formData.append('file', file);
      const { data } = await apiClient.post('/api/v2/admin/media-push/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data;
    },
  });
};

export const usePushMedia = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (req: MediaPushRequest): Promise<MediaPushActionResult> => {
      const { data } = await apiClient.post('/api/v2/admin/media-push/push', req);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media-push-active'] });
    },
  });
};

export const useScheduleMedia = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (req: MediaPushRequest): Promise<MediaPushActionResult> => {
      const { data } = await apiClient.post('/api/v2/admin/media-push/schedule', req);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media-push-schedules'] });
    },
  });
};

export const useActivePushes = () => {
  return useQuery({
    queryKey: ['media-push-active'],
    queryFn: async (): Promise<MediaPushSession[]> => {
      const { data } = await apiClient.get('/api/v2/admin/media-push/active');
      return data.pushes ?? [];
    },
    refetchInterval: 10000,
  });
};

export const useClearMedia = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (sessionId: string) => {
      const { data } = await apiClient.post(`/api/v2/admin/media-push/${sessionId}/clear`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media-push-active'] });
    },
  });
};

export const useDeleteMediaPush = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (sessionId: string) => {
      const { data } = await apiClient.delete(`/api/v2/admin/media-push/${sessionId}`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media-push-active'] });
      queryClient.invalidateQueries({ queryKey: ['media-push-schedules'] });
    },
  });
};

export const useSchedules = () => {
  return useQuery({
    queryKey: ['media-push-schedules'],
    queryFn: async (): Promise<MediaPushScheduleSession[]> => {
      const { data } = await apiClient.get('/api/v2/admin/media-push/schedules');
      return data.schedules ?? [];
    },
  });
};

export const useUpdateSchedule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      sessionId,
      schedule,
    }: {
      sessionId: string;
      schedule: ScheduleConfig;
    }) => {
      const { data } = await apiClient.patch(
        `/api/v2/admin/media-push/schedules/${sessionId}`,
        schedule,
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media-push-schedules'] });
    },
  });
};

export const useDeleteSchedule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (sessionId: string) => {
      const { data } = await apiClient.delete(
        `/api/v2/admin/media-push/schedules/${sessionId}`,
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media-push-schedules'] });
    },
  });
};
