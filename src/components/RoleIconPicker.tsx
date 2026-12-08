import { useContext, useEffect, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck, faHourglassHalf } from "@fortawesome/free-solid-svg-icons";
import { AnimatePresence, motion } from "motion/react";
import { db } from "../lib/firebase";
import { MainContext } from "../context/MainContext";
import { canChangeRole, roleOwner, roleService } from "../lib/roleService";
import { ROLE_COLORS, ROLE_ICON_GROUPS, roleLook } from "../lib/roleIcons";
import { alertDialog } from "../lib/confirm";
import type { Role, StemRequest } from "../myDataTypes";
import RoleIcon from "./RoleIcon";
import Button from "./Button";

/**
 * Choosing a role's icon and color from the built-in set (nothing can be uploaded).
 * The icons are split into tabs by group, one group at a time, so the whole picker
 * fits on screen; on wide screens the preview, colors and Save sit beside them.
 * Admins and the role's owner save it straight away; its other instructors send
 * the owner a request (or admins, when the role has no owner).
 */
export default function RoleIconPicker({ role }: { role: Role }) {
    const context = useContext(MainContext);
    const me = context?.user?.uid ?? "";
    const myName = context?.userData?.name ?? "";
    const canChange = canChangeRole(role, me, context?.admins ?? []);
    const current = roleLook(role);
    const [icon, setIcon] = useState(current.icon.key);
    const [color, setColor] = useState(current.color.key);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [pending, setPending] = useState<StemRequest | null>(null);
    // The icon group showing: the one with the role's current icon, to start
    const [group, setGroup] = useState(() => ROLE_ICON_GROUPS.find(g => g.icons.some(o => o.key === current.icon.key))?.title ?? ROLE_ICON_GROUPS[0].title);
    const shownGroup = ROLE_ICON_GROUPS.find(g => g.title === group) ?? ROLE_ICON_GROUPS[0];
    // Which group the picked icon is in (marked on its tab when another tab is open)
    const pickedGroup = ROLE_ICON_GROUPS.find(g => g.icons.some(o => o.key === icon))?.title;

    // An icon change this person already asked for
    useEffect(() => {
        if (canChange) return;
        return onSnapshot(query(collection(db, "requests"), where("roleId", "==", role.id)), snap => {
            const mine = snap.docs.map(d => ({ id: d.id, ...d.data() } as StemRequest)).find(r => r.type === "roleIcon" && r.uid === me);
            setPending(mine ?? null);
        }, err => console.error("Error loading requests:", err));
    }, [canChange, role.id, me]);

    useEffect(() => {
        if (!saved) return;
        const t = setTimeout(() => setSaved(false), 2500);
        return () => clearTimeout(t);
    }, [saved]);

    const changed = icon !== current.icon.key || color !== current.color.key;
    const preview = { icon, iconColor: color };
    const colorHex = roleLook(preview).color.hex;
    const approver = roleOwner(role) ? "the role's owner" : "an admin";

    const save = async () => {
        setSaving(true);
        try {
            if (canChange) await roleService.setRoleIcon(role.id, icon, color);
            else await roleService.requestRoleChange("roleIcon", me, myName, role, { icon, iconColor: color });
            setSaved(true);
        } catch (err) {
            console.error(err);
            await alertDialog("That didn't go through. Please try again.", "Something went wrong");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[17rem_minmax(0,1fr)] md:items-start">
            <div className="flex flex-col gap-4 md:sticky md:top-24">
                {/* Preview */}
                <div className="bg-white border border-gray-100 rounded-2xl p-5 flex md:flex-col items-center md:text-center gap-4 md:gap-3">
                    <motion.span
                        key={`${icon}-${color}`}
                        initial={{ scale: 0.8, rotate: -8 }}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{ type: "spring", stiffness: 420, damping: 18 }}
                    >
                        <RoleIcon role={preview} size="lg" solid />
                    </motion.span>
                    <div className="min-w-0">
                        <p className="text-xs text-gray-400 uppercase tracking-widest">Preview</p>
                        <p className="text-lg font-bold truncate">{role.name}</p>
                        <p className="text-sm text-gray-500">Shown on the Roles page and at the top of this role.</p>
                    </div>
                </div>

                {/* Colors */}
                <div className="bg-white border border-gray-100 rounded-2xl p-5 flex flex-col gap-3">
                    <h2 className="text-sm font-semibold uppercase tracking-widest text-gray-400">Color</h2>
                    <div className="flex flex-wrap gap-2.5">
                        {ROLE_COLORS.map(c => (
                            <motion.button
                                key={c.key}
                                type="button"
                                title={c.label}
                                aria-label={c.label}
                                aria-pressed={color === c.key}
                                onClick={() => setColor(c.key)}
                                whileHover={{ scale: 1.12 }}
                                whileTap={{ scale: 0.9 }}
                                transition={{ type: "spring", stiffness: 500, damping: 25 }}
                                className={`size-9 rounded-full flex items-center justify-center text-white cursor-pointer ${
                                    color === c.key ? "ring-2 ring-offset-2 ring-gray-400 dark:ring-offset-gray-900" : ""
                                }`}
                                style={{ backgroundColor: c.hex }}
                            >
                                {color === c.key && <FontAwesomeIcon icon={faCheck} className="text-sm" />}
                            </motion.button>
                        ))}
                    </div>
                </div>

                {/* Save, or ask the owner */}
                <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm flex flex-col gap-2">
                    {pending ? (
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-sm text-amber-700 dark:text-amber-300 flex items-center gap-2">
                                <FontAwesomeIcon icon={faHourglassHalf} />
                                Your icon change is waiting for {approver}.
                            </p>
                            <button
                                type="button"
                                onClick={() => roleService.deleteRequest(pending.id)}
                                className="text-xs text-gray-400 hover:text-red-500 transition-colors hover:cursor-pointer shrink-0"
                            >
                                Withdraw
                            </button>
                        </div>
                    ) : (
                        <>
                            {!canChange && <p className="text-xs text-gray-500">Only the role's owner, or an admin, changes its icon. Your choice is sent to {approver} to approve.</p>}
                            <div className="flex items-center gap-3">
                                <Button onClick={save} size="sm" color="blue" disabled={!changed || saving}>
                                    {saving ? "Saving..." : canChange ? "Save Icon" : "Send Request"}
                                </Button>
                                {saved && <p className="text-sm text-green-600">{canChange ? "Icon updated." : `Sent to ${approver}.`}</p>}
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* Icons: one group at a time, picked from the tabs */}
            <div className="bg-white border border-gray-100 rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
                <div role="tablist" aria-label="Icon groups" className="flex flex-wrap gap-1.5">
                    {ROLE_ICON_GROUPS.map(g => {
                        const active = g.title === shownGroup.title;
                        return (
                            <button
                                key={g.title}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => setGroup(g.title)}
                                className={`relative rounded-full px-3.5 py-1.5 text-sm font-semibold cursor-pointer transition-colors duration-200 ${
                                    active ? "text-white" : "text-gray-600 bg-gray-100 hover:bg-gray-200"
                                }`}
                            >
                                {active && (
                                    <motion.span
                                        layoutId="role-icon-group"
                                        className="absolute inset-0 rounded-full"
                                        style={{ backgroundColor: colorHex }}
                                        transition={{ type: "spring", stiffness: 500, damping: 38 }}
                                    />
                                )}
                                <span className="relative">{g.title}</span>
                                {/* The picked icon is in this group */}
                                {!active && pickedGroup === g.title && (
                                    <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-white dark:ring-gray-900" style={{ backgroundColor: colorHex }} />
                                )}
                            </button>
                        );
                    })}
                </div>
                <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                        key={shownGroup.title}
                        role="tabpanel"
                        aria-label={shownGroup.title}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.15 }}
                        className="grid grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] gap-2"
                    >
                        {shownGroup.icons.map(o => {
                            const on = icon === o.key;
                            return (
                                <motion.button
                                    key={o.key}
                                    type="button"
                                    title={o.label}
                                    aria-label={o.label}
                                    aria-pressed={on}
                                    onClick={() => setIcon(o.key)}
                                    whileHover={{ scale: on ? 1.05 : 1.1 }}
                                    whileTap={{ scale: 0.9 }}
                                    animate={{ scale: on ? 1.05 : 1 }}
                                    transition={{ type: "spring", stiffness: 500, damping: 25 }}
                                    className={`aspect-square rounded-xl flex items-center justify-center text-lg cursor-pointer transition-colors duration-200 ${
                                        on ? "text-white shadow-md" : "bg-gray-50 text-gray-500 hover:bg-gray-100 hover:text-gray-800"
                                    }`}
                                    style={on ? { backgroundColor: colorHex } : undefined}
                                >
                                    <FontAwesomeIcon icon={o.icon} />
                                </motion.button>
                            );
                        })}
                    </motion.div>
                </AnimatePresence>
            </div>
        </div>
    );
}
