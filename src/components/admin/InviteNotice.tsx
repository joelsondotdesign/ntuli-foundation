"use client";
// Shown only on the "add a user" form. Payload's admin always renders
// New Password / Confirm Password on create, with no config option to remove
// them — but the spec says nobody types a password for somebody else.
//
// So on that form this component fills both inputs with a random value the
// Admin never sees, hides them, and says what will actually happen. The value
// is thrown away regardless: the Users beforeOperation hook replaces any
// password on an Admin-created user, and the afterChange hook emails the
// invitation. This component is only the UI half; the guarantee is server-side.
import { useEffect, useState } from "react";
import { useAuth, useDocumentInfo, useFormFields } from "@payloadcms/ui";

// One random value per page load; never shown, never sent anywhere useful.
const throwaway = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, "0")).join("");

export default function InviteNotice() {
  const { id } = useDocumentInfo();
  const { user } = useAuth();
  // Only when a signed-in Admin is adding someone. Payload's
  // /admin/create-first-user screen renders every Users field too — with no
  // document (so no id) and nobody signed in. There the person IS choosing
  // their own password, the server hook keeps it (it's gated on req.user),
  // and no invitation is sent; filling and hiding those inputs would leave
  // the site's very first Admin with a password nobody knows.
  const creating = Boolean(user) && (id === undefined || id === null);
  const dispatch = useFormFields(([, dispatch]) => dispatch);
  // Payload replaces the whole form state when its server round-trips land
  // (on load, and as the Admin types), and the password inputs aren't schema
  // fields, so each replacement drops them. Subscribing to the entire state —
  // not just the two values, which can go undefined → filled → undefined
  // inside one batch and never look changed — re-runs the effect after every
  // replacement and refills them. It's a three-field form; the extra renders
  // cost nothing.
  const fields = useFormFields(([fields]) => fields);
  const [value] = useState(throwaway);

  useEffect(() => {
    if (!creating) return;
    for (const path of ["password", "confirm-password"]) {
      if (fields?.[path]?.value === value) continue;
      dispatch({ type: "UPDATE", path, value, initialValue: value, valid: true, errorMessage: undefined });
    }
  }, [creating, dispatch, fields, value]);

  if (!creating) return null;

  return (
    <>
      <style>{`.auth-fields__changing-password{display:none}`}</style>
      <div
        style={{
          margin: "0 0 var(--base)",
          padding: "calc(var(--base) * 0.75) var(--base)",
          borderLeft: "3px solid #c98b2d",
          background: "var(--theme-elevation-50)",
        }}
      >
        <strong>No password needed.</strong>{" "}
        When you save, we&rsquo;ll email this person a link to
        choose their own password. The link works for 7 days.
      </div>
    </>
  );
}
