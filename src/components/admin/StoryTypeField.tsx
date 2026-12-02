"use client";
// News → "This story is…": the one decision that reshapes the rest of the
// form (link field vs article body), so it gets two large cards with a line of
// explanation each, rather than two bare radio dots.
//
// Real radio inputs, visually hidden — so arrow-key movement, form submission
// and screen-reader semantics are the browser's own. The card styling hangs
// off :has(:checked) and :has(:focus-visible) on the card (the dot is a
// descendant, not a sibling, of the input — so group-has, not peer).
import type { RadioFieldClientComponent } from "payload";
import { FieldError, useField } from "@payloadcms/ui";
import { cn } from "@/lib/utils";

const EXPLAIN: Record<string, string> = {
  link: "Press coverage, a gallery page, a bookshop. Visitors go straight there.",
  article: "Written by the Foundation. Gets its own page on the site.",
};

const StoryTypeField: RadioFieldClientComponent = ({ field, path, readOnly }) => {
  const { value, setValue, showError, errorMessage, disabled } = useField<string>({ path });
  const label = typeof field.label === "string" ? field.label : "This story is…";
  const options = (field.options ?? []).map((o) =>
    typeof o === "string" ? { label: o, value: o } : { label: typeof o.label === "string" ? o.label : o.value, value: o.value },
  );
  const isDisabled = Boolean(readOnly || disabled);

  return (
    <div className="field-type ntuli-ui">
      <fieldset aria-describedby={showError ? `${path}-error` : undefined}>
        <legend className="field-label">
          {label}
          {field.required && <span className="required">*</span>}
        </legend>
        <div className="tw:mt-2 tw:grid tw:gap-3 tw:sm:grid-cols-2">
          {options.map((o) => (
            <label
              key={o.value}
              className={cn(
                "tw:group tw:relative tw:flex tw:cursor-pointer tw:gap-3 tw:rounded-lg tw:bg-card tw:p-4 tw:shadow-[inset_0_0_0_1px_var(--tw-color-edge)] tw:transition-colors",
                "tw:hover:bg-well",
                "tw:has-checked:bg-well tw:has-checked:shadow-[inset_0_0_0_2px_var(--tw-color-ink)]",
                "tw:has-focus-visible:outline-2 tw:has-focus-visible:outline-offset-2 tw:has-focus-visible:outline-ochre-ink",
                isDisabled && "tw:cursor-not-allowed tw:opacity-60",
              )}
            >
              <input
                type="radio"
                name={path}
                value={o.value}
                checked={value === o.value}
                onChange={() => setValue(o.value)}
                disabled={isDisabled}
                className="tw:sr-only"
              />
              <span
                aria-hidden="true"
                className="tw:mt-0.5 tw:grid tw:size-[18px] tw:shrink-0 tw:place-items-center tw:rounded-full tw:shadow-[inset_0_0_0_1.5px_var(--tw-color-edge)] tw:group-has-checked:bg-ink tw:group-has-checked:shadow-none"
              >
                <span className="tw:size-2 tw:rounded-full tw:bg-white tw:opacity-0 tw:group-has-checked:opacity-100" />
              </span>
              <span>
                <span className="tw:block tw:text-[15px] tw:font-medium tw:text-ink">{o.label}</span>
                {EXPLAIN[o.value] && (
                  <span className="tw:mt-0.5 tw:block tw:text-[13px] tw:leading-snug tw:text-ink-3">{EXPLAIN[o.value]}</span>
                )}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <FieldError path={path} showError={showError} message={errorMessage} />
    </div>
  );
};

export default StoryTypeField;
