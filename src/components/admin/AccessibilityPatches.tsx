"use client";
// Accessibility patches for Payload 3.94's own admin components.
//
// An axe-core audit (WCAG 2.2 A/AA) of every admin screen found nothing in our
// components but a set of markup gaps in Payload's: inputs and icon buttons
// with no accessible name, focusable controls inside aria-hidden, a list with
// no list items. None is reachable through config or CSS, so this adds the
// missing names and fixes the roles in place, re-applying whenever Payload
// re-renders (a MutationObserver, batched to one pass per animation frame).
//
// Most rules only fill a gap — they add a name where Payload gave none and
// leave any name Payload provides alone, so when an upstream fix lands they
// simply stop doing anything. Three rules change what Payload rendered, each
// for a stated reason below: the doc tabs' list role, the Versions tab's
// aria-label, and the drag handle's nested button. After a Payload upgrade,
// re-run an axe audit and delete the rules that no longer fire.
//
// Only node insertions are observed, not attribute changes: a React
// re-render that resets one of these attributes in place is re-patched on the
// next insertion, which in practice follows immediately.
import { useEffect } from "react";

/** The visible label of the Payload field an element belongs to. */
const fieldLabel = (el: Element) =>
  el
    .closest(".field-type")
    ?.querySelector(":scope label.field-label, :scope legend.field-label")
    ?.textContent?.replace(/\*\s*$/, "")
    .trim();

/** A list row's title: its link (Payload links the title column), else the
 *  first cell with text that isn't the drag handle or the checkbox. */
const rowTitle = (row: Element) =>
  (
    row.querySelector("a")?.textContent ??
    [...row.querySelectorAll("td:not(.cell-_select):not(.cell-_dragHandle)")].find((td) => td.textContent?.trim())?.textContent
  )?.trim();

const name = (el: Element, label: string | undefined | null) => {
  if (label && !el.getAttribute("aria-label")?.trim()) el.setAttribute("aria-label", label);
};

// Icon-only buttons Payload renders without a name.
const ICON_BUTTONS: [selector: string, label: string][] = [
  [".doc-controls .popup-button", "More options"],
  [".date-time-picker__clear-button", "Clear the date"],
  [".upload-relationship-details__edit", "Edit the image’s details"],
  [".upload-relationship-details__remove", "Remove this image"],
  [".copy-to-clipboard", "Copy the file’s web address"],
  [".file-details__remove", "Remove this file"],
];

function patch(root: ParentNode) {
  for (const [sel, label] of ICON_BUTTONS) {
    // Known icon-only buttons: their only inner text is a hover tooltip that
    // isn't exposed to screen readers, so trust an explicit name only.
    root.querySelectorAll(sel).forEach((el) => {
      if (!el.getAttribute("aria-label")?.trim() && !el.getAttribute("aria-labelledby")) el.setAttribute("aria-label", label);
    });
  }

  // List pages: row-selection checkboxes carry aria-label="".
  root.querySelectorAll(".table thead .cell-_select input[type=checkbox]").forEach((el) => name(el, "Select all rows"));
  root.querySelectorAll(".table tbody tr").forEach((row) => {
    const title = rowTitle(row);
    row.querySelectorAll(".cell-_select input[type=checkbox]").forEach((el) => name(el, title ? `Select “${title}”` : "Select row"));

    // Orderable lists (Our team): the drag handle has no name, and nests a
    // second role="button" tabindex="0" inside itself — two tab stops for one
    // control. The outer element is the real one (it receives the keyboard
    // pick-up: Space, arrows, Space), so name it and demote the inner one.
    row.querySelectorAll(".cell-_dragHandle [aria-roledescription='sortable']").forEach((handle) => {
      name(handle, title ? `Reorder “${title}”` : "Reorder");
      handle.querySelectorAll(".sort-row[role='button']").forEach((inner) => {
        inner.removeAttribute("role");
        inner.removeAttribute("tabindex");
      });
    });
  });

  // Inputs whose <label> isn't associated with them.
  root
    .querySelectorAll(".react-datepicker__input-container input, input[id^='react-select-'][id$='-input'], .ContentEditable__root")
    .forEach((el) => name(el, fieldLabel(el) ?? (el.closest(".payload-settings__language") ? "Language" : null)));

  // react-select's clear/open icons are focusable but sit inside aria-hidden.
  // Keyboard users clear with Backspace and open with the arrow keys, so take
  // them out of the tab order rather than exposing hidden controls.
  root.querySelectorAll(".rs__indicators .dropdown-indicator, .rs__indicators .clear-indicator").forEach((el) => {
    if (el.closest("[aria-hidden=true]") && el.getAttribute("tabindex") !== "-1") el.setAttribute("tabindex", "-1");
  });

  // Document tabs: a <ul> of links with no <li>s. Drop the list role; the
  // links stand on their own.
  root.querySelectorAll("ul.doc-tabs__tabs:not([role])").forEach((el) => el.setAttribute("role", "none"));

  // "Versions" tab: aria-label "Versions" hides the visible count
  // ("Versions 1") — visible text must be part of the name (2.5.3).
  root.querySelectorAll("a.doc-tab[aria-label]").forEach((el) => {
    if (el.textContent && el.textContent.replace(/\s+/g, " ").trim() !== el.getAttribute("aria-label")) el.removeAttribute("aria-label");
  });
}

export default function AccessibilityPatches() {
  useEffect(() => {
    let frame = 0;
    const run = () => {
      frame = 0;
      patch(document);
    };
    run();
    const observer = new MutationObserver(() => {
      if (!frame) frame = requestAnimationFrame(run);
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
