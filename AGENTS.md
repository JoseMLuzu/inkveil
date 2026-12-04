# Inkveil repository guide

- Use English for developer documentation, code comments, test names, and commit messages. Keep player-facing text in Spanish unless the task requests a localization change.
- Keep commits focused and use `type(scope): summary` with a short imperative summary.
- Run `npm run typecheck`, `npm test`, and `npm run build` after code changes. Use `npm run test:soak` for run progression changes and `npm run preview:file` to generate the standalone browser build.
- Keep combat and progression in the fixed-step simulation. Use the existing render loop for visual effects and keep balance values in the relevant configuration modules.
- Keep the game playable from static files. Ask for authorization before publishing, deploying, or connecting accounts.
