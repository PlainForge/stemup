import type { ReactNode } from "react";
import { motion } from "motion/react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronRight, faTableCellsLarge, type IconDefinition } from "@fortawesome/free-solid-svg-icons";
import BackButton from "./BackButton";

/** One page of a menu like Settings: a button that opens it, and its place in the side menu */
export interface MenuSection {
    key: string;
    label: string;
    hint: string;
    icon: IconDefinition;
    /** How many things are waiting there */
    badge?: number;
    danger?: boolean;
    /** Shown on the button in place of the icon tile */
    media?: ReactNode;
}

function Count({ value }: { value: number }) {
    return <span className="relative shrink-0 min-w-5 rounded-full bg-blue-600 px-1.5 py-0.5 text-center text-xs font-semibold tabular-nums text-white">{value}</span>;
}

/** One button per section; each opens its own page. */
export function SectionCards({ sections, onOpen, className = "md:grid-cols-2 xl:grid-cols-3" }: {
    sections: readonly MenuSection[];
    onOpen: (key: string) => void;
    className?: string;
}) {
    return (
        <div className={`grid grid-cols-1 gap-3 ${className}`}>
            {sections.map(sec => (
                <button
                    key={sec.key}
                    type="button"
                    onClick={() => onOpen(sec.key)}
                    className={`group flex items-center gap-4 w-full text-left px-5 py-4 rounded-2xl border bg-white transition duration-200 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 hover:cursor-pointer ${
                        sec.danger ? "border-red-100 hover:border-red-300" : "border-gray-200 hover:border-gray-400"
                    }`}
                >
                    {sec.media ?? (
                        <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                            sec.danger
                                ? "bg-red-50 text-red-500 group-hover:bg-red-500 group-hover:text-white dark:bg-red-500/15"
                                : "bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white"
                        }`}>
                            <FontAwesomeIcon icon={sec.icon} />
                        </span>
                    )}
                    <span className="min-w-0 flex-1">
                        <span className={`block font-semibold ${sec.danger ? "text-red-600 dark:text-red-400" : ""}`}>{sec.label}</span>
                        <span className="text-sm text-gray-500 line-clamp-2">{sec.hint}</span>
                    </span>
                    {!!sec.badge && <Count value={sec.badge} />}
                    <FontAwesomeIcon icon={faChevronRight} className="shrink-0 text-gray-300 transition duration-200 group-hover:text-gray-600 group-hover:translate-x-1" />
                </button>
            ))}
        </div>
    );
}

/**
 * A managing page (Admin, Instructor, Manage Role) with one of its sections open.
 * Wide screens keep every section listed on the left; smaller ones show a back button.
 */
export function SectionLayout({ label, sections, active, onOpen, onOverview, sub, caption, children }: {
    /** The menu's name, on the back button and for screen readers, e.g. "Admin" */
    label: string;
    sections: readonly MenuSection[];
    active: string;
    onOpen: (key: string) => void;
    /** Back to the buttons */
    onOverview: () => void;
    /** The open section's own pages (Manage Role > Config), listed under it */
    sub?: { sections: readonly MenuSection[]; active: string | null; onOpen: (key: string | null) => void };
    /** Small text above the title on smaller screens, e.g. the role's name */
    caption?: string;
    children: ReactNode;
}) {
    const open = sections.find(x => x.key === active);
    const subOpen = sub?.sections.find(x => x.key === sub.active);
    const title = subOpen ?? open;

    const row = "relative flex w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium transition-colors duration-200 hover:cursor-pointer";
    const tone = (on: boolean, danger?: boolean) => danger
        ? on ? "text-red-600 dark:text-red-400" : "text-red-500 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/15"
        : on ? "text-blue-700 dark:text-blue-300" : "text-gray-600 hover:bg-gray-100";
    // The highlight slides from the old page to the new one
    const highlight = (danger?: boolean) => (
        <motion.span
            layoutId="section-menu-highlight"
            className={`absolute inset-0 rounded-xl ${danger ? "bg-red-50 dark:bg-red-500/15" : "bg-blue-50"}`}
            transition={{ type: "spring", stiffness: 500, damping: 38 }}
        />
    );

    return (
        <div className="lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-8 lg:items-start">
            <nav aria-label={`${label} pages`} className="hidden lg:flex flex-col gap-1 sticky top-24">
                <button type="button" onClick={onOverview} className={`${row} py-2.5 ${tone(false)}`}>
                    <FontAwesomeIcon icon={faTableCellsLarge} className="w-4 shrink-0" />
                    Overview
                </button>
                {sections.map(sec => {
                    const on = sec.key === active;
                    return (
                        <div key={sec.key} className="flex flex-col gap-1">
                            <button
                                type="button"
                                onClick={() => onOpen(sec.key)}
                                aria-current={on && !subOpen ? "page" : undefined}
                                className={`${row} py-2.5 ${tone(on, sec.danger)}`}
                            >
                                {on && !subOpen && highlight(sec.danger)}
                                <FontAwesomeIcon icon={sec.icon} className="relative w-4 shrink-0" />
                                <span className="relative min-w-0 flex-1 truncate">{sec.label}</span>
                                {!!sec.badge && <Count value={sec.badge} />}
                            </button>
                            {on && sub && (
                                <div className="ml-5 flex flex-col gap-0.5 border-l border-gray-200 pl-2">
                                    {sub.sections.map(s => (
                                        <button
                                            key={s.key}
                                            type="button"
                                            onClick={() => sub.onOpen(s.key)}
                                            aria-current={s === subOpen ? "page" : undefined}
                                            className={`${row} py-2 ${tone(s === subOpen, s.danger)}`}
                                        >
                                            {s === subOpen && highlight(s.danger)}
                                            <FontAwesomeIcon icon={s.icon} className="relative w-4 shrink-0 text-xs" />
                                            <span className="relative truncate">{s.label}</span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                })}
            </nav>

            {/* Each page slides in when it opens */}
            <motion.div
                key={`${active}/${subOpen?.key ?? ""}`}
                className="min-w-0"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
            >
                <div className="mb-5 flex flex-col items-start gap-4">
                    <span className="lg:hidden">
                        {subOpen && open
                            ? <BackButton label={open.label} onClick={() => sub?.onOpen(null)} />
                            : <BackButton label={label} onClick={onOverview} />}
                    </span>
                    <div className="min-w-0 max-w-full">
                        {caption && <p className="lg:hidden truncate text-xs uppercase tracking-widest text-gray-400">{caption}</p>}
                        <h2 className={`text-2xl font-bold ${title?.danger ? "text-red-600 dark:text-red-400" : ""}`}>{title?.label}</h2>
                    </div>
                </div>
                {children}
            </motion.div>
        </div>
    );
}
