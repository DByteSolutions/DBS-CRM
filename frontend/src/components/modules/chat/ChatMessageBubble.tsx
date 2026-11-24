'use client';

/**
 * Dream Byte Solutions — Chat Message Bubble
 * Phase 2 — Step 2.10 Complete Internal Chat Frontend UI
 */

import React from 'react';
import {
  FileText,
  File,
  FileImage,
  Paperclip,
  CheckCheck,
} from 'lucide-react';
import { ChatMessage, ChatAttachment } from '@/types/chat';

interface ChatMessageBubbleProps {
  message: ChatMessage;
  isOwn: boolean;
  showSenderHeader: boolean;
}

export function ChatMessageBubble({
  message,
  isOwn,
  showSenderHeader,
}: ChatMessageBubbleProps) {
  // System messages rendered centered
  if (message.messageType === 'SYSTEM') {
    return (
      <div className="flex justify-center my-2">
        <span className="text-[11px] font-medium text-slate-500 bg-slate-100/90 border border-slate-200/80 px-3 py-1 rounded-full shadow-2xs text-center max-w-md">
          {message.content}
        </span>
      </div>
    );
  }

  const getAttachmentIcon = (mimeType: string) => {
    if (mimeType.startsWith('image/')) return <FileImage className="w-4 h-4" />;
    if (mimeType.includes('pdf')) return <FileText className="w-4 h-4" />;
    return <File className="w-4 h-4" />;
  };

  return (
    <div className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'} my-1`}>
      {/* Sender Name in Group Conversations */}
      {!isOwn && showSenderHeader && (
        <span className="text-[11px] font-bold text-slate-600 ml-1 mb-0.5">
          {message.senderName}
        </span>
      )}

      {/* Bubble Container */}
      <div
        className={`max-w-[85%] sm:max-w-md rounded-2xl px-3.5 py-2.5 shadow-2xs space-y-1.5 transition-all text-xs leading-relaxed break-words ${
          isOwn
            ? 'bg-indigo-600 text-white rounded-br-xs'
            : 'bg-white border border-slate-200 text-slate-900 rounded-bl-xs'
        }`}
      >
        {/* Message Plain Text Content */}
        {message.content && (
          <p className="whitespace-pre-wrap select-text">{message.content}</p>
        )}

        {/* Attached Files */}
        {message.attachments && message.attachments.length > 0 && (
          <div className="space-y-1 pt-1">
            {message.attachments.map((att) => (
              <div
                key={att.id}
                className={`p-2 rounded-xl flex items-center gap-2 border text-xs ${
                  isOwn
                    ? 'bg-indigo-700/60 border-indigo-500/60 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-800'
                }`}
              >
                <div
                  className={`p-1.5 rounded-lg shrink-0 ${
                    isOwn ? 'bg-indigo-800 text-indigo-200' : 'bg-white text-indigo-600 border border-slate-200'
                  }`}
                >
                  {getAttachmentIcon(att.mimeType)}
                </div>

                <div className="flex-1 min-w-0">
                  <span className="font-semibold block truncate" title={att.fileName}>
                    {att.fileName}
                  </span>
                  <span
                    className={`text-[10px] block ${
                      isOwn ? 'text-indigo-200' : 'text-slate-400'
                    }`}
                  >
                    {att.formattedSize}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Footer timestamp and delivery receipt icon */}
        <div
          className={`flex items-center justify-end gap-1 text-[10px] pt-0.5 ${
            isOwn ? 'text-indigo-200' : 'text-slate-400'
          }`}
        >
          <span>{message.timestamp}</span>
          {isOwn && <CheckCheck className="w-3 h-3 text-indigo-200" />}
        </div>
      </div>
    </div>
  );
}
