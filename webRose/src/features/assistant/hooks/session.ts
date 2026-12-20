'use client';
import { createContext } from 'react';
import type { ChatFile, ChatMessage } from '../model/conversation';
export const Session = createContext<{
  messages: ChatMessage[];
  attachments?: boolean;
  activity?: 'thinking' | 'reading' | 'building';
  send: (text: string, files?: ChatFile[]) => void;
} | null>(null);
