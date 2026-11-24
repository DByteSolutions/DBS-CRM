'use client';

import React, { useState, useRef, ChangeEvent, KeyboardEvent } from 'react';
import { useChat } from '@/context/ChatContext';
import { ChatAttachment } from '@/types/chat';
import { formatFileSize } from '@/lib/chatSelectors';

interface ChatMessageComposerProps {
  conversationId: string;
  placeholder?: string;
}

const MAX_CHARACTERS = 2000;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB
const ALLOWED_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
];

export const ChatMessageComposer: React.FC<ChatMessageComposerProps> = ({
  conversationId,
  placeholder = 'Type your message... (Press Enter to send, Shift+Enter for new line)',
}) => {
  const { sendMessage } = useChat();
  const [content, setContent] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleTextChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    if (e.target.value.length <= MAX_CHARACTERS) {
      setContent(e.target.value);
    }
  };

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    setErrorNotice(null);
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (attachments.length + files.length > 5) {
      setErrorNotice('You can attach a maximum of 5 files per message.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const newAttachments: ChatAttachment[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];

      // Validate size
      if (file.size > MAX_FILE_SIZE_BYTES) {
        setErrorNotice(`"${file.name}" exceeds the 10MB file limit.`);
        continue;
      }

      // Validate format
      if (!ALLOWED_MIME_TYPES.includes(file.type) && !file.name.match(/\.(png|jpe?g|pdf|docx?|txt)$/i)) {
        setErrorNotice(`"${file.name}" is an unsupported format. Allowed: PNG, JPG, PDF, DOCX, TXT.`);
        continue;
      }

      // Memory object URL
      const fileUrl = URL.createObjectURL(file);
      newAttachments.push({
        id: `att-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        fileName: file.name,
        fileSize: file.size,
        formattedSize: formatFileSize(file.size),
        mimeType: file.type || 'application/octet-stream',
        previewUrl: fileUrl,
        uploadedAt: new Date().toISOString(),
      });
    }

    setAttachments((prev) => [...prev, ...newAttachments]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => {
      const item = prev.find((a) => a.id === id);
      if (item && item.previewUrl && item.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(item.previewUrl);
      }
      return prev.filter((a) => a.id !== id);
    });
  };

  const handleSend = () => {
    const trimmed = content.trim();
    if (!trimmed && attachments.length === 0) return;

    sendMessage({
      conversationId,
      content: trimmed,
      attachments: attachments.length > 0 ? attachments : undefined,
    });

    setContent('');
    setAttachments([]);
    setErrorNotice(null);

    // Auto-focus back
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const canSend = content.trim().length > 0 || attachments.length > 0;

  return (
    <div className="border-t border-slate-200 bg-white p-3 sm:p-4">
      {/* Error notification banner */}
      {errorNotice && (
        <div className="mb-2 flex items-center justify-between rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700">
          <span>{errorNotice}</span>
          <button
            type="button"
            onClick={() => setErrorNotice(null)}
            className="ml-2 text-rose-500 hover:text-rose-700"
          >
            ✕
          </button>
        </div>
      )}

      {/* Attachment Preview Chips */}
      {attachments.length > 0 && (
        <div className="mb-2.5 flex flex-wrap gap-2">
          {attachments.map((att) => (
            <div
              key={att.id}
              className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 shadow-sm"
            >
              <svg className="h-3.5 w-3.5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
                />
              </svg>
              <span className="max-w-[140px] truncate font-medium">{att.fileName}</span>
              <span className="text-[10px] text-slate-400">({att.formattedSize})</span>
              <button
                type="button"
                onClick={() => removeAttachment(att.id)}
                className="ml-1 text-slate-400 hover:text-rose-600"
                title="Remove attachment"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-end gap-2">
        {/* Hidden File Input */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileSelect}
          multiple
          accept=".png,.jpg,.jpeg,.pdf,.doc,.docx,.txt"
          className="hidden"
        />

        {/* Paperclip Button */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          title="Attach file (PNG, JPG, PDF, DOCX, TXT - max 10MB)"
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
            />
          </svg>
        </button>

        {/* Text Area */}
        <div className="relative flex-1">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={handleTextChange}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            rows={2}
            className="w-full resize-none rounded-lg border border-slate-300 p-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          <div className="absolute bottom-1 right-2 text-[10px] text-slate-400">
            {content.length}/{MAX_CHARACTERS}
          </div>
        </div>

        {/* Send Button */}
        <button
          type="button"
          onClick={handleSend}
          disabled={!canSend}
          className={`flex h-10 items-center gap-1.5 rounded-lg px-4 text-sm font-medium transition shadow-sm ${
            canSend
              ? 'bg-indigo-600 text-white hover:bg-indigo-700'
              : 'cursor-not-allowed bg-slate-100 text-slate-400'
          }`}
        >
          <span>Send</span>
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
          </svg>
        </button>
      </div>
    </div>
  );
};
