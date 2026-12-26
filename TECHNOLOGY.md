# Technology decisions

- **Application:** React with TypeScript, built as a PWA for iOS Safari and desktop.
- **Styling and components:** Tailwind CSS and shadcn/ui. Add and customize components as needed, with mobile-friendly interactions.
- **Icons:** Lucide React. Pair important icons with text labels.
- **Commit messages:** A repository-owned Git hook checks Conventional Commits subjects. Run `./.hooks/install.sh` once per clone to install it; no hook manager or commitlint dependency is needed.
- **Tooling:** Vite and npm. Try Oxc; its precise role in the toolchain remains to be determined.
- **Testing:** Vitest for fast core-logic tests and Playwright for a small set of important browser flows. Verify iPhone-specific behavior on a real device as well.
- **Hosting:** GitHub Pages.
- **CI and deployment:** GitHub Actions uses Node 24 to build pull requests and deploy pushes to `master` to GitHub Pages. The build is skipped until the app and npm lockfile exist. Set the Pages source to GitHub Actions and configure Vite's base path for the deployed URL when scaffolding.
- **Data:** A user-provided private GitHub repository storing encrypted snapshots; see [DATA.md](DATA.md).

Keep the app small, quick, and efficient at runtime and throughout development and testing. Prefer dependencies that serve a clear need.

Follow the [coding style guidelines](.agents/skills/coding-style/SKILL.md) for TypeScript, JavaScript, and React.
