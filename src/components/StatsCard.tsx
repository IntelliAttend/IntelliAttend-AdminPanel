import React from 'react';
import { Box, Card, CardContent, Typography, useTheme, Skeleton, alpha } from '@mui/material';

interface StatsCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: string;
  trendValue?: string;
  color?: string;
  loading?: boolean;
}

export const StatsCard: React.FC<StatsCardProps> = ({ title, value, icon, trend, trendValue, color, loading }) => {
  const theme = useTheme();
  
  if (loading) {
    return (
      <Card sx={{ height: '100%' }}>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
            <Skeleton variant="circular" width={40} height={40} />
            <Skeleton variant="text" width={40} />
          </Box>
          <Skeleton variant="text" width="60%" />
          <Skeleton variant="text" height={40} width="40%" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card sx={{ height: '100%', minWidth: 200 }}>
      <CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
          <Box sx={{ 
            p: 1.5, 
            borderRadius: 3, 
            bgcolor: color ? `${color}15` : theme.palette.primary.light,
            color: color || theme.palette.primary.main,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            {icon}
          </Box>
          {trendValue && (
            <Typography 
              variant="caption" 
              sx={{ 
                color: trend === 'up' ? 'success.main' : 'error.main',
                fontWeight: 600,
                bgcolor: (theme) => trend === 'up' ? alpha(theme.palette.success.main, 0.12) : alpha(theme.palette.error.main, 0.12),
                px: 1,
                py: 0.5,
                borderRadius: 1
              }}
            >
              {trendValue}
            </Typography>
          )}
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500 }}>
          {title}
        </Typography>
        <Typography variant="h4" sx={{ mt: 0.5, fontWeight: 700 }}>
          {value}
        </Typography>
      </CardContent>
    </Card>
  );
};
