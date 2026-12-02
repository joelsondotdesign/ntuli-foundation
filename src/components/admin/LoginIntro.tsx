// Above the login form (admin.components.beforeLogin). Gives the page the
// heading it otherwise lacks (screen readers navigate by headings) and one
// line of reassurance for someone who has only ever received an invitation.
export default function LoginIntro() {
  return (
    <div className="ntuli-ui tw:mb-8 tw:text-center">
      <h1 className="tw:text-[24px] tw:leading-tight tw:font-semibold tw:tracking-[-0.01em]">Sign in to edit the website</h1>
      <p className="tw:mt-2 tw:text-[15px] tw:text-ink-3">Use the email address your invitation was sent to.</p>
    </div>
  );
}
