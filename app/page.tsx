"use client";

import { useState, useCallback } from "react";

type Task = {
  id: string;
  text: string;
  completed: boolean;
};

function newId(): string {
  return crypto.randomUUID();
}

export default function Home() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [input, setInput] = useState("");
  const [loadingTaskId, setLoadingTaskId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const addTask = useCallback(() => {
    const trimmed = input.trim();
    if (!trimmed) return;
    setTasks((prev) => [
      ...prev,
      { id: newId(), text: trimmed, completed: false },
    ]);
    setInput("");
  }, [input]);

  const toggleComplete = useCallback((id: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
    );
  }, []);

  const deleteTask = useCallback((id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const breakIntoSubtasks = useCallback(async (taskId: string, taskText: string) => {
    setAiError(null);
    setLoadingTaskId(taskId);
    try {
      const res = await fetch("/api/subtasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task: taskText }),
      });
      const text = await res.text();
      let data: { error?: string; subtasks?: string[] };
      try {
        data = text.length ? JSON.parse(text) : {};
      } catch {
        setAiError(
          res.ok
            ? "Invalid response from server"
            : "API error. Check .env.local has OPENAI_API_KEY and restart the dev server."
        );
        return;
      }
      if (!res.ok) {
        setAiError(data.error ?? "Failed to get subtasks");
        return;
      }
      const subtasks: string[] = data.subtasks ?? [];
      if (subtasks.length === 0) {
        setAiError("No subtasks returned");
        return;
      }
      setTasks((prev) => {
        const idx = prev.findIndex((t) => t.id === taskId);
        if (idx === -1) return prev;
        const newTasks: Task[] = subtasks.map((text) => ({
          id: newId(),
          text,
          completed: false,
        }));
        return [
          ...prev.slice(0, idx + 1),
          ...newTasks,
          ...prev.slice(idx + 1),
        ];
      });
    } catch (e) {
      setAiError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setLoadingTaskId(null);
    }
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") addTask();
  };

  return (
    <div className="flex min-h-screen items-start justify-center bg-zinc-100 px-4 py-12 font-sans dark:bg-zinc-950">
      <main className="w-full max-w-md">
        <h1 className="mb-8 text-center text-2xl font-semibold text-zinc-800 dark:text-zinc-100">
          Todo
        </h1>

        <div className="mb-6 flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="新しいタスク"
            className="flex-1 rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-zinc-800 placeholder-zinc-400 outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-500/20 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:border-zinc-400"
            aria-label="タスクを入力"
          />
          <button
            type="button"
            onClick={addTask}
            className="rounded-lg bg-zinc-800 px-4 py-2.5 font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-200 dark:text-zinc-900 dark:hover:bg-zinc-300"
            aria-label="追加"
          >
            追加
          </button>
        </div>

        {aiError && (
          <div
            className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
            role="alert"
          >
            {aiError}
          </div>
        )}

        <ul className="space-y-2" role="list" aria-label="タスク一覧">
          {tasks.length === 0 ? (
            <li className="rounded-lg border border-dashed border-zinc-300 py-8 text-center text-zinc-500 dark:border-zinc-600 dark:text-zinc-400">
              タスクがありません
            </li>
          ) : (
            tasks.map((task) => (
              <li
                key={task.id}
                className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-700 dark:bg-zinc-800"
              >
                <input
                  type="checkbox"
                  checked={task.completed}
                  onChange={() => toggleComplete(task.id)}
                  className="h-4 w-4 shrink-0 rounded border-zinc-300 text-zinc-700 focus:ring-zinc-500 dark:border-zinc-600 dark:bg-zinc-700"
                  aria-label={task.completed ? "未完了にする" : "完了にする"}
                />
                <span
                  className={`min-w-0 flex-1 ${
                    task.completed
                      ? "text-zinc-500 line-through dark:text-zinc-400"
                      : "text-zinc-800 dark:text-zinc-100"
                  }`}
                >
                  {task.text}
                </span>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => breakIntoSubtasks(task.id, task.text)}
                    disabled={loadingTaskId !== null}
                    className="rounded p-1.5 text-zinc-500 transition-colors hover:bg-violet-100 hover:text-violet-600 disabled:opacity-50 dark:hover:bg-violet-900/30 dark:hover:text-violet-400"
                    aria-label="AIでサブタスクに分割"
                    title="AIでサブタスクに分割"
                  >
                    {loadingTaskId === task.id ? (
                      <span className="inline-block h-[18px] w-[18px] animate-spin rounded-full border-2 border-zinc-300 border-t-violet-500 dark:border-zinc-600 dark:border-t-violet-400" />
                    ) : (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M12 3v18" />
                        <path d="m8 7 4-4 4 4" />
                        <path d="m8 17 4 4 4-4" />
                        <path d="M3 12h2" />
                        <path d="M7 12h2" />
                        <path d="M15 12h2" />
                        <path d="M19 12h2" />
                      </svg>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteTask(task.id)}
                    className="rounded p-1.5 text-zinc-500 transition-colors hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-900/30 dark:hover:text-red-400"
                    aria-label="削除"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M3 6h18" />
                      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                      <line x1="10" x2="10" y1="11" y2="17" />
                      <line x1="14" x2="14" y1="11" y2="17" />
                    </svg>
                  </button>
                </div>
              </li>
            ))
          )}
        </ul>
      </main>
    </div>
  );
}
