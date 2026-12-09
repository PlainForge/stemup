// How bug reports (red) and feature requests (amber) look, in Settings and their popups.
import { faBug, faLightbulb, type IconDefinition } from "@fortawesome/free-solid-svg-icons";
import type { FeedbackType } from "../myDataTypes";

/** Each kind's look and words. Bug reports are red, feature requests amber. */
export const FEEDBACK_LOOK: Record<FeedbackType, {
    icon: IconDefinition;
    title: string;
    adminTitle: string;
    hint: string;
    adminHint: string;
    tile: string;
    accent: string;
    ring: string;
    button: string;
}> = {
    bug: {
        icon: faBug,
        title: "Bug Report",
        adminTitle: "Bug Reports",
        hint: "Something broken or not working right? Tell us.",
        adminHint: "What members say is broken",
        tile: "bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-400",
        accent: "from-red-500 to-rose-500",
        ring: "focus:border-red-400 focus:ring-red-500/15",
        button: "bg-red-600 hover:bg-red-700 shadow-red-600/25",
    },
    feature: {
        icon: faLightbulb,
        title: "Feature Request",
        adminTitle: "Feature Requests",
        hint: "Have an idea that would make StemUp better?",
        adminHint: "Ideas members would like to see",
        tile: "bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
        accent: "from-amber-400 to-orange-500",
        ring: "focus:border-amber-400 focus:ring-amber-500/15",
        button: "bg-amber-500 hover:bg-amber-600 shadow-amber-500/25",
    },
};
