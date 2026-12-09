import { useContext, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { collection, addDoc, onSnapshot, deleteDoc, doc, Timestamp } from "firebase/firestore";
import { Capacitor } from "@capacitor/core";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleCheck, faMobileScreen, faMoon, faSpinner, faSun, faXmark } from "@fortawesome/free-solid-svg-icons";
import { AnimatePresence, motion } from "motion/react";
import { db, IS_HOME_SCREEN_APP } from "../lib/firebase";
import { IS_PHONE } from "../lib/device";
import { MainContext } from "../context/MainContext";
import type { FeedbackType } from "../myDataTypes";
import { FEEDBACK_LOOK } from "../lib/feedbackLook";

interface Report {
    id: string;
    /** "bug" or "feature"; reports from before feature requests are bugs */
    type?: FeedbackType;
    bugTitle: string;
    bugDesc: string;
    userEmail: string;
    userId: string;
    /** Bug reports: the device and app it came from */
    device?: string;
    createdAt?: Timestamp;
}

const typeOf = (r: Report): FeedbackType => (r.type === "feature" ? "feature" : "bug");

/** Where a bug report came from: the kind of app and device, the browser and the screen */
function describeDevice(): string {
    const ua = navigator.userAgent;
    const app = Capacitor.isNativePlatform() ? "iOS app" : IS_HOME_SCREEN_APP ? "Home-screen web app" : "Browser";
    const device = /iPad/.test(ua) ? "iPad" : /iPhone/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android"
        : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : IS_PHONE ? "Phone" : "Computer";
    const browser = /Edg\//.test(ua) ? "Edge" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
    return [app, device, browser, `${window.innerWidth}×${window.innerHeight}`].filter(Boolean).join(" · ");
}

const SHEET_SPRING = { type: "spring", stiffness: 420, damping: 36, mass: 0.9 } as const;

