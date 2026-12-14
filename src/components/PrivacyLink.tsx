import { Link } from "react-router-dom";

/** The "Privacy Policy" link under the sign-in pages and Settings. */
export default function PrivacyLink({ className = "" }: { className?: string }) {
    return (
        <p className={`text-center ${className}`}>
            <Link
                to="/privacy"
                className="inline-block rounded-lg px-2 py-1.5 text-sm text-gray-500 underline-offset-4 transition-colors hover:text-blue-600 hover:underline focus-visible:outline-2 focus-visible:outline-blue-500"
            >
                Privacy Policy
            </Link>
        </p>
    );
}
