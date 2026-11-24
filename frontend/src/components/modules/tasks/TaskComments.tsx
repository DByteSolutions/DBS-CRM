'use client';

import React, { useState } from 'react';
import { MessageSquare, Send, User } from 'lucide-react';
import { TaskComment } from '@/types/tasks';
import { Button } from '@/components/ui/Button';

interface TaskCommentsProps {
  comments: TaskComment[];
  onAddComment: (message: string) => void;
}

export function TaskComments({ comments, onAddComment }: TaskCommentsProps) {
  const [newComment, setNewComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      onAddComment(newComment.trim());
      setNewComment('');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <h4 className="text-xs sm:text-sm font-bold text-navy-900 flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-indigo-600" />
          <span>Comments & Progress Notes</span>
          <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.2 rounded-full border border-indigo-100">
            {comments.length}
          </span>
        </h4>
      </div>

      {/* Comment List */}
      <div className="space-y-3">
        {comments.length === 0 ? (
          <p className="text-xs text-slate-400 italic py-2">
            No comments yet. Post an update or note regarding this deliverable below.
          </p>
        ) : (
          comments.map((comm) => (
            <div
              key={comm.id}
              className="bg-slate-50/70 rounded-xl p-3 sm:p-3.5 border border-slate-200/80 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                    {comm.authorName
                      .split(' ')
                      .map((n) => n[0])
                      .join('')
                      .slice(0, 2)}
                  </div>
                  <span className="text-xs font-bold text-navy-900">
                    {comm.authorName}
                  </span>
                  {comm.authorRole && (
                    <span className="text-[10px] text-slate-400">
                      • {comm.authorRole}
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-slate-400">
                  {comm.timestamp}
                </span>
              </div>
              <p className="text-xs text-slate-700 pl-8 leading-relaxed whitespace-pre-wrap">
                {comm.message}
              </p>
            </div>
          ))
        )}
      </div>

      {/* New Comment Input */}
      <form onSubmit={handleSubmit} className="pt-2 space-y-2">
        <div className="relative">
          <textarea
            rows={3}
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            placeholder="Type a comment or status note... (Ctrl + Enter to send)"
            className="w-full p-3 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 resize-none transition-all"
          />
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-slate-400">
            Comments are visible to all staff authorized on this task.
          </span>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={!newComment.trim() || isSubmitting}
            className="gap-1.5 font-semibold text-xs"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Post Comment</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
