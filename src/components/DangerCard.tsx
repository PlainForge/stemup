import { motion } from "motion/react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faSpinner, faTriangleExclamation, type IconDefinition } from "@fortawesome/free-solid-svg-icons";

/**
 * A card for one action that can't be undone (delete an account, leave Instructor
 * mode...): an icon, what it does, and a red outline button that fills in on hover.
 * The button sizes to its label, so it never wraps onto two lines.
 */
export default function DangerCard({ icon = faTriangleExclamation, eyebrow, title, description, actionLabel, busyLabel, busy = false, onClick, className = "" }: {
    icon?: IconDefinition;
    /** A small heading above the title, e.g. "Danger zone" */
    eyebrow?: string;
    title: string;
    description: React.ReactNode;
    actionLabel: string;
    /** Shown on the button while busy, e.g. "Deleting..." */
    busyLabel?: string;
    busy?: boolean;
    onClick: () => void;
    className?: string;
}) {
    return (
        <div className={`rounded-2xl border border-red-200/80 bg-gradient-to-br from-red-50/80 via-white/0 to-white/0 p-5 transition-colors duration-200 hover:border-red-300 dark:border-red-500/25 dark:from-red-500/10 dark:hover:border-red-500/45 ${className}`}>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-400">
                    <FontAwesomeIcon icon={icon} />
                </span>
                <div className="min-w-0 flex-1">
                    {eyebrow && <p className="text-[11px] font-semibold uppercase tracking-widest text-red-500 dark:text-red-400">{eyebrow}</p>}
                    <h3 className="font-semibold">{title}</h3>
                    <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{description}</p>
                </div>
                <motion.button
                    type="button"
                    onClick={onClick}
                    disabled={busy}
                    whileTap={busy ? undefined : { scale: 0.96 }}
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                    className="group/danger inline-flex shrink-0 items-center justify-center gap-2 self-start whitespace-nowrap rounded-xl border border-red-300 bg-red-500/5 px-4 py-2.5 text-sm font-semibold text-red-600 cursor-pointer transition-[background-color,border-color,color,box-shadow] duration-200 hover:border-red-600 hover:bg-red-600 hover:text-white hover:shadow-lg hover:shadow-red-600/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-red-500/5 disabled:hover:text-red-600 disabled:hover:shadow-none sm:self-auto dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-400 dark:hover:border-red-500 dark:hover:bg-red-600 dark:hover:text-white"
                >
                    <FontAwesomeIcon
                        icon={busy ? faSpinner : icon}
                        spin={busy}
                        className="text-xs transition-transform duration-300 group-hover/danger:-rotate-12"
                    />
                    {busy ? (busyLabel ?? actionLabel) : actionLabel}
                </motion.button>
            </div>
        </div>
    );
}
