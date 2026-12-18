import { doc, runTransaction, Timestamp } from "firebase/firestore";
import { db } from "./firebase";
import type { Task, UserRoleData } from "../myDataTypes";

/**
 * Approves a task, whether its member handed it in or not, and gives them its points
 * and a completed task in the role and overall. It's all one transaction, so the stats
 * always go with the approval and can't be given twice (two instructors at once, or a
 * double tap). Admins and the role's instructors only (firestore.rules).
 *
 * Returns false when the task was already closed or removed, and nothing was given.
 */
export async function approveTask(taskId: string): Promise<boolean> {
    return runTransaction(db, async tx => {
        const taskRef = doc(db, "tasks", taskId);
        const submittedRef = doc(db, "tasksSubmitted", taskId);
        const [taskSnap, submittedSnap] = await Promise.all([tx.get(taskRef), tx.get(submittedRef)]);
        const waiting = submittedSnap.exists() && !submittedSnap.data().complete;

        if (!taskSnap.exists()) return false;
        const task = taskSnap.data() as Task;
        if (task.complete) {
            // Already approved; a leftover submission just leaves the review list
            if (waiting) tx.update(submittedRef, { complete: true });
            return false;
        }

        const points = Number((waiting ? submittedSnap.data().points : task.points) ?? 0) || 0;
        const userRef = doc(db, "users", task.assignedTo);
        const userSnap = await tx.get(userRef);

        tx.update(taskRef, {
            complete: true,
            extensionRequested: false,
            deleteAt: Timestamp.fromDate(new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)),
        });
        if (waiting) tx.update(submittedRef, { complete: true });
        // Their account may have been deleted since
        if (userSnap.exists()) {
            const user = userSnap.data();
            const roles: UserRoleData[] = Array.isArray(user.roles) ? user.roles : [];
            tx.update(userRef, {
                roles: roles.map(r => r.id === task.roleId
                    ? { ...r, points: (r.points || 0) + points, taskCompleted: (r.taskCompleted || 0) + 1 }
                    : r),
                points: (user.points || 0) + points,
                taskCompleted: (user.taskCompleted || 0) + 1,
            });
        }
        return true;
    });
}
