'use client';

import { useState, useEffect, useCallback } from 'react';
import { Notification } from '@/types/game';
import { cn } from '@/lib/utils';
import { X, CheckCircle, AlertTriangle, Info, Trophy, Gift } from 'lucide-react';

interface NotificationManagerProps {
  notifications: Notification[];
  onRemove: (id: string) => void;
}

export default function NotificationManager({
  notifications,
  onRemove,
}: NotificationManagerProps) {
  return (
    <div className="fixed top-20 right-4 z-50 space-y-2 max-w-sm">
      {notifications.map((notification) => (
        <NotificationItem
          key={notification.id}
          notification={notification}
          onRemove={onRemove}
        />
      ))}
    </div>
  );
}

function NotificationItem({
  notification,
  onRemove,
}: {
  notification: Notification;
  onRemove: (id: string) => void;
}) {
  const [isExiting, setIsExiting] = useState(false);
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    const duration = notification.duration || 3000;
    const startTime = Date.now();

    const progressInterval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const remaining = Math.max(0, 100 - (elapsed / duration) * 100);
      setProgress(remaining);
    }, 50);

    const timer = setTimeout(() => {
      setIsExiting(true);
      setTimeout(() => onRemove(notification.id), 300);
    }, duration);

    return () => {
      clearTimeout(timer);
      clearInterval(progressInterval);
    };
  }, [notification, onRemove]);

  const getIcon = () => {
    switch (notification.type) {
      case 'success':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-yellow-500" />;
      case 'info':
        return <Info className="w-5 h-5 text-blue-500" />;
      case 'achievement':
        return <Trophy className="w-5 h-5 text-purple-500" />;
      case 'reward':
        return <Gift className="w-5 h-5 text-orange-500" />;
      default:
        return <Info className="w-5 h-5 text-gray-500" />;
    }
  };

  const getBgColor = () => {
    switch (notification.type) {
      case 'success':
        return 'bg-green-50 border-green-200';
      case 'warning':
        return 'bg-yellow-50 border-yellow-200';
      case 'info':
        return 'bg-blue-50 border-blue-200';
      case 'achievement':
        return 'bg-purple-50 border-purple-200';
      case 'reward':
        return 'bg-orange-50 border-orange-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  const getProgressColor = () => {
    switch (notification.type) {
      case 'success':
        return 'bg-green-500';
      case 'warning':
        return 'bg-yellow-500';
      case 'info':
        return 'bg-blue-500';
      case 'achievement':
        return 'bg-purple-500';
      case 'reward':
        return 'bg-orange-500';
      default:
        return 'bg-gray-500';
    }
  };

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-lg border-2 shadow-lg p-4 transition-all duration-300',
        getBgColor(),
        isExiting ? 'opacity-0 translate-x-full' : 'opacity-100 translate-x-0'
      )}
    >
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0">
          {notification.icon ? (
            <span className="text-2xl">{notification.icon}</span>
          ) : (
            getIcon()
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-sm text-gray-900">{notification.title}</p>
          <p className="text-xs text-gray-600 mt-1">{notification.message}</p>
        </div>
        <button
          onClick={() => {
            setIsExiting(true);
            setTimeout(() => onRemove(notification.id), 300);
          }}
          className="flex-shrink-0 text-gray-400 hover:text-gray-600"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-gray-200">
        <div
          className={cn('h-full transition-all', getProgressColor())}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}

// Hook for managing notifications
export function useNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const addNotification = useCallback((notification: Omit<Notification, 'id' | 'timestamp'>) => {
    const newNotification: Notification = {
      ...notification,
      id: `notification-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now(),
    };
    setNotifications((prev) => [...prev, newNotification]);
  }, []);

  const removeNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const notifySuccess = useCallback((title: string, message: string, icon?: string) => {
    addNotification({ type: 'success', title, message, icon, duration: 3000 });
  }, [addNotification]);

  const notifyWarning = useCallback((title: string, message: string, icon?: string) => {
    addNotification({ type: 'warning', title, message, icon, duration: 4000 });
  }, [addNotification]);

  const notifyInfo = useCallback((title: string, message: string, icon?: string) => {
    addNotification({ type: 'info', title, message, icon, duration: 3000 });
  }, [addNotification]);

  const notifyAchievement = useCallback((title: string, message: string, icon?: string) => {
    addNotification({ type: 'achievement', title, message, icon, duration: 5000 });
  }, [addNotification]);

  const notifyReward = useCallback((title: string, message: string, icon?: string) => {
    addNotification({ type: 'reward', title, message, icon, duration: 4000 });
  }, [addNotification]);

  return {
    notifications,
    addNotification,
    removeNotification,
    notifySuccess,
    notifyWarning,
    notifyInfo,
    notifyAchievement,
    notifyReward,
  };
}
