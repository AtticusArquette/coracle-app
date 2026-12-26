# Kubernetes

> Running workloads on a real cluster: what each object is for, and what to check when it isn't working.

group: Platform
levels: KCNA | CKA and CKAD | CKS: security

## The machinery

**What does it mean that Kubernetes is declarative?**

You store the state you want, and controllers keep comparing it with what exists and closing the gap. You don't say "start a pod"; you say "there should be three". Delete one and another appears, because the wanted number never changed.
level: 1, KCNA: Kubernetes Fundamentals

**What are the control plane's main parts?**

- **API server**: the only door; everything goes through it.
- **etcd**: the database behind it.
- **Scheduler**: picks a node for each new pod.
- **Controller manager**: runs the loops that make reality match.

On every node, the **kubelet** starts the containers and reports back.
level: 1, KCNA: Kubernetes Fundamentals

**What happens after `kubectl apply -f deploy.yaml`?**

The API server checks and stores the Deployment. The Deployment controller makes a ReplicaSet, and that makes Pods with no node. The scheduler gives each one a node, and that node's kubelet pulls the image and starts it. Each step only watches the API server; none calls the next.
level: 2, CKA: Cluster Architecture, Installation and Configuration

**What is a Pod?**

The smallest thing Kubernetes runs: one or more containers that share a network address and can share volumes. They reach each other on `localhost`. Pods are disposable: a replacement gets a new name and a new IP.
level: 1, KCNA: Kubernetes Fundamentals

**If etcd is lost and there is no backup, what have you lost?**

Every object: Deployments, Secrets, everything. Containers already running carry on for a while, but nothing can be changed or repaired. It is why managed clusters look after etcd for you, and why keeping manifests in git is worth so much.
level: 2, CKA: Cluster Architecture, Installation and Configuration

## Workloads

**Deployment, StatefulSet or DaemonSet?**

- **Deployment**: identical, replaceable pods. Web apps and APIs.
- **StatefulSet**: stable names (`db-0`, `db-1`) and a disk each that follows them. Databases.
- **DaemonSet**: one pod per node. Log collectors, node exporters.
level: 1, KCNA: Kubernetes Fundamentals

**What are requests and limits?**

A request is what the scheduler sets aside, and it decides which node a pod fits on. A limit is the most it may use. Go over the CPU limit and it is slowed down; go over the memory limit and it is killed (OOMKilled, 137).
level: 2, CKA: Workloads and Scheduling

**What is the difference between liveness, readiness and startup probes?**

- **Readiness** fails: the pod gets no traffic, but is left running.
- **Liveness** fails: the container is restarted.
- **Startup** holds the other two back until a slow app is up.

Don't check the database in a liveness probe: when the database blips, every pod restarts and makes it worse.
level: 2, CKAD: Application Observability and Maintenance

**Change the image of the Deployment `web`, container `app`, to `app:2.0`**

Fine for a quick test. With GitOps, change it in git, or Argo CD will put it back.
$ kubectl set image deployment/web app=app:2.0
$ kubectl set image deploy/web app=app:2.0
$ kubectl set image deployment web app=app:2.0
level: 2, CKA: Workloads and Scheduling

**Roll the Deployment `web` back to its previous version**

It works because the old ReplicaSet is still there, scaled to zero. `revisionHistoryLimit` sets how many are kept.
$ kubectl rollout undo deployment/web
$ kubectl rollout undo deploy/web
$ kubectl rollout undo deployment web
level: 2, CKA: Workloads and Scheduling

**Restart every pod of the Deployment `web`, with no downtime**

It adds an annotation to the pod template, which triggers a normal rolling update. Useful after changing a ConfigMap that is read as environment variables.
$ kubectl rollout restart deployment/web
$ kubectl rollout restart deploy/web
$ kubectl rollout restart deployment web
level: 2, CKA: Workloads and Scheduling

**What do `maxSurge` and `maxUnavailable` control?**

During a rolling update, how many extra pods may exist and how many may be missing. `maxUnavailable: 0` with `maxSurge: 1` never drops below full strength, but needs room for one more pod.
level: 2, CKAD: Application Deployment

## Networking

**Why do you need a Service in front of pods?**

Pod IPs change every time a pod is replaced. A Service has a fixed name and address and sends traffic to whichever ready pods match its selector. No ready pods, no endpoints, and clients get connection refused.
level: 1, KCNA: Container Orchestration

**ClusterIP, NodePort or LoadBalancer?**

