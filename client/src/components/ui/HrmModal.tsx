import React from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from './dialog';
import { cn } from '@/lib/utils';

interface HrmModalProps {
    isOpen: boolean;
    onClose: () => void;
    title?: string;
    description?: string;
    // size?: 'sm' | 'md' | 'lg' | 'xl';
    size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl';
    children: React.ReactNode;
}

const sizeClasses: Record<string, string> = {
    sm: 'sm:max-w-md w-full',
    md: 'sm:max-w-lg w-full',
    lg: 'sm:max-w-2xl w-full',
    xl: 'sm:max-w-4xl w-full',
    '2xl': 'sm:max-w-5xl w-full',
    '3xl': 'sm:max-w-7xl w-full',
};

export const HrmModal = ({ isOpen, onClose, title, description, size = 'md', children }: HrmModalProps) => (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className={cn(sizeClasses[size], 'bg-card text-card-foreground border-border max-h-[95vh] overflow-y-auto')}>
            {title && (
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    {/* Suppress the Radix aria-describedby warning by always including DialogDescription */}
                    <DialogDescription className={description ? '' : 'sr-only'}>
                        {description ?? title}
                    </DialogDescription>
                </DialogHeader>
            )}
            <div>{children}</div>
        </DialogContent>
    </Dialog>
);
