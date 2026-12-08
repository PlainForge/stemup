// A leaderboard: a podium for the top 3, then everyone else in rank order.
// Used by Home's global leaderboard and each role's Leaderboard tab.
//
// The podium always sits on top. On wide screens it sits in its own card (and grows
// when the screen is tall enough: the "tall" variant in index.css), and everyone
// from 4th down fills a grid below it, two or three across. With `fill`, only that
// grid scrolls.
import { motion } from "motion/react";
import MedalIcon from "./MedalIcon";
import ProfileImg from "./ProfileImg";
import type { UserData } from "../myDataTypes";

type Person = UserData & { points?: number; taskCompleted?: number };

/** Hover and press feel for everyone on the board */
const SPRING = { type: "spring", stiffness: 400, damping: 28 } as const;

// The top 3 get their own hover: the whole place rises and grows a little, the medal
// swings, the photo gets a ring in the place's color and a shine sweeps across the bar.
// The children pick up "show" and "hover" from the place they're in.
const PLACE = {
    hidden: { opacity: 0, y: 20 },
    show: (idx: number) => ({ opacity: 1, y: 0, scale: 1, transition: { ...SPRING, delay: idx * 0.05 } }),
    hover: { y: -8, scale: 1.04, transition: SPRING },
};
const MEDAL = {
    show: { rotate: 0, y: 0, scale: 1 },
    hover: { rotate: [0, -16, 12, -6, 0], y: -4, scale: 1.2, transition: { duration: 0.6, ease: "easeOut" as const } },
};
const RING: Record<number, string> = {
    1: "group-hover:ring-yellow-300 dark:group-hover:ring-yellow-400/70",
    2: "group-hover:ring-gray-300 dark:group-hover:ring-gray-400/70",
    3: "group-hover:ring-orange-300 dark:group-hover:ring-orange-400/70",
};

// Each place's look on phones, then (lg:) on wide screens. ProfileImg takes one
// fixed size, so each place has a phone photo size and a wide-screen one.
const PODIUM = [
    {
        rank: 2, avatar: "sm", avatarWide: "md",
        ghost: "size-24 tall:size-34",
        bar: "h-16 tall:h-24", text: "text-sm tall:text-base", mt: "mt-8 tall:mt-10",
    },
    {
        rank: 1, avatar: "md", avatarWide: "lg",
        ghost: "size-34 tall:size-44",
        bar: "h-24 tall:h-36", text: "text-base tall:text-xl", mt: "mt-0",
    },
    {
        rank: 3, avatar: "xs", avatarWide: "sm",
        ghost: "size-14 tall:size-24",
        bar: "h-10 tall:h-16", text: "text-xs tall:text-sm", mt: "mt-14 tall:mt-20",
    },
];

