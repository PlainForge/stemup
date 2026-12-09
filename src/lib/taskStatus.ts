// A task's status, the same everywhere in the app: To Do, In Progress or Completed.
//
//   To Do        nothing set yet (the default)
//   In Progress  the member said they're working on it (tasks.status = "In Progress";
//                older tasks marked "Almost Done" count as In Progress too)
//   Completed    the member finished it: it's waiting for an instructor to approve
//                (a tasksSubmitted doc) or it's been approved (tasks.complete)
import { faCircleCheck, faPersonRunning, type IconDefinition } from "@fortawesome/free-solid-svg-icons";
import { faCircle } from "@fortawesome/free-regular-svg-icons";
import type { Task } from "../myDataTypes";
import type { TaskTone } from "../components/TaskCardParts";

export type TaskStage = "todo" | "inProgress" | "completed";

export const TASK_STAGES = [
    { key: "todo", label: "To Do", icon: faCircle, tone: "gray" },
    { key: "inProgress", label: "In Progress", icon: faPersonRunning, tone: "blue" },
    { key: "completed", label: "Completed", icon: faCircleCheck, tone: "green" },
] as const satisfies readonly { key: TaskStage; label: string; icon: IconDefinition; tone: TaskTone }[];

export const stageInfo = (stage: TaskStage) => TASK_STAGES.find(s => s.key === stage)!;

/** Where a task stands. [submitted]: it has a tasksSubmitted doc still waiting for review. */
export function taskStage(task: Pick<Task, "complete" | "status">, submitted: boolean): TaskStage {
    if (task.complete || submitted) return "completed";
    return task.status ? "inProgress" : "todo";
}
