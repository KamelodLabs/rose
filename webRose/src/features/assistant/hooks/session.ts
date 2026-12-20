'use client';
import { createContext } from 'react';
import type { ChatFile, ChatMessage } from '../model/conversation';
export const Session = createContext<{
  messages: ChatMessage[];
  send: (text: string, files?: ChatFile[]) => void;
} | null>(null);
