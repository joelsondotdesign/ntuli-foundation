// Tailwind v4, for the admin only.
//
// It can only reach CSS that goes through the Next build. The public site's
// stylesheet is served as-is from /public/assets/css and never passes through
// here, so it cannot be affected. Within the build, @tailwindcss/postcss only
// acts on files that use Tailwind (src/components/admin/admin.css); Payload's
// own CSS passes through unchanged.
export default {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};
