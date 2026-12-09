import { useState } from "react";
import { motion } from "motion/react";
import { deleteField, doc, setDoc, Timestamp, updateDoc } from "firebase/firestore";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleCheck, faHourglassHalf, faSpinner } from "@fortawesome/free-solid-svg-icons";
import { db } from "../lib/firebase";
import { confirmDialog } from "../lib/confirm";
import { TASK_STAGES, taskStage, type TaskStage } from "../lib/taskStatus";
import type { Task } from "../myDataTypes";

/** The highlight color for each status */
const ACTIVE: Record<TaskStage, string> = {
    todo: "bg-white text-gray-900 shadow-sm ring-1 ring-black/5 dark:ring-white/10",
    inProgress: "bg-blue-600 text-white shadow-sm shadow-blue-600/30",
    completed: "bg-green-600 text-white shadow-sm shadow-green-600/30",
};

const SPRING = { type: "spring", stiffness: 500, damping: 38 } as const;

/** Hands the task in for review (what "Completed" does) */
async function submitTask(task: Task) {
    await setDoc(doc(db, "tasksSubmitted", task.id), {
        assignedTo: task.assignedTo,
        assignedName: task.assignedName,
        description: task.description,
        points: task.points,
        roleId: task.roleId,
        submission: Timestamp.now(),
        complete: false,
        title: task.title,
    });
    // An overdue task that's just been handed in shouldn't disappear while it's waiting for review
    if (task.deleteAt) await updateDoc(doc(db, "tasks", task.id), { deleteAt: deleteField() });
}

/**
 * A member's own task: To Do, In Progress or Completed, as one control. Completed
 * hands the task in for an instructor to approve, so it can't be taken back; the
 * control then locks and says whether it's waiting for approval or approved.
 */
export default function TaskStatusControl({ task, isSubmitted, locked = false }: {
    task: Task;
    isSubmitted: boolean;
    /** Overdue tasks: the status can't change until an extension is given */
    locked?: boolean;
}) {
    const stage = taskStage(task, isSubmitted);
    const [busy, setBusy] = useState<TaskStage | null>(null);
    const done = stage === "completed";

    const pick = async (next: TaskStage) => {
        if (next === stage || busy || done || locked) return;
        if (next === "completed") {
            const ok = await confirmDialog(
                `"${task.title}" goes to your instructor to approve. Once they do, you get its ${task.points} point${task.points === 1 ? "" : "s"}.`,
                { title: "Mark as completed?", confirmLabel: "Completed" },
            );
            if (!ok) return;
        }
        setBusy(next);
        try {
            if (next === "completed") await submitTask(task);
            else await updateDoc(doc(db, "tasks", task.id), { status: next === "inProgress" ? "In Progress" : deleteField() });
        } catch (err) {
            console.error("Error updating the task's status:", err);
        } finally {
            setBusy(null);
        }
    };

    return (
        <div className="flex flex-col gap-2">
            <div
                role="radiogroup"
                aria-label="Status"
                className={`grid grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1 ${locked ? "opacity-60" : ""}`}
            >
                {TASK_STAGES.map(s => {
                    const on = stage === s.key;
                    const disabled = done || locked || !!busy;
                    return (
                        <button
                            key={s.key}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            disabled={disabled && !on}
                            onClick={() => pick(s.key)}
                            className={`relative flex min-w-0 items-center justify-center gap-1.5 rounded-lg px-1.5 py-2 text-xs font-semibold transition-colors duration-200 sm:text-[13px] ${
                                on ? "" : disabled ? "text-gray-400 cursor-not-allowed" : "text-gray-500 hover:text-gray-900 hover:bg-white/60 cursor-pointer dark:hover:bg-white/10 dark:hover:text-white"
                            }`}
                        >
                            {/* The highlight slides between the statuses */}
                            {on && <motion.span layoutId={`task-stage-${task.id}`} className={`absolute inset-0 rounded-lg ${ACTIVE[s.key]}`} transition={SPRING} />}
                            <FontAwesomeIcon
                                icon={busy === s.key ? faSpinner : s.icon}
                                spin={busy === s.key}
                                className={`relative shrink-0 text-[11px] ${on ? (s.key === "todo" ? "text-gray-500 dark:text-gray-300" : "text-white") : ""}`}
                            />
                            <span className={`relative truncate ${on && s.key !== "todo" ? "text-white" : ""}`}>{s.label}</span>
                        </button>
                    );
                })}
            </div>
            {done && (
                <motion.p
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`flex items-center justify-center gap-1.5 text-xs font-semibold ${
                        task.complete ? "text-green-600 dark:text-green-400" : "text-amber-600 dark:text-amber-400"
                    }`}
                >
                    <FontAwesomeIcon icon={task.complete ? faCircleCheck : faHourglassHalf} className="text-[11px]" />
                    {task.complete ? "Approved" : "Waiting for approval"}
                </motion.p>
            )}
        </div>
    );
}
