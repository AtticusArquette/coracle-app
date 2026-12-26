# Argo

> The Argo family on Kubernetes: Argo CD, Rollouts, Workflows and Events, up to running them for a team.

group: Platform
levels: Argo CD first | CAPA: the whole family | Running Argo for real

## First steps

**What are the four Argo projects, in one line each?**

- **Argo CD** keeps a cluster equal to git.
- **Argo Rollouts** releases a new version a little at a time.
- **Argo Workflows** runs jobs made of several steps.
- **Argo Events** starts things when something happens.

They work together, but each can be installed alone.
level: 1, CAPA

**What is in an Argo CD `Application`?**

A source and a destination: which repository, path and revision, and which cluster and namespace. Plus a sync policy that says how eager to be. It is itself a Kubernetes object, so it can live in git too.
level: 1, CAPA: Argo CD

**Sync status and health status: what does each tell you?**

Sync compares with git: `Synced` or `OutOfSync`. Health asks whether it works: `Healthy`, `Progressing`, `Degraded`, `Missing`. They are independent. A broken image that is faithfully deployed is Synced and Degraded.
level: 1, CAPA: Argo CD

**Sync the Argo CD application `web` from the command line**

It applies what is in git now. `argocd app wait web` then waits until it is healthy, which is what you want in a script.
$ argocd app sync web
level: 1, CAPA: Argo CD

**See what a sync of `web` would change, without doing it**

It compares the live objects with git, and exits with 1 when they differ, so a script can use it.
$ argocd app diff web
level: 1, CAPA: Argo CD

**What do `automated`, `selfHeal` and `prune` each switch on?**

- `automated`: new commits are applied without anyone pressing Sync.
- `selfHeal`: changes made in the cluster are undone.
- `prune`: objects that left git are deleted.

The last two are off until you ask for them. Without prune, a deleted manifest leaves its object running.
level: 1, CAPA: Argo CD

**You merged a minute ago and nothing has happened. Is Argo CD broken?**

Probably not. It looks at the repository every few minutes, not at once. Press Refresh, or set up a webhook from your git host so it hears about a push immediately.
level: 1, CAPA: Argo CD

**How do you run a database migration before the new version starts?**

Make it a Job with the annotation `argocd.argoproj.io/hook: PreSync`. Argo CD runs it first and only goes on if it succeeds. The phases are PreSync, Sync, PostSync, and SyncFail when something went wrong. Write the migration so that running it twice does no harm.
level: 1, CAPA: Argo CD

**How does Argo CD know how to turn a folder into manifests?**

It looks at what is there. A `Chart.yaml` means Helm, a `kustomization.yaml` means Kustomize, and otherwise it takes the plain YAML files. It renders Helm charts itself and applies the result, which is why `helm list` shows nothing.
level: 1, CAPA: Argo CD

**List every application that Argo CD manages**

It shows sync and health for each. `kubectl get applications -n argocd` gives much the same without logging in.
$ argocd app list
level: 1, CAPA: Argo CD

**What does Argo Rollouts replace?**

The Deployment. A `Rollout` has the same pod template, plus a strategy: `canary` with steps and pauses, or `blueGreen` with an active and a preview Service.
level: 1, CAPA: Argo Rollouts

**What is Argo Workflows, and when is it the right tool?**

A way to run jobs of several steps on Kubernetes, with each step in its own container: data processing, machine learning, large CI jobs. It runs things that finish. Argo CD keeps things running that shouldn't.
level: 1, CAPA: Argo Workflows

## Argo CD, further

**What are sync waves for?**

Order within a sync. Each object can carry a number in `argocd.argoproj.io/sync-wave`; lower numbers go first, and each wave has to be healthy before the next begins. Namespaces and CRDs at -1, the things that use them at 0.
level: 2, CAPA: Argo CD

**One app, twelve clusters. How do you avoid twelve copies of the `Application`?**

