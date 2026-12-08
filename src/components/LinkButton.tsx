import { motion } from "motion/react";

interface LinkButtonProps {
    children?: React.ReactNode;
    onClick?: () => void;
    moreClass?: string;
    /** "danger" for removing things (red) */
    tone?: "default" | "danger";
}

/**
 * A small text-only button ("Select all", "Sign Up"...). A real <button> (never
 * submits a form it sits in), so it gets the pointer cursor and keyboard focus.
 */
export default function LinkButton({ children, onClick, moreClass = "", tone = "default" }: LinkButtonProps) {
    return (
        <motion.button
            type="button"
            onClick={onClick}
            whileTap={{ scale: 0.94 }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
            className={`
                inline-flex items-center justify-center gap-1.5
                rounded-lg px-2 py-1 -mx-2 -my-1
                text-center font-medium
                cursor-pointer
                transition-colors duration-200
                focus-visible:outline-2 focus-visible:outline-blue-500
                ${tone === "danger"
                    ? "text-red-500 hover:text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/15"
                    : "hover:text-blue-600 hover:bg-blue-50 dark:hover:text-blue-300 dark:hover:bg-blue-500/15"}
                ${moreClass}
            `}
        >
            {children}
        </motion.button>
    );
}
