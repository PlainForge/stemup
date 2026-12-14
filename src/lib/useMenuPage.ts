import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

/** Manage Role's pages (?tab=); anything else shows its menu */
export const ROLE_ADMIN_PAGES = ["requests", "creation", "tasks", "members", "instructors", "rewards", "config"] as const;

/**
 * The open page of a menu like Admin or Manage Role, kept in the URL (?tab=) so links
 * open it directly, the browser's Back button returns to the menu, and coming back
 * from a member or a role lands on the same page. `page` is null on the menu itself.
 */
export function useMenuPage<K extends string>(pages: readonly K[]) {
    const [params, setParams] = useSearchParams();
    const tab = params.get("tab");
    const page = pages.find(p => p === tab) ?? null;

    const setPage = useCallback((next: string | null) => {
        setParams(next ? { tab: next } : {});
        window.scrollTo(0, 0);
    }, [setParams]);

    return { page, setPage };
}