An `ApplicationSet`: one template, and a generator that fills it in. The cluster generator makes one for each registered cluster, the git generator one for each folder, and the pull request generator one for each open PR, for previews.
level: 2, CAPA: Argo CD

**What is an `AppProject` for?**

A fence around a group of applications: which repositories they may come from, which clusters and namespaces they may go to, and which kinds of object they may create. The built-in `default` project allows everything, so don't leave teams in it.
level: 2, CAPA: Argo CD

**What is "app of apps"?**

One `Application` whose folder holds nothing but other `Application` manifests. You apply that one by hand, and it brings in all the rest. New clusters start from one command, and adding an app is a pull request.
level: 2, CAPA: Argo CD

**Set the Argo CD application `web` to sync by itself**

Better still, write it in the Application's manifest, so that git holds it: `syncPolicy: {automated: {}}`.
$ argocd app set web --sync-policy automated
$ argocd app set web --sync-policy=automated
$ argocd app set web --sync-policy auto
level: 2, CAPA: Argo CD

## Rollouts

**A canary of the rollout `web` is paused at 20%, and looks good. Let it continue**

It moves on to the next step. `--full` skips the remaining ones. To go back instead, use `abort`.
$ kubectl argo rollouts promote web
level: 2, CAPA: Argo Rollouts

**What do `AnalysisTemplate` and `AnalysisRun` do?**

The template says what to measure and what counts as good: a Prometheus query for the success rate, say, that must stay over 0.95. A run is one use of it, during a rollout. If it fails, the rollout is aborted and traffic goes back to the old version.
level: 2, CAPA: Argo Rollouts

**Canary or blue/green, in Argo Rollouts?**

Canary moves traffic over in steps, so few people meet a bad version, but both versions serve customers at once. Blue/green runs the new version in full beside the old, lets you test it through a preview Service, and switches everyone together. It needs double the capacity for a while, and going back is instant.
level: 2, CAPA: Argo Rollouts

**Your canary says 5%, and you have 4 pods and no traffic router. What really happens?**

One pod of the new version, so far more than 5% of the traffic. Without a router, Rollouts can only shape traffic by counting pods. For a true 5% it has to control an ingress controller, a service mesh or the Gateway API.
level: 3, CAPA: Argo Rollouts

## Workflows

**Steps or a DAG, in an Argo workflow?**

`steps` is a list of stages, one after the other, with the tasks inside a stage side by side. A `dag` names what each task depends on, and everything that can start does. Use a DAG as soon as "then" stops describing it.
level: 2, CAPA: Argo Workflows

**How does one step of an Argo workflow hand something to the next?**

Small values as output parameters. Files as artifacts, which are uploaded to an artifact repository such as S3 and fetched by the next pod. The steps are separate pods, so nothing left on the disk is passed along.
level: 2, CAPA: Argo Workflows

**`WorkflowTemplate`, `ClusterWorkflowTemplate`, `CronWorkflow`?**

A WorkflowTemplate is a saved workflow in one namespace, to submit or to refer to from others. A ClusterWorkflowTemplate is the same for every namespace. A CronWorkflow starts one on a schedule.
level: 2, CAPA: Argo Workflows

**What do `entrypoint` and `templates` mean in a workflow's spec?**

`templates` is the list of things the workflow can do: run a container, run a script, create an object, wait, or call other templates as `steps` or a `dag`. `entrypoint` names the one to start with. If the name matches none of them, the workflow is refused.
level: 2, CAPA: Argo Workflows

**Submit `etl.yaml` to Argo Workflows and watch it run**

Without `--watch` it hands you the name and returns at once. `argo logs @latest` then shows what the newest one printed.
$ argo submit --watch etl.yaml
$ argo submit etl.yaml --watch
level: 2, CAPA: Argo Workflows

**How do you run the same step once for each of 50 files?**

`withItems` with a fixed list, or `withParam` with a JSON list that an earlier step printed. Each item becomes its own pod, side by side. Set `parallelism` too, or all fifty start at once.
level: 2, CAPA: Argo Workflows

