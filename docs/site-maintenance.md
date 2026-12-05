# Site maintenance and recovery

This is a static HTML/CSS/JavaScript website on Cloudflare Pages. JSON files are versioned content inputs, not a running database. Deploying the existing tools does not require provisioning SQL, database migrations or a separate application server.

## Preserve work before releasing

- Keep the active checkout on a persistent disk, outside the operating system's temporary directories.
- Commit coherent local work on a topic branch. A local commit does not publish it.
- Store a recovery bundle outside the checkout after an accepted checkpoint:

  ```powershell
  node scripts/checkpoint-local.cjs <absolute-recovery-folder>
  ```

The script refuses dirty worktrees, includes the current branch and its history, verifies the bundle and maintains one current bundle plus receipt. It does not stage files, change credentials, push, or schedule background work. A second copy on another device protects against disk failure; a bundle on the same disk only protects against checkout loss.

## Restore independently

Read `current.json` for the saved branch, then clone into a new empty directory:

```powershell
git clone --branch <saved-branch> <recovery-folder>/current.bundle <new-directory>
git -C <new-directory> rev-parse HEAD
```

Compare the commit to the receipt. Run the relevant generated-page checks and start `node scripts/serve-local.cjs` in the restored copy. Do not overwrite another agent's dirty checkout or treat a missing temporary worktree as an authorized mass deletion.

## Release and rollback

Rebuild affected generated pages and search indexes, review the desktop changes and key mobile interactions, and run the full release check once when upload is authorized. Explicitly stage website files; exclude private archives and local agent instructions. Verify the deployed routes and changed assets after publishing. Roll back using the hosting platform's previous deployment or a reviewed revert commit, preserving later work.

## External state

Git and the bundle do not preserve DNS records, domain renewal settings, hosting account recovery, deployment settings, analytics accounts or email filters. Record the non-secret settings in the private operations notes, enable appropriate account protection, and keep recovery codes in the user's password manager rather than in this repository. Browser exploration/checklist data remains on each visitor's device; do not describe a source-code backup as a backup of their progress.

## Content updates

Follow official announcements and dated player reports. Change player answers only when new evidence changes the next action. Preserve existing URLs and distinguish roadmap plans from released features. A review date alone is not a new game version.
