# Git

Git records versions of your files locally. A commit is a saved checkpoint;
a remote is a separate repository such as one hosted on GitHub.
Open Terminal > New Terminal at the project root before running these commands.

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

## First checkpoint

Start with git status. It lists changed and untracked files. Review them before
git add . and git commit. A successful commit prints its identifier; git status
then reports a clean working tree if nothing else changed. A local commit is
not uploaded until you intentionally push it.

If Git asks for your identity, configure your own user.name and user.email
using your organization's policy. The creator does not invent an author.
The example git switch main works only if a branch named main exists:
git branch shows your actual branch names.

## Learn more

https://git-scm.com/docs/gittutorial
