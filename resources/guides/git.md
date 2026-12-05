# Git

This is a compact quick reference for the configuration generated in this project.

## Inspect and record changes

```bash
git status
git diff
git add .
git commit -m "Describe the change"
```

## Inspect history

```bash
git log --oneline --decorate --graph --all
git show
```

## Work with branches

```bash
git branch
git switch -c feature/example
git switch main
```

## Connect a remote repository

```bash
git remote add origin <repository-url>
git branch --show-current
git push -u origin <branch-name>
```

Before committing, check `git status` and confirm that secrets, local data and
`.env` files are not staged.
