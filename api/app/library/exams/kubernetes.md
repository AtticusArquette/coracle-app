? 1 | KCNA: Kubernetes Fundamentals | You delete a pod that belongs to a Deployment. What happens?
* A new pod with a different name takes its place
- Nothing runs until you apply the Deployment again
- The same pod is restarted
- The Deployment is deleted as well
> The ReplicaSet wants a certain number of pods. One fewer exists, so it makes one.
? 1 | KCNA: Container Orchestration | Pods come and go with new IP addresses. What gives clients one address that stays the same?
* A Service
- A ConfigMap
- A StatefulSet
- A Namespace
> A Service has a fixed address and DNS name, and sends traffic to whichever pods match its labels and are ready.
? 1 | KCNA: Kubernetes Fundamentals | Where does Kubernetes keep the state of the whole cluster?
* etcd
- The kubelet on each node
- The scheduler
- A PersistentVolume
> Only the API server talks to etcd. Lose it without a backup and you have lost every object in the cluster.
? 2 | CKA: Troubleshooting | A pod is `Pending`, and its events say `0/3 nodes are available: 3 Insufficient cpu`. What is being compared?
* The pod's CPU request with what each node has left to promise
- The pod's CPU limit with how busy each node's CPU is at the moment
- The pod's actual use with its limit
- The Deployment's replicas with the number of nodes
> The scheduler goes by requests, not by real use. A node can look idle and still be fully promised.
? 2 | CKA: Servicing and Networking | A Service exists but its endpoints are empty. What do you check first?
* Whether its selector matches the pods' labels, and the pods are ready
- Whether the Service is of type LoadBalancer and has an external IP
- Whether the pods publish a hostPort
- Whether CoreDNS is running
> Endpoints are the pods that match and are ready. Empty means none did, so DNS and the Service's type come later.
? 2 | CKAD: Application Observability and Maintenance | An app needs 90 seconds to start, and its liveness probe keeps killing it. What is the best fix?
* Add a startup probe
- Remove the liveness probe
- Raise the memory limit
- Turn the liveness probe into a readiness probe
> While a startup probe is running, the others wait. Afterwards liveness can stay quick.
? 2 | CKA: Workloads and Scheduling | You change a ConfigMap that pods read as environment variables. What do the running pods see?
* The old values, until the pods are replaced
- The new values, about a minute after the change
- The new values at once
- Nothing: the variables are removed
> Environment variables are set when a container starts. Mounted files do update by themselves. `kubectl rollout restart` brings in the new values.
? 2 | CKA: Cluster Architecture, Installation and Configuration | `kubectl drain n1` stops with "cannot delete DaemonSet-managed Pods". What do you add?
* `--ignore-daemonsets`
- `--force`
- `--delete-emptydir-data`
- `--grace-period=0`
> A DaemonSet would put its pod straight back, so drain wants to hear that you know. The pods stay.
? 3 | CKS: Cluster Setup | You apply a NetworkPolicy that denies all incoming traffic, and nothing changes. What is the likely reason?
* The cluster's network plugin doesn't enforce policies
- Policies only apply to new connections after a day
- Deny rules need a ClusterRole
- The pods have to be restarted first
> The API server accepts the object either way. Enforcing it is the job of the CNI plugin, such as Calico or Cilium.
? 3 | CKS: Minimize Microservice Vulnerabilities | Who can read a Secret in a default cluster?
* Anyone allowed to `get` it, and anyone who can read etcd's disk
- Only the pods that mount it
- Only the person who created it
- Nobody: it is encrypted, and only the kubelet has the key to it
> Base64 isn't encryption. Turn on encryption at rest, keep RBAC tight, and remember that whoever can create pods in the namespace can mount it.
? 3 | CKS: Cluster Hardening | Which check tells you whether the service account `ci` in `dev` may delete pods there?
* `kubectl auth can-i delete pods -n dev --as=system:serviceaccount:dev:ci`
- `kubectl get rolebinding -n dev -o wide --field-selector metadata.name=ci`
- `kubectl describe serviceaccount ci -n dev`
- `kubectl auth can-i delete pods -n dev --as=ci`
> A service account's full name is `system:serviceaccount:<namespace>:<name>`. Plain `--as=ci` asks about a user called ci.
? 3 | CKS: Supply Chain Security | Images are scanned in CI, but someone can still `kubectl run` anything. What closes the gap?
* An admission policy that only allows signed images from your registry
- Scanning the images twice
- `imagePullPolicy: Always`
- A ResourceQuota that limits how many pods a namespace can run
> CI can only stop what goes through CI. Admission sees every pod, however it was made.
