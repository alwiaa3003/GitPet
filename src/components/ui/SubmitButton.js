"use client";

import { useFormStatus } from "react-dom";

/** Submit button that disables itself and shows a label while its form is pending. */
export default function SubmitButton({ children, pendingLabel = "Saving…", className = "btn btn-primary", ...rest }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending} {...rest}>
      {pending ? pendingLabel : children}
    </button>
  );
}
