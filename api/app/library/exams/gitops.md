? 1 | CGOA: GitOps Principles | Which of these is one of the four GitOps principles?
* The desired state is pulled automatically
- Every change is approved by two people
- All environments use the same branch
- The desired state is stored as Helm charts
> The four are declarative, versioned and immutable, pulled automatically, and continuously reconciled. The others can be good habits, but none is part of the definition.
? 1 | CGOA: GitOps Terminology | Someone runs `kubectl scale` on an app that is managed from git. What is the name for the result?
* Drift
- Rollback
- Reconciliation
- Progressive delivery
> The actual state has moved away from the desired one. Reconciliation is what closes the gap again.
? 1 | CGOA: Related Practices | In a GitOps setup, what is the last thing the CI pipeline does for a release?
* Commits the new image tag to the configuration
- Runs `kubectl apply` against the production cluster
- Logs in to the cluster and restarts the pods
- Waits for the pods to be ready, then sends a message
> From that commit on, the agent does the work. CI needs no access to the cluster.
? 1 | CGOA: GitOps Principles | A pipeline runs `terraform apply` from git after each merge, and nothing else looks at the result. Which principle is missing?
* Continuously reconciled
- Declarative
- Versioned and immutable
- None: this is GitOps
> It applies once and never looks again, so a change made by hand stays. It is also pushed rather than pulled.
? 2 | CGOA: GitOps Patterns | Why do most teams keep dev, staging and production in folders on one branch, not in a branch each?
* Long-lived branches drift apart, and merging carries over settings meant for one of them
- Agents can only watch a single branch of each repository
- Kustomize doesn't work across branches, so every overlay would have to be written twice
- Git doesn't allow protection rules on more than one branch
> With folders, a promotion is a small, readable change to one file, and you can compare the environments at any time.
? 2 | CGOA: GitOps Patterns | You add a webhook, so the agent hears of every push at once. Should it still check on a timer?
* Yes, because a webhook can get lost
- No, the two would apply every change twice
- No, a timer is only for repositories without webhooks
- Yes, because webhooks don't say which branch changed
> The event gives speed, and the timer makes sure. It also catches drift, which no push announces.
? 2 | CGOA: Tooling | What does an in-cluster agent avoid that an external one needs?
* Credentials for the cluster, kept somewhere outside it
- A repository with the desired state
- An agent for each cluster that has to be upgraded
- A way to report failed deployments to the team
> The agent inside uses its own service account. The price is one agent per cluster to look after.
? 2 | CGOA: GitOps Principles | Git asks for `myapp:1.4`, and nobody has changed the repository. Today the pods run different code. How?
* The tag was moved to another image
- The agent applied an older commit
- Kubernetes rebuilt the image on each node
- The replica count was changed by hand
> A tag is only a label. Pin the digest, and the same commit always means the same image.
? 3 | Not in the exam spec | You rebuild a cluster from git, and every SealedSecret fails to decrypt. What was missing?
* The old controller's private key
- The public certificate from the repository
- The original Secret manifests, which should have been in git
- A newer version of `kubeseal` on your laptop
> A new controller makes a new key pair, and the old secrets were encrypted for the old one. Back that key up, outside the cluster and outside git.
? 3 | CGOA: GitOps Principles | At 3 a.m. you need to change production by hand, and self-heal is on. What do you do first?
* Pause automated sync for that application
- Delete the application from the agent so that it can't interfere
- Make the change quickly, before the next comparison
- Uninstall the agent until the morning
> Otherwise your fix is undone. Deleting the application may delete everything it deployed. Afterwards, put the fix in git and turn sync back on.
? 3 | CGOA: GitOps Principles | After moving to GitOps, which list tells you who can deploy to production?
* Those who can merge to the production branch
- Those who have a kubeconfig for the cluster
- Those with an account in the agent's web interface
- Those who can start the CI pipeline by hand
> Git permissions have become production permissions. Protect the branch, and check who can switch that protection off.
? 3 | CGOA: GitOps Patterns | A values file changes one line, and the reviewer can't tell what it will do. What helps most?
* CI posts the difference between the rendered manifests
- The author explains the change in a longer commit message
- A second reviewer reads the values file as well
- The agent's sync is delayed for an hour after each merge
> One value can change dozens of objects, or none. Reviewing the YAML that will really be applied takes the guessing out.