/** The popup: a sheet from the bottom on phones, a card in the middle on bigger screens */
function Popup({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
    // Esc closes it
    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open, onClose]);

    return (
        <AnimatePresence>
            {open && (
                <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={label}>
                    <motion.div
                        className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
                        onClick={onClose}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                    />
                    <motion.div
                        className="relative flex max-h-[min(44rem,calc(100dvh-env(safe-area-inset-top)-1rem))] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl will-change-transform sm:max-w-lg sm:rounded-3xl pb-[env(safe-area-inset-bottom)] sm:pb-0"
                        initial={{ opacity: 0, y: 48, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 32, scale: 0.98, transition: { duration: 0.16 } }}
                        transition={SHEET_SPRING}
                    >
                        {children}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}

function Header({ type, title, hint, onClose, right }: { type: FeedbackType; title: string; hint: string; onClose: () => void; right?: ReactNode }) {
    const look = FEEDBACK_LOOK[type];
    return (
        <div className="relative shrink-0">
            <div className={`h-1.5 bg-gradient-to-r ${look.accent}`} />
            {/* A grab handle on phones, where it's a sheet */}
            <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-gray-200 sm:hidden" />
            <div className="flex items-start gap-3 px-5 pt-3 pb-4 sm:pt-5">
                <motion.span
                    className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${look.tile}`}
                    initial={{ rotate: -12, scale: 0.8 }}
                    animate={{ rotate: 0, scale: 1 }}
                    transition={{ type: "spring", stiffness: 380, damping: 14, delay: 0.05 }}
                >
                    <FontAwesomeIcon icon={look.icon} className="text-lg" />
                </motion.span>
                <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-bold leading-tight">{title}</h2>
                    <p className="text-sm text-gray-500 mt-0.5">{hint}</p>
                </div>
                {right}
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close"
                    className="-mr-2 -mt-1 flex size-9 shrink-0 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 cursor-pointer"
                >
                    <FontAwesomeIcon icon={faXmark} />
                </button>
            </div>
        </div>
    );
}

function Field({ label, optional, children }: { label: string; optional?: boolean; children: ReactNode }) {
    return (
        <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">
                {label}
                {optional && <span className="ml-1.5 text-xs font-normal text-gray-400">Optional</span>}
            </span>
            {children}
        </label>
    );
}

const INPUT = "w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-[15px] transition-[border-color,box-shadow] duration-200 focus:outline-none focus:ring-4 sm:text-sm";

/** A member's bug report or feature request. Each has its own questions. */
function FeedbackForm({ type, onClose, onSent }: { type: FeedbackType; onClose: () => void; onSent: () => void }) {
    const context = useContext(MainContext);
    const user = context?.user ?? null;
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");
    const look = FEEDBACK_LOOK[type];
    const isBug = type === "bug";
    const device = isBug ? describeDevice() : "";

    const submit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!user) return;
        const data = new FormData(e.currentTarget);
        const get = (k: string) => ((data.get(k) as string | null) ?? "").trim();
        const title = get("title");
        const main = get("main");
        const extra = get("extra");
        if (!title || !main) return;
        // One description, with the optional answer under its own heading
        const desc = extra ? `${main}\n\n${isBug ? "Steps to make it happen" : "How it would help"}:\n${extra}` : main;

        setSending(true);
        setError("");
        try {
            await addDoc(collection(db, "bugs"), {
                type,
                bugTitle: title.slice(0, 150),
                bugDesc: desc.slice(0, 4000),
                userEmail: user.email ?? "",
                userId: user.uid,
                ...(isBug ? { device } : {}),
                createdAt: Timestamp.now(),
            });
            onSent();
        } catch (err) {
            console.error("Error sending feedback:", err);
            setError("Couldn't send it. Please try again.");
        } finally {
            setSending(false);
        }
    };

    return (
        <>
            <Header type={type} title={look.title} hint={look.hint} onClose={onClose} />
            <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
                <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-5 pb-4">
                    <Field label={isBug ? "What went wrong?" : "What's your idea?"}>
                        <input name="title" required maxLength={150} autoFocus={!IS_PHONE} placeholder={isBug ? "e.g. My task won't submit" : "e.g. A calendar of due dates"} className={`${INPUT} ${look.ring}`} />
                    </Field>
                    <Field label={isBug ? "What happened?" : "What should it do?"}>
                        <textarea
                            name="main"
                            required
                            rows={4}
                            maxLength={3000}
                            placeholder={isBug ? "What did you expect, and what happened instead?" : "Describe how it would work."}
                            className={`${INPUT} ${look.ring} resize-none`}
                        />
                    </Field>
                    <Field label={isBug ? "Steps to make it happen" : "How would it help you?"} optional>
                        <textarea
                            name="extra"
                            rows={3}
                            maxLength={900}
                            placeholder={isBug ? "1. Open Tasks\n2. Tap Completed\n3. ..." : "Who it's for and what it would save them."}
                            className={`${INPUT} ${look.ring} resize-none`}
                        />
                    </Field>
                    {isBug && (
                        <p className="flex items-start gap-2 rounded-xl bg-gray-50 px-3.5 py-2.5 text-xs text-gray-500">
                            <FontAwesomeIcon icon={faMobileScreen} className="mt-0.5 shrink-0 text-gray-400" />
                            <span>Sent along to help us find it: <span className="font-medium text-gray-700">{device}</span></span>
                        </p>
                    )}
                    {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}
                </div>
                <div className="flex shrink-0 gap-2 border-t border-gray-100 px-5 py-4">
                    <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-gray-200 bg-gray-50 py-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-100 cursor-pointer sm:flex-none sm:px-5">
                        Cancel
                    </button>
                    <motion.button
                        type="submit"
                        disabled={sending}
                        whileTap={{ scale: 0.97 }}
                        className={`flex flex-[2] items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-white shadow-lg transition-colors cursor-pointer disabled:cursor-wait disabled:opacity-70 sm:flex-1 ${look.button}`}
                    >
                        <FontAwesomeIcon icon={sending ? faSpinner : look.icon} spin={sending} />
                        {sending ? "Sending..." : isBug ? "Send Bug Report" : "Send Request"}
                    </motion.button>
                </div>
            </form>
        </>
    );
}

/** Admins: every bug report, or every feature request */
function FeedbackInbox({ type, reports, onClose }: { type: FeedbackType; reports: Report[]; onClose: () => void }) {
    const look = FEEDBACK_LOOK[type];
    const shown = reports.filter(r => typeOf(r) === type);
    return (
        <>
            <Header
                type={type}
                title={look.adminTitle}
                hint={look.adminHint}
                onClose={onClose}
                right={<span className="mt-1 shrink-0 rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-gray-600">{shown.length}</span>}
            />
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-5 pb-5">
                {shown.length === 0 ? (
                    <p className="py-10 text-center text-sm text-gray-400">{type === "bug" ? "No bug reports. Nice!" : "No feature requests yet."}</p>
                ) : (
                    <AnimatePresence initial={false}>
                        {shown.map(r => (
                            <motion.div
                                key={r.id}
                                layout
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, x: 40, transition: { duration: 0.18 } }}
                                className="flex flex-col gap-2 rounded-2xl border border-gray-200 bg-gray-50 p-4"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <p className="min-w-0 break-words font-semibold leading-snug">{r.bugTitle}</p>
                                    <button
                                        type="button"
                                        onClick={() => deleteDoc(doc(db, "bugs", r.id)).catch(err => console.error("Error dismissing:", err))}
                                        className="shrink-0 rounded-lg px-2 py-1 -mr-2 -mt-1 text-xs font-semibold text-red-500 transition-colors hover:bg-red-50 hover:text-red-700 cursor-pointer dark:hover:bg-red-500/15"
                                    >
                                        Dismiss
                                    </button>
                                </div>
                                <p className="whitespace-pre-wrap break-words text-sm text-gray-600">{r.bugDesc}</p>
                                <p className="text-xs text-gray-400">
                                    {r.userEmail || "Unknown"}
                                    {r.createdAt && ` · ${r.createdAt.toDate().toLocaleDateString(undefined, { month: "short", day: "numeric" })}`}
                                    {r.device && ` · ${r.device}`}
                                </p>
                            </motion.div>
                        ))}
                    </AnimatePresence>
                )}
            </div>
        </>
    );
}

/**
 * Bug reports and feature requests, each with its own popup, opened from
 * Settings > App. Members send them; admins read and dismiss them.
 * Also the floating light/dark switch on computers.
 */
export default function BugReport() {
    const context = useContext(MainContext);
    const [reports, setReports] = useState<Report[]>([]);
    // The "sent" message, shown for a couple of seconds after the popup closes
    const [sent, setSent] = useState<FeedbackType | null>(null);

    const user = context?.user ?? null;
    const admins = context?.admins ?? [];
    const dark = context?.dark ?? false;
    const setDark = context?.setDark;
    const open = context?.feedbackOpen ?? null;
    const setOpen = context?.setFeedbackOpen;
    const isAdmin = !!user && admins.includes(user.uid);

    // Remember which popup was open, so its content stays while it animates closed
    const [shownType, setShownType] = useState<FeedbackType>("bug");
    useEffect(() => { if (open) setShownType(open); }, [open]);

    useEffect(() => {
        if (!sent) return;
        const t = setTimeout(() => setSent(null), 2500);
        return () => clearTimeout(t);
    }, [sent]);

    // Admins: every report, newest first
    useEffect(() => {
        if (!isAdmin) return;
        return onSnapshot(collection(db, "bugs"), snap => {
            const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as Report));
            list.sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
            setReports(list);
        }, err => console.error("Error loading reports:", err));
    }, [isAdmin]);

    if (!user) return null;
    const close = () => setOpen?.(null);

    return (
        <>
            {/* Light / dark switch (computers only; phones use Settings) */}
            {!IS_PHONE && (
                <motion.button
                    type="button"
                    onClick={() => setDark?.(d => !d)}
                    whileHover={{ scale: 1.06 }}
                    whileTap={{ scale: 0.92 }}
                    className="hidden sm:flex fixed bottom-6 right-6 z-40 size-12 rounded-full shadow-lg items-center justify-center bg-gray-800 text-white text-xl transition-colors hover:bg-gray-700 cursor-pointer"
                    title={dark ? "Switch to light mode" : "Switch to dark mode"}
                    aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
                >
                    <AnimatePresence mode="wait" initial={false}>
                        <motion.span key={dark ? "sun" : "moon"} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.18 }}>
                            <FontAwesomeIcon icon={dark ? faSun : faMoon} />
                        </motion.span>
                    </AnimatePresence>
                </motion.button>
            )}

            <Popup open={!!open} onClose={close} label={isAdmin ? FEEDBACK_LOOK[shownType].adminTitle : FEEDBACK_LOOK[shownType].title}>
                {isAdmin
                    ? <FeedbackInbox type={shownType} reports={reports} onClose={close} />
                    : <FeedbackForm key={shownType} type={shownType} onClose={close} onSent={() => { close(); setSent(shownType); }} />}
            </Popup>

            <AnimatePresence>
                {sent && (
                    <motion.div
                        key="feedback-sent"
                        role="status"
                        className="fixed inset-0 z-[70] flex items-center justify-center pointer-events-none px-4"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                    >
                        <motion.div
                            className="flex items-center gap-3 rounded-2xl bg-gray-900/90 text-white px-6 py-4 shadow-2xl backdrop-blur"
                            initial={{ scale: 0.9, y: 8 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.95 }}
                            transition={SHEET_SPRING}
                        >
                            <FontAwesomeIcon icon={faCircleCheck} className="text-green-400 text-xl" />
                            <div>
                                <p className="font-semibold">{sent === "feature" ? "Feature request sent" : "Bug report sent"}</p>
                                <p className="text-sm text-white/70">Thanks for helping us improve StemUp.</p>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
}