- **ClusterIP** (the default): inside the cluster only.
- **NodePort**: also a port (30000-32767) on every node.
- **LoadBalancer**: also asks the cloud for a load balancer, and each one costs money.

For HTTP you usually want ClusterIP services behind one Ingress or Gateway.
level: 1, KCNA: Container Orchestration

**What is a Service's full DNS name?**

`<service>.<namespace>.svc.cluster.local`. In the same namespace the service name alone is enough; from another, use `service.namespace`.
level: 2, CKA: Servicing and Networking

**An Ingress exists but does nothing. What is missing?**

An ingress controller. The Ingress object is only a set of rules; a controller such as Traefik must be running to act on them. Also check that `ingressClassName` matches it.
level: 2, CKA: Servicing and Networking

**What does a NetworkPolicy do, and what is the catch?**

It limits which pods can talk to each other. With none, everything can reach everything. Once any policy selects a pod, only what the policies allow gets through. The catch: the network plugin has to support it; if it doesn't, the policy is accepted and quietly ignored.
level: 3, CKS: Cluster Setup

## Configuration and storage

**Is a Secret encrypted?**

No, only base64-encoded, and anyone allowed to read it can decode it. You need encryption at rest in etcd, tight RBAC, and something like Sealed Secrets or an external store before anything goes near git.
level: 3, CKS: Minimize Microservice Vulnerabilities

**You changed a ConfigMap and the pods still use the old value. Why?**

Environment variables are read once, when the container starts, so restart the pods. Mounted as files, the values do update after a minute or so, unless mounted with `subPath`. Helm charts add a checksum annotation to force a rollout on change.
level: 2, CKA: Workloads and Scheduling

**What are a PV, a PVC and a StorageClass?**

A PersistentVolumeClaim is a pod's request for storage. A PersistentVolume is the actual disk. A StorageClass makes the disk on demand when a claim appears. Its reclaim policy decides whether the disk is deleted along with the claim.
level: 1, KCNA: Container Orchestration

**What does ReadWriteOnce mean?**

The volume can be mounted by one **node** at a time. That is why a rolling update of a single-replica Deployment with a disk can hang: the new pod lands on another node and waits for a disk the old one still holds. Use the `Recreate` strategy, or a StatefulSet.
level: 2, CKA: Storage

## Fixing things

**List the pods in every namespace**

$ kubectl get pods -A
$ kubectl get pods --all-namespaces
$ kubectl get po -A
level: 1, KCNA: Kubernetes Fundamentals

**See why the pod `web-1` won't start**

Read the Events at the bottom first: failed pulls, failed scheduling, failed probes.
$ kubectl describe pod web-1
$ kubectl describe pod/web-1
$ kubectl describe po web-1
level: 1, KCNA: Container Orchestration

**Show the logs from the crashed container before this one, in the pod `web-1`**

In a crash loop the current container has often only just started. The one before has the error.
$ kubectl logs web-1 --previous
$ kubectl logs --previous web-1
$ kubectl logs web-1 -p
$ kubectl logs -p web-1
level: 2, CKA: Troubleshooting

**A pod is stuck in `Pending`. What are the usual reasons?**

It has no node. Either no node has enough unreserved CPU or memory, or there are taints it doesn't tolerate, a node selector that matches nothing, or a volume claim that isn't bound. `kubectl describe pod` says which.
level: 2, CKA: Troubleshooting

**What does `CrashLoopBackOff` mean?**

The container keeps exiting, and Kubernetes is waiting longer before each restart (up to five minutes). It is a symptom, not a cause: look at `logs --previous` and the exit code.
level: 1, KCNA: Container Orchestration

**`ImagePullBackOff`: what do you check?**

The image name and tag for typos, whether it exists in the registry, and whether the registry is private and needs an `imagePullSecret`. In kind, an image built on your laptop also has to be loaded with `kind load docker-image`.
level: 2, CKA: Troubleshooting

**A Service gives connection refused. How do you narrow it down?**

1. `kubectl get endpointslices`: are there any addresses? None means the selector doesn't match, or no pod is ready.
2. Compare the Service's `targetPort` with the port the app really listens on.
3. `kubectl port-forward` straight to the pod, to test the app without the Service.
level: 2, CKA: Troubleshooting

**Forward local port 8080 to port 80 of the Service `web`**

$ kubectl port-forward svc/web 8080:80
$ kubectl port-forward service/web 8080:80
level: 2, CKAD: Services and Networking

**Get a shell in the pod `web-1`**

