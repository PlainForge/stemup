import { useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { motion } from "motion/react";
import { collection, doc, getDoc, onSnapshot, query, where } from "firebase/firestore";
import { useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import {
    faArrowDownAZ, faArrowDownWideShort, faArrowDownZA, faArrowUpWideShort, faCalendar, faCalendarDays, faCalendarXmark,
    faChevronRight, faClock, faLayerGroup, faMagnifyingGlass, faTriangleExclamation, faUser, faUsers, faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { db } from "../lib/firebase";
import { GLOBAL_ROLE_ID } from "../lib/firebaseService";
import { MainContext } from "../context/MainContext";
import type { Role, Task } from "../myDataTypes";
import Loading from "./Loading";
import Dropdown from "../components/Dropdown";
import MemberTaskCard from "../components/MemberTaskCard";
import RoleIcon from "../components/RoleIcon";
import { TASK_STAGES, taskStage, type TaskStage } from "../lib/taskStatus";
import { useSlidingIndicator } from "../lib/useSlidingIndicator";

type DueFilter = "any" | "overdue" | "week" | "none";

/** Wide screens (Tailwind's lg) get the filter sidebar; phones get the iOS app's layout */
const WIDE = "(min-width: 1024px)";
function useWide() {
    return useSyncExternalStore(
        onChange => {
            const mq = window.matchMedia(WIDE);
            mq.addEventListener("change", onChange);
            return () => mq.removeEventListener("change", onChange);
        },
        () => window.matchMedia(WIDE).matches,
        () => false,
    );
}

/** Each status's count color on the phone tab bar, as in the iOS app */
const STAGE_COUNT_COLOR: Record<TaskStage, string> = {
    todo: "bg-gray-400",
    inProgress: "bg-blue-600",
    completed: "bg-green-500",
};
const DAY = 24 * 60 * 60 * 1000;

const MONTH_OPTIONS = Array.from({ length: 13 }, (_, i) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    return { label: d.toLocaleString("en-US", { month: "long", year: "numeric" }), key: `${d.getFullYear()}-${d.getMonth()}` };
});

/**
 * /tasks: every task the signed-in person has been given, across the roles
 * they're in (not the ones they run), to do and completed, with search and
 * filters for the role, who gave it, when, and when it's due.
 */
export default function TasksPage() {
    const context = useContext(MainContext);
    const navigate = useNavigate();
    const user = context?.user ?? null;
    const loading = context?.loading ?? true;
    const isAdmin = !!user && (context?.admins ?? []).includes(user.uid);

    const [tasks, setTasks] = useState<Task[] | null>(null);
    const [submittedIds, setSubmittedIds] = useState<Set<string>>(new Set());
    const [roles, setRoles] = useState<Role[]>([]);
    const [assigners, setAssigners] = useState<Record<string, string>>({});
    const [seen, setSeen] = useState<Set<string>>(new Set());

    const [view, setView] = useState<TaskStage>("todo");
    const [search, setSearch] = useState("");
    const [roleFilter, setRoleFilter] = useState("all");
    const [byFilter, setByFilter] = useState("all");
    const [month, setMonth] = useState("all");
    const [dueFilter, setDueFilter] = useState<DueFilter>("any");
    const [sort, setSort] = useState("date-desc");
    const wide = useWide();
    const tabBar = useSlidingIndicator(view);

    useEffect(() => {
        if (!user) return;
        const unsubs = [
            onSnapshot(query(collection(db, "tasks"), where("assignedTo", "==", user.uid)), snap => {
                setTasks(snap.docs.map(d => ({ id: d.id, ...d.data() } as Task)));
            }, err => { console.error("Error loading tasks:", err); setTasks([]); }),
            onSnapshot(query(collection(db, "tasksSubmitted"), where("assignedTo", "==", user.uid), where("complete", "==", false)), snap => {
                setSubmittedIds(new Set(snap.docs.map(d => d.id)));
            }, err => console.error("Error loading submissions:", err)),
            onSnapshot(query(collection(db, "roles"), where("members", "array-contains", user.uid)), snap => {
                setRoles(snap.docs.filter(d => d.id !== GLOBAL_ROLE_ID).map(d => ({ id: d.id, ...(d.data() as Omit<Role, "id">) })));
            }, err => console.error("Error loading roles:", err)),
        ];
        try {
            const stored = localStorage.getItem(`stemup_seen_tasks_${user.uid}`);
            if (stored) setSeen(new Set(JSON.parse(stored) as string[]));
        } catch { /* no storage */ }
        return () => unsubs.forEach(u => u());
    }, [user]);

    // Roles they take part in (not the ones they run, where they aren't given tasks)
    const myRoles = useMemo(
        () => roles.filter(r => !(r.instructors ?? []).includes(user?.uid ?? "")).sort((a, b) => a.name.localeCompare(b.name)),
        [roles, user],
    );
    const roleById = useMemo(() => new Map(myRoles.map(r => [r.id, r])), [myRoles]);
    const mine = useMemo(() => (tasks ?? []).filter(t => roleById.has(t.roleId)), [tasks, roleById]);

    // Names of the people who gave the tasks
    const assignerKey = Array.from(new Set(mine.map(t => t.assignedBy).filter((x): x is string => !!x))).sort().join(",");
    useEffect(() => {
        const ids = assignerKey ? assignerKey.split(",") : [];
        let cancelled = false;
        Promise.all(ids.map(id => getDoc(doc(db, "users", id)).then(s => [id, (s.data()?.name as string) ?? "Unknown"] as const).catch(() => [id, "Unknown"] as const)))
            .then(pairs => { if (!cancelled) setAssigners(Object.fromEntries(pairs)); });
        return () => { cancelled = true; };
    }, [assignerKey]);

    if (loading || !user) return <Loading />;

    const markSeen = (id: string) => {
        if (seen.has(id)) return;
        const next = new Set(seen).add(id);
        setSeen(next);
        try { localStorage.setItem(`stemup_seen_tasks_${user.uid}`, JSON.stringify([...next])); } catch { /* no storage */ }
    };

    const stageOf = (t: Task) => taskStage(t, submittedIds.has(t.id));
    const counts: Record<TaskStage, number> = { todo: 0, inProgress: 0, completed: 0 };
    mine.forEach(t => { counts[stageOf(t)]++; });
    const q = search.trim().toLowerCase();
    const now = Date.now();
    const shown = mine
        .filter(t => stageOf(t) === view)
        .filter(t => roleFilter === "all" || t.roleId === roleFilter)
        .filter(t => byFilter === "all" || (byFilter === "none" ? !t.assignedBy : t.assignedBy === byFilter))
        .filter(t => {
            if (month === "all") return true;
            const [y, m] = month.split("-").map(Number);
            const d = t.createdOn?.toDate();
            return !!d && d.getFullYear() === y && d.getMonth() === m;
        })
        .filter(t => {
            const due = t.dueDate?.toMillis();
            if (dueFilter === "any") return true;
            if (dueFilter === "none") return due === undefined;
            if (due === undefined || t.complete) return false;
            return dueFilter === "overdue" ? due < now : due >= now && due - now <= 7 * DAY;
        })
        .filter(t => !q || t.title.toLowerCase().includes(q) || (t.description ?? "").toLowerCase().includes(q) || (roleById.get(t.roleId)?.name ?? "").toLowerCase().includes(q))
        .sort((a, b) => {
            if (sort === "title-asc") return a.title.localeCompare(b.title);
            if (sort === "title-desc") return b.title.localeCompare(a.title);
            if (sort === "due") return (a.dueDate?.toMillis() ?? Infinity) - (b.dueDate?.toMillis() ?? Infinity);
            const aMs = a.createdOn?.toMillis() ?? 0;
            const bMs = b.createdOn?.toMillis() ?? 0;
            return sort === "date-asc" ? aMs - bMs : bMs - aMs;
        });

    const assignerOptions = Object.entries(assigners).sort((a, b) => a[1].localeCompare(b[1]));
    const anyUnrecorded = mine.some(t => !t.assignedBy);
    const filtersOn = roleFilter !== "all" || byFilter !== "all" || month !== "all" || dueFilter !== "any" || !!q;
    const clearFilters = () => { setSearch(""); setRoleFilter("all"); setByFilter("all"); setMonth("all"); setDueFilter("any"); };
    // Phones show the iOS app's look: short labels and no icons, so two filters fit side by side.
    // Wide screens keep the sidebar's longer labels with icons
    const icon = (i: IconDefinition) => (wide ? i : undefined);

    return (
        <motion.div className="page flex flex-col gap-5 py-6" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <div>
                <h1 className="text-2xl font-bold">Your Tasks</h1>
                <p className="text-sm text-gray-500 mt-0.5">Everything you've been given, across all your roles.</p>
            </div>

            {isAdmin ? (
                <p className="text-gray-400 text-sm text-center py-8">Admins run roles rather than take part, so they aren't given tasks.</p>
            ) : (
                // Wide screens: the filters in a column on the left (it stays put), the tasks filling the rest
                <div className="grid grid-cols-1 gap-5 lg:gap-8 lg:grid-cols-[20rem_minmax(0,1fr)] xl:grid-cols-[22rem_minmax(0,1fr)] lg:items-start">
                    <div className="flex flex-col gap-3 lg:sticky lg:top-24">
                    {/* Phones: To Do / In Progress / Completed as an underlined tab bar with colored counts, like the iOS app */}
                    <div ref={tabBar.ref} className="relative flex border-b border-gray-200 lg:hidden">
                        <span aria-hidden className={`${tabBar.indicatorClass} bg-blue-600`} style={tabBar.indicatorStyle} />
                        {TASK_STAGES.map(s => (
                            <div key={s.key} data-active={view === s.key ? "true" : "false"} className="relative flex-1 min-w-0">
                                <button
                                    type="button"
                                    onClick={() => setView(s.key)}
                                    aria-pressed={view === s.key}
                                    className={`flex w-full items-center justify-center gap-1.5 px-1 py-2.5 text-sm font-medium whitespace-nowrap transition-colors hover:cursor-pointer ${
                                        view === s.key ? "text-blue-600 dark:text-blue-400" : "text-gray-500 hover:text-gray-800"
                                    }`}
                                >
                                    {s.label}
                                    <span className={`min-w-5 rounded-full px-1.5 py-0.5 text-center text-xs leading-none text-white tabular-nums ${STAGE_COUNT_COLOR[s.key]}`}>
                                        {counts[s.key]}
                                    </span>
                                </button>
                            </div>
                        ))}
                    </div>

                    {/* Wide screens: one full-width row per status down the sidebar, so every label reads in full */}
                    <div className="hidden lg:flex flex-col gap-1 rounded-2xl bg-gray-100 p-1.5">
                        {TASK_STAGES.map(s => (
                            <button
                                key={s.key}
                                type="button"
                                onClick={() => setView(s.key)}
                                aria-pressed={view === s.key}
                                className={`relative flex min-w-0 items-center gap-3 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors duration-200 hover:cursor-pointer ${
                                    view === s.key ? "text-gray-900" : "text-gray-500 hover:text-gray-800"
                                }`}
                            >
                                {/* The highlight slides from the old tab to the new one */}
                                {view === s.key && (
                                    <motion.span
                                        layoutId="tasks-view-highlight"
                                        className="absolute inset-0 rounded-xl bg-white shadow-sm"
                                        transition={{ type: "spring", stiffness: 500, damping: 38 }}
                                    />
                                )}
                                <FontAwesomeIcon icon={s.icon} className={`relative w-4 shrink-0 text-xs ${view === s.key ? "text-blue-600 dark:text-blue-400" : "text-gray-400"}`} />
                                <span className="relative truncate flex-1 text-left">{s.label}</span>
                                <span className={`relative min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs tabular-nums transition-colors duration-200 ${view === s.key ? "bg-blue-600 text-white" : "bg-gray-200 text-gray-600"}`}>{counts[s.key]}</span>
                            </button>
                        ))}
                    </div>

                    {/* Search and filters */}
                    <div className="flex flex-col gap-2">
                        <label className="flex items-center gap-2.5 rounded-xl border border-gray-200 px-3 py-2 transition-colors hover:border-gray-400 focus-within:border-blue-400 focus-within:ring-4 focus-within:ring-blue-500/10">
                            <FontAwesomeIcon icon={faMagnifyingGlass} className="text-xs text-gray-400" />
                            <input
                                type="text"
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="Search tasks or roles..."
                                aria-label="Search tasks"
                                className="w-full min-w-0 bg-transparent text-sm focus:outline-none"
                            />
                            {search && (
                                <button type="button" onClick={() => setSearch("")} aria-label="Clear search" className="flex size-5 shrink-0 items-center justify-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-700 hover:cursor-pointer">
                                    <FontAwesomeIcon icon={faXmark} className="text-[10px]" />
                                </button>
                            )}
                        </label>
                        {/* Phones: two per row, like the iOS app. Wide screens: one per row down the sidebar */}
                        <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
                            <Dropdown
                                label="Role"
                                fullWidth
                                tone="gray"
                                value={roleFilter}
                                onChange={setRoleFilter}
                                options={[{ value: "all", label: "All roles", icon: icon(faLayerGroup) }, ...myRoles.map(r => ({ value: r.id, label: r.name, icon: icon(faUsers) }))]}
                            />
                            <Dropdown
                                label="Given by"
                                fullWidth
                                tone="gray"
                                value={byFilter}
                                onChange={setByFilter}
                                options={[
                                    { value: "all", label: wide ? "Given by anyone" : "Anyone", icon: icon(faUsers) },
                                    ...assignerOptions.map(([id, name]) => ({ value: id, label: name, icon: icon(faUser) })),
                                    ...(anyUnrecorded ? [{ value: "none", label: wide ? "Not recorded (older tasks)" : "Not recorded", icon: icon(faUser) }] : []),
                                ]}
                            />
                            <Dropdown
                                label="Month given"
                                fullWidth
                                tone="gray"
                                value={month}
                                onChange={setMonth}
                                options={[{ value: "all", label: "Any month", icon: icon(faCalendarDays) }, ...MONTH_OPTIONS.map(m => ({ value: m.key, label: m.label, icon: icon(faCalendar) }))]}
                            />
                            <Dropdown<DueFilter>
                                label="Due"
                                fullWidth
                                tone="gray"
                                value={dueFilter}
                                onChange={setDueFilter}
                                options={[
                                    { value: "any", label: "Any due date", icon: icon(faCalendarDays) },
                                    { value: "week", label: wide ? "Due in the next 7 days" : "Next 7 days", icon: icon(faClock) },
                                    { value: "overdue", label: "Overdue", icon: icon(faTriangleExclamation) },
                                    { value: "none", label: "No due date", icon: icon(faCalendarXmark) },
                                ]}
                            />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                            <p className="text-xs text-gray-400">
                                {shown.length} task{shown.length === 1 ? "" : "s"}
                                {filtersOn && (
                                    <button
                                        type="button"
                                        onClick={clearFilters}
                                        className="ml-2 font-semibold text-blue-600 hover:text-blue-700 hover:cursor-pointer"
                                    >
                                        Clear filters
                                    </button>
                                )}
                            </p>
                            <div className="w-40 lg:w-44 xl:w-48">
                                <Dropdown
                                    label="Sort"
                                    fullWidth
                                    tone="gray"
                                    value={sort}
                                    onChange={setSort}
                                    options={[
                                        { value: "date-desc", label: "Newest first", icon: icon(faArrowDownWideShort) },
                                        { value: "date-asc", label: "Oldest first", icon: icon(faArrowUpWideShort) },
                                        { value: "due", label: "Due soonest", icon: icon(faClock) },
                                        { value: "title-asc", label: "Title A–Z", icon: icon(faArrowDownAZ) },
                                        { value: "title-desc", label: "Title Z–A", icon: icon(faArrowDownZA) },
                                    ]}
                                />
                            </div>
                        </div>
                    </div>
                    </div>

                    <div className="min-w-0">
                    {tasks === null ? (
                        <p className="text-gray-400 text-sm text-center py-8">Loading tasks...</p>
                    ) : shown.length === 0 ? (
                        <p className="text-gray-400 text-sm text-center py-10">
                            {mine.length === 0 ? "You haven't been given any tasks yet." : filtersOn ? "No tasks match these filters." : view === "todo" ? "Nothing to start. You're all caught up!" : view === "inProgress" ? "Nothing in progress right now." : "Nothing completed yet."}
                        </p>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-3">
                            {shown.map(task => {
                                const role = roleById.get(task.roleId);
                                const isSubmitted = submittedIds.has(task.id);
                                return (
                                    <motion.div key={task.id} layout="position" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                                        <MemberTaskCard
                                            task={task}
                                            isSubmitted={isSubmitted}
                                            isNew={!task.complete && !isSubmitted && !seen.has(task.id)}
                                            onSeen={() => markSeen(task.id)}
                                            threads={role?.taskThreadsEnabled === true}
                                            header={
                                                <div className="flex items-center justify-between gap-2 -mb-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => navigate(`/roles/${task.roleId}?view=tasks`)}
                                                        className="group/role flex min-w-0 items-center gap-2 rounded-lg -ml-1 px-1 py-0.5 text-sm font-semibold text-gray-600 hover:bg-gray-50 hover:cursor-pointer"
                                                    >
                                                        <RoleIcon role={role} size="sm" />
                                                        <span className="truncate">{role?.name ?? "Role"}</span>
                                                        <FontAwesomeIcon icon={faChevronRight} className="text-[10px] text-gray-300 transition-transform group-hover/role:translate-x-0.5" />
                                                    </button>
                                                    <span className="text-xs text-gray-400 truncate">
                                                        {task.assignedBy ? `From ${assigners[task.assignedBy] ?? "..."}` : ""}
                                                    </span>
                                                </div>
                                            }
                                        />
                                    </motion.div>
                                );
                            })}
                        </div>
                    )}
                    </div>
                </div>
            )}
        </motion.div>
    );
}
