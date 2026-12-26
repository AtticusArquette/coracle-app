? 1 | CAPA: Argo CD | An application is `Synced` and `Degraded`. What does that mean?
* The cluster matches git, and what git asks for doesn't work
- Git has a newer commit that hasn't been applied yet to the cluster
- Someone changed the cluster by hand and broke it
- Argo CD can't reach the repository
> Sync compares with git; health looks at whether it runs. A wrong image tag gives exactly this.
? 1 | CAPA: Argo CD | You remove a Service's manifest from git. Automated sync is on, and the Service is still there. Why?
* Pruning isn't turned on
- Self-heal isn't turned on
- Services can only be deleted by hand
- The Service has a sync wave of 0
> Argo CD won't delete anything unless `prune` is on. Self-heal is about changes made in the cluster.
? 1 | CAPA: Argo Workflows | Which job suits Argo Workflows better than Argo CD?
* A nightly data import with six steps
- Keeping a website at three replicas
- Undoing changes made in the cluster by hand
- Giving a new version 10% of the traffic
> Workflows runs things that finish. Argo CD handles the second and third, and Rollouts the last.
? 2 | CAPA: Argo CD | A migration has to finish before the new pods start. What fits?
* A Job with a PreSync hook
- An init container in every pod of the Deployment
- A Job with a PostSync hook
- A CronWorkflow that runs every minute
> If a PreSync hook fails, the sync stops there and the old version stays. An init container would run once for each pod, side by side.
? 2 | CAPA: Argo Rollouts | A canary sits at 20%, and its AnalysisRun fails. What happens?
* The rollout is aborted, and traffic returns to the stable version
- The canary stays at 20% until someone looks at the results
- The rollout goes on, and the failure is noted
- Argo CD reverts the commit in git
> The Rollout controller changes the traffic, never git. Git still asks for the new version, so revert the commit as well.
? 2 | CAPA: Argo Workflows | Two steps of an Argo workflow need to share a 2 GB file. How?
* As an artifact, through an artifact repository
- As an output parameter of the first step
- In `/tmp`, since they are part of the same workflow
- In an environment variable that both steps read
> Each step is its own pod, so a local disk isn't shared. Parameters are meant for small values.
? 2 | CAPA: Argo Workflows | Task D needs B and C, and both need A. B and C should run side by side. What describes that best?
* A `dag`, in which each task lists what it depends on
- Four workflows, each of which submits the next one
- A `steps` template with four stages, one for each task
- A CronWorkflow for each task, a few minutes apart
> Four stages of one task each would run B and C one after the other. A DAG says only what depends on what, and starts the rest as soon as it can.
? 2 | CAPA: Argo Events | In Argo Events, what decides that a workflow should start?
* The Sensor
- The EventBus
- The EventSource
- The WorkflowTemplate
> The EventSource hears about it, the EventBus carries it, and the Sensor checks its conditions and fires the trigger.
? 3 | CAPA: Argo CD | An autoscaler sets 7 replicas, and Argo CD keeps putting it back to 3. What is the cleanest fix?
* Remove `replicas` from the manifest
- Turn off self-heal for the whole application
- Set `replicas: 7` in the manifest
- Give the autoscaler a higher sync wave
> Then git has no opinion on it. Turning off self-heal would let every other kind of drift through as well.
? 3 | CAPA: Argo Rollouts | A rollout has 4 pods, a canary step of 5%, and no traffic router. How much traffic reaches the new version?
* Far more than 5%, as at least one whole pod is new
- Exactly 5%, because the Service splits it
- None, until a router has been installed
- 5% on average, over an hour
> Without a router the share follows the number of pods. Rollouts needs an ingress controller, a mesh or the Gateway API to do better.
? 3 | CAPA: Argo Workflows | You want finished Workflow objects gone after a day, but their history kept. Which two do you use?
* `ttlStrategy` and the workflow archive
- `podGC` and a longer `activeDeadlineSeconds`
- `retryStrategy` and an artifact repository
- `podGC` and a CronWorkflow that deletes them
> `ttlStrategy` removes the object, and the archive keeps its record in a database. `podGC` only removes the pods.
? 3 | CAPA: Argo CD | You delete an `Application`, and the app it deployed disappears too. What made that happen?
* The resources finalizer on the Application
- Pruning, which was turned on for it
- Self-heal, which noticed the missing Application
- The namespace, which Argo CD always deletes
> `resources-finalizer.argocd.argoproj.io` means "clean up what I made first". Without it the app would have kept running, unmanaged.