`--` separates kubectl's options from the command. If the image has no shell, use `kubectl debug -it web-1 --image=busybox --target=app`.
$ kubectl exec -it web-1 -- sh
$ kubectl exec -it web-1 -- bash
level: 1, KCNA: Kubernetes Fundamentals

**Show recent events, oldest first**

They are not in time order otherwise. Events are only kept for about an hour by default.
$ kubectl get events --sort-by=.lastTimestamp
$ kubectl get events --sort-by=.metadata.creationTimestamp
$ kubectl get events --sort-by='.lastTimestamp'
level: 2, CKA: Troubleshooting

## Access and nodes

**What are the four RBAC objects?**

A **Role** lists what may be done in one namespace, and a **ClusterRole** across the cluster. A **RoleBinding** or **ClusterRoleBinding** gives one to a user, group or service account. There are no "deny" rules: anything not granted is refused.
level: 2, CKA: Cluster Architecture, Installation and Configuration

**Check whether the service account `ci` in the namespace `dev` can delete pods**

$ kubectl auth can-i delete pods --as=system:serviceaccount:dev:ci -n dev
$ kubectl auth can-i delete pods -n dev --as=system:serviceaccount:dev:ci
level: 3, CKS: Cluster Hardening

**Empty the node `n1` safely before maintenance**

It marks the node unschedulable and evicts its pods, respecting PodDisruptionBudgets. DaemonSet pods can't move, hence the flag. Afterwards: `kubectl uncordon n1`.
$ kubectl drain n1 --ignore-daemonsets
$ kubectl drain n1 --ignore-daemonsets --delete-emptydir-data
level: 2, CKA: Cluster Architecture, Installation and Configuration

**What is the difference between a taint and a node selector?**

A taint is the node keeping pods away: only those with a matching toleration may land there. A selector or affinity is the pod choosing nodes. GPU nodes usually need both: a taint to keep ordinary pods off, and a selector to bring GPU pods on.
level: 2, CKA: Workloads and Scheduling

**What does a PodDisruptionBudget protect against?**

Too many pods being evicted at once in planned work, such as draining nodes for an upgrade. It does nothing about a node crashing. Set `minAvailable` equal to the replica count and a drain can never finish.
level: 2, CKA: Cluster Architecture, Installation and Configuration

**What does the HorizontalPodAutoscaler need to work?**

Metrics (metrics-server for CPU and memory), and CPU **requests** on the pods, because "70% utilisation" means 70% of the request. Without requests, the target shows as `<unknown>`.
level: 2, CKA: Workloads and Scheduling

**What do the three Pod Security Standards allow?**

`privileged` allows everything. `baseline` blocks the known ways out, such as privileged containers and host networking. `restricted` also requires running as non-root, dropping all capabilities and a seccomp profile. You turn one on per namespace with a label: `pod-security.kubernetes.io/enforce: restricted`.
level: 3, CKS: Minimize Microservice Vulnerabilities

**Why set `automountServiceAccountToken: false`?**

By default every pod gets a token for the Kubernetes API, mounted as a file. Most apps never use it, but anyone who breaks into the pod can. Turn it off on the ServiceAccount or the pod, and give the few apps that need the API their own account with a small Role.
level: 3, CKS: Cluster Hardening

**What does `seccompProfile: {type: RuntimeDefault}` do?**

It blocks system calls that a normal container never needs, using the container runtime's own list. A bug in the kernel is much harder to reach when the call is refused. It costs nothing for almost every app, and the `restricted` standard requires it.
level: 3, CKS: System Hardening

**How do you stop unsigned or unknown images from running in a cluster?**

Check at the door: an admission policy (Kyverno, Gatekeeper or a ValidatingAdmissionPolicy) can require images from your registry, by digest, and Kyverno can also verify a Cosign signature. Sign in CI, straight after the scan. Scanning alone only tells you about a problem; admission refuses it.
level: 3, CKS: Supply Chain Security

**What do Kubernetes audit logs tell you that pod logs don't?**

Who asked the API server for what, when, and whether it was allowed: "this service account read that Secret at 03:12". An audit policy decides which requests are recorded and in how much detail. Never record Secrets at `RequestResponse` level, or their contents end up in the log.
level: 3, CKS: Monitoring, Logging and Runtime Security

**What does kube-bench check?**

The cluster's settings against the CIS Benchmark: flags on the API server, kubelet and etcd, file permissions, anonymous access. It reports pass, fail or warn with a fix for each. On a managed cluster you can only change the worker nodes' half.
level: 3, CKS: Cluster Setup
