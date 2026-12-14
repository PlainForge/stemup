import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faComments, faXmark } from "@fortawesome/free-solid-svg-icons";
import { roleChatPath } from "../lib/messages";
import type { Role } from "../myDataTypes";
import ChatPanel from "./ChatPanel";
import RoleIcon from "./RoleIcon";

/** The Chat button in a role's header, with a dot while there are unread messages. */
export function ChatButton({ unread, onClick }: { unread: boolean; onClick: () => void }) {
    return (
        <motion.button
            type="button"
            onClick={onClick}
            whileTap={{ scale: 0.95 }}
            aria-haspopup="dialog"
            aria-label={unread ? "Open the group chat (new messages)" : "Open the group chat"}
            className="relative inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 font-medium text-blue-700 transition-colors hover:border-blue-400 hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-blue-500 dark:border-blue-500/30 dark:text-blue-300 dark:hover:bg-blue-500/25"
        >
            <FontAwesomeIcon icon={faComments} className="text-sm" />
            Chat
            {unread && (
                <span className="absolute -top-1 -right-1 flex size-3">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
                    <span className="relative inline-flex size-3 rounded-full bg-red-500" />
                </span>
            )}
        </motion.button>
    );
}

/**
 * A role's group chat in its own window over the page: it slides in from the right
 * on bigger screens, and up from the bottom on phones.
 */
export default function RoleChat({ role, open, canModerate, onClose }: {
    role: Role;
    open: boolean;
    canModerate: boolean;
    onClose: () => void;
}) {
    return createPortal(
        <AnimatePresence>
            {open && <ChatWindow key="role-chat" role={role} canModerate={canModerate} onClose={onClose} />}
        </AnimatePresence>,
        document.body,
    );
}

function ChatWindow({ role, canModerate, onClose }: { role: Role; canModerate: boolean; onClose: () => void }) {
    const windowRef = useRef<HTMLDivElement>(null);
    const [wide] = useState(() => window.matchMedia("(min-width: 40rem)").matches);
    // While a phone's keyboard is up: the part of the screen it leaves visible. iOS puts the
    // keyboard over the page instead of shrinking it, which would cover the message box.
    const [visible, setVisible] = useState<{ top: number; height: number } | null>(null);

    useEffect(() => {
        const vv = window.visualViewport;
        if (!vv) return;
        const fit = () => {
            const keyboard = vv.scale < 1.05 && window.innerHeight - vv.height > 120;
            setVisible(keyboard ? { top: vv.offsetTop, height: vv.height } : null);
        };
        fit();
        vv.addEventListener("resize", fit);
        vv.addEventListener("scroll", fit);
        return () => {
            vv.removeEventListener("resize", fit);
            vv.removeEventListener("scroll", fit);
        };
    }, []);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            // Esc on a "Delete this message?" dialog isn't meant for the chat under it
            if (e.key === "Escape" && !document.querySelector('[role="alertdialog"]')) onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    // Keyboard focus moves into the window, and back to the Chat button after
    useEffect(() => {
        const before = document.activeElement as HTMLElement | null;
        windowRef.current?.focus({ preventScroll: true });
        return () => before?.focus?.({ preventScroll: true });
    }, []);

    const away = wide ? { x: "105%" } : { y: "100%" };

    return (
        <div
            className="fixed inset-x-0 top-0 z-[80] flex h-dvh items-end justify-end overflow-hidden sm:items-stretch sm:p-3"
            style={visible ? { top: visible.top, height: visible.height } : undefined}
        >
            <motion.div
                aria-hidden
                className="absolute inset-0 touch-none bg-black/40"
                onClick={onClose}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
            />
            <motion.div
                ref={windowRef}
                role="dialog"
                aria-modal="true"
                aria-label={`${role.name} group chat`}
                tabIndex={-1}
                className={`relative flex w-full flex-col gap-3 rounded-t-3xl bg-gray-50 p-3 shadow-2xl outline-none sm:h-auto sm:max-w-md sm:rounded-3xl sm:p-4 xl:max-w-lg ${
                    visible ? "h-full" : "h-[calc(100%-env(safe-area-inset-top)-0.75rem)] max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))]"
                }`}
                initial={away}
                animate={{ x: 0, y: 0 }}
                exit={{ ...away, transition: { duration: 0.22, ease: [0.4, 0, 1, 1] } }}
                transition={{ type: "spring", stiffness: 380, damping: 38 }}
            >
                <div className="flex shrink-0 touch-none items-center gap-3 px-1">
                    <RoleIcon role={role} solid />
                    <div className="min-w-0 flex-1">
                        <h2 className="truncate font-bold leading-snug">{role.name}</h2>
                        <p className="text-xs text-gray-500">Group chat · everyone in the role can see it</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close chat"
                        className="flex size-9 shrink-0 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-200 hover:text-gray-700"
                    >
                        <FontAwesomeIcon icon={faXmark} />
                    </button>
                </div>
                <ChatPanel
                    path={roleChatPath(role.id)}
                    canPost
                    canModerate={canModerate}
                    className="flex-1"
                    placeholder={`Message ${role.name}...`}
                    emptyText={`No messages yet. Everyone in ${role.name} can read and write here.`}
                />
                {!visible && <p className="shrink-0 text-center text-xs text-gray-400">New messages show up as notifications in the iOS app.</p>}
            </motion.div>
        </div>
    );
}
