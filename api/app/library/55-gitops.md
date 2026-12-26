# GitOps

> Letting git decide what runs, whichever tool you use: the principles, the patterns, and what real teams run into.

group: Platform
levels: CGOA: the ideas | CGOA: patterns and tools | Running it for real

## The idea

**What are the four GitOps principles?**

1. **Declarative:** you describe the result you want, not the steps.
2. **Versioned and immutable:** that description is stored with its whole history.
3. **Pulled automatically:** software agents fetch it; nobody pushes it at them.
4. **Continuously reconciled:** the agents keep comparing, and keep correcting.

They come from the OpenGitOps project. Git isn't in the list by name, only what git gives you.
level: 1, CGOA: GitOps Principles

**Desired state and actual state: which is where?**

The desired state is what your repository says should run. The actual state is what the cluster is running now. GitOps is the loop that keeps the second equal to the first.
level: 1, CGOA: GitOps Terminology

**What is drift?**

When the actual state has moved away from the desired one. Someone ran `kubectl scale`, a script edited a ConfigMap, an object was deleted. An agent notices at its next comparison, and then either reports it or puts it back.
level: 1, CGOA: GitOps Terminology

**What does "reconciliation" mean?**

Compare what is wanted with what exists, and close the gap, over and over. Kubernetes controllers already do this for pods. A GitOps agent does the same with everything in your repository.
level: 1, CGOA: GitOps Terminology

**What is a state store?**

Wherever the desired state is kept, with its versions. Usually a git repository, but an OCI registry or a bucket with versioning can do it too. It has to be immutable per version and keep its history.
level: 1, CGOA: GitOps Terminology

**Your pipeline runs `kubectl apply` after every merge. Is that GitOps?**

No. It applies files from git, but it is a push, and it happens once. Nothing pulls, and nothing notices when somebody changes the cluster an hour later. The pipeline also needs credentials for the cluster, which an agent inside doesn't.
level: 1, CGOA: GitOps Principles

**Why is pulling safer than pushing?**

The cluster reaches out to git; nothing outside needs a key to the cluster. A stolen CI token can then change a repository, where reviews and history apply, but it can't touch production directly. The cluster also needs no port open to the CI system.
level: 1, CGOA: GitOps Principles

**How do you roll back with GitOps?**

Undo the commit, and let the agent apply the older state. The rollback is then reviewed and recorded like any change. Reverting code doesn't revert data, though: a database migration that already ran stays.
level: 1, CGOA: GitOps Terminology

**Undo the last commit without rewriting history**

`revert` makes a new commit that does the opposite. `reset` would remove the old one, which breaks everyone else's copy and the agent's record of what it deployed.
$ git revert HEAD
$ git revert --no-edit HEAD
level: 1, CGOA: GitOps Terminology

**Where does CI end and CD begin, in GitOps?**

CI tests the code, builds the image, pushes it, and writes the new image tag into the configuration repository. Its last act is a commit. From there the agent takes over. CI never talks to the cluster.
level: 1, CGOA: Related Practices

**Infrastructure as code and GitOps: the same thing?**

GitOps needs infrastructure as code, but adds to it. IaC says it is written in files. GitOps says an agent pulls those files and never stops comparing. Terraform run by hand from a repository is IaC, not GitOps.
level: 1, CGOA: Related Practices

**Argo CD or Flux?**

Both are graduated CNCF projects that do the same core job. Argo CD brings a web interface, its own users and an `Application` object. Flux is a set of small controllers, driven by custom resources and the command line, with no interface of its own. Teams who want to see things tend to pick Argo CD.
level: 1, CGOA: Tooling

## Patterns and tools

**One repository or two: app code and configuration?**

Usually two. With one, a changed replica count builds and tests the whole app again, and CI writing a new tag into the repository can set itself off in a loop. Two also lets you decide separately who may change code and who may change production.
level: 2, CGOA: GitOps Patterns

**Folders or branches for dev, staging and production?**

Folders, on one branch. You can see all the environments side by side, and a promotion is a small pull request that changes one value. Long-lived branches drift apart, and a merge between them carries along changes that were meant for one environment only.
level: 2, CGOA: GitOps Patterns

**What does progressive delivery add to a normal rolling update?**

A decision along the way. A canary or blue/green release shows the new version to some of the traffic, measures it, and goes on or goes back by itself. A rolling update only checks that pods are ready, not that customers are happy.
level: 2, CGOA: GitOps Patterns

**Helm or Kustomize for your manifests?**

Kustomize takes plain YAML and patches it for each environment, with no templates. Helm fills in templates from a values file, and packages the result for others to install. Your own app in three environments: Kustomize is enough. Somebody else's software: usually Helm.
level: 2, CGOA: Tooling

**You can't put a Secret in git. What are the three usual answers?**

- **Sealed Secrets:** encrypt it for one cluster, commit the result.
- **SOPS:** encrypt the values in the file with a key from KMS or age.
- **External Secrets:** commit only a reference; the value stays in a secret store.