**A step in a workflow fails now and then because of the network. What do you add?**

A `retryStrategy` on that template, with a limit and a growing pause (`backoff`). `retryPolicy` decides whether errors in the step, in the platform or both count. The step has to survive being run twice.
level: 2, CAPA: Argo Workflows

**Finished workflows are filling up the cluster. Which settings clean up what?**

- `podGC` removes the finished pods.
- `ttlStrategy` removes the Workflow object itself, some time after it ends.
- The workflow archive keeps the record in a database, for when you want to look back.

The logs go with the pods, so have them saved to the artifact repository first.
level: 3, CAPA: Argo Workflows

**A workflow runs its container, and then fails with a "forbidden" error. What is missing?**

Rights for the workflow's own service account. Each pod has a helper beside your container that reports results through the Kubernetes API, and the `default` account may not. Give workflows an account with a small Role, and name it in `serviceAccountName`.
level: 3, CAPA: Argo Workflows

## Events

**What are the parts of Argo Events?**

An **EventSource** listens: a webhook, S3, Kafka, a schedule. The **EventBus** carries what it hears. A **Sensor** waits for the events it cares about and fires a **trigger**, which often starts an Argo workflow.
level: 2, CAPA: Argo Events

**A new file in S3 should start a processing workflow. Which pieces do you need?**

An EventSource that listens to the bucket's notifications, an EventBus to carry the event, and a Sensor whose trigger submits the Workflow. The Sensor can pass the file's name along as a parameter.
level: 2, CAPA: Argo Events

**What if the Sensor is down when an event comes in?**

That is what the EventBus is for. It sits between the two and, with a persistent one such as JetStream, holds the event until the Sensor is back. An event can then arrive twice, so what it triggers should cope with a repeat.
level: 3, CAPA: Argo Events

## When it gets difficult

**`argocd app rollback` refuses to run. Why?**

Automated sync is on. A rollback would be undone at the next comparison, because git still asks for the newer version. Revert the commit instead, or turn automated sync off for the moment.
level: 3, CAPA: Argo CD

**You delete an `Application`. What happens to what it deployed?**

It depends on its finalizer. With `resources-finalizer.argocd.argoproj.io` everything it made is deleted too. Without it, the app keeps running with nobody looking after it. Check before you delete, above all when a parent application prunes its children.
level: 3, CAPA: Argo CD

**An autoscaler and Argo CD keep fighting over `replicas`. How do you stop it?**

Take `replicas` out of the manifest. Then git has no opinion, and the autoscaler decides alone. If you can't, list the field under `ignoreDifferences`, and add the sync option `RespectIgnoreDifferences=true` so a sync leaves it alone too.
level: 3, CAPA: Argo CD

**One Argo CD for all clusters, or one in each?**

One central instance gives a single view and one place to upgrade, but it holds the keys to every cluster, and its failure stops all deployments. One in each keeps failures and credentials apart, at the price of many to look after. A common middle way is one for production and one for the rest.
level: 3, Not in the exam spec

**An application is OutOfSync again straight after every sync. What are the usual causes?**

Something else keeps writing to the object: an autoscaler, an admission webhook, another controller. Or the chart makes something new each time it is rendered, such as a random password. `argocd app diff` names the field. Give that field one owner, or list it under `ignoreDifferences`.
level: 3, CAPA: Argo CD

**Argo CD manages itself. What do you do before upgrading it?**

Read the upgrade notes for every version in between, look at the diff, and back up with `argocd admin export`. Try it on a test cluster. If it breaks, the thing that would apply your fix is the thing that is broken, so know the plain `kubectl apply` that brings it back.
level: 3, Not in the exam spec

**How should people log in to Argo CD?**

Through your identity provider (OIDC), with their groups mapped to roles in its RBAC settings. Then turn the built-in `admin` account off. Give most people read-only: they change things through git, not through the interface.
level: 3, CAPA: Argo CD