export default function Leaderboard<T extends Person>({ podium, rest, isMe, keyOf, onOpen, emptyText = "No participants yet.", fill = false }: {
    /** The top 3 (only people who've earned a point or finished a task) */
    podium: T[];
    /** Everyone after them, in rank order */
    rest: T[];
    isMe: (u: T) => boolean;
    keyOf: (u: T) => string;
    onOpen: (u: T) => void;
    emptyText?: string;
    /**
     * Wide screens: take the height it's given (Home sizes it to the window), with
     * the podium fixed at the top and only the rankings below it scrolling.
     */
    fill?: boolean;
}) {
    if (podium.length === 0 && rest.length === 0) {
        return <p className="text-gray-400 text-sm text-center py-8">{emptyText}</p>;
    }

    // 2nd, 1st, 3rd
    const order = [podium[1], podium[0], podium[2]];

    return (
        <div className={`flex flex-col gap-4 lg:gap-6 ${fill ? "lg:flex-1 lg:min-h-0" : ""}`}>
            <div className="shrink-0 lg:rounded-2xl lg:border lg:border-gray-100 lg:dark:border-white/10 lg:bg-gradient-to-b lg:from-blue-50/70 lg:to-white lg:dark:from-blue-500/10 lg:dark:to-gray-900 lg:px-6 lg:pt-6 tall:pt-8 lg:shadow-sm">
                <div className="mx-auto flex w-full max-w-3xl items-end justify-center gap-2 sm:gap-4 tall:gap-8 px-2">
                    {order.map((u, idx) => {
                        const cfg = PODIUM[idx];
                        if (!u) return (
                            <motion.div
                                key={`ghost-${idx}`}
                                className={`flex-1 min-w-0 flex flex-col items-center gap-1 ${cfg.mt}`}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.05 }}
                            >
                                <span className="text-lg tall:text-2xl opacity-0"><MedalIcon rank={cfg.rank - 1} /></span>
                                <div className={`${cfg.ghost} shrink-0 aspect-square rounded-full bg-gray-100 border-2 border-dashed border-gray-300`} />
                                <p className={`font-semibold text-center ${cfg.text} text-gray-300`}>—</p>
                                <p className={`${cfg.text} text-gray-200`}>— pts</p>
                                <div className={`w-full ${cfg.bar} rounded-t-xl flex items-center justify-center bg-gray-50 border-2 border-dashed border-gray-200`}>
                                    <span className="font-bold text-gray-300 text-sm tall:text-lg">{cfg.rank}</span>
                                </div>
                            </motion.div>
                        );
                        const me = isMe(u);
                        return (
                            <motion.button
                                key={keyOf(u)}
                                type="button"
                                aria-label={`${cfg.rank === 1 ? "1st" : cfg.rank === 2 ? "2nd" : "3rd"} place: ${u.name}, ${u.points ?? 0} points`}
                                className={`group flex-1 min-w-0 flex flex-col items-center gap-1 cursor-pointer select-none rounded-xl focus-visible:outline-2 focus-visible:outline-blue-500 ${cfg.mt}`}
                                custom={idx}
                                variants={PLACE}
                                initial="hidden"
                                animate="show"
                                whileHover="hover"
                                whileTap={{ scale: 0.97, transition: SPRING }}
                                onClick={() => onOpen(u)}
                            >
                                <motion.span variants={MEDAL} className="inline-block text-lg tall:text-2xl origin-bottom"><MedalIcon rank={cfg.rank - 1} /></motion.span>
                                <div className="flex w-full flex-col items-center gap-1">
                                    <span className={`tall:hidden rounded-full ring-0 ring-transparent ring-offset-0 transition-[box-shadow] duration-300 ease-out group-hover:ring-4 group-hover:shadow-xl ${RING[cfg.rank]}`}><ProfileImg src={u.photoURL} alt={u.name} size={cfg.avatar} /></span>
                                    <span className={`hidden tall:inline rounded-full ring-0 ring-transparent transition-[box-shadow] duration-300 ease-out group-hover:ring-4 group-hover:shadow-xl ${RING[cfg.rank]}`}><ProfileImg src={u.photoURL} alt={u.name} size={cfg.avatarWide} /></span>
                                    <p className={`font-semibold text-center truncate w-full transition-colors duration-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 ${cfg.text}`} title={u.name}>{u.name}</p>
                                </div>
                                <p className={`text-gray-500 ${cfg.text} pointer-events-none`}><strong className="text-black">{u.points ?? 0}</strong> pts</p>
                                <div className={`relative overflow-hidden w-full ${cfg.bar} rounded-t-xl flex items-center justify-center transition-[filter,box-shadow] duration-300 ease-out group-hover:brightness-105 group-hover:shadow-md ${
                                    cfg.rank === 1
                                        ? me ? "bg-yellow-200 border-2 border-yellow-400" : "bg-yellow-100 border-2 border-yellow-300"
                                        : cfg.rank === 2
                                        ? me ? "bg-gray-200 border-2 border-gray-400" : "bg-gray-100 border-2 border-gray-200"
                                        : me ? "bg-orange-200 border-2 border-orange-400" : "bg-orange-50 border-2 border-orange-200"
                                }`}>
                                    {/* A shine sweeps across the bar on hover */}
                                    <span aria-hidden className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/70 to-transparent opacity-0 transition-[translate,opacity] duration-700 ease-out group-hover:translate-x-[300%] group-hover:opacity-100" />
                                    <span className="relative font-bold text-gray-500 text-sm tall:text-lg">{cfg.rank}</span>
                                </div>
                            </motion.button>
                        );
                    })}
                </div>
            </div>

            {/* 4th onwards, below the podium */}
            {rest.length > 0 && (
                // A little padding inside the scroll area leaves room for a row's hover lift and shadow
                <div className={`grid grid-cols-1 gap-2 md:grid-cols-2 2xl:grid-cols-3 content-start ${fill ? "lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:-mx-2 lg:px-2 lg:pt-1 lg:pb-3" : ""}`}>
                    {rest.map((u, idx) => (
                        <motion.button
                            key={keyOf(u)}
                            type="button"
                            // The whole row opens their profile, same as clicking the name
                            onClick={() => onOpen(u)}
                            // Motion moves the row; CSS only fades its colors and shadow, so the two never fight
                            className={`group flex items-center justify-between gap-3 min-w-0 px-4 py-3 rounded-xl border text-left cursor-pointer transition-[border-color,box-shadow,background-color] duration-200 hover:shadow-md focus-visible:outline-2 focus-visible:outline-blue-500 ${
                                isMe(u)
                                    ? "bg-blue-50 border-blue-200 hover:border-blue-400"
                                    : "bg-white border-gray-100 hover:border-gray-300"
                            }`}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0, transition: { delay: Math.min(idx, 20) * 0.02 } }}
                            whileHover={{ y: -2, transition: SPRING }}
                            whileTap={{ scale: 0.98, transition: SPRING }}
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <span className="w-6 shrink-0 text-center text-sm font-bold text-gray-400 tabular-nums">{idx + 4}</span>
                                <span className="shrink-0 rounded-full transition-transform duration-300 ease-out group-hover:scale-110"><ProfileImg src={u.photoURL} alt={u.name} size="xxs" /></span>
                                {/* Long names end in "..." (the full name shows on hover and on their card) */}
                                <p className="min-w-0 truncate font-medium transition-colors duration-200 group-hover:text-blue-600 dark:group-hover:text-blue-400" title={u.name}>{u.name}</p>
                            </div>
                            <div className="flex shrink-0 items-baseline gap-3 text-sm text-gray-500 tabular-nums">
                                <span><strong className="text-black">{u.points ?? 0}</strong> pts</span>
                                <span className="hidden sm:inline text-xs"><strong className="text-gray-700">{u.taskCompleted ?? 0}</strong> tasks</span>
                            </div>
                        </motion.button>
                    ))}
                </div>
            )}
        </div>
    );
}