The first two need nothing else running. The third makes changing a password one action in one place.
level: 2, Not in the exam spec

**Pull or event-driven: do you have to choose?**

No. The agent keeps pulling on a timer, and a webhook from the git host tells it to look now. The event makes it fast; the timer makes it reliable, because a lost webhook only costs you a few minutes.
level: 2, CGOA: GitOps Patterns

**Can the agent run outside the cluster it looks after?**

Yes. An **in-cluster** reconciler needs no outside access, but there is one in every cluster to maintain. An **external** one watches many clusters from one place, and has to hold credentials for each. Small fleets often start with the first.
level: 2, CGOA: GitOps Patterns

**How does a new image tag get into git?**

Two ways. CI commits it after building, as the last step. Or an image updater watches the registry and commits it for you, by a rule such as "the newest 1.x". Both end in a commit, so the history still says what ran when.
level: 2, CGOA: Tooling

**What are Flux's main objects?**

A **source** says where to look: `GitRepository`, `OCIRepository` or `HelmRepository`. A **Kustomization** says which folder of it to apply, and how often. A **HelmRelease** installs a chart. Each has its own controller, and you install only the ones you need.
level: 2, CGOA: Tooling

**Tell Flux to fetch git and apply the Kustomization `apps` right now**

Without `--with-source` it applies what it fetched last time, which may be older than your commit.
$ flux reconcile kustomization apps --with-source
$ flux reconcile ks apps --with-source
level: 2, CGOA: Tooling

**How do you hear about a failed deployment, if no pipeline goes red?**

From the agent. Have it send a message to chat, or a commit status back to the pull request, when a sync fails or an app turns unhealthy. Also alert on "out of sync for more than 15 minutes". Without this, GitOps fails silently.
level: 2, CGOA: Tooling

**Why refer to an image by digest and not by tag, in a GitOps repository?**

A tag can be moved to another image, and git wouldn't show it: the same commit could run something new. A digest (`@sha256:...`) is that exact image for ever. Write the tag beside it in a comment for people to read.
level: 2, CGOA: GitOps Principles

## Running it for real

**Turn `secret.yaml` into a SealedSecret in `sealed.yaml`**

`kubeseal` encrypts with the cluster's public certificate; only the controller in the cluster can undo it. Commit `sealed.yaml`, and never `secret.yaml`. Back up the controller's private key, or a new cluster can't read any of them.
$ kubeseal --format yaml < secret.yaml > sealed.yaml
$ kubeseal -o yaml < secret.yaml > sealed.yaml
$ kubeseal --format=yaml < secret.yaml > sealed.yaml
$ kubeseal -f secret.yaml -w sealed.yaml
$ kubeseal -f secret.yaml -w sealed.yaml --format yaml
level: 3, Not in the exam spec

**It is 3 a.m. and production is down. May you use `kubectl`?**

Yes, to stop the bleeding. But self-heal will undo it, so pause automated sync for that application first. Then put the fix in git, turn sync back on, and check that nothing differs. The danger isn't the emergency change; it's the one nobody wrote down.
level: 3, CGOA: GitOps Principles

**A pull request changes one Helm value. How can a reviewer see what it really does?**

Show the rendered YAML, not the value. CI can render both versions and post the difference on the pull request. The stricter form is the rendered manifests pattern: a branch holds the finished YAML, and that is what gets deployed.
level: 3, CGOA: GitOps Patterns

**The cluster is gone. What does GitOps give you back, and what not?**

Everything that was in git: install the agent, point it at the repository, and the apps return. Not the data in the volumes, not the key that opens your sealed secrets, and not anything that was ever changed by hand. Rehearse it once, and you'll find out which those are.
level: 3, CGOA: GitOps Principles

**How do you promote a release from staging to production?**

With a pull request that copies the version, and nothing else, from staging's folder to production's. What was tested is then exactly what ships. Let staging follow every merge by itself, and keep a person's approval on production.
level: 3, CGOA: GitOps Patterns

**Who can deploy to production, once you use GitOps?**

Whoever can merge to that branch. Your git permissions have become your production permissions. So protect the branch, ask for a review, use CODEOWNERS for the production folder, and look at who has admin rights on the repository.
level: 3, CGOA: GitOps Principles

**A bad commit is merged, and the agent deploys it everywhere within minutes. How do you limit that?**

Don't let everything follow the same commit. Roll out by environment, then by region, with time in between. Check manifests in CI against the schemas and your policies, and use a canary for the riskiest apps. GitOps is just as fast with mistakes.
level: 3, CGOA: GitOps Patterns

**What is "secret zero"?**

The one key that opens all the others: the sealing key, the KMS access, the token for the secret store. It can't be in git with the rest. Decide where it lives, who can reach it, and how a new cluster gets it, before you need to know at night.
level: 3, Not in the exam spec
