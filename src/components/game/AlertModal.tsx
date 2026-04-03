'use client';

import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle, X, CheckCircle, Info, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface AlertModalData {
  type: 'warning' | 'error' | 'info' | 'success';
  title: string;
  message: string;
  details?: string[];
  icon?: string;
  actions?: {
    label: string;
    onClick: () => void;
    variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
  }[];
}

interface AlertModalProps {
  isOpen: boolean;
  data: AlertModalData | null;
  onClose: () => void;
}

export default function AlertModal({ isOpen, data, onClose }: AlertModalProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (isOpen) {
      // 小延迟以触发动画
      const timer = setTimeout(() => setIsVisible(true), 10);
      return () => clearTimeout(timer);
    } else {
      setIsVisible(false);
    }
  }, [isOpen]);

  if (!data) return null;

  const getIcon = () => {
    if (data.icon) {
      return <span className="text-4xl">{data.icon}</span>;
    }
    switch (data.type) {
      case 'warning':
        return <AlertTriangle className="w-12 h-12 text-yellow-500" />;
      case 'error':
        return <AlertCircle className="w-12 h-12 text-red-500" />;
      case 'success':
        return <CheckCircle className="w-12 h-12 text-green-500" />;
      case 'info':
      default:
        return <Info className="w-12 h-12 text-blue-500" />;
    }
  };

  const getBgGradient = () => {
    switch (data.type) {
      case 'warning':
        return 'from-yellow-50 to-amber-50';
      case 'error':
        return 'from-red-50 to-rose-50';
      case 'success':
        return 'from-green-50 to-emerald-50';
      case 'info':
      default:
        return 'from-blue-50 to-indigo-50';
    }
  };

  const getIconBg = () => {
    switch (data.type) {
      case 'warning':
        return 'bg-yellow-100';
      case 'error':
        return 'bg-red-100';
      case 'success':
        return 'bg-green-100';
      case 'info':
      default:
        return 'bg-blue-100';
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md w-[90vw] p-0 gap-0 overflow-hidden">
        {/* 头部背景 */}
        <div className={cn(
          'bg-gradient-to-br p-6 text-center',
          getBgGradient()
        )}>
          <DialogHeader>
            <DialogTitle className="sr-only">{data.title}</DialogTitle>
            <DialogDescription className="sr-only">{data.message}</DialogDescription>
          </DialogHeader>
          
          {/* 图标 */}
          <div className={cn(
            'w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center',
            getIconBg(),
            isVisible ? 'scale-100 opacity-100' : 'scale-0 opacity-0',
            'transition-all duration-300'
          )}>
            {getIcon()}
          </div>
          
          {/* 标题 */}
          <h2 className={cn(
            'text-xl font-bold mb-2',
            data.type === 'error' ? 'text-red-700' :
            data.type === 'warning' ? 'text-yellow-700' :
            data.type === 'success' ? 'text-green-700' : 'text-blue-700'
          )}>
            {data.title}
          </h2>
          
          {/* 主要消息 */}
          <p className="text-gray-600 text-sm leading-relaxed">
            {data.message}
          </p>
        </div>

        {/* 详细信息 */}
        {data.details && data.details.length > 0 && (
          <div className="px-6 py-4 bg-white border-t">
            <div className="text-sm font-medium text-gray-700 mb-2">详细信息：</div>
            <ul className="space-y-2">
              {data.details.map((detail, index) => (
                <li key={index} className="flex items-start gap-2 text-sm text-gray-600">
                  <span className="text-gray-400 mt-0.5">•</span>
                  <span>{detail}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 操作按钮 */}
        <div className="p-4 bg-gray-50 border-t flex gap-2 justify-end">
          {data.actions?.map((action, index) => (
            <Button
              key={index}
              variant={action.variant || 'default'}
              onClick={() => {
                action.onClick();
                onClose();
              }}
              className="text-sm"
            >
              {action.label}
            </Button>
          ))}
          <Button
            variant="outline"
            onClick={onClose}
            className="text-sm"
          >
            知道了
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Hook for managing alert modal
export function useAlertModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [data, setData] = useState<AlertModalData | null>(null);

  const showAlert = (alertData: AlertModalData) => {
    setData(alertData);
    setIsOpen(true);
  };

  const hideAlert = () => {
    setIsOpen(false);
  };

  const showWarning = (title: string, message: string, details?: string[], actions?: AlertModalData['actions']) => {
    showAlert({ type: 'warning', title, message, details, actions });
  };

  const showError = (title: string, message: string, details?: string[], actions?: AlertModalData['actions']) => {
    showAlert({ type: 'error', title, message, details, actions });
  };

  const showInfo = (title: string, message: string, details?: string[], actions?: AlertModalData['actions']) => {
    showAlert({ type: 'info', title, message, details, actions });
  };

  const showSuccess = (title: string, message: string, details?: string[], actions?: AlertModalData['actions']) => {
    showAlert({ type: 'success', title, message, details, actions });
  };

  return {
    isOpen,
    data,
    showAlert,
    hideAlert,
    showWarning,
    showError,
    showInfo,
    showSuccess,
  };
}
